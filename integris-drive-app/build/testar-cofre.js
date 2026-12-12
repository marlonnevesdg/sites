/* Cofre da sessão (12/12/2026): no Mac o app não pode tocar no Chaveiro.
   O app do Mac tem assinatura ad-hoc (sem certificado da Apple): o Chaveiro pede permissão e o
   safeStorage para o app inteiro esperando a resposta (foi o que travou o app no Mac).
   Roda com: node build/testar-cofre.js */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criarCofre } = require('../motor/cofre');
const { Integris } = require('../motor/integris');

let falhas = 0;
const ok = (cond, txt) => { console.log((cond ? '✓ ' : '✗ ') + txt); if (!cond) falhas++; };

// safeStorage de mentira: anota cada chamada
function falso() {
  const chamadas = [];
  return {
    chamadas,
    isEncryptionAvailable: () => { chamadas.push('disponivel'); return true; },
    encryptString: (t) => { chamadas.push('cifrar'); return Buffer.from('X' + Buffer.from(t).toString('base64')); },
    decryptString: (b) => { chamadas.push('decifrar'); return Buffer.from(b.toString().slice(1), 'base64').toString(); }
  };
}

// Mac: guarda e lê sem nenhuma chamada ao Chaveiro
const ssMac = falso();
const mac = criarCofre({ plataforma: 'darwin', safeStorage: ssMac });
ok(mac.disponivel() === true, 'Mac: dá para guardar a sessão');
ok(mac.decifrar(mac.cifrar('{"a":1}')) === '{"a":1}', 'Mac: o que guarda volta igual');
ok(ssMac.chamadas.length === 0, 'Mac: nenhuma chamada ao Chaveiro: ' + JSON.stringify(ssMac.chamadas));

// Windows: continua cifrando pelo sistema (DPAPI)
const ssWin = falso();
const win = criarCofre({ plataforma: 'win32', safeStorage: ssWin });
const cif = win.cifrar('segredo');
ok(!cif.toString().includes('segredo') && win.decifrar(cif) === 'segredo', 'Windows: cifra pelo sistema');
ok(ssWin.chamadas.includes('cifrar') && ssWin.chamadas.includes('decifrar'), 'Windows: usa o safeStorage');

// a conta no Mac: a sessão fica guardada (só para o usuário) e volta ao abrir de novo
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cofre-'));
const c1 = new Integris({ pasta, cofre: criarCofre({ plataforma: 'darwin', safeStorage: falso() }), buscar: async () => { throw new Error('sem rede'); } });
c1.sessao = { refresh_token: 'renova-1', user: { id: 'u-1', email: 'a@b.c' }, expira: 0 };
c1.guardar();
const arq = path.join(pasta, 'conta.bin');
ok(fs.existsSync(arq), 'Mac: a sessão foi guardada');
if (process.platform !== 'win32') ok((fs.statSync(arq).mode & 0o777) === 0o600, 'o arquivo da sessão só o usuário lê: ' + (fs.statSync(arq).mode & 0o777).toString(8));
const c2 = new Integris({ pasta, cofre: criarCofre({ plataforma: 'darwin', safeStorage: falso() }), buscar: async () => { throw new Error('sem rede'); } });
ok(c2.logado && c2.email === 'a@b.c', 'Mac: ao abrir de novo continua com a conta');

// sessão antiga (cifrada pelo Chaveiro) não trava nem quebra: só pede o login de novo
fs.writeFileSync(arq, Buffer.from([0x76, 0x31, 0x30, 0xff, 0x00, 0x12]));
const c3 = new Integris({ pasta, cofre: criarCofre({ plataforma: 'darwin', safeStorage: falso() }), buscar: async () => { throw new Error('sem rede'); } });
ok(!c3.logado, 'Mac: sessão antiga do Chaveiro só pede o login de novo');
fs.rmSync(pasta, { recursive: true, force: true });

if (falhas) { console.error(falhas + ' falha(s)'); process.exit(1); }
console.log('Cofre OK');
