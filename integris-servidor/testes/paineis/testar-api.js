/* Teste das APIs dos Painéis (paineis.php e aparelho.php) num servidor local com php -S e dados inventados.
   node testar-api.js  → monta tudo numa pasta temporária, roda e apaga. */
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const PORTA = 8791, BASE = `http://127.0.0.1:${PORTA}/app_painel/api/`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paineis-api-'));
execFileSync('node', [path.join(__dirname, 'dados/gerar.js')]);
execFileSync('bash', [path.join(__dirname, 'montar.sh'), dir, String(PORTA)]);
const PD = path.join(dir, 'painel-dados');
const app = path.join(dir, 'public_html/app_painel/app');
fs.mkdirSync(path.join(app, 'receitas'), { recursive: true }); fs.writeFileSync(path.join(app, 'receitas/bolo.webp'), 'webp');
const srv = spawn('php', ['-S', `127.0.0.1:${PORTA}`, '-t', path.join(dir, 'public_html')], { env: { ...process.env, PAINEL_DADOS: PD, PAINEL_DRIVE_URL: `http://127.0.0.1:${PORTA + 1}/` }, stdio: 'ignore' });
const drive = spawn('php', ['-S', `127.0.0.1:${PORTA + 1}`, path.join(__dirname, 'imitacao/drive.php')], { stdio: 'ignore' });

let falhas = 0, n = 0;
const ok = (c, msg) => { n++; if (c) console.log('  ok', msg); else { falhas++; console.log('  FALHOU', msg); } };
const admin = { 'X-Sessao': 'teste-u-marlon', 'Content-Type': 'application/json' };
async function req(rota, { metodo = 'GET', corpo, cab = {} } = {}) {
  const r = await fetch(BASE + rota, { method: metodo, headers: cab, body: corpo === undefined ? undefined : JSON.stringify(corpo), redirect: 'manual' });
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch {}
  return { s: r.status, j, h: r.headers, t };
}

(async () => {
  await new Promise(r => setTimeout(r, 600));
  console.log('Admin (paineis.php)');
  ok((await req('paineis.php?a=lista')).s === 401, 'sem login: 401');
  ok((await req('paineis.php?a=lista', { cab: { 'X-Sessao': 'teste-u-outro' } })).s === 403, 'login de quem não cuida do painel: 403');
  const l = await req('paineis.php?a=lista', { cab: { Authorization: 'Bearer teste-u-marlon' } });
  ok(l.s === 200 && l.j.paineis.length === 3, 'lista com Authorization: Bearer: 3 painéis');
  ok(l.j.paineis[0].id === 'principal' && l.j.paineis[0].nome === 'TV da sala' && l.j.paineis[0].versao, 'o principal é a TV de hoje, com versão');
  ok(l.j.paineis[1].tipo === 'celular' && l.j.paineis[1].versao === '', 'painel novo ainda sem publicado');
  ok((await req('paineis.php?a=publicar&p=principal', { metodo: 'POST', corpo: { canais: [] }, cab: admin })).s === 400, 'o principal não publica por aqui');
  ok((await req('paineis.php?a=publicar&p=nao-existe', { metodo: 'POST', corpo: { canais: [] }, cab: admin })).s === 404, 'painel que não existe: 404');
  const pubCel = { canais: [{ id: 'inicio', n: 'Início' }], tarefas: [{ id: 'tk2', titulo: 'Comprar presente', canais: ['inicio'] }], receitas: [{ id: 'rc1', titulo: 'Bolo', imagem: 'receitas/bolo.webp', canais: [] }],
    lembrancas: [{ id: 'lb2', arquivo: 'lembrancas/praia.jpg', canais: [] }], fundos: [] };
  const pb = await req('paineis.php?a=publicar&p=pn-celular', { metodo: 'POST', corpo: pubCel, cab: admin });
  ok(pb.s === 200 && pb.j.versao, 'publica o painel do celular');
  const pb2 = await req('paineis.php?a=publicar&p=pn-celular', { metodo: 'POST', corpo: pubCel, cab: admin });
  ok(fs.readdirSync(path.join(PD, 'paineis/pn-celular/historico')).length === 1, 'a publicação anterior vai para o histórico');
  ok(JSON.parse(fs.readFileSync(path.join(PD, 'paineis/pn-celular/publicado.json'))).painel.tipo === 'celular', 'o publicado leva o nome e o tipo do painel');
  ok(fs.readFileSync(path.join(PD, 'rascunho.json'), 'utf8').length > 100 && JSON.parse(fs.readFileSync(path.join(PD, 'publicado.json'))).canais.length === 3, 'rascunho e publicado do principal não mudaram');

  console.log('Pareamento com código do Admin');
  const cd = await req('paineis.php?a=codigo', { metodo: 'POST', corpo: { painel: 'pn-celular', tipo: 'celular' }, cab: admin });
  ok(cd.s === 200 && /^\d{6}$/.test(cd.j.codigo), 'código de 6 números');
  ok((await req('aparelho.php?a=parear', { metodo: 'POST', corpo: { codigo: '000000' } })).s === 404, 'código errado: 404');
  const pr = await req('aparelho.php?a=parear', { metodo: 'POST', corpo: { codigo: cd.j.codigo, nome: 'Celular de teste', tipo: 'celular', app: 'android-celular', versao: '1.0.0' } });
  ok(pr.s === 200 && /^pn_[\w-]{40,}$/.test(pr.j.token) && pr.j.painel.id === 'pn-celular', 'pareia e recebe o token do painel do celular');
  ok((await req('aparelho.php?a=parear', { metodo: 'POST', corpo: { codigo: cd.j.codigo } })).s === 404, 'o mesmo código não serve duas vezes');
  ok(!fs.readFileSync(path.join(PD, 'aparelhos.json'), 'utf8').includes(pr.j.token), 'o token não fica gravado (só o hash)');
  const tk = { 'X-Aparelho-Token': pr.j.token, 'X-App-Versao': '1.0.1' };

  console.log('Aparelho pareado');
  ok((await req('aparelho.php?a=info')).s === 401, 'sem token: 401');
  const inf = await req('aparelho.php?a=info', { cab: tk });
  ok(inf.s === 200 && inf.j.painel.tipo === 'celular' && inf.j.versao === pb2.j.versao, 'info: painel e versão do publicado');
  const pu = await req('aparelho.php?a=publicado', { cab: tk });
  ok(pu.s === 200 && pu.j.tarefas.length === 1 && pu.j.painel.nome === 'Celular da Débora', 'publicado do painel dele');
  ok((await req('aparelho.php?a=publicado', { cab: { ...tk, 'If-None-Match': pu.h.get('etag') } })).s === 304, 'sem mudança: 304');
  const md = await req('aparelho.php?a=midias', { cab: tk });
  ok(md.s === 200 && md.j.midias.some(m => m.c === 'receitas/bolo.webp' && !m.drive) && md.j.midias.some(m => m.c === 'lembrancas/praia.jpg' && m.drive), 'lista de mídias: do servidor e do Drive');
  ok(!md.j.midias.some(m => m.c === 'lembrancas/parque.jpg'), 'só as mídias deste painel');
  const m1 = await req('aparelho.php?a=midia&c=' + encodeURIComponent('receitas/bolo.webp'), { cab: tk });
  ok(m1.s === 302 && m1.h.get('location') === '../app/receitas/bolo.webp', 'mídia do servidor: redireciona para o arquivo público');
  ok((await req('aparelho.php?a=midia&c=' + encodeURIComponent('lembrancas/parque.jpg'), { cab: tk })).s === 404, 'mídia de outro painel: 404');
  ok((await req('aparelho.php?a=midia&c=' + encodeURIComponent('../api/aparelho.php'), { cab: tk })).s === 404, 'caminho estranho: 404');
  ok((await req('aparelho.php?a=midia&c=' + encodeURIComponent('lembrancas/praia.jpg'), { cab: tk })).s === 503, 'Drive sem permissão no teste: 503 (sem entregar chave)');
  fs.mkdirSync(path.join(PD, 'cache'), { recursive: true });
  fs.writeFileSync(path.join(PD, 'cache/google-token.json'), JSON.stringify({ token: 'chave-de-teste', vence: Math.floor(Date.now() / 1000) + 3600 }));
  const dv = await req('aparelho.php?a=midia&c=' + encodeURIComponent('lembrancas/praia.jpg'), { cab: { ...tk, Range: 'bytes=10-19' } });
  ok(dv.s === 206 && dv.t === '0123456789' && dv.h.get('content-range') === 'bytes 10-19/1000', 'mídia do Drive em pedaços: 206 com Content-Range');
  const dt = await req('aparelho.php?a=midia&c=' + encodeURIComponent('lembrancas/praia.jpg'), { cab: tk });
  ok(dt.s === 200 && dt.t.length === 1000 && !/chave-de-teste/.test(JSON.stringify([...dt.h])), 'mídia do Drive inteira, sem a chave nos cabeçalhos');
  const lista = await req('paineis.php?a=aparelhos', { cab: admin });
  const meu = lista.j.aparelhos.find(a => a.nome === 'Celular de teste');
  ok(meu && meu.versao === '1.0.1' && meu.tipo === 'celular' && !('hash' in meu), 'Admin vê o aparelho, a versão do app, sem o hash');

  console.log('Pareamento com código na tela do aparelho');
  const pd = await req('aparelho.php?a=pedir', { metodo: 'POST', corpo: { nome: 'TV do quarto', tipo: 'tv', app: 'android-tv', versao: '1.0.0' } });
  ok(pd.s === 200 && /^\d{6}$/.test(pd.j.codigo) && pd.j.segredo, 'o aparelho pede um código');
  ok((await req('aparelho.php?a=esperar', { metodo: 'POST', corpo: { codigo: pd.j.codigo, segredo: pd.j.segredo } })).j.pronto === false, 'ainda não aprovado');
  ok((await req('aparelho.php?a=esperar', { metodo: 'POST', corpo: { codigo: pd.j.codigo, segredo: 'x' } })).s === 404, 'sem o segredo não espera');
  const ap = await req('paineis.php?a=aprovar', { metodo: 'POST', corpo: { codigo: pd.j.codigo, painel: 'principal' }, cab: admin });
  ok(ap.s === 200 && ap.j.aparelho.painel === 'principal' && ap.j.aparelho.nome === 'TV do quarto', 'Admin aprova no painel principal');
  const es = await req('aparelho.php?a=esperar', { metodo: 'POST', corpo: { codigo: pd.j.codigo, segredo: pd.j.segredo } });
  ok(es.j.pronto === true && es.j.token && es.j.painel.id === 'principal', 'o aparelho recebe o token');
  ok((await req('aparelho.php?a=esperar', { metodo: 'POST', corpo: { codigo: pd.j.codigo, segredo: pd.j.segredo } })).s === 404, 'o token sai uma vez só');
  const pu2 = await req('aparelho.php?a=publicado', { cab: { 'X-Aparelho-Token': es.j.token } });
  ok(pu2.s === 200 && pu2.j.canais.length === 3 && pu2.j.painel.nome === 'TV da sala', 'a TV lê o publicado de hoje (principal)');
  const md2 = await req('aparelho.php?a=midias', { cab: { 'X-Aparelho-Token': es.j.token } });
  ok(md2.j.midias.some(m => m.c === 'lembrancas/praia.jpg'), 'mídias do principal');

  console.log('Desconectar e trocar de painel');
  const tv = (await req('paineis.php?a=aparelhos', { cab: admin })).j.aparelhos.find(a => a.nome === 'TV do quarto');
  ok((await req('paineis.php?a=aparelho', { metodo: 'POST', corpo: { id: tv.id, nome: 'TV do quarto 2', painel: 'pn-escritorio' }, cab: admin })).j.aparelho.painel === 'pn-escritorio', 'renomeia e troca o painel');
  ok((await req('aparelho.php?a=info', { cab: { 'X-Aparelho-Token': es.j.token } })).j.painel.id === 'pn-escritorio', 'o aparelho passa a ver o outro painel');
  ok((await req('paineis.php?a=desconectar', { metodo: 'POST', corpo: { id: tv.id }, cab: admin })).j.aparelho.revogado, 'Admin desconecta');
  const rv = await req('aparelho.php?a=publicado', { cab: { 'X-Aparelho-Token': es.j.token } });
  ok(rv.s === 401 && rv.j.desconectado, 'token desconectado: 401 na hora');
  ok((await req('aparelho.php?a=sair', { metodo: 'POST', cab: tk })).j.ok && (await req('aparelho.php?a=info', { cab: tk })).s === 401, 'o próprio aparelho sai');

  console.log('Telas do aparelho e limites');
  const pc = await req('aparelho.php?a=pacote&tipo=tv');
  ok(pc.s === 200 && pc.j.arquivos.some(a => a.c === 'app/js/app.js') && !pc.j.arquivos.some(a => /\.php$|boot\.js|salvar-online/.test(a.c)) && pc.j.versao, 'pacote: só telas, sem php nem o boot do login');
  for (let i = 0; i < 9; i++) await req('aparelho.php?a=parear', { metodo: 'POST', corpo: { codigo: '11111' + i } });
  ok((await req('aparelho.php?a=parear', { metodo: 'POST', corpo: { codigo: '123456' } })).s === 429, 'muitas tentativas erradas: 429');
  srv.kill(); drive.kill(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(falhas ? `\n${falhas} de ${n} FALHARAM` : `\n${n} testes, todos ok`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); srv.kill(); drive.kill(); process.exit(1); });
