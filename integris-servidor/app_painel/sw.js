/* Painel Info online (Marlon, 23/11/2026): service worker em /app_painel/. Os vídeos, fotos e áudios ficam no Google Drive
   (pasta Integris); o app continua pedindo "app/conteudos/x.mp4" como sempre, e aqui cada pedido de um arquivo que está no
   mapa (api/dados.php?doc=midias) vai para o Drive com a chave temporária no cabeçalho (o Drive não aceita a chave no
   endereço). O Range passa junto, então o vídeo toca aos pedaços, direto do Drive para a TV, sem passar pela Hostinger.
   O que não está no mapa (código, capas, fundos) vem do servidor normal. */
'use strict';

const BASE = new URL('./', self.location).pathname;          // /app_painel/
let jwt = '', mapa = null, mapaEm = 0, token = null;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));

// a página manda a sessão do Life DEV (e avisa quando o mapa mudou: mídia nova no Admin)
self.addEventListener('message', ev => {
  const m = ev.data || {};
  if (m.jwt) jwt = m.jwt;
  if (m.mapaMudou) mapa = null;
});

// sem a sessão (o navegador pode ter reiniciado o worker): pergunta para uma página aberta
async function sessao(){
  if (jwt) return jwt;
  const cs = await self.clients.matchAll({ type: 'window' });
  for (const c of cs){
    const r = await new Promise(ok => {
      const ch = new MessageChannel();
      ch.port1.onmessage = e => ok(e.data?.jwt || '');
      c.postMessage({ pedeJwt: true }, [ch.port2]);
      setTimeout(() => ok(''), 1500);
    });
    if (r){ jwt = r; return jwt; }
  }
  return '';
}
async function api(caminho){
  const r = await fetch(BASE + 'api/' + caminho, { headers: { Authorization: 'Bearer ' + await sessao() }, cache: 'no-store' });
  if (r.status === 401){ jwt = ''; throw new Error('sem login'); }
  return r.json();
}
async function pegarMapa(){
  if (!mapa || Date.now() - mapaEm > 120000){ mapa = (await api('dados.php?doc=midias')).arquivos || {}; mapaEm = Date.now(); }
  return mapa;
}
async function pegarToken(){
  if (!token || token.vence * 1000 < Date.now() + 120000) token = await api('token.php');
  return token.token;
}

self.addEventListener('fetch', ev => {
  const u = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(BASE + 'app/')) return;
  if (ev.request.referrer.includes(BASE + 'tela/')) return;   // aparelho pareado (tela/): quem cuida é o tela/sw.js, com o token do aparelho
  const caminho = decodeURIComponent(u.pathname.slice((BASE + 'app/').length));
  if (!/^(conteudos|lembrancas|louvores|fundos|fundos-mini|receitas|tarefas|noticias)\//.test(caminho)) return;
  ev.respondWith((async () => {
    let item = null;
    try { item = (await pegarMapa())[caminho]; } catch {}
    if (!item) return fetch(ev.request);
    const h = { Authorization: 'Bearer ' + await pegarToken() };
    const range = ev.request.headers.get('Range');
    if (range) h.Range = range;
    let r = await fetch(`https://www.googleapis.com/drive/v3/files/${item.id}?alt=media`, { headers: h });
    if (r.status === 401){ token = null; h.Authorization = 'Bearer ' + await pegarToken(); r = await fetch(`https://www.googleapis.com/drive/v3/files/${item.id}?alt=media`, { headers: h }); }
    const cab = new Headers();
    for (const k of ['Content-Type', 'Content-Length']) { const v = r.headers.get(k); if (v) cab.set(k, v); }
    // o Drive não deixa o navegador ler o Content-Range: monta com o início pedido, o tamanho do pedaço e o do arquivo (mapa)
    const ini = +(range?.match(/bytes=(\d+)-/)?.[1] || 0), len = +(r.headers.get('Content-Length') || 0);
    if (r.status === 206 && item.tamanho && len) cab.set('Content-Range', `bytes ${ini}-${ini + len - 1}/${item.tamanho}`);
    if (item.tipo && !/^(video|audio|image)\//.test(cab.get('Content-Type') || '')) cab.set('Content-Type', item.tipo);
    if (!cab.has('Accept-Ranges')) cab.set('Accept-Ranges', 'bytes');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: cab });
  })());
});
