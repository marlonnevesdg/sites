/* Painéis no aparelho pareado (navegador da TV Samsung, iPhone pela Tela de Início, celular, PC sem login), 12/12/2026.
   Service worker das páginas tela/: guarda as telas, o publicado e as mídias do painel para abrir SEM internet.
   - telas (tela/, app/js, app/css, online/aparelho.js...): da internet quando dá (sempre a mais nova); sem internet, a guardada
   - publicado e info do aparelho: idem (sem internet, o último que veio, marcado com X-Paineis-Guardado: 1)
   - mídias (app/lembrancas/x.jpg...): primeiro a guardada; senão pede ao servidor com o token do aparelho
     (api/aparelho.php?a=midia) e guarda. O Range (vídeo e áudio) sai da guardada também.
   - sincronizar (a página pede): baixa as mídias novas do painel e apaga as que saíram.
   O token vem da página (postMessage) e fica guardado aqui; o aparelho nunca recebe a chave do Google Drive. */
'use strict';

const BASE = new URL('../', self.location).pathname;              // /app_painel/
const API = BASE + 'api/aparelho.php';
const C_TELAS = 'paineis-telas-v1', C_DADOS = 'paineis-dados-v1', C_MIDIAS = 'paineis-midias-v1', C_FONTES = 'paineis-fontes-v1', C_CONFIG = 'paineis-config';
const MIDIA = /^(conteudos|lembrancas|louvores|fundos|fundos-mini|receitas|tarefas|noticias)\/.+/;
const TELA = p => p.startsWith(BASE + 'tela/') || p.startsWith(BASE + 'app/js/') || p.startsWith(BASE + 'app/css/') || p === BASE + 'online/aparelho.js'
  || p === BASE + 'online/dados-online.js' || p === BASE + 'admin/js/qrcode.js';
let token = null, sincronizando = null, ultimaSync = 0;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  const fica = new Set([C_TELAS, C_DADOS, C_MIDIAS, C_FONTES, C_CONFIG]);
  for (const k of await caches.keys()) if (k.startsWith('paineis-') && !fica.has(k)) await caches.delete(k);
  await self.clients.claim();
})()));

/* ---------- token do aparelho ---------- */
async function pegarToken(){
  if (token !== null) return token;
  const r = await (await caches.open(C_CONFIG)).match(BASE + 'tela/__token');
  token = r ? await r.text() : '';
  return token;
}
async function guardarToken(t){
  token = t || '';
  const c = await caches.open(C_CONFIG);
  if (token) await c.put(BASE + 'tela/__token', new Response(token));
  else await c.delete(BASE + 'tela/__token');
}
const comToken = async (h = {}) => { const t = await pegarToken(); return t ? { ...h, 'X-Aparelho-Token': t, 'X-App-Versao': 'web-1.0' } : h; };

self.addEventListener('message', ev => {
  const m = ev.data || {};
  if ('token' in m) ev.waitUntil(guardarToken(m.token));
  if (m.sair) ev.waitUntil((async () => { await guardarToken(''); for (const k of [C_DADOS, C_MIDIAS]) await caches.delete(k); })());
  if (m.sincronizarMidias) ev.waitUntil(sincronizar(false));
});

async function avisar(m){ for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); }

/* ---------- pedidos ---------- */
self.addEventListener('fetch', ev => {
  const req = ev.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return ev.respondWith(guardadoPrimeiro(req, C_FONTES));
  if (u.origin !== self.location.origin) return;
  const p = u.pathname;
  if (p === API){
    const a = u.searchParams.get('a');
    if (a === 'publicado' || a === 'info') return ev.respondWith(dados(req, a));
    return;   // o resto da API vai direto
  }
  if (p.startsWith(BASE + 'app/')){
    const c = decodeURIComponent(p.slice((BASE + 'app/').length));
    if (MIDIA.test(c)) return ev.respondWith(midia(req, c));
  }
  if (TELA(p) || req.mode === 'navigate') return ev.respondWith(internetPrimeiro(req, C_TELAS));
});

// telas: a mais nova da internet (com tempo-limite); sem internet, a guardada
async function internetPrimeiro(req, nome){
  const c = await caches.open(nome);
  try {
    const r = await Promise.race([fetch(req, { cache: 'no-cache' }), new Promise((_, n) => setTimeout(() => n(new Error('demorou')), 8000))]);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (e) {
    const g = await c.match(req) || await c.match(req, { ignoreSearch: true });
    if (g) return g;
    throw e;
  }
}

async function guardadoPrimeiro(req, nome){
  const c = await caches.open(nome);
  const g = await c.match(req);
  if (g) return g;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') c.put(req, r.clone());
  return r;
}

// publicado e info: com o token; sem internet, o último (avisa a página no cabeçalho)
async function dados(req, a){
  const c = await caches.open(C_DADOS), chave = API + '?a=' + a;
  try {
    const daPagina = req.headers.get('X-Aparelho-Token');   // a página manda o token dela: vale mais que o guardado aqui
    if (daPagina && daPagina !== token) await guardarToken(daPagina);
    const r = await fetch(chave, { cache: 'no-store', headers: await comToken() });
    if (r.status === 401 || r.status === 410){ await caches.delete(C_DADOS); return r; }   // a página vê o 401 e volta a parear
    if (r.ok) await c.put(chave, r.clone());
    return r;
  } catch (e) {
    const g = await c.match(chave);
    if (!g) throw e;
    const h = new Headers(g.headers); h.set('X-Paineis-Guardado', '1');
    return new Response(await g.blob(), { status: 200, headers: h });
  }
}

// mídias: a guardada (com Range); senão, do servidor com o token, e guarda inteira
async function midia(req, c){
  const cache = await caches.open(C_MIDIAS), chave = BASE + 'app/' + c;
  const range = req.headers.get('Range');
  const g = await cache.match(chave);
  if (g) return range ? pedaco(g, range) : g;
  const url = API + '?a=midia&c=' + encodeURIComponent(c);
  if (range){
    sincronizarUma(c);   // vídeo: toca aos pedaços agora e guarda inteiro por trás
    return fetch(url, { headers: await comToken({ Range: range }) });
  }
  const r = await fetch(url, { headers: await comToken() });
  if (r.status === 200) cache.put(chave, r.clone());
  return r;
}

async function pedaco(resp, range){
  const b = await resp.blob(), tam = b.size;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let ini = m[1] === '' || m[1] === undefined ? Math.max(0, tam - (+m[2] || 0)) : +m[1];
  let fim = m[1] !== '' && m[2] ? Math.min(+m[2], tam - 1) : tam - 1;
  if (ini >= tam || ini > fim) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${tam}` } });
  return new Response(b.slice(ini, fim + 1), { status: 206, headers: {
    'Content-Type': resp.headers.get('Content-Type') || b.type || 'application/octet-stream', 'Content-Range': `bytes ${ini}-${fim}/${tam}`,
    'Content-Length': String(fim - ini + 1), 'Accept-Ranges': 'bytes' } });
}

const baixando = new Set();
async function sincronizarUma(c){
  if (baixando.has(c)) return;
  baixando.add(c);
  try {
    const r = await fetch(API + '?a=midia&c=' + encodeURIComponent(c), { headers: await comToken() });
    if (r.status === 200) await (await caches.open(C_MIDIAS)).put(BASE + 'app/' + c, r);
  } catch {} finally { baixando.delete(c); }
}

// baixa as mídias novas do painel e apaga as que saíram (no máximo a cada 10 min, a não ser que force)
function sincronizar(forcar){
  if (sincronizando) return sincronizando;
  if (!forcar && Date.now() - ultimaSync < 10 * 60 * 1000) return Promise.resolve();
  sincronizando = (async () => {
    try {
      if (!await pegarToken()) return;
      const r = await fetch(API + '?a=midias', { cache: 'no-store', headers: await comToken() });
      if (r.status === 401 || r.status === 410){ avisar({ desconectado: true }); return; }
      if (!r.ok) return;
      const lista = (await r.json()).midias || [];
      const cache = await caches.open(C_MIDIAS), fica = new Set(lista.map(x => BASE + 'app/' + x.c));
      for (const req of await cache.keys()) if (!fica.has(decodeURIComponent(new URL(req.url).pathname))) await cache.delete(req);
      for (const x of lista){
        if (await cache.match(BASE + 'app/' + x.c)) continue;
        await sincronizarUma(x.c);
      }
      ultimaSync = Date.now();
      avisar({ midiasProntas: true });
    } catch {} finally { sincronizando = null; }
  })();
  return sincronizando;
}
