/* Núcleo do Integris Drive (09/12/2026): tudo que o Drive faz no computador, sem a janela e sem a bandeja.
   Usado pelo Integris Drive sozinho (main.js) e pelo Integris Launcher, que tem o Drive dentro dele.
   - conta do Integris, pastas escolhidas (locais), servidor de arquivos integris://arquivo e integris://previa
   - as pastas especiais de cada perfil: » Triagem (primeira) e « Lixeira (última), criadas pelo próprio app
   - apagar pelo Integris manda para a « Lixeira do perfil, levando o caminho de onde saiu
   Nunca entrega oculto, #Arquivados, pasta ignorada ou nada fora das pastas escolhidas. */
const { ipcMain, dialog, shell, net, powerSaveBlocker, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { execFile, spawn } = require('child_process');
const { Config } = require('./config');
const Pastas = require('./pastas');
const disco = require('./disco');
const { Previas } = require('./previas');
const { montar } = require('./snapshot');
const { Integris, aplicarConta, SITE } = require('./integris');
const R = require('../ui/js/regras.js');
const WIN = process.platform === 'win32';


/* Nome do perfil -> nome de pasta seguro no Windows e no Mac (sem oculta, #Arquivados ou nomes reservados). */
function nomeDePasta(nome) {
  let s = String(nome || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  if (!s || s.length > 120 || R.ehOculto(s) || R.ehArquivado(s) || /^\.+$/.test(s)) return null;
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(s)) return null;
  return s;
}

/* Nome do app na interface -> app instalado (ex.: "Photoshop" -> /Applications/Adobe Photoshop 2025/Adobe Photoshop 2025.app) */
const NOMES_APP = { 'Pré-visualização': 'Preview', 'Música': 'Music', 'QuickTime': 'QuickTime Player', 'Finder': 'Finder', 'Acrobat': 'Adobe Acrobat', 'Word': 'Microsoft Word', 'Excel': 'Microsoft Excel', 'PowerPoint': 'Microsoft PowerPoint' };
function acharApp(nome) {
  if (!nome || nome === 'padrao' || nome === 'Padrão do Mac') return null;
  const alvo = (NOMES_APP[nome] || nome).toLowerCase();
  const procurar = (dir, nivel) => {
    let itens = []; try { itens = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return null; }
    for (const i of itens) if (i.name.toLowerCase().endsWith('.app') && i.name.toLowerCase().includes(alvo)) return path.join(dir, i.name);
    if (nivel > 0) for (const i of itens) if (i.isDirectory() && !i.name.endsWith('.app')) { const r = procurar(path.join(dir, i.name), nivel - 1); if (r) return r; }
    return null;
  };
  return procurar('/Applications', 1) || procurar('/System/Applications', 1) || procurar(path.join(os.homedir(), 'Applications'), 1);
}

/* Windows: nome na interface -> programa (pelo App Paths do Windows) */
const EXE_WIN = { 'Photoshop': 'Photoshop.exe', 'Lightroom': 'Lightroom.exe', 'Illustrator': 'Illustrator.exe', 'Premiere': 'Adobe Premiere Pro.exe', 'Audition': 'Adobe Audition.exe',
  'Acrobat': 'Acrobat.exe', 'VLC': 'vlc.exe', 'Word': 'WINWORD.EXE', 'Excel': 'excel.exe', 'PowerPoint': 'powerpnt.exe' };
const PADRAO = (n) => !n || n === 'padrao' || /^Padrão do /.test(n);
async function abrirNoWindows(abs, appNome) {
  if (PADRAO(appNome)) return (await shell.openPath(abs)) === '';
  if (appNome === 'Outro app…') { spawn('rundll32.exe', ['shell32.dll,OpenAs_RunDLL', abs], { detached: true, stdio: 'ignore', windowsHide: false }).unref(); return true; }
  const exe = EXE_WIN[appNome] ? await disco.win.acharPrograma(EXE_WIN[appNome]) : null;
  if (!exe || !fs.existsSync(exe)) return false;
  spawn(exe, [abs], { detached: true, stdio: 'ignore' }).unref();
  return true;
}

/* opts: { app, janela: () => BrowserWindow|null (a janela do Drive), aoMudarConta: () => void,
           remetenteOk: (webContents) => bool (quem pode usar os canais do Drive; sem isso, qualquer um),
           aoEntrar: async (email, senha) => void e aoSair: () => void (o Launcher abre e fecha a sessão dos apps) } */
function criarDrive(opts) {
  const { app } = opts;
  const janela = () => (opts.janela && opts.janela()) || null;
  const enviar = (canal, ...args) => { const j = janela(); if (j && !j.isDestroyed()) j.webContents.send(canal, ...args); };
  let config = null, previas = null, integris = null, acordado = null, nomeMaquina = os.hostname();
  let vistos = new Set(); // Windows: o que a última leitura mostrou (o servidor só entrega isso)
  const vigias = [];
  const urlArquivo = (abs) => 'integris://arquivo/?p=' + encodeURIComponent(abs);
  const urlPrevia = (abs, s) => 'integris://previa/?p=' + encodeURIComponent(abs) + (s ? '&s=' + s : '');
  const pastaDownloads = () => { try { return app.getPath('downloads'); } catch (e) { return path.join(os.homedir(), 'Downloads'); } };
  const listaDeVistos = () => WIN ? vistos : null;
  const normalizar = (abs) => WIN && abs ? path.normalize(String(abs)) : abs;

  /* ---------- monta os dados que a interface usa ---------- */
  async function montarSnapshot() {
    const novos = new Set();
    const snap = await montar({ config, nomeMaquina, urlArquivo, urlPrevia, home: os.homedir(), vistos: novos, downloadsDir: pastaDownloads() });
    vistos = novos;
    snap.conta = estadoConta();
    return snap;
  }

  /* ---------- conta do Integris ---------- */
  function estadoConta() {
    const c = config.dados.conta || {};
    return { logado: !!(integris && integris.logado), email: (integris && integris.email) || c.email || '', nome: c.nome || '', sincronizado: c.sincronizado || null, erro: integris && integris.erro, site: SITE };
  }
  /* Traz o nome e os perfis da conta do Integris para o app (os perfis do app Perfis substituem a lista fixa). */
  async function sincronizarConta() {
    if (!integris || !integris.logado) return false;
    try {
      const c = await integris.conta();
      const eu = () => JSON.stringify((config.dados.usuarios.find(u => u.titular) || {}));
      const antes = eu();
      aplicarConta(config.dados, c);
      const mudou = eu() !== antes;
      config.salvar();
      integris.erro = null;
      if (opts.aoMudarConta) opts.aoMudarConta();
      enviar('integris:conta', Object.assign(estadoConta(), { mudou }));
      if (mudou) garantirPastasEspeciais();
      return true;
    } catch (e) {
      integris.erro = e.message; // sem internet: segue com os perfis guardados da última vez
      enviar('integris:conta', estadoConta());
      return false;
    }
  }

  /* ---------- pastas dos perfis neste computador (regras em pastas.js) ---------- */
  /* Onde fica a pasta de cada perfil: [{ perfil, usuario, abs, vinculo, raizPerfil, local }] */
  function pastasDosPerfis() { return Pastas.pastasDosPerfis(config.dados); }
  /* Pastas de perfil e de sub-perfil (as que têm » Triagem e « Lixeira). */
  function todasAsPastas() { const p = pastasDosPerfis(); return p.concat(Pastas.subperfis(p, config.dados)); }
  /* Cria a » Triagem e a « Lixeira em cada pasta de perfil e de sub-perfil que ainda não tem. Só cria pasta; nunca move nem apaga. */
  function garantirPastasEspeciais() { return Pastas.garantirPastasEspeciais(todasAsPastas()); }
  /* A pasta do perfil (ou do sub-perfil) que contém este arquivo: a mais funda. */
  function perfilDoArquivo(abs) { return Pastas.perfilDoArquivo(abs, todasAsPastas(), disco.dentro); }
  /* Apagar pelo Integris: vai para a « Lixeira do perfil, levando o caminho (Documentos/contrato.pdf -> « Lixeira/Documentos/contrato.pdf).
     Nada é apagado de vez. A pasta do perfil, a Triagem e a Lixeira em si não vão.
     opcoes.jaConferido: quem chama já conferiu oculto e #Arquivados (a ponte dos apps do Launcher, que grava arquivos novos). */
  function paraLixeira(abs, opcoes) {
    abs = normalizar(abs);
    const conferido = opcoes && opcoes.jaConferido;
    if (!(conferido || permitido(abs)) || !dentroDeUmLocal(abs) || !fs.existsSync(abs)) return { ok: false, erro: 'Fora das pastas do Integris' };
    const p = perfilDoArquivo(abs);
    if (!p) return { ok: false, erro: 'Esse arquivo não está na pasta de um perfil' };
    const rel = path.relative(p.abs, abs);
    const partes = rel.split(path.sep).filter(Boolean);
    if (!partes.length) return { ok: false, erro: 'A pasta do perfil não vai para a Lixeira' };
    if (partes[0] === R.LIXEIRA) return { ok: false, erro: 'Já está na « Lixeira. Apagar de vez só no computador onde o arquivo está' };
    if (partes.length === 1 && R.ehPastaEspecial(partes[0])) return { ok: false, erro: 'A ' + partes[0] + ' é do próprio Integris e não vai para a Lixeira' };
    const lix = path.join(p.abs, R.LIXEIRA);
    let destino = path.join(lix, rel);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    if (fs.existsSync(destino)) {
      const ext = path.extname(destino);
      destino = path.join(path.dirname(destino), path.basename(destino, ext) + ' (apagado ' + new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', 'h') + ')' + ext);
    }
    fs.renameSync(abs, destino);
    return { ok: true, destino };
  }

  /* ---------- vigia mudanças nas pastas (FSEvents por baixo do fs.watch no macOS) ---------- */
  let avisoTimer = null;
  function vigiar() {
    vigias.splice(0).forEach(w => { try { w.close(); } catch (e) { /* nada */ } });
    garantirPastasEspeciais();
    for (const v of config.dados.vinculos) {
      if (!fs.existsSync(v.caminho)) continue;
      try {
        vigias.push(fs.watch(v.caminho, { recursive: true }, (ev, arq) => {
          if (!arq || arq.split(path.sep).some(p => R.ehOculto(p) || R.ehArquivado(p) || R.ehIgnorado(p))) return;
          if (disco.win) disco.win.esquecerOcultos();
          clearTimeout(avisoTimer);
          avisoTimer = setTimeout(() => { enviar('integris:mudou', path.basename(arq)); if (opts.aoMudarArquivos) opts.aoMudarArquivos(); }, 1500);
        }));
      } catch (e) { /* pasta sem permissão */ }
    }
  }

  /* ---------- servidor integris://arquivo e integris://previa ---------- */
  async function tratarArquivo(req) {
    const u = new URL(req.url);
    const abs = normalizar(u.searchParams.get('p') || '');
    if (!permitido(abs)) return new Response('Bloqueado', { status: 403 });
    if (u.hostname === 'previa') {
      const png = await previas.gerar(abs, Number(u.searchParams.get('s')) || 400);
      if (!png) return new Response('Sem prévia', { status: 404 });
      return net.fetch(pathToFileURL(png).toString());
    }
    return net.fetch(pathToFileURL(abs).toString(), { headers: req.headers });
  }

  /* ---------- ações pedidas pela interface ---------- */
  function permitido(abs) {
    return disco.caminhoPermitido(normalizar(abs), config.dados.vinculos.map(v => v.caminho).concat([pastaDownloads()]), listaDeVistos());
  }
  const dentroDeUmLocal = (p) => config.dados.vinculos.some(v => disco.dentro(p, v.caminho));

  function registrarIpc() {
    const handle = (canal, fn) => ipcMain.handle(canal, (e, ...args) => {
      if (opts.remetenteOk && !opts.remetenteOk(e.sender)) throw new Error('Canal do Integris Drive');
      return fn(e, ...args);
    });
    handle('snapshot', () => montarSnapshot().catch((e) => { app.ultimoErro = 'snapshot: ' + (e && e.stack || e); console.error(app.ultimoErro); throw e; }));
    handle('escolherPasta', async () => {
      const r = await dialog.showOpenDialog(janela(), { title: 'Escolher pasta para o Integris', properties: ['openDirectory'] });
      if (r.canceled || !r.filePaths[0]) return null;
      let abs = r.filePaths[0];
      // escolheu a pasta "Integris Drive LOCAL": entra na pasta da conta (Seu Nome - LOCAL), criando se ainda não existe
      const titular = (config.dados.usuarios || []).find(u => u.titular);
      const conta = Pastas.contaNoDrive(abs, titular);
      if (conta) {
        if (!conta.existe && !disco.pastaProibida(abs, os.homedir())) { try { fs.mkdirSync(conta.abs); } catch (err) { return { erro: 'Não deu para criar a pasta da conta: ' + (err.code || err.message) }; } }
        abs = conta.abs;
      }
      const nome = path.basename(abs);
      // o Integris só põe online a pasta escolhida: nunca o disco inteiro, a pasta pessoal inteira ou pastas do sistema
      const proibida = disco.pastaProibida(abs, os.homedir());
      if (proibida) return { erro: proibida };
      if (abs.split(path.sep).some(p => R.ehOculto(p) || R.ehArquivado(p))) return { erro: 'Essa pasta é oculta ou #Arquivados e não pode entrar no Integris' };
      if (WIN && await disco.win.dentroDeOculta(abs)) return { erro: 'Essa pasta é oculta (ou está dentro de uma pasta oculta) e não pode entrar no Integris' };
      if (config.dados.vinculos.some(v => disco.dentro(abs, v.caminho) || disco.dentro(v.caminho, abs))) return { erro: 'Já existe uma pasta escolhida dentro ou acima desta' };
      let subpastas = [];
      const ocultos = WIN ? await disco.win.ocultos(abs, 0) : null;
      try { subpastas = fs.readdirSync(abs, { withFileTypes: true }).filter(e => e.isDirectory() && !R.ehOculto(e.name) && !R.ehArquivado(e.name) && !(ocultos && ocultos.has(path.join(abs, e.name).toLowerCase()))).map(e => e.name); } catch (e) { return { erro: 'Sem permissão para ler essa pasta' }; }
      return { caminho: abs, nome, subpastas };
    });
    handle('adicionarLocal', async (e, v) => {
      const info = await disco.infoVolume(disco.raizDoVolume(v.caminho));
      config.dados.vinculos.push({ id: 'v' + Date.now(), caminho: v.caminho, uuid: info.uuid, usuario: v.usuario, perfil: v.perfil, perfis: v.perfis || [] });
      config.salvar(); vigiar(); return true;
    });
    /* Perfil sem pasta: cria (ou usa, se já existe) a pasta do perfil dentro de uma pasta do usuário já escolhida.
       Só cria pasta: nunca move nem apaga nada. */
    /* A pasta do perfil numa pasta de usuário: usa a que existe ou cria "Perfil LOCAL". { caminho, criada } ou { erro }. */
    async function pastaDoPerfilNoLocal(v, p) {
      const raiz = v.caminho;
      // nome novo: Perfil LOCAL (ou a sigla), com o local da pasta da conta ou, sem ele, o do disco
      const infoDisco = await disco.infoVolume(disco.raizDoVolume(raiz)).catch(() => ({}));
      const nome = nomeDePasta(Pastas.nomeNovaPastaPerfil(raiz, p, R.localDoDisco(infoDisco && infoDisco.externo ? infoDisco.nome : '')));
      if (!nome) return { erro: 'O nome do perfil não serve como nome de pasta' };
      if (disco.pastaProibida(raiz, os.homedir())) return { erro: 'Esse local não pode receber pastas' };
      let itens;
      try { itens = fs.readdirSync(raiz, { withFileTypes: true }); } catch (err) { return { erro: 'Não deu para abrir ' + raiz + '. O disco está conectado?' }; }
      const ocultos = WIN ? await disco.win.ocultos(raiz, 0) : null;
      const achada = Pastas.acharPastaDoPerfil(raiz, p);
      const existente = achada && itens.find(i => i.name === achada.nome);
      let alvo;
      if (existente) {
        alvo = path.join(raiz, existente.name);
        if (R.ehOculto(existente.name) || R.ehArquivado(existente.name) || (ocultos && ocultos.has(alvo.toLowerCase()))) return { erro: 'Já existe uma pasta ' + existente.name + ' oculta aí; ela não entra no Integris' };
      } else {
        if (itens.some(i => i.name.toLowerCase() === nome.toLowerCase())) return { erro: 'Já existe um arquivo chamado ' + nome + ' nesse local' };
        alvo = path.join(raiz, nome);
        if (!disco.dentro(alvo, raiz) || disco.chave(alvo) === disco.chave(raiz)) return { erro: 'Nome de pasta inválido' };
        try { fs.mkdirSync(alvo); } catch (err) { return { erro: 'Não deu para criar a pasta: ' + (err.code === 'EACCES' || err.code === 'EPERM' ? 'sem permissão' : err.code || err.message) }; }
      }
      return { caminho: alvo, criada: !existente };
    }
    const acharVinculo = (vinculoId, perfilId) => {
      const v = config.dados.vinculos.find(x => x.id === vinculoId);
      const u = v && (config.dados.usuarios || []).find(x => x.id === v.usuario);
      const p = u && (u.perfis || []).find(x => x.id === perfilId);
      return { v, p };
    };
    handle('criarPastaPerfil', async (e, vinculoId, perfilId) => {
      const { v, p } = acharVinculo(vinculoId, perfilId);
      if (!v || v.perfil !== '*') return { erro: 'Esse local não é uma pasta de usuário' };
      if (!p) return { erro: 'Perfil não encontrado' };
      const r = await pastaDoPerfilNoLocal(v, p);
      if (r.erro) return r;
      if (!(v.perfis || []).includes(perfilId)) v.perfis = (v.perfis || []).concat(perfilId);
      config.salvar(); vigiar(); // vigiar() já cria a » Triagem e a « Lixeira da pasta nova
      return { ok: true, caminho: r.caminho, criada: r.criada };
    });
    /* Botão "Criar pastas": a pasta do perfil (se ainda não existe) e toda a árvore da Organização Exemplo dentro dela,
       com o nome do perfil e do local. Só cria pastas: nunca move, renomeia nem apaga. */
    handle('criarEstrutura', async (e, vinculoId, perfilId) => {
      const { v, p } = acharVinculo(vinculoId, perfilId);
      if (!v || v.desligado) return { erro: 'Esse local não está ligado' };
      if (!p) return { erro: 'Perfil não encontrado' };
      let abs;
      if (v.perfil === '*') {
        const r = await pastaDoPerfilNoLocal(v, p);
        if (r.erro) return r;
        abs = r.caminho;
        if (!(v.perfis || []).includes(perfilId)) { v.perfis = (v.perfis || []).concat(perfilId); config.salvar(); }
      } else if (v.perfil === perfilId) abs = v.caminho;
      else return { erro: 'Esse local não é deste perfil' };
      if (disco.pastaProibida(abs, os.homedir())) return { erro: 'Esse local não pode receber pastas' };
      if (WIN && await disco.win.dentroDeOculta(abs)) return { erro: 'Essa pasta é oculta e não entra no Integris' };
      const x = Pastas.pastasDosPerfis(config.dados).find(y => y.vinculo === v.id && y.perfil === perfilId);
      const r = Pastas.criarEstrutura(abs, p, x ? x.local : (R.ehPastaDoPerfil(path.basename(abs), p) || ''));
      vigiar();
      return { ok: true, caminho: abs, criadas: r.criadas.length, erros: r.erros };
    });
    handle('salvar', (e, dados) => {
      // a interface manda usuários e o estado de cada local (perfis marcados, desligado, removidos)
      if (dados.usuarios) config.dados.usuarios = dados.usuarios;
      if (dados.vinculos) {
        config.dados.vinculos = config.dados.vinculos.filter(v => dados.vinculos.some(x => x.id === v.id)).map(v => {
          const x = dados.vinculos.find(y => y.id === v.id);
          return Object.assign(v, { usuario: x.usuario, perfil: x.perfil, perfis: x.perfis, desligado: !!x.desligado });
        });
      }
      if (dados.ajustes) { config.dados.ajustes = Object.assign(config.dados.ajustes, dados.ajustes); aplicarAjustes(); }
      config.salvar(); vigiar(); return true;
    });
    handle('revelar', (e, abs) => { abs = normalizar(abs); if (permitido(abs) || config.dados.vinculos.some(v => disco.chave(v.caminho) === disco.chave(abs))) shell.showItemInFolder(abs); });
    handle('abrirCom', (e, abs, appNome) => new Promise((res) => {
      abs = normalizar(abs);
      if (!permitido(abs)) return res(false);
      if (WIN) return abrirNoWindows(abs, appNome).then(res, () => res(false));
      const ap = acharApp(appNome);
      if (appNome && appNome !== 'padrao' && appNome !== 'Padrão do Mac' && !ap) return res(false);
      execFile('open', ap ? ['-a', ap, abs] : [abs], (err) => res(!err));
    }));
    // regra do Integris: nada se apaga; vai para a « Lixeira do perfil, com o caminho de onde saiu
    handle('moverParaLixeira', (e, abs) => { try { return paraLixeira(abs); } catch (x) { return { ok: false, erro: x.code || x.message }; } });
    handle('excluir', async (e, abs) => { abs = normalizar(abs); if (!permitido(abs) || !dentroDeUmLocal(abs)) return false; await shell.trashItem(abs); return true; }); // vai para a Lixeira do macOS / do Windows (recuperável)
    handle('copiar', (e, origem, destinoPasta) => {
      origem = normalizar(origem); destinoPasta = normalizar(destinoPasta);
      if (!permitido(origem)) return { ok: false };
      if (!dentroDeUmLocal(destinoPasta) || destinoPasta.split(path.sep).some(p => R.ehOculto(p) || R.ehArquivado(p))) return { ok: false };
      let destino = path.join(destinoPasta, path.basename(origem));
      if (fs.existsSync(destino)) destino = path.join(destinoPasta, Date.now() + ' ' + path.basename(origem));
      fs.copyFileSync(origem, destino);
      return { ok: true, destino };
    });
    handle('versao', () => app.getVersion());
    handle('conta', () => estadoConta());
    handle('entrar', async (e, email, senha) => {
      try { await integris.entrar(email, senha); } catch (x) { return { erro: x.message }; }
      if (opts.aoEntrar) try { await opts.aoEntrar(email, senha); } catch (x) { console.error('aoEntrar:', x.message); }
      const ok = await sincronizarConta();
      return ok ? { ok: true, conta: estadoConta() } : { erro: integris.erro || 'Não consegui ler os perfis do Integris' };
    });
    handle('sairConta', async () => { await sairConta(); return true; });
    // abre páginas do Integris no navegador (só do life-dev.online): esqueci a senha, criar senha
    handle('abrirIntegris', (e, caminho) => { const c = String(caminho || '/login.html'); if (/^\/[\w\-./?=&#%]*$/.test(c) && !c.startsWith('//')) shell.openExternal(SITE + c); });
    handle('sincronizarConta', () => sincronizarConta().then(() => estadoConta()));
    // Windows: cor dos botões minimizar/maximizar/fechar acompanha o tema da interface
    handle('corBarra', (e, cor) => { const j = janela(); if (WIN && j && /^#[0-9a-f]{6}$|^rgb/i.test(String(cor))) try { j.setTitleBarOverlay({ color: '#00000000', symbolColor: String(cor), height: 44 }); } catch (x) { /* nada */ } });
  }
  async function sairConta() {
    integris.esquecer(); delete config.dados.conta; config.salvar();
    if (opts.aoSair) try { await opts.aoSair(); } catch (e) { console.error('aoSair:', e.message); }
    if (opts.aoMudarConta) opts.aoMudarConta();
  }

  function aplicarAjustes() {
    const a = config.dados.ajustes;
    try { app.setLoginItemSettings(WIN ? { openAtLogin: !!a.abrirComMac, args: ['--oculto'] } : { openAtLogin: !!a.abrirComMac, openAsHidden: true }); } catch (e) { /* nada */ }
    if (a.manterAcordado && acordado == null) acordado = powerSaveBlocker.start('prevent-app-suspension');
    if (!a.manterAcordado && acordado != null) { powerSaveBlocker.stop(acordado); acordado = null; }
  }

  /* Chamar com o app pronto (app.whenReady). */
  function iniciar() {
    if (opts.antesDeIniciar) opts.antesDeIniciar(app.getPath('userData'));
    config = new Config(app.getPath('userData'));
    previas = new Previas(path.join(app.getPath('userData'), 'previas'));
    integris = new Integris({
      pasta: app.getPath('userData'), buscar: (u, o) => net.fetch(u, o),
      cofre: (() => {
        // no teste de fumaça, cada acesso ao cofre (Keychain no Mac, DPAPI no Windows) aparece no registro: no Mac ele pode parar o app esperando a permissão
        const log = (o) => { if (process.env.INTEGRIS_FUMACA) console.error('[cofre ' + new Date().toISOString().slice(11, 19) + '] ' + o); };
        return {
          disponivel: () => { log('disponivel?'); const d = safeStorage.isEncryptionAvailable(); log('disponivel = ' + d); return d; },
          cifrar: (t) => { log('cifrar'); const b = safeStorage.encryptString(t); log('cifrou'); return b; },
          decifrar: (b) => { log('decifrar'); const t = safeStorage.decryptString(b); log('decifrou'); return t; }
        };
      })()
    });
    if (WIN) nomeMaquina = process.env.COMPUTERNAME || os.hostname();
    else disco.sh('scutil', ['--get', 'ComputerName']).then(n => { if (n.trim()) nomeMaquina = n.trim(); });
    registrarIpc();
    aplicarAjustes();
    vigiar();
    sincronizarConta(); // perfis da conta do Integris (se já tiver entrado antes)
  }

  return {
    iniciar, tratarArquivo, montarSnapshot, sincronizarConta, estadoConta, sairConta, vigiar, permitido,
    pastasDosPerfis, garantirPastasEspeciais, paraLixeira, normalizar, pastaDownloads, dentroDeUmLocal,
    get config() { return config; }, get integris() { return integris; }, get nomeMaquina() { return nomeMaquina; }
  };
}

module.exports = { criarDrive, nomeDePasta, SITE };
