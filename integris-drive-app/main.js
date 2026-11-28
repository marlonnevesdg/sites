/* Integris Drive · processo principal (Electron).
   Janela do app, ícone na barra de menus, menus do macOS, abrir junto com o Mac
   e o servidor de arquivos "integris://" que nunca entrega ocultos nem nada fora das pastas escolhidas. */
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, dialog, shell, protocol, net, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { execFile } = require('child_process');
const { Config } = require('./motor/config');
const disco = require('./motor/disco');
const { Previas } = require('./motor/previas');
const { montar, ipDaRede } = require('./motor/snapshot');
const R = require('./ui/js/regras.js');

protocol.registerSchemesAsPrivileged([{ scheme: 'integris', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } }]);

let janela = null, tray = null, config = null, previas = null, acordado = null, nomeMaquina = os.hostname();
const vigias = [];
const urlArquivo = (abs) => 'integris://arquivo/?p=' + encodeURIComponent(abs);
const urlPrevia = (abs, s) => 'integris://previa/?p=' + encodeURIComponent(abs) + (s ? '&s=' + s : '');

/* ---------- monta os dados que a interface usa ---------- */
const montarSnapshot = () => montar({ config, nomeMaquina, urlArquivo, urlPrevia, home: os.homedir() });
const ipLocal = ipDaRede;

/* ---------- vigia mudanças nas pastas (FSEvents por baixo do fs.watch no macOS) ---------- */
let avisoTimer = null;
function vigiar() {
  vigias.splice(0).forEach(w => { try { w.close(); } catch (e) { /* nada */ } });
  for (const v of config.dados.vinculos) {
    if (!fs.existsSync(v.caminho)) continue;
    try {
      vigias.push(fs.watch(v.caminho, { recursive: true }, (ev, arq) => {
        if (!arq || arq.split(path.sep).some(p => R.ehOculto(p) || R.ehArquivado(p) || R.ehIgnorado(p))) return;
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
    const abs = u.searchParams.get('p') || '';
    const locais = config.dados.vinculos.map(v => v.caminho).concat([path.join(os.homedir(), 'Downloads')]);
    if (!disco.caminhoPermitido(abs, locais)) return new Response('Bloqueado', { status: 403 });
    if (u.hostname === 'previa') {
      const png = await previas.gerar(abs, Number(u.searchParams.get('s')) || 400);
      if (!png) return new Response('Sem prévia', { status: 404 });
      return net.fetch(pathToFileURL(png).toString());
    }
    return net.fetch(pathToFileURL(abs).toString(), { headers: req.headers });
  });
}

/* ---------- janela, barra de menus e menus ---------- */
function criarJanela() {
  janela = new BrowserWindow({
    width: 1180, height: 780, minWidth: 820, minHeight: 560, title: 'Integris Drive',
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 15 }, backgroundColor: '#171a22', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false }
  });
  janela.loadFile(path.join(__dirname, 'ui', 'index.html'));
  janela.once('ready-to-show', () => janela.show());
  janela.on('close', (e) => { if (!app.saindo) { e.preventDefault(); janela.hide(); } }); // fecha a janela, o app continua na barra de menus
}
function mostrar(tela) { if (!janela) criarJanela(); janela.show(); janela.focus(); if (tela) janela.webContents.send('integris:ir', tela); }

function iconeBarra() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'barraTemplate.png'));
  img.setTemplateImage(true);
  return img;
}
function menuBarra() {
  return Menu.buildFromTemplate([
    { label: 'Integris Drive · ' + nomeMaquina, enabled: false },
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
    { label: 'Integris Drive', submenu: [{ role: 'about', label: 'Sobre o Integris Drive' }, { type: 'separator' }, { label: 'Ajustes…', accelerator: 'Cmd+,', click: ir('ajustes') }, { label: 'Conta e usuários…', click: ir('conta') }, { type: 'separator' }, { role: 'hide', label: 'Ocultar' }, { type: 'separator' }, { label: 'Sair', accelerator: 'Cmd+Q', click: () => { app.saindo = true; app.quit(); } }] },
    { label: 'Arquivo', submenu: [{ label: 'Escolher pasta…', accelerator: 'Cmd+O', click: ir('escolher') }, { label: 'Downloads', click: ir('downloads') }, { type: 'separator' }, { role: 'close', label: 'Fechar janela' }] },
    { label: 'Editar', submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }] },
    { label: 'Janela', submenu: [['perfil', 'Perfis'], ['locais', 'Locais'], ['downloads', 'Downloads'], ['pedidos', 'Histórico'], ['seguranca', 'Segurança'], ['ajustes', 'Ajustes'], ['conta', 'Conta']].map(([t, l]) => ({ label: l, click: ir(t) })).concat([{ type: 'separator' }, { role: 'reload', label: 'Atualizar', accelerator: 'Cmd+R' }, { role: 'minimize', label: 'Minimizar' }, { role: 'togglefullscreen', label: 'Tela cheia' }]) },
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

/* ---------- ações pedidas pela interface ---------- */
function permitido(abs) {
  return disco.caminhoPermitido(abs, config.dados.vinculos.map(v => v.caminho).concat([path.join(os.homedir(), 'Downloads')]));
}
function registrarIpc() {
  ipcMain.handle('snapshot', () => montarSnapshot());
  ipcMain.handle('escolherPasta', async () => {
    const r = await dialog.showOpenDialog(janela, { title: 'Escolher pasta para o Integris', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const abs = r.filePaths[0];
    const nome = path.basename(abs);
    if (R.ehOculto(nome) || R.ehArquivado(nome)) return { erro: 'Essa pasta é oculta ou #Arquivados e não pode entrar no Integris' };
    if (config.dados.vinculos.some(v => abs === v.caminho || abs.startsWith(v.caminho + '/') || v.caminho.startsWith(abs + '/'))) return { erro: 'Já existe uma pasta escolhida dentro ou acima desta' };
    let subpastas = [];
    try { subpastas = fs.readdirSync(abs, { withFileTypes: true }).filter(e => e.isDirectory() && !R.ehOculto(e.name) && !R.ehArquivado(e.name)).map(e => e.name); } catch (e) { return { erro: 'Sem permissão para ler essa pasta' }; }
    return { caminho: abs, nome, subpastas };
  });
  ipcMain.handle('adicionarLocal', async (e, v) => {
    const info = await disco.infoVolume(disco.raizDoVolume(v.caminho));
    config.dados.vinculos.push({ id: 'v' + Date.now(), caminho: v.caminho, uuid: info.uuid, usuario: v.usuario, perfil: v.perfil, perfis: v.perfis || [] });
    config.salvar(); vigiar(); return true;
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
  ipcMain.handle('revelar', (e, abs) => { if (permitido(abs) || config.dados.vinculos.some(v => v.caminho === abs)) shell.showItemInFolder(abs); });
  ipcMain.handle('abrirCom', (e, abs, appNome) => new Promise((res) => {
    if (!permitido(abs)) return res(false);
    const app = acharApp(appNome);
    if (appNome && appNome !== 'padrao' && appNome !== 'Padrão do Mac' && !app) return res(false);
    execFile('open', app ? ['-a', app, abs] : [abs], (err) => res(!err));
  }));
  ipcMain.handle('moverParaLixeira', (e, abs) => {
    // regra do Integris: nada se apaga; vai para a pasta Lixeira no mesmo lugar
    if (!permitido(abs)) return { ok: false };
    const lix = path.join(path.dirname(abs), 'Lixeira');
    fs.mkdirSync(lix, { recursive: true });
    let destino = path.join(lix, path.basename(abs));
    if (fs.existsSync(destino)) destino = path.join(lix, Date.now() + ' ' + path.basename(abs));
    fs.renameSync(abs, destino);
    return { ok: true, destino };
  });
  ipcMain.handle('excluir', async (e, abs) => { if (!permitido(abs)) return false; await shell.trashItem(abs); return true; }); // vai para a Lixeira do macOS (recuperável)
  ipcMain.handle('copiar', (e, origem, destinoPasta) => {
    if (!permitido(origem)) return { ok: false };
    if (!config.dados.vinculos.some(v => destinoPasta === v.caminho || destinoPasta.startsWith(v.caminho + '/'))) return { ok: false };
    let destino = path.join(destinoPasta, path.basename(origem));
    if (fs.existsSync(destino)) destino = path.join(destinoPasta, Date.now() + ' ' + path.basename(origem));
    fs.copyFileSync(origem, destino);
    return { ok: true, destino };
  });
  ipcMain.handle('versao', () => app.getVersion());
}

function aplicarAjustes() {
  const a = config.dados.ajustes;
  try { app.setLoginItemSettings({ openAtLogin: !!a.abrirComMac, openAsHidden: true }); } catch (e) { /* fora do macOS */ }
  if (a.manterAcordado && acordado == null) acordado = powerSaveBlocker.start('prevent-app-suspension');
  if (!a.manterAcordado && acordado != null) { powerSaveBlocker.stop(acordado); acordado = null; }
}

if (process.env.INTEGRIS_DADOS) app.setPath('userData', process.env.INTEGRIS_DADOS); // só para testes

app.whenReady().then(async () => {
  config = new Config(app.getPath('userData'));
  previas = new Previas(path.join(app.getPath('userData'), 'previas'));
  disco.sh('scutil', ['--get', 'ComputerName']).then(n => { if (n.trim()) nomeMaquina = n.trim(); });
  registrarProtocolo();
  registrarIpc();
  menuApp();
  aplicarAjustes();
  tray = new Tray(iconeBarra());
  tray.setToolTip('Integris Drive');
  tray.setContextMenu(menuBarra());
  criarJanela();
  vigiar();
  // abriu junto com o Mac: fica só na barra de menus
  if (app.getLoginItemSettings().wasOpenedAsHidden) janela.hide();
});
app.on('activate', () => mostrar());
app.on('before-quit', () => { app.saindo = true; });
app.on('window-all-closed', (e) => { /* continua rodando na barra de menus */ });
