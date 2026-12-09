/* Integris Drive · processo principal (Electron), no Mac e no Windows.
   Janela do app, ícone na barra de menus (Mac) ou na bandeja (Windows), menus e abrir junto com o computador.
   O que o Drive faz no computador (conta, locais, servidor de arquivos integris://, Triagem e Lixeira) fica em
   motor/drive.js, o mesmo núcleo que o Integris Launcher usa. */
const { app, BrowserWindow, Tray, Menu, nativeImage, shell, protocol } = require('electron');
const path = require('path');
const { criarDrive } = require('./motor/drive');
const WIN = process.platform === 'win32';

protocol.registerSchemesAsPrivileged([{ scheme: 'integris', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } }]);

let janela = null, tray = null;
const drive = criarDrive({ app, janela: () => janela, aoMudarConta: () => { if (tray) tray.setContextMenu(menuBarra()); } });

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
    { label: 'Integris Drive · ' + drive.nomeMaquina, enabled: false },
    drive.integris && drive.integris.logado ? { label: 'Conta: ' + drive.integris.email, enabled: false } : { label: 'Entrar com a conta do Integris…', click: () => mostrar('entrar') },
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

if (process.env.INTEGRIS_DADOS) app.setPath('userData', process.env.INTEGRIS_DADOS); // só para testes
if (WIN) app.setAppUserModelId('online.life-dev.integris.drive');

// um app só: abrir de novo traz a janela que já está aberta
if (!process.env.INTEGRIS_DADOS && !app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => mostrar());

app.whenReady().then(async () => {
  protocol.handle('integris', (req) => drive.tratarArquivo(req));
  drive.iniciar();
  menuApp();
  tray = new Tray(iconeBarra());
  tray.setToolTip('Integris Drive');
  tray.setContextMenu(menuBarra());
  if (WIN) tray.on('click', () => mostrar()); // no Windows, clique no ícone da bandeja abre a janela
  // abriu junto com o computador: fica só na barra de menus / bandeja
  criarJanela(WIN ? process.argv.includes('--oculto') : app.getLoginItemSettings().wasOpenedAsHidden);
  if (process.env.INTEGRIS_FUMACA) require('./motor/fumaca').rodar({ app, janela, permitido: drive.permitido, montarSnapshot: drive.montarSnapshot, config: drive.config, drive });
});
app.on('activate', () => mostrar());
app.on('before-quit', () => { app.saindo = true; });
app.on('window-all-closed', (e) => { /* continua rodando na barra de menus */ });
