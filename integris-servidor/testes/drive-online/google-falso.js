/* Google Drive de mentira (só o que o app_drive/api.php usa): files.list, files.get, files.create, files.update, alt=media com Range. */
const http = require('http');
const PORTA = +process.argv[2] || 8091;
const PASTA = 'application/vnd.google-apps.folder';
let seq = 0;
const arqs = {};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
function novo(name, parent, extra) {
  const id = 'id' + (++seq).toString().padStart(4, '0') + 'x';
  arqs[id] = Object.assign({ id, name, parents: [parent], mimeType: PASTA, modifiedTime: '2026-12-10T10:00:00Z', createdTime: new Date(Date.now() + seq).toISOString(), trashed: false }, extra || {});
  return id;
}
const arq = (name, parent, conteudo, mime) => novo(name, parent, { mimeType: mime, size: String(conteudo.length), conteudo, hasThumbnail: /^image|^video/.test(mime) });
// o que o Integris já criou no Drive
const integris = novo('Integris', 'root');
const outra = novo('Armazém', integris); arq('lista.json', outra, Buffer.from('{}'), 'application/json');
const drive = novo('Integris Drive', integris);
const conta = novo('Marlon', drive);
const pessoal = novo('Pessoal', conta);
novo('» Triagem', pessoal); const lix = novo('« Lixeira', pessoal);
const img = novo('Imagens', pessoal); arq('foto.png', img, PNG, 'image/png'); arq('foto.png.player', img, Buffer.from('x'), 'application/octet-stream');
const vid = novo('Videos', pessoal); arq('clip.mp4', vid, Buffer.alloc(5000, 7), 'video/mp4');
const doc = novo('Documentos', pessoal); arq('nota.txt', doc, Buffer.from('nota'), 'text/plain'); arq('contrato.pdf', doc, Buffer.from('%PDF-1.4'), 'application/pdf');
const oc = novo('.oculta', pessoal); const segredo = arq('segredo.txt', oc, Buffer.from('segredo'), 'text/plain');
const par = novo('#Particular', pessoal); arq('carta.txt', par, Buffer.from('ignorada'), 'text/plain');
const bk = novo('≈ Backup', pessoal); arq('perfil.json', bk, Buffer.from('{}'), 'application/json');
arq('.DS_Store', pessoal, Buffer.from('x'), 'application/octet-stream');
const subs = novo('Subs', pessoal); const pfs = novo('Perfis', subs); const sub = novo('Loja', pfs); novo('« Lixeira', sub); const subImg = novo('Imagens', sub); arq('logo.png', subImg, PNG, 'image/png');
arq('Planilha', doc, Buffer.from(''), 'application/vnd.google-apps.spreadsheet');
const pedidos = [];

const desc = (s) => s.replace(/\\(.)/g, '$1');
function filtrar(q) {
  const pais = [...q.matchAll(/'((?:\\.|[^'\\])*)' in parents/g)].map(m => desc(m[1]));
  const nome = (/name = '((?:\\.|[^'\\])*)'/.exec(q) || [])[1];
  const mime = (/mimeType = '((?:\\.|[^'\\])*)'/.exec(q) || [])[1];
  return Object.values(arqs).filter(f => (!/trashed = false/.test(q) || !f.trashed) && (!pais.length || f.parents.some(p => pais.includes(p))) &&
    (nome === undefined || f.name === desc(nome)) && (mime === undefined || f.mimeType === desc(mime)));
}
const publico = (f) => { const o = Object.assign({}, f); delete o.conteudo; if (o.mimeType !== PASTA && o.hasThumbnail) o.thumbnailLink = 'http://127.0.0.1:' + PORTA + '/miniatura/' + f.id + '=s220'; o.webViewLink = 'https://drive.google.com/file/d/' + f.id; return o; };
const json = (res, cod, d) => { res.writeHead(cod, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let corpo = '';
  req.on('data', c => corpo += c);
  req.on('end', () => {
    pedidos.push(req.method + ' ' + u.pathname + u.search);
    if (u.pathname === '/_estado') return json(res, 200, { arqs: Object.values(arqs).map(publico), pedidos });
    if (u.pathname.startsWith('/miniatura/')) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(PNG); }
    if (req.headers.authorization !== 'Bearer token-do-painel') return json(res, 401, { error: 'sem token' });
    const m = /^\/drive\/v3\/files(?:\/([^/]+))?$/.exec(u.pathname);
    if (!m) return json(res, 404, { error: 'rota' });
    const id = m[1] && decodeURIComponent(m[1]);
    if (!id && req.method === 'GET') {
      const lista = filtrar(u.searchParams.get('q') || '').sort((a, b) => a.createdTime.localeCompare(b.createdTime));
      const tam = +u.searchParams.get('pageSize') || 100, ini = +(u.searchParams.get('pageToken') || 0);
      const pg = lista.slice(ini, ini + tam);
      return json(res, 200, Object.assign({ files: pg.map(publico) }, ini + tam < lista.length ? { nextPageToken: String(ini + tam) } : {}));
    }
    if (!id && req.method === 'POST') {
      const b = JSON.parse(corpo || '{}');
      const nid = novo(b.name, b.parents[0], { mimeType: b.mimeType });
      return json(res, 200, publico(arqs[nid]));
    }
    const f = arqs[id];
    if (!f) return json(res, 404, { error: 'não existe' });
    if (req.method === 'PATCH') {
      const b = JSON.parse(corpo || '{}');
      if (u.searchParams.get('addParents')) { f.parents = f.parents.filter(p => p !== u.searchParams.get('removeParents')); f.parents.push(u.searchParams.get('addParents')); }
      if (b.name) f.name = b.name;
      return json(res, 200, publico(f));
    }
    if (req.method === 'DELETE') return json(res, 403, { error: 'não pode apagar' });
    if (u.searchParams.get('alt') === 'media') {
      const r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (r) {
        const ini = +r[1] || 0, fim = r[2] ? +r[2] : f.conteudo.length - 1;
        res.writeHead(206, { 'Content-Type': f.mimeType, 'Content-Range': 'bytes ' + ini + '-' + fim + '/' + f.conteudo.length, 'Content-Length': fim - ini + 1, 'Accept-Ranges': 'bytes' });
        return res.end(f.conteudo.slice(ini, fim + 1));
      }
      res.writeHead(200, { 'Content-Type': f.mimeType, 'Content-Length': f.conteudo.length, 'Accept-Ranges': 'bytes' });
      return res.end(f.conteudo);
    }
    return json(res, 200, publico(f));
  });
}).listen(PORTA, '127.0.0.1', () => console.log('google falso em', PORTA, 'segredo=' + segredo));
