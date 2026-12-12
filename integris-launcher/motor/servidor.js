/* Endereço dos apps no Launcher: integris://apps/<caminho do site>.
   - arquivo de tela instalado (cópia local do site) -> sai do computador, funciona sem internet
   - o resto (api.php, dados, páginas não instaladas) -> vai para o life-dev.online, como no navegador
   - /_integris/... -> do próprio Launcher (página vazia da sessão e os arquivos dos perfis pela ponte)
   Os apps ficam numa sessão separada (partição) que não enxerga o servidor de arquivos do Drive. */
const fs = require('fs');
const path = require('path');

const TIPOS = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  ico: 'image/x-icon', avif: 'image/avif', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', wasm: 'application/wasm',
  task: 'application/octet-stream', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', json: 'application/json; charset=utf-8'
};
const IMAGENS = new Set(['svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'ico', 'avif']);
const extensao = (p) => (path.extname(p).slice(1) || '').toLowerCase();
// cabeçalhos que seguem para o site (nada de cookie de outro lugar)
const CABECALHOS = /^(content-type|accept|accept-language|range|if-none-match|if-modified-since|authorization|x-(?!forwarded)[a-z0-9-]+)$/i;

/* Endereços que no site o .htaccess serve de outra pasta: o VideoEdit é a página do Player (app_videos/videoedit/* -> app_videos/*) */
const APELIDOS = [['/app_videos/videoedit/', '/app_videos/'], ['/app_videos/videoedit', '/app_videos']];

/* caminho do endereço -> arquivo da cópia local do site: { abs } | { pasta } (falta a barra no fim) | null */
function acharLocal(siteDir, pathname) {
  const direto = acharLocalSemApelido(siteDir, pathname);
  if (direto) return direto;
  for (const [de, para] of APELIDOS) {
    if (pathname === de || (de.endsWith('/') && pathname.startsWith(de))) {
      if (!de.endsWith('/')) return acharLocalSemApelido(siteDir, para + '/') ? { pasta: true } : null;
      return acharLocalSemApelido(siteDir, para + pathname.slice(de.length));
    }
  }
  return null;
}
function acharLocalSemApelido(siteDir, pathname) {
  let caminho;
  try { caminho = decodeURIComponent(pathname); } catch (e) { return null; }
  const partes = caminho.split('/').filter(Boolean);
  if (!partes.length || partes.some(p => p === '..' || p.startsWith('.') || p.startsWith('#') || p.includes('\\') || p.includes('\0'))) return null;
  let abs = path.join(siteDir, ...partes);
  if (!abs.startsWith(siteDir + path.sep)) return null;
  if (caminho.endsWith('/')) abs = path.join(abs, 'index.html');
  try {
    const st = fs.statSync(abs);
    if (st.isFile()) return { abs };
    if (st.isDirectory() && fs.existsSync(path.join(abs, 'index.html'))) return { pasta: true };
  } catch (e) { /* não instalado */ }
  return null;
}

async function servirArquivo(abs) {
  const buf = await fs.promises.readFile(abs);
  return new Response(buf, { status: 200, headers: { 'Content-Type': TIPOS[extensao(abs)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Integris': 'local' } });
}

/* Pedido ao site sem seguir redirecionamento (o net.fetch do Electron não deixa ver o destino; o net.request deixa).
   A resposta sai em fluxo, sem esperar o corpo inteiro. */
function pedir(net, url, init) {
  return new Promise((resolve, reject) => {
    const req = net.request({ method: init.method, url, redirect: 'manual', cache: 'no-store' });
    for (const [k, v] of Object.entries(init.headers)) req.setHeader(k, v);
    req.on('redirect', (status, metodo, destino) => { resolve({ status, destino }); try { req.abort(); } catch (e) { /* nada */ } });
    req.on('response', (res) => {
      const headers = new Headers();
      for (const [k, v] of Object.entries(res.headers || {})) {
        if (/^(content-encoding|content-length|transfer-encoding|connection|set-cookie)$/i.test(k)) continue; // o corpo já chega decodificado
        for (const x of [].concat(v)) headers.append(k, String(x));
      }
      const semCorpo = init.method === 'HEAD' || res.statusCode === 204 || res.statusCode === 304;
      const corpo = semCorpo ? null : new ReadableStream({
        start(ctrl) {
          res.on('data', (c) => ctrl.enqueue(new Uint8Array(c)));
          res.on('end', () => ctrl.close());
          res.on('error', (e) => ctrl.error(e));
        },
        cancel() { try { req.abort(); } catch (e) { /* nada */ } }
      });
      if (semCorpo) res.on('data', () => {});
      resolve({ resposta: new Response(corpo, { status: res.statusCode, headers }) });
    });
    req.on('error', reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}

/* manda para o life-dev.online e devolve a resposta; redirecionamento do site volta para integris://apps */
async function repassar(req, u, site, net) {
  const headers = {};
  for (const [k, v] of req.headers) if (CABECALHOS.test(k)) headers[k] = v;
  const init = { method: req.method, headers };
  if (!['GET', 'HEAD'].includes(req.method)) init.body = Buffer.from(await req.arrayBuffer());
  let r;
  try { r = await pedir(net, site + u.pathname + u.search, init); }
  catch (e) { return new Response(JSON.stringify({ erro: 'Sem conexão com o Integris. Confira a internet e tente de novo.' }), { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }); }
  if (r.resposta) return r.resposta;
  let destino;
  try {
    const alvo = new URL(r.destino, site + u.pathname);
    destino = alvo.origin === new URL(site).origin ? 'integris://apps' + alvo.pathname + alvo.search + alvo.hash : alvo.href; // fora do Integris: a janela abre no navegador
  } catch (e) { return new Response('Redirecionamento inválido', { status: 502 }); }
  return new Response(null, { status: r.status, headers: { Location: destino } });
}

/* opts: { siteDir, site, net, ponte } -> handler do protocolo na partição dos apps */
function criarServidorApps(opts) {
  return async (req) => {
    const u = new URL(req.url);
    if (u.hostname !== 'apps') return new Response('Não encontrado', { status: 404 });
    if (u.pathname === '/_integris/vazio.html') return new Response('<!doctype html><meta charset="utf-8"><title>Integris</title>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (u.pathname === '/_integris/arquivo' || u.pathname.startsWith('/_integris/arquivo/')) return opts.ponte.servirArquivo(req, u);
    if (u.pathname.startsWith('/_integris/')) return new Response('Não encontrado', { status: 404 });
    if (req.method === 'GET' || req.method === 'HEAD') {
      const l = acharLocal(opts.siteDir, u.pathname);
      if (l && l.abs) return servirArquivo(l.abs);
      if (l && l.pasta) return new Response(null, { status: 301, headers: { Location: 'integris://apps' + u.pathname + '/' + u.search } });
    }
    return repassar(req, u, opts.site, opts.net);
  };
}

/* Ícones do catálogo para a janela do Launcher (integris://icone/inicio/icones/...): só imagens,
   da cópia local se tiver, senão do site. */
async function servirIcone(req, siteDir, site, buscar) {
  const u = new URL(req.url);
  if (!IMAGENS.has(extensao(u.pathname))) return new Response('Não encontrado', { status: 404 });
  const l = acharLocal(siteDir, u.pathname);
  if (l && l.abs) return servirArquivo(l.abs);
  try {
    const r = await buscar(site + u.pathname, { cache: 'force-cache' });
    if (!r.ok) return new Response('Não encontrado', { status: 404 });
    return new Response(await r.arrayBuffer(), { headers: { 'Content-Type': TIPOS[extensao(u.pathname)] || 'image/png' } });
  } catch (e) { return new Response('Sem conexão', { status: 503 }); }
}

module.exports = { criarServidorApps, servirIcone, acharLocal, TIPOS };
