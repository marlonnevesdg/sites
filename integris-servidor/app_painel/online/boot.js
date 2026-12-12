/* Painel Info online (Marlon, 23/11/2026): entrada da TV (app/) e do Admin (admin/) em life-dev.online/app_painel/.
   1. Confere o login do Life DEV (o mesmo do login.html); sem sessão, vai para o login e volta.
   2. Liga o service worker (sw.js), que busca no Google Drive os vídeos, fotos e áudios.
   3. Lê os dados no servidor (TV: o publicado; Admin: o rascunho) e só então carrega os scripts da página, na ordem.
   O publicar-online.js (ferramentas/) troca os <script src> da página por <script type="text/plain" data-src>.
   Painéis (12/12/2026): app/?painel=<id> abre um painel PC (o publicado dele em api/paineis.php); sem o parâmetro, o de sempre.
   O último publicado fica guardado neste navegador (ou no Integris Launcher): sem internet, a TV/PC abre com ele.
   Sem service worker (Launcher antigo), o painel abre igual; só as mídias do Drive não aparecem. */
'use strict';

const ONLINE = (() => {
  const BASE = new URL('..', document.currentScript.src).pathname;   // /app_painel/
  const SUPA_URL = 'https://liwbuoosxtzjuogphkwn.supabase.co', SUPA_KEY = 'sb_publishable_IZbvVFej1QxKLzxdzzVSzw_UvdYg1i1';
  let db = null, jwt = '';

  const carregar = src => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => erro(new Error('não carregou ' + src)); document.head.appendChild(s); });
  function aviso(txt){
    document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:0;display:grid;place-items:center;background:#0e1118;color:#fff;font:20px system-ui,sans-serif;z-index:99999;text-align:center;padding:24px">${txt}</div>`);
  }

  async function sessao(){
    await carregar('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js');
    db = supabase.createClient(SUPA_URL, SUPA_KEY);
    const { data } = await db.auth.getSession();
    if (!data.session){ location.href = '/login.html?volta=' + encodeURIComponent(location.pathname + location.search); return false; }
    jwt = data.session.access_token;
    db.auth.onAuthStateChange((_, s) => { if (s){ jwt = s.access_token; navigator.serviceWorker?.controller?.postMessage({ jwt }); } });
    return true;
  }

  async function ligarWorker(){
    if (!('serviceWorker' in navigator)) return;
    try { await ligarWorker2(); } catch (e) { console.warn('Painel: sem service worker (as mídias do Drive não aparecem)', e); }
  }
  async function ligarWorker2(){
    // o worker pergunta a sessão quando precisa (ele pode ter sido reiniciado pelo navegador)
    navigator.serviceWorker.addEventListener('message', ev => { if (ev.data?.pedeJwt) ev.ports[0]?.postMessage({ jwt }); });
    await navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise(ok => { navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }); setTimeout(ok, 3000); });
    if (!navigator.serviceWorker.controller){ location.reload(); await new Promise(() => {}); }
    navigator.serviceWorker.controller.postMessage({ jwt });
  }

  // GET (sem corpo) ou POST (com corpo) nas APIs do servidor
  async function api(caminho, corpo){
    const r = await fetch(BASE + 'api/' + caminho, { method: corpo === undefined ? 'GET' : 'POST', cache: 'no-store',
      headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    if (r.status === 401){ location.href = '/login.html?volta=' + encodeURIComponent(location.pathname + location.search); throw new Error('sem login'); }
    if (!r.ok) throw new Error(`api ${caminho}: ${r.status}`);
    return r.json();
  }

  // o publicado guardado neste navegador: abre sem internet (só a TV/PC; o Admin precisa da internet)
  const painelPedido = () => new URLSearchParams(location.search).get('painel') || '';
  const chaveGuardado = () => 'painel-publicado-' + (painelPedido() || 'principal');
  function guardar(db){ try { const t = JSON.stringify(db); if (t.length < 4e6) localStorage.setItem(chaveGuardado(), t); } catch {} }
  function guardado(){ try { return JSON.parse(localStorage.getItem(chaveGuardado()) || 'null'); } catch { return null; } }
  async function publicado(){
    const p = painelPedido();
    return p && p !== 'principal' ? api('paineis.php?a=publicado&p=' + encodeURIComponent(p)) : api('dados.php?doc=publicado');
  }

  async function iniciar(tipo){
    try {
      if (tipo === 'app' && !/[?&]entrar\b/.test(location.search))   // online já está logado: sem a tela de pareamento
        history.replaceState(null, '', location.pathname + (location.search ? location.search + '&' : '?') + 'entrar' + location.hash);
      let semInternet = false;
      try { if (!await sessao()) return; }
      catch (e) { if (tipo !== 'app' || !guardado()) throw e; semInternet = true; }   // sem internet: a TV abre com o guardado
      if (!semInternet) await ligarWorker();
      if (tipo === 'app'){
        try { window.DB_ONLINE = semInternet ? guardado() : await publicado(); if (!semInternet && window.DB_ONLINE) guardar(window.DB_ONLINE); }
        catch (e) { if (/sem login/.test(e.message) || !guardado()) throw e; window.DB_ONLINE = guardado(); semInternet = true; }
        if (semInternet) console.warn('Painel: sem internet, abrindo o último publicado guardado aqui');
      }
      else window.PAINEL_SALVO = await api('dados.php?doc=rascunho') || undefined;
      if (tipo === 'app' && !window.DB_ONLINE) return aviso('Ainda não há nada publicado. Abra o Admin e clique em Publicar.');
      for (const s of document.querySelectorAll('script[type="text/plain"][data-src]')) await carregar(s.dataset.src);
      document.dispatchEvent(new Event('DOMContentLoaded'));   // o app.js da TV começa nesse evento, que já tinha passado
    } catch (e) { console.error(e); aviso('Não deu para abrir o Painel Info.<br><small style="opacity:.6">' + (e.message || e) + '</small>'); }
  }

  return { iniciar, api, token: () => api('token.php'), jwt: () => jwt, base: BASE, supabase: () => db,
    mapaMudou: () => navigator.serviceWorker?.controller?.postMessage({ mapaMudou: true }) };
})();
