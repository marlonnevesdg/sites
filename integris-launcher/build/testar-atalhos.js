/* Teste dos atalhos dos apps no computador (motor/atalhos.js), sem Electron.
   Linux: arquivo .desktop de verdade num HOME temporário. Mac e Windows: os comandos e atalhos montados (sh e escreverAtalho falsos). */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criarAtalhos } = require('../motor/atalhos');

let falhas = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

(async () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'atalhos-'));

  /* ---------- Linux ---------- */
  {
    const home = path.join(raiz, 'home'), dados = path.join(raiz, 'dados-linux');
    const a = criarAtalhos({ plataforma: 'linux', execPath: '/opt/Integris/integris', args: ['--no-sandbox'], dados, versao: '0.4.0', home, iconePng: () => PNG });
    ok(a.problema() === null, 'Linux: sem problema');
    await a.criar({ id: 'photoedit', nome: 'PhotoEdit' });
    const arq = path.join(home, '.local/share/applications/integris-photoedit.desktop');
    const txt = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : '';
    ok(/^Exec="\/opt\/Integris\/integris" --no-sandbox --app=photoedit$/m.test(txt), 'Linux: o atalho abre o app pelo Launcher com --app: ' + (txt.match(/^Exec=.*$/m) || [''])[0]);
    ok(/^Name=PhotoEdit$/m.test(txt), 'Linux: com o nome do app');
    const icone = (txt.match(/^Icon=(.*)$/m) || [])[1];
    ok(icone && fs.existsSync(icone) && fs.readFileSync(icone).equals(PNG), 'Linux: com o ícone do app em PNG: ' + icone);
    ok(a.onde('photoedit') === arq, 'Linux: onde() diz onde está');
    await a.criar({ id: 'videoedit', nome: 'Video/Edit: novo' });
    ok(fs.existsSync(path.join(home, '.local/share/applications/integris-videoedit.desktop')), 'Linux: nome com / e : não quebra o atalho');
    await a.refazerTodos([{ id: 'photoedit', nome: 'PhotoEdit' }]);
    ok(!fs.existsSync(path.join(home, '.local/share/applications/integris-videoedit.desktop')), 'Linux: refazer tira o atalho do app que não está mais instalado');
    await a.remover('photoedit');
    ok(!fs.existsSync(arq) && a.onde('photoedit') === null, 'Linux: remover apaga o atalho');
  }

  /* ---------- Mac ---------- */
  const macCom = (execPath, extra) => {
    const cmds = [];
    const sh = async (cmd, args) => { cmds.push([cmd].concat(args).join(' ')); if (cmd === 'cp') fs.mkdirSync(args[args.length - 1], { recursive: true }); };
    const dados = path.join(raiz, 'dados-mac-' + Math.random().toString(36).slice(2));
    const pastaApps = path.join(raiz, 'Applications-' + Math.random().toString(36).slice(2), 'Integris');
    return { cmds, pastaApps, a: criarAtalhos(Object.assign({ plataforma: 'darwin', execPath, args: [], dados, versao: '0.4.0', sh, iconePng: () => PNG, pastaApps, home: raiz }, extra || {})) };
  };
  {
    const t = macCom('/private/var/folders/xx/T/AppTranslocation/ABC/d/Integris Launcher.app/Contents/MacOS/Integris Launcher');
    ok(/Aplicativos/.test(t.a.problema() || ''), 'Mac: aberto direto do download (AppTranslocation) pede para mover para Aplicativos: ' + t.a.problema());
    await t.a.criar({ id: 'photoedit', nome: 'PhotoEdit' });
    ok(t.cmds.length === 0 && t.a.onde('photoedit') === null, 'Mac: nesse caso não cria nada');
    const v = macCom('/Volumes/Integris Launcher/Integris Launcher.app/Contents/MacOS/Integris Launcher');
    ok(/Aplicativos/.test(v.a.problema() || ''), 'Mac: aberto de dentro do .dmg também pede para mover');
    const d = macCom('/x/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron', { empacotado: false });
    await d.a.criar({ id: 'photoedit', nome: 'PhotoEdit' });
    ok(d.a.problema() && d.cmds.length === 0, 'Mac: app de desenvolvimento (Electron.app) não vira bundle');
  }
  {
    const t = macCom('/Applications/Integris Launcher.app/Contents/MacOS/Integris Launcher');
    ok(t.a.problema() === null, 'Mac: em Aplicativos, sem problema');
    await t.a.criar({ id: 'photoedit', nome: 'PhotoEdit' });
    const todos = t.cmds.join('\n');
    const destino = path.join(t.pastaApps, 'PhotoEdit.app');
    ok(/^cp -cR \/Applications\/Integris Launcher\.app /m.test(todos), 'Mac: copia o Launcher.app como clone do APFS (sem ocupar espaço)');
    ok(/plutil -replace CFBundleIdentifier -string online\.life-dev\.integris\.app\.photoedit /.test(todos), 'Mac: identidade própria do app (Dock, Cmd+Tab, Launchpad)');
    ok(/plutil -replace CFBundleName -string PhotoEdit /.test(todos) && /plutil -replace CFBundleDisplayName -string PhotoEdit /.test(todos), 'Mac: nome do app');
    ok(/plutil -replace LSEnvironment -json \{"INTEGRIS_APP":"photoedit"\} /.test(todos), 'Mac: o bundle abre direto o app (LSEnvironment)');
    ok(/sips -s format icns .* --out .*integris-app\.icns/.test(todos) && /plutil -replace CFBundleIconFile -string integris-app\.icns/.test(todos), 'Mac: ícone do app em .icns');
    ok(/xattr -dr com\.apple\.quarantine /.test(todos), 'Mac: tira a quarentena');
    ok(/codesign --force -s - /.test(todos), 'Mac: assina de novo (ad-hoc) depois de mudar o Info.plist');
    const iCod = t.cmds.findIndex(c => c.startsWith('codesign')), iPl = t.cmds.map((c, i) => c.startsWith('plutil') ? i : -1).filter(i => i >= 0).pop();
    ok(iCod > iPl, 'Mac: a assinatura vem depois de todas as mudanças');
    ok(t.a.onde('photoedit') === destino && fs.existsSync(destino), 'Mac: fica em Aplicativos/Integris/PhotoEdit.app: ' + t.a.onde('photoedit'));
    // versão nova do Launcher: refaz; mesma versão: não refaz
    const n = t.cmds.length;
    await t.a.refazerTodos([{ id: 'photoedit', nome: 'PhotoEdit' }]);
    ok(t.cmds.length === n, 'Mac: mesma versão do Launcher, nada é refeito');
    await t.a.remover('photoedit');
    ok(!fs.existsSync(destino) && t.a.onde('photoedit') === null, 'Mac: remover apaga o PhotoEdit.app');
  }
  {
    // cp -c falha (disco que não é APFS): copia normal
    const cmds = [];
    const sh = async (cmd, args) => { cmds.push([cmd].concat(args).join(' ')); if (cmd === 'cp' && args[0] === '-cR') throw new Error('clonefile failed'); if (cmd === 'cp') fs.mkdirSync(args[args.length - 1], { recursive: true }); };
    const pastaApps = path.join(raiz, 'Apps-hfs', 'Integris');
    const a = criarAtalhos({ plataforma: 'darwin', execPath: '/Applications/Integris Launcher.app/Contents/MacOS/Integris Launcher', args: [], dados: path.join(raiz, 'dados-hfs'), versao: '0.4.0', sh, iconePng: () => null, pastaApps, home: raiz });
    await a.criar({ id: 'leitor', nome: 'Leitor' });
    ok(cmds.some(c => c.startsWith('cp -R ')) && fs.existsSync(path.join(pastaApps, 'Leitor.app')), 'Mac: sem APFS, copia normal');
    ok(!cmds.some(c => c.startsWith('sips')), 'Mac: sem ícone do app, fica o do Launcher');
  }

  /* ---------- Windows ---------- */
  {
    const feitos = [];
    const escreverAtalho = (p, op, o) => { feitos.push({ p, op, o }); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'lnk'); return true; };
    const appData = path.join(raiz, 'AppData', 'Roaming'), dados = path.join(raiz, 'dados-win');
    const a = criarAtalhos({ plataforma: 'win32', execPath: 'C:\\Users\\m\\AppData\\Local\\Programs\\Integris Launcher\\Integris Launcher.exe', args: [], dados, versao: '0.4.0', appData, escreverAtalho, iconePng: () => PNG, sep: '/' });
    await a.criar({ id: 'videoedit', nome: 'VideoEdit' });
    const f = feitos[0] || { o: {} };
    ok(/Start Menu\/Programs\/Integris\/VideoEdit\.lnk$/.test((f.p || '').replace(/\\/g, '/')), 'Windows: atalho no Menu Iniciar, pasta Integris: ' + f.p);
    ok(f.o.target && f.o.target.endsWith('Integris Launcher.exe') && f.o.args === '--app=videoedit', 'Windows: abre o app pelo Launcher com --app');
    ok(f.o.appUserModelId === 'online.life-dev.integris.app.videoedit', 'Windows: ícone próprio na barra de tarefas (AppUserModelID)');
    const ico = f.o.icon && fs.existsSync(f.o.icon) ? fs.readFileSync(f.o.icon) : Buffer.alloc(0);
    ok(ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) === 1 && ico.slice(22).equals(PNG), 'Windows: ícone .ico com o PNG dentro');
    await a.remover('videoedit');
    ok(!fs.existsSync(f.p), 'Windows: remover apaga o atalho');
  }

  fs.rmSync(raiz, { recursive: true, force: true });
  if (falhas) { console.log(falhas + ' falha(s)'); process.exit(1); }
  console.log('Atalhos OK');
})().catch(e => { console.error(e); process.exit(1); });
