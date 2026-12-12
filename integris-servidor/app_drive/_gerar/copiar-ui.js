/* Gera o Integris Drive online (app_drive/) com a MESMA interface do app do PC: copia do integris-agente o que o
   integris-drive-app/build/copiar-ui.js copia para o PC (css, js, nativo.css e o logo) e troca só a ponte:
   no lugar do preload do Electron entra o nativo-web.js, que fala com o api.php e o Google Drive.
   Rodar de novo sempre que a interface do PC mudar:  node integris-servidor/app_drive/_gerar/copiar-ui.js
   A pasta _gerar não sobe para o servidor. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RAIZ = path.join(__dirname, '..', '..', '..');
const ORIGEM = path.join(RAIZ, 'integris-agente');
const DRIVE_APP = path.join(RAIZ, 'integris-drive-app');
const DESTINO = path.join(__dirname, '..');
const FORA = ['simulador.js', 'dados.js', 'casos.js'];
const versao = require(path.join(DRIVE_APP, 'package.json')).version;

for (const d of ['css', 'js', 'img']) fs.rmSync(path.join(DESTINO, d), { recursive: true, force: true });
fs.mkdirSync(path.join(DESTINO, 'js'), { recursive: true });
fs.mkdirSync(path.join(DESTINO, 'img'), { recursive: true });
fs.cpSync(path.join(ORIGEM, 'css'), path.join(DESTINO, 'css'), { recursive: true });
fs.copyFileSync(path.join(DRIVE_APP, 'build', 'nativo.css'), path.join(DESTINO, 'css', 'nativo.css'));
fs.copyFileSync(path.join(__dirname, 'web.css'), path.join(DESTINO, 'css', 'web.css'));
fs.copyFileSync(path.join(DRIVE_APP, 'build', 'integris-logo.png'), path.join(DESTINO, 'img', 'integris.png'));
for (const f of fs.readdirSync(path.join(ORIGEM, 'js'))) {
  if (FORA.includes(f)) continue;
  fs.copyFileSync(path.join(ORIGEM, 'js', f), path.join(DESTINO, 'js', f));
}
fs.writeFileSync(path.join(DESTINO, 'js', 'nativo-web.js'), fs.readFileSync(path.join(__dirname, 'nativo-web.js'), 'utf8').replace('__VERSAO__', versao));

// ?v= de tudo pelo conteúdo: muda só quando algum arquivo muda (o navegador não fica com a versão velha)
const h = crypto.createHash('sha1');
for (const d of ['css', 'js']) for (const f of fs.readdirSync(path.join(DESTINO, d)).sort()) h.update(f).update(fs.readFileSync(path.join(DESTINO, d, f)));
const V = h.digest('hex').slice(0, 10);

// o dados-real.js carrega o resto da interface: com o ?v= também
const dr = path.join(DESTINO, 'js', 'dados-real.js');
const drTxt = fs.readFileSync(dr, 'utf8');
const ANTES = "s.src = 'js/' + SCRIPTS[i] + '.js';";
if (!drTxt.includes(ANTES)) { console.error('O dados-real.js mudou: confira onde ele carrega os scripts'); process.exit(1); }
fs.writeFileSync(dr, drTxt.replace(ANTES, "s.src = 'js/' + SCRIPTS[i] + '.js?v=" + V + "';"));

let html = fs.readFileSync(path.join(ORIGEM, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
html = html.replace('<html lang="pt-BR">', '<html lang="pt-BR" class="nativo online">')
  .replace(/<meta name="claude:[^>]*>\n/g, '')
  .replace('<title>Integris Drive</title>', '<title>Integris Drive · Integris</title>\n<link rel="icon" href="img/integris.png">')
  .replace(/href="css\/([a-z-]+)\.css"/g, 'href="css/$1.css?v=' + V + '"')
  .replace('<link rel="stylesheet" href="css/telas.css?v=' + V + '">', '<link rel="stylesheet" href="css/telas.css?v=' + V + '">\n<link rel="stylesheet" href="css/nativo.css?v=' + V + '">\n<link rel="stylesheet" href="css/web.css?v=' + V + '">')
  .replace(/<script src="js\/[^"]+"><\/script>\n/g, '')
  .replace('</body>', '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>\n' +
    '<script src="js/nativo-web.js?v=' + V + '"></script>\n<script src="js/regras.js?v=' + V + '"></script>\n<script src="js/dados-real.js?v=' + V + '"></script>\n</body>');
const scripts = html.match(/<script src="[^"]+"/g) || [];
if (scripts.length !== 4 || !html.includes('js/nativo-web.js') || !html.includes('css/nativo.css') || html.includes('integris:')) {
  console.error('A cópia da interface não ficou certa:', scripts);
  process.exit(1);
}
fs.writeFileSync(path.join(DESTINO, 'index.html'), html);
console.log('Integris Drive online', versao, '(?v=' + V + ') gerado em', DESTINO);
