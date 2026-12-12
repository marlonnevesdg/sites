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
    // tipos de arquivo: o app aparece no "Abrir com" e pode virar o padrão
    const cmdsL = [];
    const aL = criarAtalhos({ plataforma: 'linux', execPath: '/opt/Integris/integris', args: [], dados: path.join(raiz, 'dados-linux2'), versao: '0.4.0', home, iconePng: () => null, sh: async (c, a) => { cmdsL.push([c].concat(a).join(' ')); return ''; } });
    await aL.criar({ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg', 'png'] });
    const tL = fs.readFileSync(arq, 'utf8');
    ok(/^MimeType=image\/jpeg;image\/png;$/m.test(tL) && /^Exec=.* --app=photoedit %f$/m.test(tL), 'Linux: o atalho diz os tipos de arquivo e recebe o arquivo: ' + (tL.match(/^(MimeType|Exec)=.*$/mg) || []).join(' | '));
    const pL = await aL.tornarPadrao('photoedit');
    ok(cmdsL.some(c => c === 'xdg-mime default integris-photoedit.desktop image/jpeg image/png') && pL && !pL.erro, 'Linux: vira o padrão com xdg-mime');
    await a.criar({ id: 'photoedit', nome: 'PhotoEdit' });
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
    // o cp de mentira cria os Helpers do Electron como no Launcher de verdade
    const brutos = [];
    const sh = async (cmd, args) => {
      cmds.push([cmd].concat(args).join(' ')); brutos.push([cmd].concat(args));
      if (cmd === 'osascript' && extra && extra.respostaOsa) return extra.respostaOsa(args);
      if (cmd !== 'cp') return;
      const dest = args[args.length - 1];
      fs.mkdirSync(dest, { recursive: true });
      for (const suf of ['', ' (GPU)', ' (Renderer)', ' (Plugin)']) {
        const h = path.join(dest, 'Contents', 'Frameworks', 'Integris Launcher Helper' + suf + '.app', 'Contents');
        fs.mkdirSync(path.join(h, 'MacOS'), { recursive: true });
        fs.writeFileSync(path.join(h, 'MacOS', 'Integris Launcher Helper' + suf), 'exe');
        fs.writeFileSync(path.join(h, 'Info.plist'), 'plist');
      }
      fs.mkdirSync(path.join(dest, 'Contents', 'Frameworks', 'Electron Framework.framework'), { recursive: true });
    };
    const dados = path.join(raiz, 'dados-mac-' + Math.random().toString(36).slice(2));
    const pastaApps = path.join(raiz, 'Applications-' + Math.random().toString(36).slice(2), 'Integris');
    return { cmds, brutos, pastaApps, a: criarAtalhos(Object.assign({ plataforma: 'darwin', execPath, args: [], dados, versao: '0.4.0', sh, iconePng: () => PNG, pastaApps, home: raiz }, extra || {})) };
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
    await t.a.criar({ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg', 'png', 'xyz'] });
    const todos = t.cmds.join('\n');
    const tipos = (t.cmds.find(c => c.startsWith('plutil -replace CFBundleDocumentTypes -json ')) || '').replace('plutil -replace CFBundleDocumentTypes -json ', '').replace(/ \S+Info\.plist$/, '');
    let dt = null; try { dt = JSON.parse(tipos)[0]; } catch (e) { /* nada */ }
    ok(dt && dt.CFBundleTypeExtensions.join() === 'jpg,png,xyz' && dt.LSItemContentTypes.join() === 'public.jpeg,public.png' && dt.LSHandlerRank === 'Alternate' && dt.CFBundleTypeRole === 'Editor', 'Mac: o app diz os tipos de arquivo que abre (aparece no Abrir com): ' + tipos);
    const iTipos = t.cmds.findIndex(c => c.includes('CFBundleDocumentTypes'));
    ok(iTipos >= 0 && iTipos < t.cmds.findIndex(c => c.startsWith('codesign')), 'Mac: os tipos entram antes da assinatura');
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
    // o Electron procura os Helpers pelo CFBundleName ("<nome> Helper.app"): com outro nome, o app fecha ao abrir
    const fw = path.join(destino, 'Contents', 'Frameworks');
    const helpers = fs.readdirSync(fw).filter(n => n.endsWith('.app')).sort();
    ok(JSON.stringify(helpers) === JSON.stringify(['PhotoEdit Helper (GPU).app', 'PhotoEdit Helper (Plugin).app', 'PhotoEdit Helper (Renderer).app', 'PhotoEdit Helper.app']), 'Mac: os Helpers do Electron levam o nome do app: ' + JSON.stringify(helpers));
    ok(helpers.every(h => fs.existsSync(path.join(fw, h, 'Contents', 'MacOS', h.replace(/\.app$/, '')))), 'Mac: o programa de cada Helper também tem o nome novo');
    ok(fs.existsSync(path.join(fw, 'Electron Framework.framework')), 'Mac: o Electron Framework fica como está');
    ok(/plutil -replace CFBundleExecutable -string PhotoEdit Helper \(GPU\) \S.*PhotoEdit Helper \(GPU\)\.app[\\/]Contents[\\/]Info\.plist/.test(todos) && /plutil -replace CFBundleName -string PhotoEdit Helper \S.*PhotoEdit Helper\.app[\\/]Contents[\\/]Info\.plist/.test(todos), 'Mac: o Info.plist de cada Helper diz o nome novo');
    const iHelper = t.cmds.findIndex(c => /^codesign --force -s - .*PhotoEdit Helper \(Renderer\)\.app$/.test(c));
    const iFora = t.cmds.findIndex(c => /^codesign --force -s - .*\.photoedit-novo\.app$/.test(c));
    ok(iHelper >= 0 && iFora > iHelper && t.cmds.filter(c => /^codesign .*Helper/.test(c)).length === 4, 'Mac: cada Helper é assinado de novo, antes do bundle de fora');
    // versão nova do Launcher: refaz; mesma versão: não refaz
    const n = t.cmds.length;
    await t.a.refazerTodos([{ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg', 'png', 'xyz'] }]);
    ok(t.cmds.length === n, 'Mac: mesma versão do Launcher, nada é refeito');
    await t.a.refazerTodos([{ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg', 'png', 'xyz', 'gif'] }]);
    ok(t.cmds.length > n, 'Mac: o app passou a abrir outro tipo: refaz');
    await t.a.refazerTodos([{ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg', 'png', 'xyz'] }]);
    t.cmds.length = 0;
    const pM = await t.a.tornarPadrao('photoedit');
    const osa = t.cmds.find(c => c.startsWith('osascript -l JavaScript -e ')) || '';
    ok(/setDefaultApplicationAtURL/.test(osa) && /LSSetDefaultRoleHandlerForContentType/.test(osa) && / online\.life-dev\.integris\.app\.photoedit \S.*PhotoEdit\.app jpg png xyz$/.test(osa), 'Mac: vira o padrão para jpg, png e xyz (NSWorkspace; LaunchServices no macOS antigo): ' + osa.slice(-120));
    ok(pM && !pM.erro, 'Mac: tornarPadrao responde sem erro');
    const jxa = (t.brutos.find(b => b[0] === 'osascript') || [])[4] || '';
    let jxaOk = false; try { new Function(jxa); jxaOk = true; } catch (e) { jxaOk = e.message; }
    ok(jxa && jxaOk === true, 'Mac: o script do tornarPadrao é JavaScript válido: ' + jxaOk);
    // o que o macOS respondeu para cada tipo: o padrão é conferido pelo caminho do app
    const m = macCom('/Applications/Integris Launcher.app/Contents/MacOS/Integris Launcher', { respostaOsa: (args) => {
      const app = args[5];
      return ['jpg\tpublic.jpeg\t' + app + '\t', 'png\tpublic.png\t/System/Applications/Preview.app\tO usuário não deixou', 'xyz\t\t\tsem tipo'].join('\n') + '\n';
    } });
    await m.a.criar({ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg', 'png', 'xyz'] });
    const resp = await m.a.tornarPadrao('photoedit');
    ok(resp.ok && JSON.stringify(resp.padrao) === '["jpg"]' && JSON.stringify(resp.faltou) === '["png","xyz"]' && resp.motivos && resp.motivos.png === 'O usuário não deixou' && resp.motivos.xyz === 'sem tipo', 'Mac: diz o que virou padrão e por que o resto não virou: ' + JSON.stringify(resp));
    // com o ajudante compilado (integris-padrao, no Resources do app): ele é chamado no lugar do script
    const ajudante = path.join(raiz, 'integris-padrao-' + Math.random().toString(36).slice(2));
    fs.writeFileSync(ajudante, 'exe');
    const c = macCom('/Applications/Integris Launcher.app/Contents/MacOS/Integris Launcher', { ajudantePadrao: ajudante });
    await c.a.criar({ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg', 'png'] });
    c.cmds.length = 0; c.brutos.length = 0;
    await c.a.tornarPadrao('photoedit');
    const chamada = c.brutos.find(b => b[0] === ajudante) || [];
    ok(chamada[1] === 'online.life-dev.integris.app.photoedit' && /PhotoEdit\.app$/.test(chamada[2] || '') && chamada.slice(3).join(' ') === 'jpg png' && !c.cmds.some(x => x.startsWith('osascript')),
      'Mac: com o ajudante compilado, ele vira o padrão (sem o script do osascript): ' + chamada.join(' '));
    const semAj = macCom('/Applications/Integris Launcher.app/Contents/MacOS/Integris Launcher', { ajudantePadrao: ajudante + '-nao-existe' });
    await semAj.a.criar({ id: 'photoedit', nome: 'PhotoEdit', abre: ['jpg'] });
    semAj.cmds.length = 0;
    await semAj.a.tornarPadrao('photoedit');
    ok(semAj.cmds.some(x => x.startsWith('osascript')), 'Mac: sem o ajudante no app, usa o script do osascript');
    ok((await t.a.tornarPadrao('outro')).erro, 'Mac: app sem aplicativo criado não vira padrão');
    await t.a.criar({ id: 'leitor2', nome: 'Leitor2' });
    ok(/não abre/.test((await t.a.tornarPadrao('leitor2')).erro || ''), 'Mac: app que não abre arquivos não vira padrão');
    t.cmds.length = 0;
    await t.a.remover('photoedit');
    ok(!fs.existsSync(destino) && t.a.onde('photoedit') === null, 'Mac: remover apaga o PhotoEdit.app');
    ok(t.cmds.some(c => /lsregister -u .*PhotoEdit\.app$/.test(c)), 'Mac: remover tira o app do Launchpad (lsregister -u)');
    ok(JSON.stringify(fs.readdirSync(t.pastaApps)) === '["Leitor2.app"]', 'Mac: nada fica para trás na pasta Integris: ' + JSON.stringify(fs.readdirSync(t.pastaApps)));
  }
  {
    // o macOS protege o .app depois que ele abriu: apagar o que está dentro dá EPERM; o app vai para a Lixeira do Mac
    const lixeira = [];
    const t = macCom('/Applications/Integris Launcher.app/Contents/MacOS/Integris Launcher', {
      apagarPasta: (p) => { const e = new Error('EPERM: operation not permitted, unlink ' + p); e.code = 'EPERM'; throw e; },
      paraLixeira: async (p) => { lixeira.push(path.basename(p)); fs.renameSync(p, path.join(raiz, 'lixeira-' + Math.random().toString(36).slice(2))); }
    });
    await t.a.criar({ id: 'videoedit', nome: 'VideoEdit', abre: ['mp4'] });
    const destino = t.a.onde('videoedit');
    ok(destino && fs.existsSync(destino), 'Mac protegido: o VideoEdit.app foi criado');
    let erro = null; try { await t.a.remover('videoedit'); } catch (e) { erro = e.message; }
    ok(!erro && !fs.existsSync(destino) && t.a.onde('videoedit') === null && lixeira.length === 1, 'Mac protegido: remover manda o app para a Lixeira do Mac: ' + JSON.stringify({ erro, lixeira }));
    ok(!fs.readdirSync(t.pastaApps).length, 'Mac protegido: nada fica na pasta Integris: ' + JSON.stringify(fs.readdirSync(t.pastaApps)));
    // refazer (Launcher novo) com o app antigo protegido: o antigo vai para a Lixeira e o novo entra no lugar
    await t.a.criar({ id: 'videoedit', nome: 'VideoEdit', abre: ['mp4'] });
    await t.a.criar({ id: 'videoedit', nome: 'VideoEdit', abre: ['mp4', 'mov'] });
    ok(fs.existsSync(path.join(t.pastaApps, 'VideoEdit.app')) && lixeira.length === 2 && fs.readdirSync(t.pastaApps).length === 1, 'Mac protegido: refazer troca o app (o antigo vai para a Lixeira): ' + JSON.stringify({ lixeira, pasta: fs.readdirSync(t.pastaApps) }));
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
    const reg = [], abertos = [];
    const a = criarAtalhos({ plataforma: 'win32', execPath: 'C:\\Users\\m\\AppData\\Local\\Programs\\Integris Launcher\\Integris Launcher.exe', args: [], dados, versao: '0.4.0', appData, escreverAtalho, iconePng: () => PNG, sep: '/',
      sh: async (c, args) => { reg.push([c].concat(args)); return ''; }, abrirEndereco: (u) => abertos.push(u) });
    await a.criar({ id: 'videoedit', nome: 'VideoEdit', abre: ['mp4', 'mov'] });
    const regTxt = reg.map(r => r.join(' | '));
    ok(regTxt.some(r => r === 'reg | add | HKCU\\Software\\Classes\\Integris.videoedit\\shell\\open\\command | /ve | /d | "C:\\Users\\m\\AppData\\Local\\Programs\\Integris Launcher\\Integris Launcher.exe" --app=videoedit "%1" | /f'), 'Windows: o tipo Integris.videoedit abre o arquivo pelo app: ' + regTxt.find(r => r.includes('command')));
    ok(regTxt.some(r => r === 'reg | add | HKCU\\Software\\Classes\\.mp4\\OpenWithProgids | /v | Integris.videoedit | /t | REG_NONE | /f') && regTxt.some(r => r.includes('.mov\\OpenWithProgids')), 'Windows: aparece no "Abrir com" para .mp4 e .mov');
    ok(regTxt.some(r => r === 'reg | add | HKCU\\Software\\RegisteredApplications | /v | Integris VideoEdit | /d | Software\\Integris\\Apps\\videoedit\\Capabilities | /f') && regTxt.some(r => r === 'reg | add | HKCU\\Software\\Integris\\Apps\\videoedit\\Capabilities\\FileAssociations | /v | .mp4 | /d | Integris.videoedit | /f'), 'Windows: aparece em Aplicativos padrão');
    const pW = await a.tornarPadrao('videoedit');
    ok(abertos[0] === 'ms-settings:defaultapps?registeredAppUser=Integris%20VideoEdit' && pW && pW.confirmar, 'Windows: abre os Aplicativos padrão no VideoEdit para confirmar (o Windows não deixa trocar sozinho): ' + abertos[0]);
    const f = feitos[0] || { o: {} };
    ok(/Start Menu\/Programs\/Integris\/VideoEdit\.lnk$/.test((f.p || '').replace(/\\/g, '/')), 'Windows: atalho no Menu Iniciar, pasta Integris: ' + f.p);
    ok(f.o.target && f.o.target.endsWith('Integris Launcher.exe') && f.o.args === '--app=videoedit', 'Windows: abre o app pelo Launcher com --app');
    ok(f.o.appUserModelId === 'online.life-dev.integris.app.videoedit', 'Windows: ícone próprio na barra de tarefas (AppUserModelID)');
    const ico = f.o.icon && fs.existsSync(f.o.icon) ? fs.readFileSync(f.o.icon) : Buffer.alloc(0);
    ok(ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) === 1 && ico.slice(22).equals(PNG), 'Windows: ícone .ico com o PNG dentro');
    reg.length = 0;
    await a.remover('videoedit');
    ok(!fs.existsSync(f.p), 'Windows: remover apaga o atalho');
    const regDel = reg.map(r => r.join(' | '));
    ok(regDel.includes('reg | delete | HKCU\\Software\\Classes\\Integris.videoedit | /f') && regDel.includes('reg | delete | HKCU\\Software\\Classes\\.mp4\\OpenWithProgids | /v | Integris.videoedit | /f') && regDel.includes('reg | delete | HKCU\\Software\\RegisteredApplications | /v | Integris VideoEdit | /f') && regDel.includes('reg | delete | HKCU\\Software\\Integris\\Apps\\videoedit | /f'), 'Windows: remover tira o app do "Abrir com" e dos Aplicativos padrão: ' + regDel.join(' ; '));
  }

  fs.rmSync(raiz, { recursive: true, force: true });
  if (falhas) { console.log(falhas + ' falha(s)'); process.exit(1); }
  console.log('Atalhos OK');
})().catch(e => { console.error(e); process.exit(1); });
