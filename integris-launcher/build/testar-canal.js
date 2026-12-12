/* Canal local entre o Launcher e os apps (12/12/2026). Roda com: node build/testar-canal.js */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criarServidorCanal, conectarCanal } = require('../motor/canal');

let falhas = 0;
const ok = (cond, txt) => { console.log((cond ? '✓ ' : '✗ ') + txt); if (!cond) falhas++; };

(async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'canal-'));
  const recebidosPeloApp = [];
  const servidor = await criarServidorCanal({
    pasta,
    tratar: async (tipo, dados, cliente) => {
      if (tipo === 'eco') return dados;
      if (tipo === 'ola') { cliente.id = dados.id; return true; }
      if (tipo === 'quebra') throw new Error('Não deu');
      throw new Error('Tipo desconhecido');
    }
  });
  const chave = path.join(pasta, 'canal.chave');
  ok(fs.existsSync(chave) && (process.platform === 'win32' || (fs.statSync(chave).mode & 0o777) === 0o600), 'a chave do canal só o usuário lê');

  const app = await conectarCanal({ pasta, aoReceber: (tipo, dados) => recebidosPeloApp.push([tipo, dados]) });
  const b = Buffer.from([1, 2, 3, 250]);
  const volta = await app.pedir('eco', { a: 1, texto: 'olá', b, dentro: [{ u8: new Uint8Array([9, 8]) }] });
  ok(volta.a === 1 && volta.texto === 'olá' && Buffer.isBuffer(volta.b) && volta.b.equals(b) && Buffer.from(volta.dentro[0].u8).equals(Buffer.from([9, 8])), 'pedido com bytes vai e volta igual');

  let erro = null;
  try { await app.pedir('quebra', {}); } catch (e) { erro = e.message; }
  ok(erro === 'Não deu', 'erro do Launcher chega como erro no app: ' + erro);

  const grande = Buffer.alloc(20 * 1024 * 1024, 7);
  const g = await app.pedir('eco', { grande });
  ok(Buffer.isBuffer(g.grande) && g.grande.length === grande.length && g.grande[grande.length - 1] === 7, '20 MB vão e voltam');

  // pedidos ao mesmo tempo não se misturam
  const varios = await Promise.all([1, 2, 3, 4, 5].map(n => app.pedir('eco', { n })));
  ok(varios.map(v => v.n).join() === '1,2,3,4,5', 'pedidos ao mesmo tempo não se misturam');

  await app.pedir('ola', { id: 'teste' });
  servidor.enviarA(c => c.id === 'teste', 'navegar', { url: 'integris://apps/app_teste/' });
  await new Promise(r => setTimeout(r, 200));
  ok(recebidosPeloApp.length === 1 && recebidosPeloApp[0][0] === 'navegar' && recebidosPeloApp[0][1].url === 'integris://apps/app_teste/', 'o Launcher manda recado para o app');

  // quem não tem a chave é recusado
  const outra = fs.mkdtempSync(path.join(os.tmpdir(), 'canal-outro-'));
  fs.writeFileSync(path.join(outra, 'canal.chave'), 'chave-errada');
  if (process.platform !== 'win32') fs.symlinkSync(path.join(pasta, 'canal.sock'), path.join(outra, 'canal.sock'));
  let recusado = false;
  try { const intruso = await conectarCanal({ pasta: outra, endereco: servidor.endereco }); await intruso.pedir('eco', { a: 1 }); } catch (e) { recusado = true; }
  ok(recusado, 'quem não tem a chave é recusado');

  // sem Launcher: conectar falha (o app liga o Launcher)
  let semServidor = false;
  try { await conectarCanal({ pasta: fs.mkdtempSync(path.join(os.tmpdir(), 'canal-vazio-')) }); } catch (e) { semServidor = true; }
  ok(semServidor, 'sem o Launcher rodando, conectar falha');

  app.fechar();
  await servidor.fechar();
  fs.rmSync(pasta, { recursive: true, force: true });
  if (falhas) { console.error(falhas + ' falha(s)'); process.exit(1); }
  console.log('Canal OK');
})().catch(e => { console.error(e); process.exit(1); });
