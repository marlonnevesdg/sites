/* Cada app instalado vira um aplicativo do computador, como no Creative Cloud.
   - Mac: Aplicativos/Integris/<Nome>.app — clone do Integris Launcher.app (APFS, não ocupa espaço) com identidade, nome e
     ícone próprios e LSEnvironment INTEGRIS_APP=<id>: aparece no Launchpad, no Dock e no Cmd+Tab como o app.
     Os Helpers do Electron vão junto com o nome do app ("<Nome> Helper.app"): o Electron os procura pelo CFBundleName.
   - Windows: atalho no Menu Iniciar (pasta Integris) com AppUserModelID próprio: ícone separado na barra de tarefas.
   - Linux: arquivo .desktop.
   Tipos de arquivo (app.abre: ['jpg', 'png']): o app aparece no "Abrir com" do computador e tornarPadrao() faz dele o padrão
   (no Mac direto; no Windows o próprio Windows pede a confirmação em Aplicativos padrão; no Linux com xdg-mime).
   O atalho só abre o app; login, ponte e pacotes continuam no Launcher. Sem Electron aqui (o main passa sh e escreverAtalho). */
const fs = require('fs');
const path = require('path');

const PREFIXO_ID = 'online.life-dev.integris.app.';
const nomeDoArquivo = (nome, id) => String(nome || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '') || id;
const idValido = (id) => /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(String(id || ''));
const aspas = (a) => /[\s"]/.test(a) ? '"' + a.replace(/"/g, '\\"') + '"' : a;

/* extensão -> [UTI do Mac, tipo MIME]. Extensão que não está aqui também entra (no Mac pela extensão; no Linux fica de fora). */
const TIPOS = {
  jpg: ['public.jpeg', 'image/jpeg'], jpeg: ['public.jpeg', 'image/jpeg'], png: ['public.png', 'image/png'], webp: ['org.webmproject.webp', 'image/webp'],
  gif: ['com.compuserve.gif', 'image/gif'], avif: ['public.avif', 'image/avif'], bmp: ['com.microsoft.bmp', 'image/bmp'], heic: ['public.heic', 'image/heic'],
  tif: ['public.tiff', 'image/tiff'], tiff: ['public.tiff', 'image/tiff'],
  mp4: ['public.mpeg-4', 'video/mp4'], m4v: ['com.apple.m4v-video', 'video/x-m4v'], mov: ['com.apple.quicktime-movie', 'video/quicktime'],
  mkv: ['org.matroska.mkv', 'video/x-matroska'], webm: ['org.webmproject.webm', 'video/webm'], avi: ['public.avi', 'video/x-msvideo'],
  wmv: ['com.microsoft.windows-media-wmv', 'video/x-ms-wmv'], mpg: ['public.mpeg', 'video/mpeg'], mpeg: ['public.mpeg', 'video/mpeg'],
  flv: ['com.adobe.flash.video', 'video/x-flv'], '3gp': ['public.3gpp', 'video/3gpp'], ogv: ['org.xiph.ogv', 'video/ogg'],
  txt: ['public.plain-text', 'text/plain'], pdf: ['com.adobe.pdf', 'application/pdf']
};
const extensoesDe = (abre) => [...new Set((Array.isArray(abre) ? abre : []).map(e => String(e).toLowerCase().replace(/^\./, '')).filter(e => /^[a-z0-9]{1,10}$/.test(e)))];
const unicos = (l) => [...new Set(l.filter(Boolean))];

const LSREGISTER = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister';
/* JXA (osascript -l JavaScript): argv = [bundle id, caminho do .app, extensões...]. Uma linha por extensão:
   extensão \t tipo (UTI) \t app que abre agora \t motivo (quando o macOS não aceitou).
   macOS 12+: NSWorkspace setDefaultApplicationAtURL:toOpenContentType:; antes: LSSetDefaultRoleHandlerForContentType. */
const JXA_PADRAO = `ObjC.import('CoreServices'); ObjC.import('AppKit');
function run(argv) {
  const id = argv[0], app = argv[1], saida = [];
  const ws = $.NSWorkspace.sharedWorkspace;
  const appUrl = $.NSURL.fileURLWithPath($(app));
  const esperar = (pronto, s) => { const fim = Date.now() + s * 1000; while (!pronto() && Date.now() < fim) $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.1)); };
  const atual = (tipo, uti) => {
    try { const u = ws.URLForApplicationToOpenContentType(tipo); if (u && !u.isNil()) return u.path.js; } catch (e) { /* macOS antigo */ }
    try { const b = ObjC.unwrap($.LSCopyDefaultRoleHandlerForContentType($(uti), 0xFFFFFFFF)) || ''; return b === id ? app : b; } catch (e) { return ''; }
  };
  const descrever = (e) => {
    try { if (!e || (e.isNil && e.isNil())) return ''; } catch (x) { return ''; }
    let t = '';
    try { t = ObjC.unwrap(e.domain) + ' ' + e.code; } catch (x) { try { t = 'erro ' + ObjC.unwrap(e.className); } catch (y) { t = 'erro sem detalhe'; } }
    return t;
  };
  for (const ext of argv.slice(2)) {
    let tipo = null, uti = '';
    try { tipo = $.UTType.typeWithFilenameExtension($(ext)); uti = tipo && !tipo.isNil() ? tipo.identifier.js : ''; } catch (e) { tipo = null; }
    if (!uti) { try { uti = ObjC.unwrap($.UTTypeCreatePreferredIdentifierForTag($('public.filename-extension'), $(ext), $())) || ''; } catch (e) { uti = ''; } }
    if (!uti || /^dyn\\./.test(uti)) { saida.push([ext, '', '', 'sem tipo'].join('\\t')); continue; }
    let motivo = '', feito = false, erroNs = null;
    if (tipo && ws.respondsToSelector('setDefaultApplicationAtURL:toOpenContentType:completionHandler:')) {
      try {
        ws.setDefaultApplicationAtURLToOpenContentTypeCompletionHandler(appUrl, tipo, (e) => { feito = true; erroNs = e; });
        esperar(() => feito, 10);
      } catch (e) { motivo = String(e); }
      motivo = motivo || descrever(erroNs);
    }
    if (!feito || motivo) {
      try { const st = $.LSSetDefaultRoleHandlerForContentType($(uti), 0xFFFFFFFF, $(id)); motivo = (motivo ? motivo + ' / ' : '') + 'LaunchServices ' + st; } catch (e) { motivo = (motivo ? motivo + ' / ' : '') + String(e); }
    }
    esperar(() => atual(tipo, uti) === app, 3);
    saida.push([ext, uti, atual(tipo, uti), motivo].join('\\t'));
  }
  return saida.join('\\n');
}`;

/* .ico com um PNG dentro (o Windows aceita desde o Vista) */
function icoDoPng(png) {
  const cab = Buffer.alloc(22);
  cab.writeUInt16LE(0, 0); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(1, 4); // ícone, 1 imagem
  cab.writeUInt8(0, 6); cab.writeUInt8(0, 7);                                // 0 = 256 px
  cab.writeUInt16LE(1, 10); cab.writeUInt16LE(32, 12);                        // planos, bits
  cab.writeUInt32LE(png.length, 14); cab.writeUInt32LE(22, 18);
  return Buffer.concat([cab, png]);
}

/* opts: { plataforma, execPath, args (antes do --app), dados, versao, iconePng(app) -> Buffer|null,
           sh(cmd, args) -> Promise<saída> (Mac; Windows: reg; Linux: xdg-mime), abrirEndereco(url) (Windows), escreverAtalho(caminho, 'create', opções) -> bool (Windows),
           empacotado (Mac: false = app de desenvolvimento, sem bundle), home, appData (Windows), pastaApps (Mac: onde ficam os .app; padrão /Applications/Integris),
           ajudantePadrao (Mac: caminho do integris-padrao, que faz do app o padrão para as extensões) } */
function criarAtalhos(opts) {
  const { plataforma, execPath, dados, versao } = opts;
  const args = opts.args || [];
  const P = plataforma === 'win32' && opts.sep !== '/' ? path.win32 : path;
  const pastaReg = path.join(dados, 'atalhos');
  const reg = (id) => path.join(pastaReg, id + '.json');
  const lerReg = (id) => { try { return JSON.parse(fs.readFileSync(reg(id), 'utf8')); } catch (e) { return null; } };
  const gravarReg = (id, v) => { fs.mkdirSync(pastaReg, { recursive: true }); fs.writeFileSync(reg(id), JSON.stringify(v)); };
  const registrados = () => { try { return fs.readdirSync(pastaReg).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)); } catch (e) { return []; } };
  const bundleMac = plataforma === 'darwin' ? ((execPath.match(/^(.*?\.app)\/Contents\/MacOS\//) || [])[1] || null) : null;
  let fila = Promise.resolve();
  const emFila = (fn) => { const p = fila.then(fn, fn); fila = p.catch(() => {}); return p; };

  function problema() {
    if (plataforma !== 'darwin') return null;
    if (!bundleMac || opts.empacotado === false) return 'Os apps só viram aplicativos do Mac com o Integris Launcher instalado.';
    if (bundleMac.includes('/AppTranslocation/') || bundleMac.startsWith('/Volumes/')) return 'Arraste o Integris Launcher para a pasta Aplicativos e abra de lá: assim os apps aparecem no Launchpad e no Dock.';
    return null;
  }

  function gravarPng(app) {
    let png = null;
    try { png = opts.iconePng ? opts.iconePng(app) : null; } catch (e) { png = null; }
    if (!png || !png.length) return null;
    fs.mkdirSync(pastaReg, { recursive: true });
    const p = path.join(pastaReg, app.id + '.png');
    fs.writeFileSync(p, png);
    return { p, png };
  }

  /* ---------- Mac ---------- */
  function pastaDosAppsMac() {
    if (opts.pastaApps) { fs.mkdirSync(opts.pastaApps, { recursive: true }); return opts.pastaApps; }
    for (const p of ['/Applications/Integris', path.join(opts.home || require('os').homedir(), 'Applications', 'Integris')]) {
      try { fs.mkdirSync(p, { recursive: true }); fs.accessSync(p, fs.constants.W_OK); return p; } catch (e) { /* próxima */ }
    }
    throw new Error('Sem permissão para criar os apps em Aplicativos');
  }
  async function criarMac(app, nome) {
    const sh = opts.sh;
    const pasta = pastaDosAppsMac();
    const destino = path.join(pasta, nome + '.app');
    const novo = path.join(pasta, '.' + app.id + '-novo.app');
    const plist = path.join(novo, 'Contents', 'Info.plist');
    fs.rmSync(novo, { recursive: true, force: true });
    try { await sh('cp', ['-cR', bundleMac, novo]); }
    catch (e) { fs.rmSync(novo, { recursive: true, force: true }); await sh('cp', ['-R', bundleMac, novo]); }
    const plutil = (...a) => sh('plutil', a.concat([plist]));
    await plutil('-replace', 'CFBundleIdentifier', '-string', PREFIXO_ID + app.id);
    await plutil('-replace', 'CFBundleName', '-string', nome);
    await plutil('-replace', 'CFBundleDisplayName', '-string', nome);
    await plutil('-replace', 'LSEnvironment', '-json', JSON.stringify({ INTEGRIS_APP: app.id }));
    const exts = extensoesDe(app.abre);
    if (exts.length) {
      await plutil('-replace', 'CFBundleDocumentTypes', '-json', JSON.stringify([{
        CFBundleTypeName: nome, CFBundleTypeRole: 'Editor', LSHandlerRank: 'Alternate',
        CFBundleTypeExtensions: exts, LSItemContentTypes: unicos(exts.map(e => (TIPOS[e] || [])[0]))
      }]));
    }
    const icone = gravarPng(app);
    if (icone) {
      const de512 = path.join(pastaReg, app.id + '-512.png');
      await sh('sips', ['-z', '512', '512', icone.p, '--out', de512]);
      await sh('sips', ['-s', 'format', 'icns', de512, '--out', path.join(novo, 'Contents', 'Resources', 'integris-app.icns')]);
      await plutil('-replace', 'CFBundleIconFile', '-string', 'integris-app.icns');
      await plutil('-remove', 'CFBundleIconName').catch(() => {});
    }
    // o Electron acha os Helpers pelo CFBundleName ("<nome> Helper.app"); se não achar, o app fecha ao abrir
    const fw = path.join(novo, 'Contents', 'Frameworks');
    const helpers = [];
    for (const n of (fs.existsSync(fw) ? fs.readdirSync(fw) : [])) {
      const m = /^(.*) Helper((?: \([A-Za-z]+\))?)\.app$/.exec(n);
      if (!m || m[1] === nome) continue;
      const velho = n.replace(/\.app$/, ''), novoNome = nome + ' Helper' + m[2];
      const para = path.join(fw, novoNome + '.app');
      fs.renameSync(path.join(fw, n), para);
      const macos = path.join(para, 'Contents', 'MacOS');
      if (fs.existsSync(path.join(macos, velho))) fs.renameSync(path.join(macos, velho), path.join(macos, novoNome));
      const pl = path.join(para, 'Contents', 'Info.plist');
      await sh('plutil', ['-replace', 'CFBundleExecutable', '-string', novoNome, pl]);
      await sh('plutil', ['-replace', 'CFBundleName', '-string', novoNome, pl]);
      helpers.push(para);
    }
    await sh('xattr', ['-dr', 'com.apple.quarantine', novo]).catch(() => {});
    // assina de novo (ad-hoc) os Helpers renomeados e o bundle de fora; o Electron Framework fica com a assinatura que já tinha
    for (const h of helpers) await sh('codesign', ['--force', '-s', '-', h]);
    await sh('codesign', ['--force', '-s', '-', novo]);
    await apagar(destino);
    fs.renameSync(novo, destino);
    await sh(LSREGISTER, ['-f', destino]).catch(() => {});
    return destino;
  }

  /* ---------- Windows ---------- */
  async function criarWindows(app, nome) {
    const pasta = P.join(opts.appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Integris');
    const lnk = P.join(pasta, nome + '.lnk');
    const icone = gravarPng(app);
    let ico;
    if (icone) { ico = path.join(pastaReg, app.id + '.ico'); fs.writeFileSync(ico, icoDoPng(icone.png)); }
    fs.mkdirSync(pasta, { recursive: true });
    const feito = opts.escreverAtalho(lnk, 'create', {
      target: execPath, args: args.concat(['--app=' + app.id]).map(aspas).join(' '), description: nome,
      icon: ico || execPath, iconIndex: 0, appUserModelId: PREFIXO_ID + app.id
    });
    if (!feito) throw new Error('O Windows não deixou criar o atalho');
    await registrarTiposWindows(app, nome, ico);
    return lnk;
  }
  // "Abrir com" e Aplicativos padrão: tudo no HKCU (não precisa ser administrador)
  const PROGID = (id) => 'Integris.' + id;
  const CAP = (id) => 'Software\\Integris\\Apps\\' + id;
  async function registrarTiposWindows(app, nome, ico) {
    const exts = extensoesDe(app.abre);
    if (!exts.length || !opts.sh) return;
    const add = (chave, ...r) => opts.sh('reg', ['add', chave].concat(r, ['/f']));
    const cls = 'HKCU\\Software\\Classes\\' + PROGID(app.id);
    await add(cls, '/ve', '/d', nome);
    await add(cls + '\\DefaultIcon', '/ve', '/d', (ico || execPath) + ',0');
    await add(cls + '\\shell\\open\\command', '/ve', '/d', ['"' + execPath + '"'].concat(args.map(aspas), ['--app=' + app.id, '"%1"']).join(' '));
    const cap = 'HKCU\\' + CAP(app.id) + '\\Capabilities';
    await add(cap, '/v', 'ApplicationName', '/d', nome);
    await add(cap, '/v', 'ApplicationDescription', '/d', nome + ' (Integris)');
    for (const e of exts) {
      await add('HKCU\\Software\\Classes\\.' + e + '\\OpenWithProgids', '/v', PROGID(app.id), '/t', 'REG_NONE');
      await add(cap + '\\FileAssociations', '/v', '.' + e, '/d', PROGID(app.id));
    }
    await add('HKCU\\Software\\RegisteredApplications', '/v', 'Integris ' + nome, '/d', CAP(app.id) + '\\Capabilities');
  }
  async function tirarTiposWindows(id, r) {
    if (!opts.sh || !r || !(r.abre || []).length) return;
    const del = (chave, ...a) => opts.sh('reg', ['delete', chave].concat(a, ['/f'])).catch(() => {});
    for (const e of r.abre) await del('HKCU\\Software\\Classes\\.' + e + '\\OpenWithProgids', '/v', PROGID(id));
    await del('HKCU\\Software\\Classes\\' + PROGID(id));
    await del('HKCU\\Software\\RegisteredApplications', '/v', 'Integris ' + r.nome);
    await del('HKCU\\' + CAP(id));
  }

  /* ---------- Linux ---------- */
  function criarLinux(app, nome) {
    const pasta = path.join(opts.home || require('os').homedir(), '.local', 'share', 'applications');
    const arq = path.join(pasta, 'integris-' + app.id + '.desktop');
    const icone = gravarPng(app);
    const mimes = unicos(extensoesDe(app.abre).map(e => (TIPOS[e] || [])[1]));
    const exec = ['"' + execPath + '"'].concat(args.map(aspas), ['--app=' + app.id], mimes.length ? ['%f'] : []).join(' ');
    fs.mkdirSync(pasta, { recursive: true });
    fs.writeFileSync(arq, ['[Desktop Entry]', 'Type=Application', 'Name=' + nome.replace(/\n/g, ' '), 'Exec=' + exec,
      icone ? 'Icon=' + icone.p : 'Icon=' + execPath, 'Categories=Office;', 'Terminal=false'].concat(mimes.length ? ['MimeType=' + mimes.join(';') + ';'] : [], ['']).join('\n'));
    return arq;
  }

  const apagarPasta = opts.apagarPasta || ((p) => fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }));
  async function apagar(caminho) {
    if (!caminho) return;
    // só o que este módulo criou: .app em .../Integris/, .lnk na pasta Integris do Menu Iniciar, integris-*.desktop
    const base = P.basename(caminho), pai = P.basename(P.dirname(caminho));
    const nosso = (base.endsWith('.app') && pai === 'Integris') || (base.endsWith('.lnk') && pai === 'Integris') || /^integris-[a-z0-9_-]+\.desktop$/i.test(base);
    if (!nosso || !fs.existsSync(caminho)) return;
    if (plataforma !== 'darwin') { fs.rmSync(caminho, { recursive: true, force: true }); return; }
    // Mac: sai do Launchpad e do "Abrir com"; depois que o app abriu, o macOS pode não deixar apagar o que está dentro
    // do .app (EPERM): aí ele vai inteiro para a Lixeira do Mac
    if (opts.sh) await opts.sh(LSREGISTER, ['-u', caminho]).catch(() => {});
    try { apagarPasta(caminho); if (!fs.existsSync(caminho)) return; } catch (e) { if (!opts.paraLixeira) throw e; }
    if (!opts.paraLixeira) throw new Error('Não deu para apagar ' + caminho);
    await opts.paraLixeira(caminho);
  }

  function criar(app) {
    return emFila(async () => {
      if (!app || !idValido(app.id) || problema()) return null;
      const nome = nomeDoArquivo(app.nome, app.id);
      const antes = lerReg(app.id);
      let caminho;
      if (plataforma === 'darwin') caminho = await criarMac(app, nome);
      else if (plataforma === 'win32') caminho = await criarWindows(app, nome);
      else caminho = criarLinux(app, nome);
      if (antes && antes.caminho && antes.caminho !== caminho) await apagar(antes.caminho); // mudou de nome
      if (antes && plataforma === 'win32' && antes.abre && antes.abre.join() !== extensoesDe(app.abre).join()) await tirarTiposWindows(app.id, antes);
      gravarReg(app.id, { versao, nome, caminho, abre: extensoesDe(app.abre) });
      return caminho;
    });
  }

  function remover(id) {
    return emFila(async () => {
      if (!idValido(id)) return;
      const r = lerReg(id);
      if (r) await apagar(r.caminho);
      if (r && plataforma === 'win32') await tirarTiposWindows(id, r);
      for (const f of [id + '.json', id + '.png', id + '-512.png', id + '.ico']) fs.rmSync(path.join(pastaReg, f), { force: true });
    });
  }

  /* ao abrir o Launcher: cria o que falta, refaz o que é de outra versão do Launcher, tira o que não está mais instalado */
  async function refazerTodos(apps) {
    const ids = new Set(apps.map(a => a.id));
    for (const id of registrados()) if (!ids.has(id)) await remover(id);
    if (problema()) return;
    for (const app of apps) {
      const r = lerReg(app.id);
      if (r && r.versao === versao && r.nome === nomeDoArquivo(app.nome, app.id) && (r.abre || []).join() === extensoesDe(app.abre).join() && r.caminho && fs.existsSync(r.caminho)) continue;
      try { await criar(app); } catch (e) { /* o próximo continua */ }
    }
  }

  /* o app vira o padrão do computador para os tipos que ele abre: { ok, padrao: [ext], faltou: [ext] } | { confirmar } | { erro } */
  async function tornarPadrao(id) {
    const r = idValido(id) ? lerReg(id) : null;
    if (!r || !r.caminho || !fs.existsSync(r.caminho)) return { erro: 'O app ainda não está no computador' };
    const exts = r.abre || [];
    if (!exts.length) return { erro: r.nome + ' não abre arquivos do computador' };
    try {
      if (plataforma === 'darwin') {
        // o ajudante compilado (Resources/integris-padrao) chama o NSWorkspace de verdade; sem ele, o script do osascript
        const ajudante = opts.ajudantePadrao && fs.existsSync(opts.ajudantePadrao) ? opts.ajudantePadrao : null;
        const saida = String(await (ajudante ? opts.sh(ajudante, [PREFIXO_ID + id, r.caminho].concat(exts))
          : opts.sh('osascript', ['-l', 'JavaScript', '-e', JXA_PADRAO, PREFIXO_ID + id, r.caminho].concat(exts))) || '');
        const linhas = saida.split('\n').filter(Boolean).map(l => l.split('\t'));
        const padrao = linhas.filter(([, , agora]) => agora && path.resolve(agora) === path.resolve(r.caminho)).map(([e]) => e);
        const motivos = {};
        for (const [e, , , m] of linhas) if (m && !padrao.includes(e)) motivos[e] = m;
        return { ok: true, padrao, faltou: linhas.length ? exts.filter(e => !padrao.includes(e)) : [], motivos };
      }
      if (plataforma === 'win32') {
        if (opts.abrirEndereco) await opts.abrirEndereco('ms-settings:defaultapps?registeredAppUser=' + encodeURIComponent('Integris ' + r.nome));
        return { ok: true, confirmar: 'O Windows abriu os Aplicativos padrão no ' + r.nome + ': escolha o ' + r.nome + ' para cada tipo de arquivo.' };
      }
      const mimes = unicos(exts.map(e => (TIPOS[e] || [])[1]));
      await opts.sh('xdg-mime', ['default', 'integris-' + id + '.desktop'].concat(mimes));
      return { ok: true, padrao: exts.filter(e => TIPOS[e]) };
    } catch (e) { return { erro: 'Não deu para fazer do ' + r.nome + ' o padrão: ' + (e.message || e) }; }
  }

  function onde(id) {
    const r = idValido(id) ? lerReg(id) : null;
    return r && r.caminho && fs.existsSync(r.caminho) ? r.caminho : null;
  }

  return { criar, remover, refazerTodos, onde, problema, tornarPadrao };
}

module.exports = { criarAtalhos, icoDoPng, PREFIXO_ID, TIPOS };
