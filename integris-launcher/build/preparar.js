/* Põe o Integris Drive dentro do Launcher: o mesmo núcleo (motor/), a mesma interface (ui/) e a mesma ponte (preload.js)
   do integris-drive-app, copiados para drive/. Assim o Drive do Launcher e o Drive sozinho nunca ficam diferentes. */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DRIVE = path.join(__dirname, '..', '..', 'integris-drive-app');
const DESTINO = path.join(__dirname, '..', 'drive');

execFileSync(process.execPath, [path.join(DRIVE, 'build', 'copiar-ui.js')], { stdio: 'inherit' }); // interface nativa a partir do integris-agente
fs.rmSync(DESTINO, { recursive: true, force: true });
fs.mkdirSync(DESTINO, { recursive: true });
fs.cpSync(path.join(DRIVE, 'motor'), path.join(DESTINO, 'motor'), { recursive: true, filter: (f) => !/fumaca\.js$/.test(f) });
fs.cpSync(path.join(DRIVE, 'ui'), path.join(DESTINO, 'ui'), { recursive: true });
fs.copyFileSync(path.join(DRIVE, 'preload.js'), path.join(DESTINO, 'preload.js'));
fs.copyFileSync(path.join(DRIVE, 'package.json'), path.join(DESTINO, 'package.json')); // versão do Drive que está dentro
// o logo do Integris também serve para a tela do Launcher
fs.copyFileSync(path.join(DRIVE, 'build', 'integris-logo.png'), path.join(__dirname, '..', 'ui', 'integris.png'));
for (const f of ['motor/drive.js', 'ui/index.html', 'ui/js/regras.js', 'preload.js']) {
  if (!fs.existsSync(path.join(DESTINO, f))) { console.error('Faltou copiar', f); process.exit(1); }
}
console.log('Integris Drive', require(path.join(DESTINO, 'package.json')).version, 'copiado para', DESTINO);
