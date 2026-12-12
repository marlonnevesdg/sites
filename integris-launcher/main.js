/* Integris Launcher · processo principal (Electron), no Mac e no Windows (09/12/2026).
   - um login só: a conta do Integris entra aqui e vale para o Drive e para todos os apps
   - os apps do life-dev ficam instalados no computador (motor/pacotes.js) e abrem em janelas próprias,
     no endereço integris://apps/... (motor/servidor.js), numa sessão separada que não enxerga o Drive
   - a ponte IntegrisNativo (motor/ponte.js) deixa os apps usarem as pastas dos perfis, com as regras do Drive
   - o Integris Drive vem junto: o mesmo núcleo e a mesma interface do integris-drive-app (copiados em drive/) */
const { app, BrowserWindow, Tray, Menu, nativeImage, shell, protocol, ipcMain, net, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, execFile } = require('child_process');
const os = require('os');

// teste de fumaça no Mac: o open (que abre o .app do app) não passa o ambiente do teste; o teste manda pelos argumentos
for (const [arg, nome] of [['--integris-dados=', 'INTEGRIS_DADOS'], ['--integris-site=', 'INTEGRIS_SITE'], ['--integris-supabase=', 'INTEGRIS_SUPABASE'], ['--integris-fumaca-app=', 'INTEGRIS_FUMACA_APP']]) {
  const a = process.argv.find(x => x.startsWith(arg));
  if (a && !process.env[nome]) process.env[nome] = a.slice(arg.length);
}
if (process.env.INTEGRIS_FUMACA_APP) {
  try { fs.mkdirSync(process.env.INTEGRIS_FUMACA_APP, { recursive: true }); fs.writeFileSync(path.join(process.env.INTEGRIS_FUMACA_APP, 'inicio-' + process.pid + '.json'), JSON.stringify({ argv: process.argv, app: process.env.INTEGRIS_APP || null, dados: process.env.INTEGRIS_DADOS || null, exe: process.execPath })); } catch (e) { /* nada */ }
}

protocol.registerSchemesAsPrivileged([{ scheme: 'integris', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } }]);
if (process.env.INTEGRIS_DADOS) app.setPath('userData', process.env.INTEGRIS_DADOS); // só para testes
const DADOS = app.getPath('userData');

/* Modo app: cada app instalado roda no próprio processo (aplicativo próprio no Mac e no Windows, como no Creative Cloud).
   O bundle do app no Mac traz INTEGRIS_APP; o atalho do Windows e o Launcher passam --app=<id>. */
const argumento = (nome) => { const a = process.argv.find(x => x.startsWith('--' + nome + '=')); return a ? a.slice(nome.length + 3) : ''; };
const ID_APP = process.env.INTEGRIS_APP || argumento('app');
if (ID_APP && /^[a-z0-9_]{1,40}$/.test(ID_APP)) {
  require('./motor/app-sozinho').rodar({ id: ID_APP, dados: DADOS, site: (process.env.INTEGRIS_SITE || 'https://life-dev.online').replace(/\/+$/, ''), urlInicial: argumento('url') });
  return; // o resto deste arquivo é do Launcher
}
const { criarDrive } = require('./drive/motor/drive');
const disco = require('./drive/motor/disco');
const R = require('./drive/ui/js/regras.js');
const { Pacotes } = require('./motor/pacotes');
const { criarPonte } = require('./motor/ponte');
const { servirIcone } = require('./motor/servidor');
const { criarSessaoApps } = require('./motor/sessao-apps');
const { criarServidorCanal } = require('./motor/canal');
const { criarCofre } = require('./drive/motor/cofre');
const { criarAtalhos } = require('./motor/atalhos');

const WIN = process.platform === 'win32';
const SITE = (process.env.INTEGRIS_SITE || 'https://life-dev.online').replace(/\/+$/, '');
const ATUALIZAR_A_CADA = 30 * 60 * 1000; // confere versões novas dos apps a cada 30 minutos
const buscar = (u, o) => net.fetch(u, o);

if (WIN) app.setAppUserModelId('online.life-dev.integris.launcher');
if (!process.env.INTEGRIS_DADOS && !app.requestSingleInstanceLock()) app.exit(0);

let janela = null, janelaDrive = null, tray = null, pacotes = null, ponte = null;
let ultimoErro = null, infoLauncher = null, atualizando = null, canal = null, sessaoApps = null;
const processosApps = new Set();    // processos de app que este Launcher ligou (no teste, saem junto)
const vivo = (w) => w && !w.isDestroyed();
const enviar = (canal, ...args) => { if (vivo(janela)) janela.webContents.send(canal, ...args); };

const drive = criarDrive({
  app,
  janela: () => janelaDrive,
  // os canais do Drive (conta, pastas, entrar) só atendem a janela do Launcher e a do Drive; nunca um app
  remetenteOk: (wc) => (vivo(janela) && wc === janela.webContents) || (vivo(janelaDrive) && wc === janelaDrive.webContents),
  aoMudarConta: () => { atualizarMenus(); enviar('launcher:conta', drive.estadoConta()); },
  aoEntrar: async (email, senha) => { await sessaoApps.abrir(email, senha); setTimeout(atualizarApps, 300); },
  aoSair: async () => { if (canal) canal.enviarA(() => true, 'sair'); sessaoApps.fechar(); },
  antesDeIniciar: importarDriveSozinho
});

/* Quem já usava o Integris Drive sozinho: o Launcher começa com as mesmas pastas escolhidas (só a configuração). */
function importarDriveSozinho(pasta) {
  if (process.env.INTEGRIS_DADOS) return;
  const novo = path.join(pasta, 'config.json');
  const antigo = path.join(app.getPath('appData'), 'Integris Drive', 'config.json');
  try { if (!fs.existsSync(novo) && fs.existsSync(antigo)) { fs.mkdirSync(pasta, { recursive: true }); fs.copyFileSync(antigo, novo); } } catch (e) { /* começa do zero */ }
}
/* No Windows os apps ficam em AppData\Local (não vão junto com o perfil móvel); no Mac, na pasta do app. */
function pastaApps() {
  if (!process.env.INTEGRIS_DADOS && WIN && process.env.LOCALAPPDATA) return path.join(process.env.LOCALAPPDATA, 'Integris Launcher', 'apps');
  return path.join(app.getPath('userData'), 'apps');
}

/* ---------- janelas ---------- */
const barraDaJanela = (y) => WIN
  ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#c9ccd6', height: 44 }, icon: path.join(__dirname, 'assets', 'icone.png') }
  : { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y } };

/* Nenhuma janela navega para fora: link da internet abre no navegador. Os apps só andam dentro de integris://apps. */
function protegerNavegacao(wc, ehApp) {
  const externo = (url) => { if (/^(https?:|mailto:|tel:)/i.test(url)) shell.openExternal(url); };
  wc.setWindowOpenHandler(({ url }) => {
    externo(url);
    return { action: 'deny' };
  });
  const segurar = (e, url) => { if (ehApp && url.startsWith('integris://apps/')) return; e.preventDefault(); externo(url); };
  wc.on('will-navigate', segurar);
  wc.on('will-redirect', segurar);
}

function criarJanela(escondida) {
  janela = new BrowserWindow(Object.assign({
    width: 1120, height: 780, minWidth: 720, minHeight: 520, title: 'Integris', backgroundColor: '#11131a', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload-launcher.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  }, barraDaJanela(20)));
  janela.loadFile(path.join(__dirname, 'ui', 'index.html'));
  protegerNavegacao(janela.webContents, false);
  if (!escondida) janela.once('ready-to-show', () => janela.show());
  janela.on('close', (e) => { if (!app.saindo) { e.preventDefault(); janela.hide(); } }); // continua na barra de menus / bandeja
}
function mostrar() { if (!vivo(janela)) criarJanela(); janela.show(); janela.focus(); }

function mostrarDrive(tela) {
  if (!vivo(janelaDrive)) {
    janelaDrive = new BrowserWindow(Object.assign({
      width: 1180, height: 780, minWidth: 820, minHeight: 560, title: 'Integris Drive', backgroundColor: '#171a22', show: false,
      webPreferences: { preload: path.join(__dirname, 'drive', 'preload.js'), contextIsolation: true, sandbox: false }
    }, barraDaJanela(15)));
    janelaDrive.loadFile(path.join(__dirname, 'drive', 'ui', 'index.html'));
    protegerNavegacao(janelaDrive.webContents, false);
    janelaDrive.once('ready-to-show', () => { janelaDrive.show(); if (tela) janelaDrive.webContents.send('integris:ir', tela); });
    return janelaDrive;
  }
  janelaDrive.show(); janelaDrive.focus();
  if (tela) janelaDrive.webContents.send('integris:ir', tela);
  return janelaDrive;
}

/* ---------- apps: cada um no próprio processo ---------- */
const doCatalogo = (id) => ((pacotes.ultimo && pacotes.ultimo.apps) || []).find(a => a.id === id);
function infoApp(id) {
  const inst = pacotes.instalado(id), cat = doCatalogo(id);
  if (!inst && !cat) return null;
  return {
    id, nome: (cat && cat.nome) || (inst && inst.nome) || id, entrada: (inst && inst.entrada) || (cat && cat.entrada),
    tipo: (cat && cat.tipo) || '', instalado: !!inst, siteDir: pacotes.siteDir, logado: !!(drive.integris && drive.integris.logado)
  };
}
const appsInstalados = () => pacotes.situacao().apps.filter(a => a.instalado).map(a => ({ id: a.id, entrada: a.entrada }));
const clientesDoApp = (id) => canal ? [...canal.clientes].filter(c => c.id === id) : [];
/* liga o processo do app (ou, se já está aberto, pede para aparecer) */
function abrirApp(id, url) {
  if (!drive.integris || !drive.integris.logado) { mostrar(); return { erro: 'Entre com a conta do Integris' }; }
  const info = infoApp(id);
  if (!info || !info.entrada) return { erro: 'App não encontrado' };
  if (info.tipo === 'espelho' && /^https?:/i.test(info.entrada) && !enderecoDoIntegris(info.entrada)) return { erro: 'Endereço fora do Integris' };
  if (!info.instalado && info.tipo !== 'espelho') return { erro: 'Instale o app primeiro' };
  if (url && !String(url).startsWith('integris://apps/')) url = '';
  if (clientesDoApp(id).length) { canal.enviarA(c => c.id === id, url ? 'navegar' : 'mostrar', url ? { url } : {}); return { ok: true }; }
  ligarApp(id, url);
  return { ok: true };
}
function enderecoDoIntegris(url) { return require('./motor/app-sozinho').enderecoDoIntegris(url, SITE); }
/* liga o processo do app; arquivos: os do computador que ele deve abrir (como o "Abrir com" do sistema faz) */
function ligarApp(id, url, arquivos) {
  const extra = url ? ['--url=' + url] : [];
  arquivos = (arquivos || []).filter(a => typeof a === 'string' && path.isAbsolute(a));
  const atalho = atalhos && atalhos.onde(id);
  if (process.platform === 'darwin' && atalho && atalho.endsWith('.app')) {
    const amb = process.env.INTEGRIS_FUMACA ? ['INTEGRIS_DADOS', 'INTEGRIS_SITE', 'INTEGRIS_SUPABASE', 'INTEGRIS_FUMACA_APP'].filter(k => process.env[k]).flatMap(k => ['--env', k + '=' + process.env[k]]) : [];
    if (process.env.INTEGRIS_FUMACA) extra.push(...[['--integris-dados=', 'INTEGRIS_DADOS'], ['--integris-site=', 'INTEGRIS_SITE'], ['--integris-supabase=', 'INTEGRIS_SUPABASE'], ['--integris-fumaca-app=', 'INTEGRIS_FUMACA_APP']].filter(([, k]) => process.env[k]).map(([a, k]) => a + process.env[k]));
    if (process.env.INTEGRIS_FUMACA) {
      // teste: a saída do app e o resultado do open vão para o relatório (o open não liga o app a este terminal)
      const saida = process.env.INTEGRIS_FUMACA_APP ? path.join(process.env.INTEGRIS_FUMACA_APP, id + '-saida.log') : null;
      if (saida) { fs.mkdirSync(path.dirname(saida), { recursive: true }); amb.push('--stdout', saida, '--stderr', saida); }
      const o = spawn('open', amb.concat(['-a', atalho], arquivos, ['--args'], extra), { stdio: ['ignore', 'pipe', 'pipe'] });
      let txt = ''; o.stdout.on('data', d => { txt += d; }); o.stderr.on('data', d => { txt += d; });
      o.on('exit', (c) => {
        console.error('[launcher] open -a ' + atalho + ' -> ' + c + (txt ? ': ' + txt.trim() : ''));
        // teste: o app subiu? (processos com o caminho do atalho)
        setTimeout(() => execFile('ps', ['-axo', 'pid,ppid,command'], (e, out) => console.error('[launcher] processos do atalho: ' + String(out || '').split('\n').filter(l => l.includes(path.basename(atalho))).map(l => l.slice(0, 250)).join(' || '))), 6000);
      });
      return;
    }
    spawn('open', amb.concat(['-a', atalho], arquivos, ['--args'], extra), { detached: true, stdio: 'ignore' }).unref();
    return;
  }
  const args = (app.isPackaged ? [] : [app.getAppPath()]).concat(process.argv.filter(a => a === '--no-sandbox'), ['--app=' + id], extra, arquivos);
  const filho = spawn(process.execPath, args, { detached: !process.env.INTEGRIS_FUMACA, stdio: process.env.INTEGRIS_FUMACA ? 'inherit' : 'ignore', env: Object.assign({}, process.env, { INTEGRIS_APP: id }) });
  processosApps.add(filho); filho.on('exit', () => processosApps.delete(filho));
  if (!process.env.INTEGRIS_FUMACA) filho.unref();
}
let atalhos = null; // motor/atalhos.js (aplicativos no Launchpad / Menu Iniciar)
const enderecosAbertos = []; // teste: o que o Launcher mandaria o sistema abrir (Aplicativos padrão do Windows)
/* ícone do app para o atalho: o PNG do catálogo (da cópia instalada); sem ele, o do Launcher */
function iconePng(a) {
  const cat = doCatalogo(a.id) || {};
  const tam = WIN ? 256 : 512;
  for (const p of [cat.icone && path.join(pacotes.siteDir, ...String(cat.icone).split('/').filter(x => x && x !== '..')), path.join(__dirname, 'assets', 'icone.png')]) {
    if (!p || !/\.(png|jpe?g|webp)$/i.test(p) || !fs.existsSync(p)) continue;
    const img = nativeImage.createFromPath(p);
    if (!img.isEmpty()) return img.resize({ width: tam, height: tam, quality: 'best' }).toPNG();
  }
  return null;
}
/* os atalhos acompanham o que está instalado (instalar, desinstalar, atualizar, versão nova do Launcher) */
let sincronizando = null;
function sincronizarAtalhos() {
  if (!atalhos || !pacotes) return Promise.resolve();
  const apps = pacotes.situacao().apps.filter(a => a.instalado && a.tipo !== 'espelho').map(a => ({ id: a.id, nome: (doCatalogo(a.id) || a).nome || a.id, abre: (doCatalogo(a.id) || a).abre || [] }));
  const vez = (sincronizando || Promise.resolve()).then(() => atalhos.refazerTodos(apps)).catch((e) => { ultimoErro = 'Atalhos dos apps: ' + e.message; });
  sincronizando = vez;
  return vez;
}

/* Arquivo que o computador mandou um app abrir (duplo clique, "Abrir com").
   Dentro da pasta de um perfil: vira perfil + caminho, como qualquer arquivo do perfil (o app pode gravar).
   Fora: o app ganha acesso só àquele arquivo, só para ler, por um endereço com uma chave (até o Launcher fechar).
   Oculto e #Arquivados nunca: em nenhum dos dois casos. */
const avulsos = new Map(); // chave -> { abs, app }
async function descreverArquivo(caminho, appId) {
  if (typeof caminho !== 'string' || !path.isAbsolute(caminho)) throw new Error('Caminho inválido');
  let abs;
  try { abs = fs.realpathSync.native(caminho); } catch (e) { throw new Error('Arquivo não encontrado'); }
  if (!fs.statSync(abs).isFile()) throw new Error('Não é um arquivo');
  if (abs.split(/[\\/]+/).some(n => n && (R.ehOculto(n) || R.ehArquivado(n)))) throw new Error('Esse arquivo não entra no Integris');
  const nome = path.basename(abs);
  const base = 'integris://apps/_integris/arquivo/' + encodeURIComponent(nome);
  const doPerfil = await ponte.arquivoDoComputador(abs);
  if (doPerfil) return Object.assign({ nome }, doPerfil, { url: base + '?perfil=' + encodeURIComponent(doPerfil.perfil) + '&c=' + encodeURIComponent(doPerfil.caminho) + '&l=' + encodeURIComponent(doPerfil.local) });
  const chave = require('crypto').randomBytes(16).toString('hex');
  avulsos.set(chave, { abs, app: appId });
  if (avulsos.size > 500) avulsos.delete(avulsos.keys().next().value);
  return { nome, avulso: true, soLeitura: true, url: base + '?avulso=' + chave };
}

/* o canal: o que os processos dos apps podem pedir ao Launcher */
async function tratarCanal(tipo, d, cliente) {
  d = d || {};
  if (tipo === 'ola') { cliente.id = String(d.id || ''); return true; }
  if (tipo === 'app') return infoApp(String(d.id || ''));
  if (tipo === 'apps') return appsInstalados();
  if (tipo === 'mostrar') { mostrar(); return true; }
  if (!cliente.id) throw new Error('Diga quem é primeiro');
  if (tipo === 'sessao') return (drive.integris && drive.integris.logado) ? sessaoApps.obter() : null;
  if (tipo === 'renovar') return sessaoApps.renovar(String(d.rt || ''));
  if (tipo === 'ponte') {
    if (!pacotes.instalado(cliente.id)) return { erro: 'Só os apps instalados usam a ponte' };
    if (d.acao === 'versao') return { valor: app.getVersion() };
    return ponte.chamar(String(d.acao), Array.isArray(d.args) ? d.args : []);
  }
  if (tipo === 'caminho') {
    if (!pacotes.instalado(cliente.id)) throw new Error('Só os apps instalados usam a ponte');
    if (d.avulso) {
      const a = avulsos.get(String(d.avulso));
      if (!a || a.app !== cliente.id || !fs.existsSync(a.abs)) throw new Error('Não encontrado');
      return a.abs;
    }
    return ponte.caminhoDoArquivo(d.perfil, d.c, d.l);
  }
  if (tipo === 'arquivo') {
    if (!pacotes.instalado(cliente.id)) throw new Error('Instale o app primeiro');
    return descreverArquivo(d.caminho, cliente.id);
  }
  if (tipo === 'abrirApp') { const r = abrirApp(String(d.id || ''), d.url); if (r.erro) throw new Error(r.erro); return true; }
  throw new Error('Pedido desconhecido');
}
const avisarApps = () => { if (canal) canal.enviarA(() => true, 'apps', appsInstalados()); };

/* ---------- apps: catálogo, instalar, atualizar ---------- */
const comparar = (a, b) => { const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
function situacao() {
  const s = pacotes ? pacotes.situacao() : { apps: [], grupos: {} };
  const l = s.launcher || infoLauncher;
  return Object.assign(s, {
    erro: ultimoErro, atualizando: !!atualizando, avisoAtalhos: atalhos ? atalhos.problema() : null,
    novaVersao: l && l.versao && comparar(l.versao, app.getVersion()) > 0 ? l.versao : null
  });
}
async function atualizarApps() {
  if (!drive.integris || !drive.integris.logado || !pacotes) return [];
  if (atualizando) return atualizando;
  enviar('launcher:situacao', Object.assign(situacao(), { atualizando: true }));
  atualizando = pacotes.atualizarTudo()
    .then((ids) => { ultimoErro = null; return ids; })
    .catch((e) => { ultimoErro = e.message; return []; })
    .finally(() => { atualizando = null; atualizarMenus(); sincronizarAtalhos(); enviar('launcher:situacao', situacao()); });
  return atualizando;
}
async function conferirLauncher() {
  try { const r = await buscar(SITE + '/integris-apps/api.php?a=launcher', { cache: 'no-store' }); if (r.ok) infoLauncher = await r.json(); } catch (e) { /* sem internet */ }
}

function registrarIpc() {
  const doLauncher = (canal, fn) => ipcMain.handle(canal, async (e, ...args) => {
    if (!vivo(janela) || e.sender !== janela.webContents) throw new Error('Canal do Integris Launcher');
    try { return await fn(...args); } catch (x) { return { erro: x.message }; }
  });
  doLauncher('launcher:estado', () => ({ conta: drive.estadoConta(), versao: app.getVersion(), versaoDrive: (() => { try { return require('./drive/package.json').version; } catch (e) { return ''; } })(), windows: WIN, site: SITE, situacao: situacao() }));
  doLauncher('launcher:catalogo', async () => { await pacotes.catalogo(); ultimoErro = null; return situacao(); });
  doLauncher('launcher:instalar', async (id) => { await pacotes.instalar(String(id)); atualizarMenus(); avisarApps(); await sincronizarAtalhos(); return situacao(); });
  doLauncher('launcher:instalarTodos', async () => {
    const c = pacotes.ultimo || await pacotes.catalogo();
    for (const a of c.apps) if (!pacotes.instalado(a.id) && a.tipo !== 'espelho') await pacotes.instalar(a.id, c);
    atualizarMenus(); avisarApps(); await sincronizarAtalhos(); return situacao();
  });
  doLauncher('launcher:desinstalar', async (id) => {
    if (canal) canal.enviarA(c => c.id === String(id), 'sair'); // o app aberto fecha
    await pacotes.desinstalar(String(id)); atualizarMenus(); avisarApps(); await sincronizarAtalhos(); return situacao();
  });
  doLauncher('launcher:atualizar', async () => { await atualizarApps(); return situacao(); });
  doLauncher('launcher:abrir', (id) => abrirApp(String(id)));
  doLauncher('launcher:tornarPadrao', (id) => atalhos ? atalhos.tornarPadrao(String(id)) : { erro: 'Indisponível' });
  doLauncher('launcher:abrirDrive', (tela) => { mostrarDrive(typeof tela === 'string' ? tela : undefined); return true; });
  doLauncher('launcher:baixarNovaVersao', () => { shell.openExternal(SITE + '/baixar/'); return true; });
}

/* ---------- barra de menus / bandeja e menus ---------- */
function iconeBarra() {
  if (WIN) return nativeImage.createFromPath(path.join(__dirname, 'assets', 'bandeja.png'));
  const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'barraTemplate.png'));
  img.setTemplateImage(true);
  return img;
}
function menuBarra() {
  const logado = drive.integris && drive.integris.logado;
  const instalados = pacotes ? pacotes.situacao().apps.filter(a => a.instalado) : [];
  return Menu.buildFromTemplate([
    { label: 'Integris Launcher · ' + drive.nomeMaquina, enabled: false },
    logado ? { label: 'Conta: ' + drive.integris.email, enabled: false } : { label: 'Entrar com a conta do Integris…', click: () => mostrar() },
    { type: 'separator' },
    { label: 'Abrir o Integris', click: () => mostrar() },
    { label: 'Integris Drive', click: () => mostrarDrive() }
  ].concat(logado && instalados.length ? [{ type: 'separator' }].concat(instalados.map(a => ({ label: a.nome || a.id, click: () => abrirApp(a.id) }))) : [])
    .concat([{ type: 'separator' }, { label: 'Sair do Integris Launcher', click: sair }]));
}
function menuApp() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Integris Launcher', submenu: [{ role: 'about', label: 'Sobre o Integris Launcher' }, { type: 'separator' },
      { label: 'Integris Drive', click: () => mostrarDrive() }, { label: 'Ajustes do Drive…', accelerator: 'CmdOrCtrl+,', click: () => mostrarDrive('ajustes') }, { type: 'separator' }]
      .concat(WIN ? [] : [{ role: 'hide', label: 'Ocultar' }, { role: 'hideOthers', label: 'Ocultar os outros' }, { type: 'separator' }])
      .concat([{ label: 'Sair', accelerator: 'CmdOrCtrl+Q', click: sair }]) },
    { label: 'Editar', submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }] },
    { label: 'Ver', submenu: [{ role: 'reload', label: 'Atualizar' }, { role: 'forceReload', label: 'Atualizar sem cache' }, { type: 'separator' }, { role: 'resetZoom', label: 'Tamanho normal' }, { role: 'zoomIn', label: 'Aumentar' }, { role: 'zoomOut', label: 'Diminuir' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Tela cheia' }, { role: 'toggleDevTools', label: 'Ferramentas do desenvolvedor' }] },
    { label: 'Janela', submenu: [{ label: 'Apps do Integris', accelerator: 'CmdOrCtrl+Shift+A', click: () => mostrar() }, { label: 'Integris Drive', click: () => mostrarDrive() }, { type: 'separator' }, { role: 'minimize', label: 'Minimizar' }, { role: 'close', label: 'Fechar janela' }] },
    { label: 'Ajuda', submenu: [{ label: 'Abrir o Integris no navegador', click: () => shell.openExternal(SITE + '/') }, { label: 'Pasta de configuração', click: () => shell.openPath(app.getPath('userData')) }] }
  ]));
}
function atualizarMenus() { if (tray) tray.setContextMenu(menuBarra()); }
function sair() { app.saindo = true; app.quit(); }

app.on('second-instance', () => mostrar());

app.whenReady().then(() => {
  sessaoApps = criarSessaoApps({ pasta: DADOS, cofre: criarCofre({ plataforma: process.platform, safeStorage }), buscar });
  drive.iniciar();
  pacotes = new Pacotes({ pasta: pastaApps(), site: SITE, api: (c) => drive.integris.api(c), buscar });
  pacotes.aoProgresso((p) => enviar('launcher:progresso', p));
  ponte = criarPonte({ drive, disco, R, shell, net });
  // cada app instalado vira um aplicativo do computador (INTEGRIS_ATALHOS_TESTE: os testes não mexem no computador de verdade)
  const pastaTeste = process.env.INTEGRIS_ATALHOS_TESTE;
  atalhos = criarAtalhos({
    plataforma: process.platform, empacotado: app.isPackaged, execPath: process.execPath, args: app.isPackaged ? [] : [app.getAppPath()], dados: DADOS, versao: app.getVersion(), iconePng,
    sh: (cmd, args) => new Promise((ok, falha) => execFile(cmd, args, { timeout: 120000, env: pastaTeste ? Object.assign({}, process.env, { HOME: pastaTeste, XDG_CONFIG_HOME: path.join(pastaTeste, '.config'), XDG_DATA_HOME: path.join(pastaTeste, '.local', 'share') }) : process.env }, (e, out) => e ? falha(e) : ok(String(out || '')))),
    escreverAtalho: (p, op, o) => shell.writeShortcutLink(p, op, o),
    abrirEndereco: (u) => { if (pastaTeste) { enderecosAbertos.push(u); return; } return shell.openExternal(u); },
    // o .app que o macOS protege (já abriu) não deixa apagar o que tem dentro: vai inteiro para a Lixeira do Mac
    paraLixeira: (p) => { if (pastaTeste) console.error('[launcher] atalho para a Lixeira: ' + p); return shell.trashItem(p); },
    home: pastaTeste || os.homedir(), appData: pastaTeste || process.env.APPDATA, pastaApps: pastaTeste ? path.join(pastaTeste, 'Applications', 'Integris') : undefined,
    ajudantePadrao: app.isPackaged ? path.join(process.resourcesPath, 'integris-padrao') : path.join(__dirname, 'build', 'mac', 'integris-padrao')
  });
  setTimeout(sincronizarAtalhos, 1500);

  // janela do Launcher e do Drive: arquivos e prévias do Drive, e os ícones do catálogo
  protocol.handle('integris', (req) => {
    const h = new URL(req.url).hostname;
    if (h === 'arquivo' || h === 'previa') return drive.tratarArquivo(req);
    if (h === 'icone') return servirIcone(req, pacotes.siteDir, SITE, buscar);
    return new Response('Não encontrado', { status: 404 });
  });
  // o canal com os apps e o endereço do Launcher (para um app ligar o Launcher escondido)
  criarServidorCanal({ pasta: DADOS, tratar: tratarCanal }).then((c) => { canal = c; }).catch((e) => { ultimoErro = 'Canal dos apps: ' + e.message; });
  try {
    const bundle = process.platform === 'darwin' && app.isPackaged ? process.execPath.replace(/\/Contents\/MacOS\/[^/]+$/, '') : null;
    fs.writeFileSync(path.join(DADOS, 'launcher.json'), JSON.stringify({ exe: process.execPath, args: app.isPackaged ? [] : [app.getAppPath()], bundle, versao: app.getVersion() }));
  } catch (e) { /* nada */ }

  registrarIpc();
  menuApp();
  tray = new Tray(iconeBarra());
  tray.setToolTip('Integris Launcher');
  tray.setContextMenu(menuBarra());
  if (WIN) tray.on('click', () => mostrar());
  criarJanela(process.argv.includes('--oculto') || (!WIN && app.getLoginItemSettings().wasOpenedAsHidden));

  conferirLauncher();
  setTimeout(atualizarApps, 4000);           // ao abrir: confere se algum app mudou
  setInterval(atualizarApps, ATUALIZAR_A_CADA);
  setInterval(conferirLauncher, 6 * 60 * 60 * 1000);

  if (process.env.INTEGRIS_FUMACA) require('./motor/fumaca').rodar({ app, drive, pacotes, ponte, abrirApp, janela: () => janela, clientesDoApp, canal: () => canal, atalhos: () => atalhos, sincronizarAtalhos, ligarApp, enderecosAbertos, sessaoApps, situacao, mostrarDrive });
});
app.on('activate', () => mostrar());
app.on('before-quit', () => { app.saindo = true; if (process.env.INTEGRIS_FUMACA) for (const p of processosApps) { try { p.kill(); } catch (e) { /* já saiu */ } } });
app.on('window-all-closed', () => { /* continua na barra de menus / bandeja */ });
