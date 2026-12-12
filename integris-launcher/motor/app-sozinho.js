/* Um app do Integris rodando como aplicativo próprio do computador (12/12/2026).
   O mesmo executável do Launcher, com --app=<id> (Windows/Linux) ou INTEGRIS_APP=<id> (bundle do app no Mac):
   processo, janela, ícone e entrada no Cmd+Tab / Alt+Tab próprios. O Launcher continua dono do login, das regras de
   arquivo (ponte) e dos pacotes: este processo pede tudo pelo canal (motor/canal.js). Sem o Launcher rodando, liga ele escondido.
   - integris://apps vem da cópia instalada (motor/servidor.js); os arquivos dos perfis, pela ponte do Launcher
   - a sessão do Integris vem do Launcher e vai para o localStorage do app; a renovação do supabase-js volta para o Launcher
   - link para a página de outro app instalado abre o outro app (Player -> PhotoEdit)
   - fechou a janela, o processo sai */
const { app, BrowserWindow, Menu, session, ipcMain, net, dialog, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { conectarCanal } = require('./canal');
const { criarServidorApps } = require('./servidor');
const { servirArquivoDoDisco } = require('./ponte');

const WIN = process.platform === 'win32';
const MAC = process.platform === 'darwin';
const CHAVE_SB = 'sb-liwbuoosxtzjuogphkwn-auth-token';
const SUPABASE = (process.env.INTEGRIS_SUPABASE || 'https://liwbuoosxtzjuogphkwn.supabase.co').replace(/\/+$/, '');
const PARTICAO = 'persist:integris-app';
const PERMITIDAS = ['clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'notifications', 'fileSystem', 'media', 'pointerLock', 'window-management'];
const espera = (ms) => new Promise(r => setTimeout(r, ms));
// teste de fumaça: o que o app faz vai para o terminal e para <relatos>/<id>-log.txt (no Mac o app aberto pelo open não tem terminal)
const log = (t) => {
  const dir = process.env.INTEGRIS_FUMACA_APP;
  if (!dir) return;
  const linha = '[app ' + (process.env.INTEGRIS_APP || '') + ' ' + new Date().toISOString().slice(11, 19) + '] ' + t;
  console.error(linha);
  try { require('fs').appendFileSync(require('path').join(dir, (process.env.INTEGRIS_APP || 'app') + '-log.txt'), linha + '\n'); } catch (e) { /* nada */ }
};

/* O app instalado dono de um endereço: a entrada mais longa que casa (/app_videos/photoedit/ ganha de /app_videos/). */
function appDoEndereco(apps, pathname) {
  let melhor = null, tam = -1;
  for (const a of apps || []) {
    if (!a.entrada || !a.entrada.startsWith('/')) continue;
    const e = a.entrada.split(/[?#]/)[0];
    const pasta = e.endsWith('/') ? e : e.slice(0, e.lastIndexOf('/') + 1);
    if ((pathname === e || pathname.startsWith(pasta)) && pasta.length > tam) { melhor = a.id; tam = pasta.length; }
  }
  return melhor;
}

/* Espelho em outro endereço do Integris (o Leitor em lifebooks.life-dev.online): só subdomínios do site. */
function enderecoDoIntegris(url, site) {
  let u; try { u = new URL(url); } catch (e) { return false; }
  const base = new URL(site).hostname, h = u.hostname;
  return /^https?:$/.test(u.protocol) && (h === base || h.endsWith('.' + base) || (/^127\./.test(base) && h.endsWith('.localhost')));
}

/* opts: { id, dados (pasta do Launcher), site, urlInicial } */
function rodar(opts) {
  const { id, dados, site } = opts;
  app.setPath('userData', path.join(dados, 'janelas', id));
  if (WIN) app.setAppUserModelId('online.life-dev.integris.app.' + id);
  if (!app.requestSingleInstanceLock({ id })) { app.exit(0); return; }

  let canal = null, info = null, janela = null, conectando = null, saindo = false, instalados = [];

  /* ---------- arquivos que o computador manda abrir (duplo clique, "Abrir com") ----------
     Mac: evento open-file. Windows e Linux: o caminho vem nos argumentos (e no second-instance, com o app já aberto). */
  let pronto = false;           // o app já tem janela: o arquivo vai direto
  const esperando = [];         // caminhos que chegaram antes
  let paraPagina = [];          // descrições que a página ainda não pegou
  const paginasProntas = new Set();
  const arquivosDosArgumentos = (argv) => (argv || []).slice(1).filter(a => typeof a === 'string' && !a.startsWith('-') && path.isAbsolute(a) && (() => { try { return fs.statSync(a).isFile(); } catch (e) { return false; } })());
  async function receberArquivo(caminho) {
    if (!pronto) { esperando.push(caminho); return; }
    try {
      const d = await pedir('arquivo', { caminho });
      log('arquivo ' + (d.avulso ? 'solto' : d.perfil + ':' + d.caminho));
      const w = janela && !janela.isDestroyed() ? janela : null;
      if (w && paginasProntas.has(w.webContents.id)) w.webContents.send('integris:abrir-arquivo', d);
      else paraPagina.push(d);
      log('arquivo ' + (w && paginasProntas.has(w.webContents.id) ? 'entregue' : 'esperando a página'));
      mostrar();
      if (relatar) setTimeout(relatar, 1500);
    } catch (e) {
      log('arquivo recusado: ' + e.message);
      if (!process.env.INTEGRIS_FUMACA_APP) dialog.showMessageBox({ type: 'info', message: 'Não deu para abrir o arquivo', detail: e.message });
    }
  }
  app.on('open-file', (e, caminho) => { e.preventDefault(); receberArquivo(caminho); });
  esperando.push(...arquivosDosArgumentos(process.argv));
  let relatar = null; // teste de fumaça: grava de novo o relatório

  /* ---------- canal com o Launcher ---------- */
  function ligarLauncher() {
    let l = null;
    try { l = JSON.parse(fs.readFileSync(path.join(dados, 'launcher.json'), 'utf8')); } catch (e) { return; }
    try {
      if (MAC && l.bundle) spawn('open', ['-g', '-a', l.bundle, '--args', '--oculto'], { detached: true, stdio: 'ignore' }).unref();
      else spawn(l.exe, (l.args || []).concat(['--oculto']), { detached: true, stdio: 'ignore', env: Object.assign({}, process.env, { INTEGRIS_APP: '' }) }).unref();
    } catch (e) { /* tenta conectar assim mesmo */ }
  }
  function conectar() {
    if (canal) return Promise.resolve(canal);
    if (conectando) return conectando;
    conectando = (async () => {
      let ligou = false;
      const fim = Date.now() + 40000;
      while (Date.now() < fim) {
        try {
          const c = await conectarCanal({ pasta: dados, aoReceber: recado, aoFechar: () => { canal = null; } });
          await c.pedir('ola', { id });
          canal = c; return c;
        } catch (e) {
          if (!ligou) { ligou = true; ligarLauncher(); }
          await espera(500);
        }
      }
      throw new Error('Não consegui falar com o Integris Launcher');
    })().finally(() => { conectando = null; });
    return conectando;
  }
  async function pedir(tipo, dadosPedido) { const c = await conectar(); return c.pedir(tipo, dadosPedido); }

  function recado(tipo, d) {
    if (tipo === 'mostrar') mostrar();
    else if (tipo === 'navegar' && d && typeof d.url === 'string' && janela) { janela.loadURL(d.url); mostrar(); }
    else if (tipo === 'recarregar' && janela) janela.webContents.reload();
    else if (tipo === 'sair') sair(true);
    else if (tipo === 'apps' && Array.isArray(d)) instalados = d; // instalou ou desinstalou outro app: os links entre apps acompanham
  }
  function mostrar() { if (janela && !janela.isDestroyed()) { if (janela.isMinimized()) janela.restore(); janela.show(); janela.focus(); } }
  async function sair(limparSessao) {
    if (saindo) return; saindo = true;
    if (limparSessao) { try { await naOrigem('localStorage.removeItem(' + JSON.stringify(CHAVE_SB) + '); true'); } catch (e) { /* nada */ } }
    app.exit(0);
  }

  /* ---------- sessão do app ---------- */
  async function naOrigem(codigo) {
    const w = new BrowserWindow({ show: false, width: 200, height: 200, webPreferences: { partition: PARTICAO, sandbox: true, contextIsolation: true, nodeIntegration: false } });
    try {
      await w.loadURL('integris://apps/_integris/vazio.html');
      const r = await w.webContents.executeJavaScript(codigo, true);
      session.fromPartition(PARTICAO).flushStorageData();
      return r;
    } finally { if (!w.isDestroyed()) w.destroy(); }
  }
  const cors = (extra) => Object.assign({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS' }, extra || {});

  function prepararSessao() {
    const ses = session.fromPartition(PARTICAO);
    const servidorApps = criarServidorApps({
      siteDir: info.siteDir, site, net,
      ponte: {
        servirArquivo: (req, u) => servirArquivoDoDisco(req, async () => (await pedir('caminho', { perfil: u.searchParams.get('perfil'), c: u.searchParams.get('c') || '', l: u.searchParams.get('l'), avulso: u.searchParams.get('avulso') })), net)
      }
    });
    ses.protocol.handle('integris', async (req) => {
      try { return await servidorApps(req); }
      catch (e) { log('servidor: ' + req.url + ' ' + (e && e.stack)); return new Response('Erro', { status: 500 }); }
    });
    // a renovação do login e o "sair" do supabase-js das páginas são do Launcher (um login só para todos os apps)
    const supa = new URL(SUPABASE);
    ses.protocol.handle(supa.protocol.replace(':', ''), async (req) => {
      const u = new URL(req.url);
      if (u.host === supa.host && u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'refresh_token') {
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
        let rt = '';
        try { rt = (await req.json()).refresh_token || ''; } catch (e) { /* sem corpo */ }
        try { return new Response(JSON.stringify(await pedir('renovar', { rt })), { status: 200, headers: cors({ 'Content-Type': 'application/json' }) }); }
        catch (e) { return new Response(JSON.stringify({ error: 'invalid_grant', error_description: e.message }), { status: 400, headers: cors({ 'Content-Type': 'application/json' }) }); }
      }
      if (u.host === supa.host && u.pathname === '/auth/v1/logout') return new Response(null, { status: 204, headers: cors() });
      return net.fetch(req, { bypassCustomProtocolHandlers: true });
    });
    ses.setPermissionRequestHandler((wc, perm, ok) => ok(PERMITIDAS.includes(perm)));
    ses.setPermissionCheckHandler((wc, perm) => PERMITIDAS.includes(perm));
    // reserva: se o Supabase não responder com CORS para a origem integris://apps, o supabase-js continua funcionando
    ses.webRequest.onHeadersReceived({ urls: ['https://*.supabase.co/*'] }, (d, cb) => {
      const h = d.responseHeaders || {};
      if (!Object.keys(h).some(k => k.toLowerCase() === 'access-control-allow-origin')) Object.assign(h, { 'Access-Control-Allow-Origin': ['*'], 'Access-Control-Allow-Headers': ['*'], 'Access-Control-Allow-Methods': ['GET, POST, PUT, PATCH, DELETE, OPTIONS'] });
      cb({ responseHeaders: h });
    });
  }

  /* ---------- janela ---------- */
  function icone() {
    const p = path.join(dados, 'atalhos', id + '.png');
    if (fs.existsSync(p)) return p;
    return path.join(__dirname, '..', 'assets', 'icone.png');
  }
  function opcoesJanela(webPreferences) {
    return {
      width: 1280, height: 840, minWidth: 420, minHeight: 380, backgroundColor: '#15171e', autoHideMenuBar: true, show: false,
      title: info.nome || 'Integris', icon: MAC ? undefined : icone(), webPreferences
    };
  }
  const externo = (url) => { if (/^(https?:|mailto:|tel:)/i.test(url)) shell.openExternal(url); };

  /* link: dentro do app segue; página de outro app instalado abre o outro app; fora do Integris abre no navegador */
  async function decidir(url) {
    if (!url.startsWith('integris://apps/')) return 'fora';
    const u = new URL(url);
    if (u.pathname.startsWith('/_integris/')) return 'aqui';
    const dono = appDoEndereco(instalados, u.pathname);
    return dono && dono !== id ? dono : 'aqui';
  }
  function protegerJanelaDoApp(wc) {
    wc.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('integris://apps/')) {
        const u = new URL(url); const dono = appDoEndereco(instalados, u.pathname);
        if (dono && dono !== id && !u.pathname.startsWith('/_integris/')) { pedir('abrirApp', { id: dono, url }).catch(() => {}); return { action: 'deny' }; }
        return { action: 'allow', overrideBrowserWindowOptions: opcoesJanela({ partition: PARTICAO, preload: path.join(__dirname, '..', 'preload-app.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true }) };
      }
      externo(url); return { action: 'deny' };
    });
    const segurar = (e, url) => {
      if (!url.startsWith('integris://apps/')) { e.preventDefault(); externo(url); return; }
      const u = new URL(url); const dono = appDoEndereco(instalados, u.pathname);
      if (dono && dono !== id && !u.pathname.startsWith('/_integris/')) { e.preventDefault(); pedir('abrirApp', { id: dono, url }).catch(() => {}); }
    };
    wc.on('will-navigate', segurar);
    wc.on('will-redirect', segurar);
    wc.on('did-create-window', (filha) => { protegerJanelaDoApp(filha.webContents); filha.once('ready-to-show', () => filha.show()); });
  }
  function protegerEspelhoDeFora(wc, origem) {
    wc.setWindowOpenHandler(({ url }) => { externo(url); return { action: 'deny' }; });
    const segurar = (e, url) => { let o = ''; try { o = new URL(url).origin; } catch (x) { /* nada */ } if (o === origem) return; e.preventDefault(); externo(url); };
    wc.on('will-navigate', segurar);
    wc.on('will-redirect', segurar);
  }

  /* a ponte IntegrisNativo: só a página principal das janelas deste app, só da origem integris://apps */
  function registrarArquivos() {
    // a página diz que quer os arquivos (IntegrisNativo.aoAbrirArquivo): leva os que estavam esperando e passa a receber na hora
    ipcMain.handle('integris:arquivos', (e) => {
      const url = (e.senderFrame && e.senderFrame.url) || '';
      if (!url.startsWith('integris://apps/') || (e.senderFrame && e.senderFrame.parent)) return [];
      paginasProntas.add(e.sender.id);
      const p = paraPagina; paraPagina = [];
      return p;
    });
  }
  function registrarPonte() {
    ipcMain.handle('integris:nativo', async (e, acao, args) => {
      const url = (e.senderFrame && e.senderFrame.url) || '';
      if (!url.startsWith('integris://apps/') || (e.senderFrame && e.senderFrame.parent)) return { erro: 'Origem não permitida' };
      if (acao === 'versao') return { valor: app.getVersion() };
      try { return await pedir('ponte', { acao: String(acao), args: Array.isArray(args) ? args : [] }); }
      catch (x) { return { erro: x.message }; }
    });
  }

  function menu() {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: info.nome || 'Integris', submenu: [{ label: 'Abrir o Integris Launcher', click: () => pedir('mostrar').catch(() => {}) }, { type: 'separator' }]
        .concat(MAC ? [{ role: 'hide', label: 'Ocultar ' + (info.nome || '') }, { role: 'hideOthers', label: 'Ocultar os outros' }, { type: 'separator' }] : [])
        .concat([{ label: 'Sair do ' + (info.nome || 'app'), accelerator: 'CmdOrCtrl+Q', click: () => app.quit() }]) },
      { label: 'Editar', submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }] },
      { label: 'Ver', submenu: [{ role: 'reload', label: 'Atualizar' }, { role: 'forceReload', label: 'Atualizar sem cache' }, { type: 'separator' }, { role: 'resetZoom', label: 'Tamanho normal' }, { role: 'zoomIn', label: 'Aumentar' }, { role: 'zoomOut', label: 'Diminuir' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Tela cheia' }, { role: 'toggleDevTools', label: 'Ferramentas do desenvolvedor' }] },
      { label: 'Janela', submenu: [{ role: 'minimize', label: 'Minimizar' }, { role: 'close', label: 'Fechar janela' }] }
    ]));
  }

  /* teste de fumaça: o que a página do app fez vai para um arquivo (o Launcher de teste lê) */
  function relatarFumaca(w) {
    const dir = process.env.INTEGRIS_FUMACA_APP;
    if (!dir) return;
    const gravar = async () => {
      const fimEm = Date.now() + 25000;
      let v = null;
      while (Date.now() < fimEm && !w.isDestroyed()) {
        try {
          v = await w.webContents.executeJavaScript('({ resultado: window.RESULTADO || null, arquivos: window.ARQUIVOS || null, v: (document.querySelector("#v") || {}).textContent || null, ponte: typeof IntegrisNativo, titulo: document.title })');
          if (v.resultado || v.v) break;
        } catch (e) { /* ainda carregando */ }
        await espera(300);
      }
      if (w.isDestroyed()) return;
      v = Object.assign(v || {}, { url: w.webContents.getURL(), tituloJanela: w.getTitle(), pid: process.pid, exe: process.execPath, em: Date.now() });
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(v));
    };
    w.webContents.on('did-finish-load', gravar);
    relatar = gravar;
  }

  async function abrirJanela(url) {
    if (info.tipo === 'espelho' && /^https?:/i.test(info.entrada || '')) {
      if (!enderecoDoIntegris(info.entrada, site)) throw new Error('Endereço fora do Integris');
      abriuJanela = true;
      janela = new BrowserWindow(opcoesJanela({ partition: 'persist:integris-espelho', contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true }));
      protegerEspelhoDeFora(janela.webContents, new URL(info.entrada).origin);
      relatarFumaca(janela);
      janela.once('ready-to-show', () => janela.show());
      janela.on('closed', () => { janela = null; });
      await janela.loadURL(info.entrada);
      return;
    }
    const sessao = await pedir('sessao'); log('sessão ' + !!sessao);
    if (sessao) log('gravou a sessão ' + await naOrigem('localStorage.setItem(' + JSON.stringify(CHAVE_SB) + ',' + JSON.stringify(JSON.stringify(sessao)) + '); true'));
    abriuJanela = true;
    janela = new BrowserWindow(opcoesJanela({ partition: PARTICAO, preload: path.join(__dirname, '..', 'preload-app.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true }));
    protegerJanelaDoApp(janela.webContents);
    { const wid = janela.webContents.id; janela.webContents.on('did-navigate', () => paginasProntas.delete(wid)); } // página nova: ela pede de novo
    relatarFumaca(janela);
    janela.once('ready-to-show', () => janela.show());
    janela.on('closed', () => { janela = null; });
    const inicio = url && url.startsWith('integris://apps/') ? url : 'integris://apps' + info.entrada;
    log('carregando ' + inicio); janela.loadURL(inicio).catch(e => log('falhou ' + e.message));
  }

  app.on('second-instance', (e, argv) => { mostrar(); for (const a of arquivosDosArgumentos(argv)) receberArquivo(a); });
  // a janela escondida de naOrigem (antes da janela do app) não conta: fechar ela não pode encerrar o app
  let abriuJanela = false;
  app.on('window-all-closed', () => { if (abriuJanela) app.quit(); });
  app.on('activate', () => mostrar());

  app.whenReady().then(async () => {
    try {
      log('pronto; pedindo o app'); info = await pedir('app', { id }); log('info ' + JSON.stringify(info));
      if (!info) throw new Error('Este app não está no Integris');
      if (!info.logado) {
        await pedir('mostrar').catch(() => {});
        await dialog.showMessageBox({ type: 'info', message: 'Entre com a conta do Integris no Launcher', detail: 'Depois é só abrir o ' + (info.nome || 'app') + ' de novo.' });
        app.exit(0); return;
      }
      if (!info.instalado && info.tipo !== 'espelho') {
        await pedir('mostrar').catch(() => {});
        await dialog.showMessageBox({ type: 'info', message: (info.nome || 'Este app') + ' não está instalado', detail: 'Instale pelo Integris Launcher.' });
        app.exit(0); return;
      }
      instalados = (await pedir('apps').catch(() => [])) || [];
      if (MAC && app.dock) { try { app.dock.setIcon(nativeImage.createFromPath(icone())); } catch (e) { /* nada */ } }
      menu();
      prepararSessao();
      registrarPonte();
      registrarArquivos();
      await abrirJanela(opts.urlInicial);
      pronto = true;
      for (const c of esperando.splice(0)) receberArquivo(c);
    } catch (e) {
      log('erro ' + (e && e.stack));
      if (!process.env.INTEGRIS_FUMACA_APP) await dialog.showMessageBox({ type: 'error', message: 'Não deu para abrir o app', detail: e.message });
      app.exit(1);
    }
  });
}

module.exports = { rodar, appDoEndereco, enderecoDoIntegris };
