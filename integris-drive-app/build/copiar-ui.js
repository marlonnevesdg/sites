/* Copia a interface da prévia (integris-agente) para o app, em modo nativo:
   sem a área de trabalho falsa, sem o simulador e sem os dados fictícios. */
const fs = require('fs');
const path = require('path');
const ORIGEM = path.join(__dirname, '..', '..', 'integris-agente');
const DESTINO = path.join(__dirname, '..', 'ui');
const FORA = ['simulador.js', 'dados.js', 'casos.js'];

fs.rmSync(DESTINO, { recursive: true, force: true });
fs.mkdirSync(path.join(DESTINO, 'js'), { recursive: true });
fs.cpSync(path.join(ORIGEM, 'css'), path.join(DESTINO, 'css'), { recursive: true });
for (const f of fs.readdirSync(path.join(ORIGEM, 'js'))) if (!FORA.includes(f)) fs.copyFileSync(path.join(ORIGEM, 'js', f), path.join(DESTINO, 'js', f));
fs.copyFileSync(path.join(__dirname, 'nativo.css'), path.join(DESTINO, 'css', 'nativo.css'));

let html = fs.readFileSync(path.join(ORIGEM, 'index.html'), 'utf8');
html = html.replace('<html lang="pt-BR">', '<html lang="pt-BR" class="nativo">')
  .replace(/<meta name="claude:[^>]*>\n/g, '')
  .replace('<link rel="stylesheet" href="css/telas.css">', '<link rel="stylesheet" href="css/telas.css">\n<link rel="stylesheet" href="css/nativo.css">\n<meta http-equiv="Content-Security-Policy" content="default-src \'self\' integris:; img-src \'self\' integris: data:; media-src \'self\' integris:; style-src \'self\' \'unsafe-inline\' https://fonts.googleapis.com; font-src \'self\' https://fonts.gstatic.com; script-src \'self\'">')
  .replace(/<script src="js\/[^"]+"><\/script>\n/g, '')
  .replace('</body>', '<script src="js/regras.js"></script>\n<script src="js/dados-real.js"></script>\n</body>');
fs.writeFileSync(path.join(DESTINO, 'index.html'), html);
console.log('Interface copiada para', DESTINO);
