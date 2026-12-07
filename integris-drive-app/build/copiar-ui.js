/* Copia a interface da prévia (integris-agente) para o app, em modo nativo:
   sem a área de trabalho falsa, sem o simulador e sem os dados fictícios. */
const fs = require('fs');
const path = require('path');
const ORIGEM = path.join(__dirname, '..', '..', 'integris-agente');
const DESTINO = path.join(__dirname, '..', 'ui');
const FORA = ['simulador.js', 'dados.js', 'casos.js'];
// para qual sistema: o do computador que gera o app (ou INTEGRIS_SO=win32 para testar)
const WIN = (process.env.INTEGRIS_SO || process.platform) === 'win32';
// textos da interface que falam do Mac viram os do Windows (só textos: "Mac" sozinho, sem mexer em nomes como iniciarComMac)
const TEXTOS_WIN = [
  [/Keychain do Mac/g, 'Gerenciador de Credenciais do Windows'],
  [/launchd · /g, 'Inicialização do Windows · '],
  [/Abrir com o Mac/g, 'Abrir com o Windows'],
  [/\bmacOS\b/g, 'Windows'],
  [/\bFinder\b/g, 'Explorador'],
  [/\bMac\b/g, 'PC'],
  [/⌘/g, 'Ctrl+']
];

fs.rmSync(DESTINO, { recursive: true, force: true });
fs.mkdirSync(path.join(DESTINO, 'js'), { recursive: true });
fs.cpSync(path.join(ORIGEM, 'css'), path.join(DESTINO, 'css'), { recursive: true });
for (const f of fs.readdirSync(path.join(ORIGEM, 'js'))) {
  if (FORA.includes(f)) continue;
  let js = fs.readFileSync(path.join(ORIGEM, 'js', f), 'utf8');
  if (WIN) for (const [de, para] of TEXTOS_WIN) js = js.replace(de, para);
  fs.writeFileSync(path.join(DESTINO, 'js', f), js);
}
fs.copyFileSync(path.join(__dirname, 'nativo.css'), path.join(DESTINO, 'css', 'nativo.css'));
fs.mkdirSync(path.join(DESTINO, 'img'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'integris-logo.png'), path.join(DESTINO, 'img', 'integris.png')); // logo do Integris (tela de entrar)

// no Windows o Git pode baixar com quebra de linha CRLF: normaliza antes de trocar
let html = fs.readFileSync(path.join(ORIGEM, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
html = html.replace('<html lang="pt-BR">', '<html lang="pt-BR" class="nativo' + (WIN ? ' win' : '') + '">')
  .replace(/<meta name="claude:[^>]*>\n/g, '')
  .replace('<link rel="stylesheet" href="css/telas.css">', '<link rel="stylesheet" href="css/telas.css">\n<link rel="stylesheet" href="css/nativo.css">\n<meta http-equiv="Content-Security-Policy" content="default-src \'self\' integris:; img-src \'self\' integris: data:; media-src \'self\' integris:; style-src \'self\' \'unsafe-inline\' https://fonts.googleapis.com; font-src \'self\' https://fonts.gstatic.com; script-src \'self\'">')
  .replace(/<script src="js\/[^"]+"><\/script>\n/g, '')
  .replace('</body>', '<script src="js/regras.js"></script>\n<script src="js/dados-real.js"></script>\n</body>');
// confere: no app só podem carregar direto as regras e o dados-real (o resto vem depois dos dados reais)
const scripts = html.match(/<script src="[^"]+"/g) || [];
if (scripts.length !== 2 || !html.includes('js/dados-real.js') || !html.includes('Content-Security-Policy')) {
  console.error('A cópia da interface não ficou certa:', scripts);
  process.exit(1);
}
fs.writeFileSync(path.join(DESTINO, 'index.html'), html);
console.log('Interface copiada para', DESTINO, WIN ? '(Windows)' : '(Mac)');
