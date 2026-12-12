/* Cada app instalado vira um aplicativo do computador, como no Creative Cloud.
   - Mac: Aplicativos/Integris/<Nome>.app — clone do Integris Launcher.app (APFS, não ocupa espaço) com identidade, nome e
     ícone próprios e LSEnvironment INTEGRIS_APP=<id>: aparece no Launchpad, no Dock e no Cmd+Tab como o app.
   - Windows: atalho no Menu Iniciar (pasta Integris) com AppUserModelID próprio: ícone separado na barra de tarefas.
   - Linux: arquivo .desktop.
   O atalho só abre o app; login, ponte e pacotes continuam no Launcher. Sem Electron aqui (o main passa sh e escreverAtalho). */
const fs = require('fs');
const path = require('path');

const PREFIXO_ID = 'online.life-dev.integris.app.';
const nomeDoArquivo = (nome, id) => String(nome || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '') || id;
const idValido = (id) => /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(String(id || ''));
const aspas = (a) => /[\s"]/.test(a) ? '"' + a.replace(/"/g, '\\"') + '"' : a;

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
           sh(cmd, args) -> Promise (Mac), escreverAtalho(caminho, 'create', opções) -> bool (Windows),
           empacotado (Mac: false = app de desenvolvimento, sem bundle), home, appData (Windows), pastaApps (Mac: onde ficam os .app; padrão /Applications/Integris) } */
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
    const icone = gravarPng(app);
    if (icone) {
      const de512 = path.join(pastaReg, app.id + '-512.png');
      await sh('sips', ['-z', '512', '512', icone.p, '--out', de512]);
      await sh('sips', ['-s', 'format', 'icns', de512, '--out', path.join(novo, 'Contents', 'Resources', 'integris-app.icns')]);
      await plutil('-replace', 'CFBundleIconFile', '-string', 'integris-app.icns');
      await plutil('-remove', 'CFBundleIconName').catch(() => {});
    }
    await sh('xattr', ['-dr', 'com.apple.quarantine', novo]).catch(() => {});
    // só o bundle de fora: o que vai dentro (Electron, Helpers) continua com a assinatura que já tinha
    await sh('codesign', ['--force', '-s', '-', novo]);
    fs.rmSync(destino, { recursive: true, force: true });
    fs.renameSync(novo, destino);
    await sh('/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister', ['-f', destino]).catch(() => {});
    return destino;
  }

  /* ---------- Windows ---------- */
  function criarWindows(app, nome) {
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
    return lnk;
  }

  /* ---------- Linux ---------- */
  function criarLinux(app, nome) {
    const pasta = path.join(opts.home || require('os').homedir(), '.local', 'share', 'applications');
    const arq = path.join(pasta, 'integris-' + app.id + '.desktop');
    const icone = gravarPng(app);
    const exec = ['"' + execPath + '"'].concat(args.map(aspas), ['--app=' + app.id]).join(' ');
    fs.mkdirSync(pasta, { recursive: true });
    fs.writeFileSync(arq, ['[Desktop Entry]', 'Type=Application', 'Name=' + nome.replace(/\n/g, ' '), 'Exec=' + exec,
      icone ? 'Icon=' + icone.p : 'Icon=' + execPath, 'Categories=Office;', 'Terminal=false', ''].join('\n'));
    return arq;
  }

  function apagar(caminho) {
    if (!caminho) return;
    // só o que este módulo criou: .app em .../Integris/, .lnk na pasta Integris do Menu Iniciar, integris-*.desktop
    const base = P.basename(caminho), pai = P.basename(P.dirname(caminho));
    const nosso = (base.endsWith('.app') && pai === 'Integris') || (base.endsWith('.lnk') && pai === 'Integris') || /^integris-[a-z0-9_-]+\.desktop$/i.test(base);
    if (nosso) fs.rmSync(caminho, { recursive: true, force: true });
  }

  function criar(app) {
    return emFila(async () => {
      if (!app || !idValido(app.id) || problema()) return null;
      const nome = nomeDoArquivo(app.nome, app.id);
      const antes = lerReg(app.id);
      let caminho;
      if (plataforma === 'darwin') caminho = await criarMac(app, nome);
      else if (plataforma === 'win32') caminho = criarWindows(app, nome);
      else caminho = criarLinux(app, nome);
      if (antes && antes.caminho && antes.caminho !== caminho) apagar(antes.caminho); // mudou de nome
      gravarReg(app.id, { versao, nome, caminho });
      return caminho;
    });
  }

  function remover(id) {
    return emFila(async () => {
      if (!idValido(id)) return;
      const r = lerReg(id);
      if (r) apagar(r.caminho);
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
      if (r && r.versao === versao && r.nome === nomeDoArquivo(app.nome, app.id) && r.caminho && fs.existsSync(r.caminho)) continue;
      try { await criar(app); } catch (e) { /* o próximo continua */ }
    }
  }

  function onde(id) {
    const r = idValido(id) ? lerReg(id) : null;
    return r && r.caminho && fs.existsSync(r.caminho) ? r.caminho : null;
  }

  return { criar, remover, refazerTodos, onde, problema };
}

module.exports = { criarAtalhos, icoDoPng, PREFIXO_ID };
