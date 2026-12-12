/* As páginas do aparelho (tela/index.html e tela/celular.html) carregam os mesmos scripts da TV (app/index.html).
   Script novo na TV e esquecido aqui = painel quebrado no aparelho. node conferir-telas.js */
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '../../app_painel');
const scripts = arq => [...fs.readFileSync(path.join(APP, arq), 'utf8').matchAll(/data-src="([^"?]+)/g)].map(m => m[1]);
const tv = scripts('app/index.html');
let falhas = 0;
for (const [arq, extra] of [['tela/index.html', []], ['tela/celular.html', ['js/celular.js']]]){
  const t = scripts(arq), esperado = [...tv, ...extra];
  const ok = JSON.stringify(t) === JSON.stringify(esperado);
  console.log((ok ? '  ok ' : '  FALHOU ') + arq + (ok ? '' : `\n    falta: ${esperado.filter(x => !t.includes(x)).join(', ') || '-'}\n    sobra: ${t.filter(x => !esperado.includes(x)).join(', ') || '-'}`));
  if (!ok) falhas++;
}
process.exit(falhas ? 1 : 0);
