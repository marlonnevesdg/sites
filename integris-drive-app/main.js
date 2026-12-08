/* Integris Drive · processo principal (Electron), no Mac e no Windows.
   Janela do app, ícone na barra de menus (Mac) ou na bandeja (Windows), menus, abrir junto com o computador
   e o servidor de arquivos "integris://" que nunca entrega ocultos nem nada fora das pastas escolhidas. */
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, dialog, shell, protocol, net, powerSaveBlocker, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { execFile, spawn } = require('child_process');
const { Config } = require('./motor/config');
const disco = require('./motor/disco');
const { Previas } = require('./motor/previas');
const { montar, ipDaRede } = require('./motor/snapshot');
const { Integris, aplicarConta, SITE } = require('./motor/integris');
const R = require('./ui/js/regras.js');
const WIN = process.platform === 'win32';

protocol.registerSchemesAsPrivileged([{ scheme: 'integris', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } }]);

let janela = null, tray = null, config = null, previas = null, acordado = null, nomeMaquina = os.hostname();
let integris = null; // conta do Integris (mesmo login do life-dev.online)
let vistos = new Set(); // Windows: o que a última leitura mostrou (o servidor só entrega isso)
const vigias = [];
const urlArquivo = (abs) => 'integris://arquivo/?p=' + encodeURIComponent(abs);
const urlPrevia = (abs, s) => 'integris://previa/?p=' + encodeURIComponent(abs) + (s ? '&s=' + s : '');

/* ---------- monta os dados que a interface usa ---------- */
const pastaDownloads = () => { try { return app.getPath('downloads'); } catch (e) { return path.join(os.homedir(), 'Downloads'); } };
const montarSnapshot = async () => {
  const novos = new Set();
  const snap = await montar({ config, nomeMaquina, urlArquivo, urlPrevia, home: os.homedir(), vistos: novos, downloadsDir: pastaDownloads() });
  vistos = novos;
  snap.conta = estadoConta();
  return snap;
};
const listaDeVistos = () => WIN ? vistos : null;
const normalizar = (abs) => WIN && abs ? path.normalize(String(abs)) : abs;
const ipLocal = ipDaRede;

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
    if (tray) tray.setContextMenu(menuBarra());
    if (janela) janela.webContents.send('integris:conta', Object.assign(estadoConta(), { mudou }));
    return true;
  } catch (e) {
    integris.erro = e.message; // sem internet: segue com os perfis guardados da última vez
    if (janela) janela.webContents.send('integris:conta', estadoConta());
    return false;
  }
}

/* ---------- vigia mudanças nas pastas (FSEvents por baixo do fs.watch no macOS) ---------- */
let avisoTimer = null;
function vigiar() {
  vigias.splice(0).forEach(w => { try { w.close(); } catch (e) { /* nada */ } });
  for (const v of config.dados.vinculos) {
    if (!fs.existsSync(v.caminho)) continue;
    try {
      vigias.push(fs.watch(v.caminho, { recursive: true }, (ev, arq) => {
        if (!arq || arq.split(path.sep).some(p => R.ehOculto(p) || R.ehArquivado(p) || R.ehIgnorado(p))) return;
        if (disco.win) disco.win.esquecerOcultos();
        clearTimeout(avisoTimer);
        avisoTimer = setTimeout(() => janela && janela.webContents.send('integris:mudou', path.basename(arq)), 1500);
      }));
    } catch (e) { /* pasta sem permissão */ }
  }
}

/* ---------- servidor integris:// ---------- */
function registrarProtocolo() {
  protocol.handle('integris', async (req) => {
    const u = new URL(req.url);
    const abs = normalizar(u.searchParams.get('p') || '');
    if (!permitido(abs)) return new Response('Bloqueado', { status: 403 });
    if (u.hostname === 'previa') {
      const png = await previas.gerar(abs, Number(u.searchParams.get('s')) || 400);
      if (!png) return new Response('Sem prévia', { status: 404 });
      return net.fetch(pathToFileURL(png).toString());
    }
    return net.fetch(pathToFileURL(abs).toString(), { headers: req.headers });
  });
}

/* ---------- janela, barra de menus e menus ---------- */
function criarJanela(escondida) {
  const barra = WIN
    ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#c9ccd6', height: 44 }, icon: path.join(__dirname, 'assets', 'icone.png') }
    : { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 15 } };
  janela = new BrowserWindow(Object.assign({
    width: 1180, height: 780, minWidth: 820, minHeight: 560, title: 'Integris Drive', backgroundColor: '#171a22', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false }
  }, barra));
  janela.loadFile(path.join(__dirname, 'ui', 'index.html'));
  if (!escondida) janela.once('ready-to-show', () => janela.show());
  janela.on('close', (e) => { if (!app.saindo) { e.preventDefault(); janela.hide(); } }); // fecha a janela, o app continua na barra de menus
}
function mostrar(tela) { if (!janela) criarJanela(); janela.show(); janela.focus(); if (tela) janela.webContents.send('integris:ir', tela); }

function iconeBarra() {
  if (WIN) return nativeImage.createFromPath(path.join(__dirname, 'assets', 'bandeja.png'));
  const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'barraTemplate.png'));
  img.setTemplateImage(true);
  return img;
}
function menuBarra() {
  return Menu.buildFromTemplate([
    { label: 'Integris Drive · ' + nomeMaquina, enabled: false },
    integris && integris.logado ? { label: 'Conta: ' + integris.email, enabled: false } : { label: 'Entrar com a conta do Integris…', click: () => mostrar('entrar') },
    { type: 'separator' },
    { label: 'Abrir o Integris Drive', click: () => mostrar() },
    { label: 'Perfis', click: () => mostrar('perfil') }, { label: 'Locais', click: () => mostrar('locais') }, { label: 'Downloads', click: () => mostrar('downloads') },
    { type: 'separator' },
    { label: 'Escolher pasta…', click: () => mostrar('escolher') },
    { type: 'separator' },
    { label: 'Sair do Integris Drive', click: () => { app.saindo = true; app.quit(); } }
  ]);
}
function menuApp() {
  const ir = (t) => () => mostrar(t);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Integris Drive', submenu: [{ role: 'about', label: 'Sobre o Integris Drive' }, { type: 'separator' }, { label: 'Ajustes…', accelerator: 'CmdOrCtrl+,', click: ir('ajustes') }, { label: 'Conta e usuários…', click: ir('conta') }, { type: 'separator' }].concat(WIN ? [] : [{ role: 'hide', label: 'Ocultar' }, { type: 'separator' }]).concat([{ label: 'Sair', accelerator: 'CmdOrCtrl+Q', click: () => { app.saindo = true; app.quit(); } }]) },
    { label: 'Arquivo', submenu: [{ label: 'Escolher pasta…', accelerator: 'CmdOrCtrl+O', click: ir('escolher') }, { label: 'Downloads', click: ir('downloads') }, { type: 'separator' }, { role: 'close', label: 'Fechar janela' }] },
    { label: 'Editar', submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }] },
    { label: 'Janela', submenu: [['perfil', 'Perfis'], ['locais', 'Locais'], ['downloads', 'Downloads'], ['pedidos', 'Histórico'], ['seguranca', 'Segurança'], ['ajustes', 'Ajustes'], ['conta', 'Conta']].map(([t, l]) => ({ label: l, click: ir(t) })).concat([{ type: 'separator' }, { role: 'reload', label: 'Atualizar', accelerator: 'CmdOrCtrl+R' }, { role: 'minimize', label: 'Minimizar' }, { role: 'togglefullscreen', label: 'Tela cheia' }]) },
    { label: 'Ajuda', submenu: [{ label: 'Regras de segurança', click: ir('seguranca') }, { label: 'Pasta de configuração', click: () => shell.openPath(app.getPath('userData')) }] }
  ]));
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

/* Nome do perfil -> nome de pasta seguro no Windows e no Mac (sem oculta, #Arquivados ou nomes reservados). */
function nomeDePasta(nome) {
  let s = String(nome || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  if (!s || s.length > 120 || R.ehOculto(s) || R.ehArquivado(s) || /^\.+$/.test(s)) return null;
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(s)) return null;
  return s;
}
/* ---------- ações pedidas pela interface ---------- */
function permitido(abs) {
  return disco.caminhoPermitido(normalizar(abs), config.dados.vinculos.map(v => v.caminho).concat([pastaDownloads()]), listaDeVistos());
}
const dentroDeUmLocal = (p) => config.dados.vinculos.some(v => disco.dentro(p, v.caminho));
function registrarIpc() {
  ipcMain.handle('snapshot', () => montarSnapshot().catch((e) => { app.ultimoErro = 'snapshot: ' + (e && e.stack || e); console.error(app.ultimoErro); throw e; }));
  ipcMain.handle('escolherPasta', async () => {
    const r = await dialog.showOpenDialog(janela, { title: 'Escolher pasta para o Integris', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const abs = r.filePaths[0];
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
  ipcMain.handle('adicionarLocal', async (e, v) => {
    const info = await disco.infoVolume(disco.raizDoVolume(v.caminho));
    config.dados.vinculos.push({ id: 'v' + Date.now(), caminho: v.caminho, uuid: info.uuid, usuario: v.usuario, perfil: v.perfil, perfis: v.perfis || [] });
    config.salvar(); vigiar(); return true;
  });
  /* Perfil sem pasta: cria (ou usa, se já existe) a pasta do perfil dentro de uma pasta do usuário já escolhida.
     Só cria pasta: nunca move nem apaga nada. */
  ipcMain.handle('criarPastaPerfil', async (e, vinculoId, perfilId) => {
    const v = config.dados.vinculos.find(x => x.id === vinculoId);
    if (!v || v.perfil !== '*') return { erro: 'Esse local não é uma pasta de usuário' };
    const u = (config.dados.usuarios || []).find(x => x.id === v.usuario);
    const p = u && (u.perfis || []).find(x => x.id === perfilId);
    if (!p) return { erro: 'Perfil não encontrado' };
    const nome = nomeDePasta(p.nome);
    if (!nome) return { erro: 'O nome do perfil não serve como nome de pasta' };
    const raiz = v.caminho;
    if (disco.pastaProibida(raiz, os.homedir())) return { erro: 'Esse local não pode receber pastas' };
    let itens;
    try { itens = fs.readdirSync(raiz, { withFileTypes: true }); } catch (err) { return { erro: 'Não deu para abrir ' + raiz + '. O disco está conectado?' }; }
    const n = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const ocultos = WIN ? await disco.win.ocultos(raiz, 0) : null;
    const existente = itens.find(i => i.isDirectory() && n(i.name) === n(p.nome));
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
    if (!(v.perfis || []).includes(perfilId)) v.perfis = (v.perfis || []).concat(perfilId);
    config.salvar(); vigiar();
    return { ok: true, caminho: alvo, criada: !existente };
  });
  ipcMain.handle('salvar', (e, dados) => {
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
  ipcMain.handle('revelar', (e, abs) => { abs = normalizar(abs); if (permitido(abs) || config.dados.vinculos.some(v => disco.chave(v.caminho) === disco.chave(abs))) shell.showItemInFolder(abs); });
  ipcMain.handle('abrirCom', (e, abs, appNome) => new Promise((res) => {
    abs = normalizar(abs);
    if (!permitido(abs)) return res(false);
    if (WIN) return abrirNoWindows(abs, appNome).then(res, () => res(false));
    const app = acharApp(appNome);
    if (appNome && appNome !== 'padrao' && appNome !== 'Padrão do Mac' && !app) return res(false);
    execFile('open', app ? ['-a', app, abs] : [abs], (err) => res(!err));
  }));
  ipcMain.handle('moverParaLixeira', (e, abs) => {
    // regra do Integris: nada se apaga; vai para a pasta Lixeira no mesmo lugar
    abs = normalizar(abs);
    if (!permitido(abs) || !dentroDeUmLocal(abs)) return { ok: false };
    const lix = path.join(path.dirname(abs), 'Lixeira');
    fs.mkdirSync(lix, { recursive: true });
    let destino = path.join(lix, path.basename(abs));
    if (fs.existsSync(destino)) destino = path.join(lix, Date.now() + ' ' + path.basename(abs));
    fs.renameSync(abs, destino);
    return { ok: true, destino };
  });
  ipcMain.handle('excluir', async (e, abs) => { abs = normalizar(abs); if (!permitido(abs) || !dentroDeUmLocal(abs)) return false; await shell.trashItem(abs); return true; }); // vai para a Lixeira do macOS / do Windows (recuperável)
  ipcMain.handle('copiar', (e, origem, destinoPasta) => {
    origem = normalizar(origem); destinoPasta = normalizar(destinoPasta);
    if (!permitido(origem)) return { ok: false };
    if (!dentroDeUmLocal(destinoPasta) || destinoPasta.split(path.sep).some(p => R.ehOculto(p) || R.ehArquivado(p))) return { ok: false };
    let destino = path.join(destinoPasta, path.basename(origem));
    if (fs.existsSync(destino)) destino = path.join(destinoPasta, Date.now() + ' ' + path.basename(origem));
    fs.copyFileSync(origem, destino);
    return { ok: true, destino };
  });
  ipcMain.handle('versao', () => app.getVersion());
  ipcMain.handle('conta', () => estadoConta());
  ipcMain.handle('entrar', async (e, email, senha) => {
    try { await integris.entrar(email, senha); } catch (x) { return { erro: x.message }; }
    const ok = await sincronizarConta();
    return ok ? { ok: true, conta: estadoConta() } : { erro: integris.erro || 'Não consegui ler os perfis do Integris' };
  });
  ipcMain.handle('sairConta', () => { integris.esquecer(); delete config.dados.conta; config.salvar(); if (tray) tray.setContextMenu(menuBarra()); return true; });
  // abre páginas do Integris no navegador (só do life-dev.online): esqueci a senha, criar senha
  ipcMain.handle('abrirIntegris', (e, caminho) => { const c = String(caminho || '/login.html'); if (/^\/[\w\-./?=&#%]*$/.test(c) && !c.startsWith('//')) shell.openExternal(SITE + c); });
  ipcMain.handle('sincronizarConta', () => sincronizarConta().then(() => estadoConta()));
  // Windows: cor dos botões minimizar/maximizar/fechar acompanha o tema da interface
  ipcMain.handle('corBarra', (e, cor) => { if (WIN && janela && /^#[0-9a-f]{6}$|^rgb/i.test(String(cor))) try { janela.setTitleBarOverlay({ color: '#00000000', symbolColor: String(cor), height: 44 }); } catch (x) { /* nada */ } });
}

function aplicarAjustes() {
  const a = config.dados.ajustes;
  try { app.setLoginItemSettings(WIN ? { openAtLogin: !!a.abrirComMac, args: ['--oculto'] } : { openAtLogin: !!a.abrirComMac, openAsHidden: true }); } catch (e) { /* nada */ }
  if (a.manterAcordado && acordado == null) acordado = powerSaveBlocker.start('prevent-app-suspension');
  if (!a.manterAcordado && acordado != null) { powerSaveBlocker.stop(acordado); acordado = null; }
}

if (process.env.INTEGRIS_DADOS) app.setPath('userData', process.env.INTEGRIS_DADOS); // só para testes
if (WIN) app.setAppUserModelId('online.life-dev.integris.drive');

// um app só: abrir de novo traz a janela que já está aberta
if (!process.env.INTEGRIS_DADOS && !app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => mostrar());

app.whenReady().then(async () => {
  config = new Config(app.getPath('userData'));
  previas = new Previas(path.join(app.getPath('userData'), 'previas'));
  integris = new Integris({
    pasta: app.getPath('userData'), buscar: (u, o) => net.fetch(u, o),
    cofre: { disponivel: () => safeStorage.isEncryptionAvailable(), cifrar: (t) => safeStorage.encryptString(t), decifrar: (b) => safeStorage.decryptString(b) }
  });
  if (WIN) nomeMaquina = process.env.COMPUTERNAME || os.hostname();
  else disco.sh('scutil', ['--get', 'ComputerName']).then(n => { if (n.trim()) nomeMaquina = n.trim(); });
  registrarProtocolo();
  registrarIpc();
  menuApp();
  aplicarAjustes();
  tray = new Tray(iconeBarra());
  tray.setToolTip('Integris Drive');
  tray.setContextMenu(menuBarra());
  if (WIN) tray.on('click', () => mostrar()); // no Windows, clique no ícone da bandeja abre a janela
  // abriu junto com o computador: fica só na barra de menus / bandeja
  criarJanela(WIN ? process.argv.includes('--oculto') : app.getLoginItemSettings().wasOpenedAsHidden);
  vigiar();
  sincronizarConta(); // perfis da conta do Integris (se já tiver entrado antes)
  if (process.env.INTEGRIS_FUMACA) require('./motor/fumaca').rodar({ app, janela, permitido, montarSnapshot, config });
});
app.on('activate', () => mostrar());
app.on('before-quit', () => { app.saindo = true; });
app.on('window-all-closed', (e) => { /* continua rodando na barra de menus */ });
