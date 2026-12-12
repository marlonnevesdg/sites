/* Testes rápidos sem abrir o app: caminhos que o Launcher aceita baixar e servir. */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { relOk } = require('../motor/pacotes');
const { acharLocal } = require('../motor/servidor');
let falhas = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) falhas++; };

ok(relOk('app_tarefas_nova/tarefas.css'), 'arquivo de app');
ok(relOk('inicio/icones/apps/x-1.webp'), 'arquivo do inicio');
ok(relOk('app_videos/lib/ffmpeg/ffmpeg-core.wasm'), 'wasm do Player');
ok(!relOk('app_x/../evil.js'), 'recusa ..');
ok(!relOk('app_x/.env'), 'recusa oculto');
ok(!relOk('app_x/#Arquivados/a.js'), 'recusa #');
ok(!relOk('/etc/passwd') && !relOk('evil.txt') && !relOk('outra/a.js'), 'recusa fora de pacote');
ok(!relOk('app_x\\a.js') && !relOk('app_x/a.js:x') && !relOk('app_x/a.') && !relOk('app_x/'), 'recusa nomes inválidos no Windows');

const site = fs.mkdtempSync(path.join(os.tmpdir(), 'ila-t-'));
fs.mkdirSync(path.join(site, 'app_a', 'js'), { recursive: true });
fs.writeFileSync(path.join(site, 'app_a', 'index.html'), 'x');
fs.writeFileSync(path.join(site, 'app_a', 'js', 'a.js'), 'x');
ok(acharLocal(site, '/app_a/').abs.endsWith('index.html'), 'pasta com barra -> index.html');
ok(acharLocal(site, '/app_a').pasta, 'pasta sem barra -> redireciona');
ok(acharLocal(site, '/app_a/js/a.js').abs, 'arquivo instalado');
ok(acharLocal(site, '/app_a/api.php') === null, 'o resto vai para o site');
// o VideoEdit é a página do Player em outro endereço (no site é o .htaccess que faz isso)
fs.mkdirSync(path.join(site, 'app_videos', 'js'), { recursive: true });
fs.writeFileSync(path.join(site, 'app_videos', 'index.html'), 'player');
fs.writeFileSync(path.join(site, 'app_videos', 'js', 'p.js'), 'x');
ok((acharLocal(site, '/app_videos/videoedit/') || {}).abs === path.join(site, 'app_videos', 'index.html'), 'VideoEdit: a página do Player instalada');
ok((acharLocal(site, '/app_videos/videoedit/js/p.js') || {}).abs === path.join(site, 'app_videos', 'js', 'p.js'), 'VideoEdit: os arquivos do Player instalados');
ok((acharLocal(site, '/app_videos/videoedit') || {}).pasta, 'VideoEdit sem barra -> redireciona');
ok(acharLocal(site, '/app_videos/videoedit/../../etc/passwd') === null, 'VideoEdit: não sai da cópia do site');
ok(acharLocal(site, '/app_a/%2e%2e/%2e%2e/etc/passwd') === null && acharLocal(site, '/.env') === null, 'não sai da cópia do site');
fs.rmSync(site, { recursive: true, force: true });
console.log(falhas ? falhas + ' falha(s)' : 'Pacotes OK');
process.exit(falhas ? 1 : 0);
