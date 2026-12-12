/* Canal local entre o Integris Launcher e os apps (12/12/2026).
   Cada app instalado roda no próprio processo (aplicativo próprio no Mac e no Windows). O Launcher continua sendo o
   dono do login e das regras de arquivo; os apps pedem por aqui. Socket Unix (Mac/Linux) ou pipe (Windows), só deste
   usuário: a primeira mensagem do app é a chave guardada em <dados>/canal.chave (só o usuário lê).
   Moldura: [4 bytes tamanho do JSON][4 bytes quantos pedaços de bytes][JSON][para cada pedaço: 8 bytes tamanho + bytes].
   Buffer, Uint8Array e ArrayBuffer podem ir em qualquer lugar dos dados e chegam como Buffer. */
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const ARQ_CHAVE = 'canal.chave';

function enderecoDoCanal(pasta) {
  const h = crypto.createHash('sha1').update(path.resolve(pasta)).digest('hex').slice(0, 16);
  if (process.platform === 'win32') return '\\\\.\\pipe\\integris-launcher-' + h;
  const p = path.join(pasta, 'canal.sock');
  return p.length < 100 ? p : path.join(os.tmpdir(), 'integris-' + h + '.sock'); // o Mac aceita até ~104 letras
}

/* ---------- moldura ---------- */
// Buffer.toJSON roda antes do replacer: troca os Buffers por marcas antes de serializar
function semBuffers(v, pedacos) {
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) { pedacos.push(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); return { __b: pedacos.length - 1 }; }
  if (v instanceof ArrayBuffer) { pedacos.push(Buffer.from(v)); return { __b: pedacos.length - 1 }; }
  if (Array.isArray(v)) return v.map(x => semBuffers(x, pedacos));
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = semBuffers(v[k], pedacos); return o; }
  return v;
}
function moldura(msg) {
  const pedacos = [];
  const j = Buffer.from(JSON.stringify(semBuffers(msg, pedacos)), 'utf8');
  const cab = Buffer.alloc(8); cab.writeUInt32BE(j.length, 0); cab.writeUInt32BE(pedacos.length, 4);
  const partes = [cab, j];
  for (const p of pedacos) { const t = Buffer.alloc(8); t.writeBigUInt64BE(BigInt(p.length)); partes.push(t, p); }
  return partes;
}
function comBuffers(v, pedacos) {
  if (Array.isArray(v)) return v.map(x => comBuffers(x, pedacos));
  if (v && typeof v === 'object') {
    if (Object.keys(v).length === 1 && Number.isInteger(v.__b)) return pedacos[v.__b];
    const o = {}; for (const k of Object.keys(v)) o[k] = comBuffers(v[k], pedacos); return o;
  }
  return v;
}
function escrever(sock, msg) { for (const p of moldura(msg)) sock.write(p); }

/* lê molduras de um socket e chama aoChegar(msg) */
function leitor(sock, aoChegar) {
  let fila = [], total = 0;
  const tirar = (n) => {
    const saida = Buffer.allocUnsafe(n); let feito = 0;
    while (feito < n) {
      const c = fila[0]; const quanto = Math.min(c.length, n - feito);
      c.copy(saida, feito, 0, quanto); feito += quanto;
      if (quanto === c.length) fila.shift(); else fila[0] = c.subarray(quanto);
    }
    total -= n; return saida;
  };
  let estado = null; // { jsonLen, n, json, pedacos, falta }
  sock.on('data', (d) => {
    fila.push(d); total += d.length;
    for (;;) {
      if (!estado) {
        if (total < 8) return;
        const cab = tirar(8); estado = { jsonLen: cab.readUInt32BE(0), n: cab.readUInt32BE(4), json: null, pedacos: [], tam: null };
      }
      if (estado.json === null) { if (total < estado.jsonLen) return; estado.json = tirar(estado.jsonLen).toString('utf8'); }
      while (estado.pedacos.length < estado.n) {
        if (estado.tam === null) { if (total < 8) return; estado.tam = Number(tirar(8).readBigUInt64BE()); }
        if (total < estado.tam) return;
        estado.pedacos.push(tirar(estado.tam)); estado.tam = null;
      }
      let msg = null;
      try { msg = comBuffers(JSON.parse(estado.json), estado.pedacos); } catch (e) { sock.destroy(); return; }
      estado = null;
      aoChegar(msg);
    }
  });
}

/* ---------- Launcher ---------- */
async function criarServidorCanal({ pasta, tratar }) {
  fs.mkdirSync(pasta, { recursive: true });
  const chave = crypto.randomBytes(32).toString('hex');
  const arqChave = path.join(pasta, ARQ_CHAVE);
  fs.writeFileSync(arqChave, chave, { mode: 0o600 });
  try { fs.chmodSync(arqChave, 0o600); } catch (e) { /* Windows */ }
  const endereco = enderecoDoCanal(pasta);
  if (process.platform !== 'win32') { try { fs.rmSync(endereco, { force: true }); } catch (e) { /* nada */ } }
  const clientes = new Set();
  const certa = Buffer.from(chave);

  const servidor = net.createServer((sock) => {
    const cliente = { sock, aceito: false };
    sock.on('error', () => {});
    sock.on('close', () => clientes.delete(cliente));
    leitor(sock, async (msg) => {
      if (!cliente.aceito) {
        const dada = Buffer.from(String(msg && msg.chave || ''));
        if (dada.length !== certa.length || !crypto.timingSafeEqual(dada, certa)) { sock.destroy(); return; }
        cliente.aceito = true; clientes.add(cliente);
        escrever(sock, { aceito: true });
        return;
      }
      if (!msg || msg.id == null) return;
      try { escrever(sock, { id: msg.id, valor: await tratar(String(msg.tipo), msg.dados, cliente) }); }
      catch (e) { if (!sock.destroyed) escrever(sock, { id: msg.id, erro: e && e.message || String(e) }); }
    });
  });
  await new Promise((res, rej) => { servidor.once('error', rej); servidor.listen(endereco, res); });
  if (process.platform !== 'win32') { try { fs.chmodSync(endereco, 0o600); } catch (e) { /* nada */ } }
  return {
    endereco, clientes,
    enviarA(filtro, tipo, dados) { for (const c of clientes) if (filtro(c) && !c.sock.destroyed) escrever(c.sock, { recado: true, tipo, dados }); },
    fechar() { for (const c of clientes) c.sock.destroy(); return new Promise(res => servidor.close(() => res())); }
  };
}

/* ---------- app ---------- */
function conectarCanal({ pasta, endereco, aoReceber, aoFechar }) {
  return new Promise((resolve, reject) => {
    let chave;
    try { chave = fs.readFileSync(path.join(pasta, ARQ_CHAVE), 'utf8'); } catch (e) { reject(new Error('O Integris Launcher não está aberto')); return; }
    const sock = net.connect(endereco || enderecoDoCanal(pasta));
    const pendentes = new Map();
    let proximo = 1, aceito = false;
    sock.on('error', (e) => { if (!aceito) reject(new Error('O Integris Launcher não está aberto')); });
    sock.on('close', () => {
      for (const p of pendentes.values()) p.reject(new Error('O Integris Launcher fechou'));
      pendentes.clear();
      if (!aceito) reject(new Error('O Integris Launcher recusou a conexão'));
      else if (aoFechar) aoFechar();
    });
    sock.on('connect', () => escrever(sock, { chave }));
    leitor(sock, (msg) => {
      if (!aceito) {
        if (msg && msg.aceito) {
          aceito = true;
          resolve({
            pedir(tipo, dados) {
              return new Promise((res, rej) => {
                const id = proximo++;
                pendentes.set(id, { resolve: res, reject: rej });
                escrever(sock, { id, tipo, dados: dados === undefined ? null : dados });
              });
            },
            fechar() { sock.destroy(); }
          });
        }
        return;
      }
      if (msg.recado) { if (aoReceber) aoReceber(msg.tipo, msg.dados); return; }
      const p = pendentes.get(msg.id); if (!p) return;
      pendentes.delete(msg.id);
      if (msg.erro !== undefined) p.reject(new Error(msg.erro)); else p.resolve(msg.valor);
    });
  });
}

module.exports = { criarServidorCanal, conectarCanal, enderecoDoCanal };
