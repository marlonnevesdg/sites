// node test/regras.test.js
const R = require('../js/regras.js');
const casos = require('../js/casos.js')(R);
let falhas = 0;
for (const [nome, fn] of casos) {
  let ok = false;
  try { ok = fn() === true || !!fn(); } catch (e) { ok = false; }
  console.log((ok ? '  ok   ' : '  FALHA ') + nome);
  if (!ok) falhas++;
}
console.log(`\n${casos.length - falhas}/${casos.length} passaram`);
process.exit(falhas ? 1 : 0);
