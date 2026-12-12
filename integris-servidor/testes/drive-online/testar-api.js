/* Testes do Integris Drive online (app_drive/api.php) com um Google Drive de mentira e o PHP local.
   Rodar:  node integris-servidor/testes/drive-online/testar-api.js
   Sobe o google-falso.js e o php -S numa cópia do site (site/), com o app_drive copiado do repositório. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFileSync } = require('child_process');

const AQUI = __dirname;
const APP = path.join(AQUI, '..', '..', 'app_drive');
const P_PHP = 18090, P_G = 18091;
let falhas = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) falhas++; };
const esperar = (ms) => new Promise(r => setTimeout(r, ms));

function prepararSite() {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-online-'));
  fs.cpSync(path.join(AQUI, 'site'), site, { recursive: true });
  fs.mkdirSync(path.join(site, 'integris-dados'), { recursive: true });
  fs.cpSync(APP, path.join(site, 'public_html', 'app_drive'), { recursive: true, filter: (f) => !f.includes('_gerar') });
  return site;
}
function subir(site) {
  const g = spawn(process.execPath, [path.join(AQUI, 'google-falso.js'), String(P_G)], { stdio: 'ignore' });
  const php = spawn('php', ['-S', '127.0.0.1:' + P_PHP, '-t', path.join(site, 'public_html')], {
    stdio: 'ignore', env: Object.assign({}, process.env, { DRIVE_API: 'http://127.0.0.1:' + P_G + '/drive/v3/', PAINEL_DADOS: path.join(site, 'painel-dados') })
  });
  return () => { g.kill(); php.kill(); };
}
const URL_APP = 'http://127.0.0.1:' + P_PHP + '/app_drive/';
async function api(rota, corpo, quem = 'marlon') {
  const r = await fetch(URL_APP + 'api.php?' + rota, { method: corpo ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, quem ? { 'X-Sessao': quem } : {}), body: corpo ? JSON.stringify(corpo) : undefined });
  const j = await r.json().catch(() => ({}));
  return Object.assign(j, { _status: r.status });
}
const google = async () => (await fetch('http://127.0.0.1:' + P_G + '/_estado')).json();
function achar(n, c) { if (n.c === c) return n; for (const f of n.filhos || []) { const a = achar(f, c); if (a) return a; } return null; }
function nomes(n, out = []) { out.push(n.nome); (n.filhos || []).forEach(f => nomes(f, out)); return out; }

(async () => {
  const site = prepararSite();
  const parar = subir(site);
  try {
    await esperar(900);
    const sem = await api('a=snapshot', null, null);
    ok(sem._status === 401, 'sem login: 401');

    let s = await api('a=snapshot&nome=Marlon');
    ok(s.conta && s.conta.pasta === 'Marlon', 'a pasta da conta é a que já existia no Drive (Integris › Integris Drive › Marlon): ' + JSON.stringify(s.conta));
    const todos = nomes(s.arvore);
    ok(['Pessoal', 'Imagens', 'foto.png', 'clip.mp4', '« Lixeira', '» Triagem', 'contrato.pdf'].every(n => todos.includes(n)), 'a árvore traz o perfil, as áreas, a » Triagem e a « Lixeira');
    ok(!todos.some(n => n.startsWith('.') || n.startsWith('#') || n === '≈ Backup' || /\.player$/.test(n) || n === 'segredo.txt' || n === 'carta.txt' || n === 'perfil.json'),
      'oculto, #, ≈ Backup, .player e o que está dentro deles não aparecem: ' + todos.filter(n => /^[.#≈]|player$/.test(n)).join(', '));
    ok(!todos.includes('Armazém') && !todos.includes('lista.json'), 'o que outro app criou na pasta Integris não aparece');
    let g = await google();
    ok(g.arqs.filter(f => f.name === 'Integris' && f.parents[0] === 'root').length === 1, 'não criou outra pasta Integris (usou a do sistema)');
    ok(!JSON.stringify(s).includes('token-do-painel'), 'a chave do Google nunca vai para o navegador');

    const foto = achar(s.arvore, 'Pessoal/Imagens/foto.png');
    ok(foto && foto.midia && foto.previa && /^api\.php\?a=arquivo&id=[^&]+&e=\d+&k=[0-9a-f]{32}$/.test(foto.midia), 'arquivo com endereço assinado (midia e prévia): ' + (foto && foto.midia));
    let r = await fetch(URL_APP + foto.midia);
    const corpoFoto = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200 && corpoFoto.slice(1, 4).toString() === 'PNG' && r.headers.get('content-type') === 'image/png', 'o endereço assinado entrega a foto do Drive');
    r = await fetch(URL_APP + foto.previa);
    ok(r.status === 200 && /image/.test(r.headers.get('content-type') || ''), 'a prévia vem da miniatura do Google');
    const clip = achar(s.arvore, 'Pessoal/Videos/clip.mp4');
    r = await fetch(URL_APP + clip.midia, { headers: { Range: 'bytes=100-199' } });
    const pedaco = Buffer.from(await r.arrayBuffer());
    ok(r.status === 206 && r.headers.get('content-range') === 'bytes 100-199/5000' && pedaco.length === 100, 'vídeo em pedaços (Range): ' + r.status + ' ' + r.headers.get('content-range'));
    r = await fetch(URL_APP + foto.midia.replace(/k=[0-9a-f]{4}/, 'k=0000'));
    ok(r.status === 404, 'assinatura errada: 404');
    r = await fetch(URL_APP + foto.midia.replace(/e=\d+/, 'e=1000'));
    ok(r.status === 404, 'endereço vencido: 404');
    const nota = achar(s.arvore, 'Pessoal/Documentos/nota.txt');
    ok(nota && !nota.midia, 'texto sem endereço de mídia (só imagem, vídeo, áudio e PDF)');
    ok(achar(s.arvore, 'Pessoal/Documentos/Planilha').google === true, 'arquivo do Google (Planilhas) marcado como google');

    // um arquivo que foi para uma pasta oculta deixa de abrir, mesmo com o endereço antigo
    const oculta = g.arqs.find(f => f.name === '.oculta');
    const idClip = new URL(clip.midia, URL_APP).searchParams.get('id');
    await fetch('http://127.0.0.1:' + P_G + '/drive/v3/files/' + idClip + '?addParents=' + oculta.id + '&removeParents=' + g.arqs.find(f => f.id === idClip).parents[0], { method: 'PATCH', headers: { Authorization: 'Bearer token-do-painel' }, body: '{}' });
    r = await fetch(URL_APP + clip.midia);
    ok(r.status === 404, 'arquivo levado para pasta oculta: o endereço antigo não abre mais (404)');

    // caminhos proibidos
    for (const c of ['Pessoal/.oculta/segredo.txt', 'Pessoal/#Particular/carta.txt', 'Pessoal/≈ Backup/perfil.json', 'Pessoal/../Marlon', 'Pessoal/Imagens/foto.png.player']) {
      const x = await api('a=link', { caminho: c });
      ok(x._status === 403, 'caminho recusado: ' + c + ' (' + x._status + ')');
    }
    const lk = await api('a=link', { caminho: 'Pessoal/Imagens/foto.png' });
    ok(lk.ok && /^https:\/\/drive\.google\.com\//.test(lk.link), 'abrir no Google Drive: ' + lk.link);

    // apagar = « Lixeira do perfil, com o caminho
    let x = await api('a=lixeira', { caminho: 'Pessoal/Documentos/nota.txt' });
    ok(x.ok && x.caminho === 'Pessoal/« Lixeira/Documentos/nota.txt', 'apagar leva para a « Lixeira do perfil com o caminho: ' + JSON.stringify(x));
    s = await api('a=snapshot&nome=Marlon');
    ok(achar(s.arvore, 'Pessoal/« Lixeira/Documentos/nota.txt') && !achar(s.arvore, 'Pessoal/Documentos/nota.txt'), 'a árvore mostra o arquivo na « Lixeira');
    // outro arquivo com o mesmo nome: não substitui o que já está na Lixeira
    g = await google();
    const docs = g.arqs.find(f => f.name === 'Documentos' && !f.trashed);
    await fetch('http://127.0.0.1:' + P_G + '/drive/v3/files', { method: 'POST', headers: { Authorization: 'Bearer token-do-painel' }, body: JSON.stringify({ name: 'nota.txt', mimeType: 'text/plain', parents: [docs.id] }) });
    x = await api('a=lixeira', { caminho: 'Pessoal/Documentos/nota.txt' });
    ok(x.ok && /^Pessoal\/« Lixeira\/Documentos\/nota \(\d{4}\.\d{2}\.\d{2} \d{2}\.\d{2}\.\d{2}\)\.txt$/.test(x.caminho), 'mesmo nome na Lixeira: entra com a data, sem substituir: ' + x.caminho);
    x = await api('a=lixeira', { caminho: 'Pessoal/« Lixeira/Documentos/nota.txt' });
    ok(x._status === 403 && /PC/.test(x.erro), 'apagar de vez (de dentro da Lixeira) só no PC: ' + x.erro);
    x = await api('a=lixeira', { caminho: 'Pessoal' });
    ok(x._status === 403, 'a pasta do perfil não vai para a Lixeira');
    x = await api('a=lixeira', { caminho: 'Pessoal/» Triagem' });
    ok(x._status === 403, 'a » Triagem não vai para a Lixeira');
    x = await api('a=lixeira', { caminho: 'Pessoal/Subs/Perfis/Loja/Imagens/logo.png' });
    ok(x.ok && x.caminho === 'Pessoal/Subs/Perfis/Loja/« Lixeira/Imagens/logo.png', 'sub-perfil: vai para a « Lixeira do sub-perfil: ' + x.caminho);
    g = await google();
    ok(!g.pedidos.some(p => p.startsWith('DELETE')) && !g.pedidos.some(p => /trashed%22%3Atrue|"trashed":true/.test(p)), 'nada é apagado nem mandado para a lixeira do Google');

    // criar perfil e pastas
    x = await api('a=criarPerfil', { perfil: { nome: 'ProLife' } });
    ok(x.ok && x.pasta === 'ProLife' && x.criadas === 3, 'cria a pasta do perfil com a » Triagem e a « Lixeira: ' + JSON.stringify(x));
    x = await api('a=criarPerfil', { perfil: { nome: 'ProLife' } });
    ok(x.ok && x.criadas === 0, 'de novo não cria nada');
    x = await api('a=criarPerfil', { perfil: { nome: 'Crescer na Real', sigla: 'CNR' } });
    ok(x.ok && x.pasta === 'CNR', 'perfil com nome resumido: pasta CNR');
    x = await api('a=criarPerfil', { perfil: { nome: '#.Segredo' } });
    ok(x.ok && x.pasta === 'Segredo', 'nome com # ou ponto no começo não vira pasta oculta: ' + x.pasta);
    g = await google();
    const antes = g.arqs.length;
    x = await api('a=criarEstrutura', { perfil: { nome: 'Pessoal' } });
    g = await google();
    const pess = g.arqs.find(f => f.name === 'Pessoal');
    const imagensPessoal = g.arqs.filter(f => f.name === 'Imagens' && f.parents[0] === pess.id && !f.trashed);
    ok(x.ok && x.criadas > 60 && g.arqs.length - antes === x.criadas && imagensPessoal.length === 1, 'Criar pastas: cria as áreas e subpastas que faltam e usa as que já existem (' + x.criadas + ' criadas, 1 Imagens)');
    ok(g.arqs.some(f => f.name === 'Wallpapers') && g.arqs.some(f => f.name === 'Sermões') && !g.arqs.some(f => f.name === 'Pessoal - Imagens'), 'no Google Drive as áreas ficam sem o LOCAL no nome');
    x = await api('a=criarEstrutura', { perfil: { nome: 'Pessoal' } });
    ok(x.ok && x.criadas === 0, 'Criar pastas de novo: nada novo (' + x.criadas + ')');

    // ajustes por login
    x = await api('a=salvar', { ajustes: { tema: 'escuro', limiteDownload: 50, outra: 'x' } });
    s = await api('a=snapshot&nome=Marlon');
    ok(s.ajustes && s.ajustes.tema === 'escuro' && s.ajustes.limiteDownload === 50 && !('outra' in s.ajustes), 'ajustes guardados por login: ' + JSON.stringify(s.ajustes));

    // outro login: pasta própria, não vê a do Marlon
    const d = await api('a=snapshot&nome=Débora', null, 'outro');
    ok(d.conta && d.conta.pasta === 'Débora' && !nomes(d.arvore).includes('Pessoal'), 'outro login: pasta própria (Débora), sem ver a do Marlon');
    x = await api('a=lixeira', { caminho: 'Pessoal/Imagens/foto.png' }, 'outro');
    ok(x._status === 404, 'outro login não chega nos arquivos do Marlon pelo caminho (' + x._status + ')');
    const dados = JSON.parse(fs.readFileSync(path.join(site, 'integris-dados', 'drive-online.json'), 'utf8'));
    ok(Object.keys(dados.contas).length === 2 && !JSON.stringify(dados).includes('token'), 'no servidor só os ids das pastas e os ajustes');
  } catch (e) {
    ok(false, 'o teste parou: ' + (e.stack || e));
  } finally {
    parar();
    fs.rmSync(site, { recursive: true, force: true });
  }
  console.log(falhas ? falhas + ' falha(s)' : 'Drive online OK');
  process.exit(falhas ? 1 : 0);
})();
