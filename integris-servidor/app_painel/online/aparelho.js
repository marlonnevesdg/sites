/* Painéis no aparelho pareado (Marlon, 12/12/2026): a TV do app Android, o celular, o navegador da TV Samsung,
   o iPhone (pela Tela de Início) e o PC sem login. Entra no lugar do boot.js nas páginas tela/ (index.html = TV, celular.html).
   O aparelho não tem o login do Integris: tem um token só de leitura de UM painel, que o Admin pode desconectar a qualquer hora.
   - No app Android (window.PaineisNativo) o token fica só no app; a página nem vê. Os dados e as mídias já estão no aparelho.
   - No navegador, o token fica no localStorage deste endereço e o service worker (tela/sw.js) guarda telas, dados e mídias
     para abrir sem internet.
   Sem parear, mostra a tela de parear (dois jeitos: o aparelho mostra um código e o Admin aprova, ou digita o código do Admin).
   Pareado: lê o publicado do painel e carrega os scripts da página, na ordem, como o boot.js. */
'use strict';

const ONLINE = (() => {
  const BASE = new URL('..', document.currentScript.src).pathname;   // /app_painel/
  const API = BASE + 'api/aparelho.php';
  const N = window.PaineisNativo || null;
  const TIPO = document.documentElement.dataset.aparelho === 'celular' ? 'celular' : 'tv';
  const CHAVE = 'paineis-aparelho', CHAVE_SYNC = 'paineis-sync';
  const VERSAO_WEB = 'web-1.0';
  const DE_TEMPOS = 5 * 60 * 1000;                                    // confere o painel a cada 5 min
  let guardado = ler(CHAVE) || {};
  let versaoAtual = '';

  function ler(k){ try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }
  function gravar(k, v){ try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  const infoNativa = () => { try { return JSON.parse(N.info()); } catch { return {}; } };
  const pareado = () => N ? !!infoNativa().pareado : !!guardado.token;
  const ehIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const naTelaDeInicio = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;

  const carregar = src => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => erro(new Error('não carregou ' + src)); document.head.appendChild(s); });
  function aviso(txt){
    document.body.insertAdjacentHTML('beforeend', `<div class="ap-aviso">${txt}</div>`);
  }

  /* ---------- falar com o servidor ---------- */
  // no app Android, os pedidos com corpo vão pela ponte (o token não passa pela página); a resposta volta em PaineisNativoResposta
  const esperando = new Map();
  let seq = 0;
  window.PaineisNativoResposta = (id, status, texto) => {
    const f = esperando.get(id); if (!f) return;
    esperando.delete(id);
    let json = null; try { json = JSON.parse(texto); } catch {}
    f({ status, json });
  };
  function ponte(acao, corpo){
    return new Promise(ok => { const id = 'p' + (++seq); esperando.set(id, ok); N.chamar(id, acao, JSON.stringify(corpo || {})); });
  }
  async function pedir(acao, corpo){
    if (N && corpo !== undefined) return ponte(acao, corpo);
    const h = { 'X-App-Versao': VERSAO_WEB };
    if (corpo !== undefined) h['Content-Type'] = 'application/json';
    if (!N && guardado.token) h['X-Aparelho-Token'] = guardado.token;
    try {
      const r = await fetch(API + '?a=' + acao, { method: corpo === undefined ? 'GET' : 'POST', cache: 'no-store', headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
      let json = null; try { json = await r.json(); } catch {}
      return { status: r.status, json, offline: r.headers.get('X-Paineis-Guardado') === '1' };
    } catch { return { status: 0, json: null }; }
  }
  function infoDoAparelho(){
    return { tipo: TIPO, app: N ? 'android-' + TIPO : (ehIphone ? 'iphone' : /SMART-TV|Tizen/i.test(navigator.userAgent) ? 'samsung' : 'navegador'),
      versao: VERSAO_WEB, nome: N ? undefined : nomeSugerido() };
  }
  function nomeSugerido(){
    const ua = navigator.userAgent;
    if (ehIphone) return 'iPhone';
    if (/SMART-TV|Tizen/i.test(ua)) return 'TV Samsung';
    if (/Android/.test(ua)) return TIPO === 'tv' ? 'TV Android' : 'Celular Android';
    return TIPO === 'tv' ? 'TV (navegador)' : 'Navegador';
  }

  /* ---------- service worker (só no navegador; no app, quem guarda é o app) ---------- */
  async function ligarWorker(){
    if (N || !('serviceWorker' in navigator)) return;
    try {
      await navigator.serviceWorker.register(BASE + 'tela/sw.js', { scope: BASE + 'tela/' });
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise(ok => { navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }); setTimeout(ok, 3000); });
      avisarWorker({ token: guardado.token || '' });
      navigator.serviceWorker.addEventListener('message', ev => { if (ev.data?.desconectado) desconectado(); if (ev.data?.midiasProntas) marcarSync(); });
    } catch (e) { console.warn('Painéis: sem service worker (sem internet, só o que o navegador guardar sozinho)', e); }
  }
  const avisarWorker = m => navigator.serviceWorker?.controller?.postMessage(m);

  /* ---------- a página ---------- */
  async function iniciar(){
    try {
      if (!/[?&]entrar\b/.test(location.search))   // o aparelho já está pareado de verdade: sem a tela de demonstração da TV
        history.replaceState(null, '', location.pathname + (location.search ? location.search + '&' : '?') + 'entrar' + location.hash);
      document.documentElement.classList.add('aparelho', N ? 'nativo' : 'navegador');
      await ligarWorker();
      const codigoNoEndereco = new URLSearchParams(location.search).get('codigo');
      if (!pareado() || codigoNoEndereco) return telaParear(codigoNoEndereco);
      const r = await pedir('publicado');
      if (r.status === 401 || r.status === 410) return desconectado();
      if (r.status === 0 && !r.json) return aviso('Sem internet e ainda sem o painel guardado neste aparelho.<br><small>Conecte na internet uma vez para baixar.</small>');
      window.DB_ONLINE = r.json;
      versaoAtual = (r.json && (r.json.publicadoEm || r.json.salvoEm)) || '';
      if (!window.DB_ONLINE) return aviso('Ainda não há nada publicado neste painel.<br><small>No Admin do Painéis, clique em Publicar.</small>');
      if (r.status === 200 && !r.offline) gravar(CHAVE_SYNC, { em: Date.now(), versao: versaoAtual });
      for (const s of document.querySelectorAll('script[type="text/plain"][data-src]')) await carregar(s.dataset.src);
      document.dispatchEvent(new Event('DOMContentLoaded'));   // o app.js começa nesse evento, que já tinha passado
      depoisDeAbrir();
    } catch (e) { console.error(e); aviso('Não deu para abrir o painel.<br><small style="opacity:.6">' + (e.message || e) + '</small>'); }
  }

  function depoisDeAbrir(){
    marcarSync();
    avisarWorker({ sincronizarMidias: true });
    // o app avisa quando baixou um painel novo; no navegador, a página pergunta de tempos em tempos
    window.PaineisEvento = (tipo, d) => {
      if (tipo === 'sincronizado'){ marcarSync(); if (d?.mudouDados) recarregarQuandoPuder(); }
      if (tipo === 'desconectado' || tipo === 'pareado') location.reload();
      if (tipo === 'atualizacao' && d?.versao) console.info('Painéis: app novo disponível', d.versao);
    };
    if (!N) setInterval(conferir, DE_TEMPOS);
    addEventListener('online', () => { marcarSync(); if (!N) conferir(); });
    addEventListener('offline', marcarSync);
    setInterval(marcarSync, 60000);
  }

  async function conferir(){
    if (document.hidden) return;
    const r = await pedir('info');
    if (r.status === 401 || r.status === 410) return desconectado();
    if (r.status !== 200 || !r.json) return marcarSync();
    gravar(CHAVE_SYNC, { em: Date.now(), versao: versaoAtual });
    if (r.json.publicadoEm && versaoAtual && r.json.publicadoEm !== versaoAtual && !r.offline){
      const p = await pedir('publicado');   // passa pelo service worker: fica guardado para abrir sem internet
      if (p.status === 200 && p.json) recarregarQuandoPuder();
    }
    avisarWorker({ sincronizarMidias: true });
    marcarSync();
  }

  // o painel mudou: recarrega quando ninguém estiver no meio de algo (tela cheia aberta, vídeo tocando em tela cheia)
  function recarregarQuandoPuder(){
    clearTimeout(recarregarQuandoPuder._t);
    const ocupado = document.querySelector('.camada:not(.saindo)') || document.querySelector('.cm-modal');
    if (ocupado){ recarregarQuandoPuder._t = setTimeout(recarregarQuandoPuder, 30000); return; }
    location.reload();
  }

  // marca discreta: quando o aparelho falou com o servidor pela última vez (e se está sem internet)
  function marcarSync(){
    let m = document.getElementById('ap-sync');
    if (!m){ m = document.createElement('div'); m.id = 'ap-sync'; document.body.appendChild(m); }
    const ult = N ? infoNativa().ultimaSync : ler(CHAVE_SYNC)?.em;
    const quando = ult ? new Date(ult) : null;
    const hora = quando ? (quando.toDateString() === new Date().toDateString() ? '' : quando.getDate() + '/' + (quando.getMonth() + 1) + ' ') + String(quando.getHours()).padStart(2, '0') + ':' + String(quando.getMinutes()).padStart(2, '0') : '';
    const sem = !navigator.onLine;
    m.textContent = (sem ? 'Sem internet' + (hora ? ' · dados de ' + hora : '') : hora ? 'Atualizado ' + hora : '');
    m.classList.toggle('sem', sem);
  }

  function desconectado(){
    guardado = {}; gravar(CHAVE, null); gravar(CHAVE_SYNC, null);
    avisarWorker({ sair: true });
    location.replace(location.pathname);
  }

  async function sair(){
    if (N){ await ponte('sair', {}); return location.replace(location.pathname); }
    if (guardado.token) await pedir('sair', {});
    desconectado();
  }

  /* ---------- Voltar do controle (o app Android pergunta antes de sair) ---------- */
  window.PaineisVoltar = () => {
    try {
      if (typeof DESCANSO !== 'undefined' && DESCANSO.ativo()){ DESCANSO.parar(); return true; }
      if (document.querySelector('.editando')){ document.querySelector('.editando').classList.remove('editando'); return true; }
      const c = [...document.querySelectorAll('.camada:not(.saindo)')].filter(x => x.id !== 'pareamento').pop();
      if (c && c._fechar){ c._fechar(); return true; }
      const cm = document.querySelector('.cm-modal');
      if (cm){ cm.remove(); return true; }
    } catch (e) { console.warn(e); }
    return false;
  };

  /* ---------- parear ---------- */
  async function telaParear(codigoPronto){
    if (TIPO === 'tv'){
      await carregar('js/util.js'); await carregar('js/icones.js'); await carregar('js/icones-flex.js');
      document.documentElement.style.setProperty('--escala', Math.min(innerWidth / 1920, innerHeight / 1080));
      addEventListener('resize', () => document.documentElement.style.setProperty('--escala', Math.min(innerWidth / 1920, innerHeight / 1080)));
    }
    else { try { window.ICONES = {}; await carregar('js/icones-flex.js'); } catch {} }
    try { await carregar('../admin/js/qrcode.js'); } catch {}
    const ic = n => (typeof ICONES !== 'undefined' && ICONES[n]) || '';
    // a TV do botão "Painel" da página inicial do app (app_painel/index.html): o ícone dos Painéis
    const marca = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.50 23.54C4.20 23.26 4.13 21.45 5.39 21.06C5.52 21.02 6.10 20.96 7.08 20.87C8.03 20.79 7.97 20.83 8.10 20.12C8.14 19.88 8.20 19.54 8.24 19.36C8.37 18.64 8.39 18.65 7.31 18.59C6.97 18.57 6.56 18.54 6.41 18.53C6.26 18.51 5.99 18.49 5.80 18.47C4.24 18.35 3.36 18.04 2.50 17.31C1.49 16.45 0.97 15.44 0.76 13.94C0.73 13.69 0.68 13.37 0.66 13.23C0.64 13.08 0.61 12.82 0.60 12.64C0.59 12.46 0.56 12.23 0.55 12.14C0.39 10.99 0.41 8.61 0.58 6.82C0.77 4.76 0.97 3.90 1.39 3.23C1.46 3.11 1.55 2.96 1.59 2.89C2.13 1.94 3.49 1.05 4.73 0.84C5.23 0.75 6.59 0.63 7.48 0.59C7.65 0.58 7.91 0.56 8.06 0.55C10.10 0.37 14.74 0.42 17.46 0.65C17.64 0.66 17.93 0.69 18.10 0.70C19.81 0.83 20.56 1.10 21.52 1.89C22.50 2.72 23.04 3.79 23.25 5.33C23.28 5.54 23.32 5.83 23.34 5.98C23.36 6.12 23.39 6.38 23.40 6.56C23.41 6.74 23.44 6.97 23.45 7.06C23.71 8.98 23.49 13.23 23.04 14.94C22.72 16.13 21.76 17.31 20.62 17.89C20.39 18.01 20.24 18.07 19.81 18.23C19.55 18.32 18.85 18.42 18.03 18.49C17.76 18.51 17.43 18.54 17.29 18.55C17.15 18.56 16.80 18.59 16.51 18.60C15.59 18.65 15.63 18.58 15.85 19.84C16.03 20.81 16.02 20.80 16.62 20.85C18.13 20.98 18.33 21.00 18.52 21.04C19.71 21.30 19.91 22.89 18.82 23.42C18.47 23.60 18.53 23.60 16.45 23.43C15.95 23.38 15.39 23.34 15.21 23.33C13.78 23.22 9.60 23.23 8.44 23.35C8.13 23.38 5.75 23.58 5.70 23.57C5.68 23.57 5.59 23.56 5.50 23.54ZM13.97 16.15C14.27 16.14 14.79 16.11 15.12 16.10C15.72 16.08 15.88 16.07 17.00 15.99C18.10 15.91 18.52 15.87 18.73 15.84C19.78 15.66 20.48 14.93 20.66 13.84C20.72 13.50 20.84 12.42 20.89 11.91C20.91 11.67 20.94 11.30 20.95 11.11C21.04 10.17 20.99 8.21 20.85 6.86C20.65 4.88 20.55 4.55 19.98 3.97C19.51 3.51 19.14 3.37 18.19 3.29C17.91 3.27 17.57 3.24 17.44 3.22C14.99 2.98 10.98 2.94 8.04 3.13C7.82 3.14 7.45 3.16 7.21 3.18C6.98 3.19 6.68 3.21 6.54 3.23C6.40 3.24 6.07 3.27 5.81 3.29C4.76 3.37 4.23 3.62 3.75 4.28C3.44 4.70 3.27 5.45 3.15 6.89C3.14 7.07 3.12 7.24 3.11 7.28C3.02 7.76 2.98 10.19 3.04 11.08C3.09 11.70 3.20 12.84 3.23 13.00C3.24 13.08 3.27 13.30 3.29 13.50C3.40 14.55 3.80 15.21 4.55 15.60C4.95 15.81 5.15 15.84 6.18 15.92C6.37 15.94 6.65 15.96 6.79 15.98C7.14 16.01 8.67 16.10 9.59 16.14C10.52 16.18 13.22 16.18 13.97 16.15ZM10.41 14.05C9.97 13.97 9.52 13.63 9.30 13.23C8.80 12.28 8.75 7.19 9.24 6.09C9.64 5.17 10.51 4.89 11.59 5.31C13.44 6.04 14.88 7.09 15.85 8.45C16.61 9.51 16.42 10.28 15.04 11.66C14.16 12.54 13.30 13.13 12.11 13.66C11.26 14.03 10.85 14.13 10.41 14.05Z"/></svg>';
    const caixa = document.createElement('div');
    caixa.id = 'pareamento';
    caixa.className = 'camada ap-parear ' + TIPO;
    ((TIPO === 'tv' && document.getElementById('palco')) || document.body).appendChild(caixa);
    let parar = false, codigo = '', segredo = '', modo = 'mostrar';

    // jeito 1: o aparelho mostra um código; no Admin (Publicar) a pessoa aprova
    async function mostrar(){
      modo = 'mostrar'; codigo = '';
      desenhar('<div class="ap-esperando">Pedindo um código…</div>');
      const r = await pedir('pedir', infoDoAparelho());
      if (modo !== 'mostrar') return;
      if (r.status !== 200 || !r.json?.codigo){
        desenhar(`<div class="ap-esperando">${r.status === 0 ? 'Sem internet. Conecte este aparelho na internet para parear.' : esc2(r.json?.erro || 'Não deu para pedir um código agora.')}</div>`, true);
        setTimeout(() => modo === 'mostrar' && !parar && mostrar(), 15000);
        return;
      }
      codigo = r.json.codigo; segredo = r.json.segredo;
      const vence = Date.now() + (r.json.validade || 600) * 1000;
      const link = location.origin + BASE + 'admin/#aprovar=' + codigo;
      desenhar(`
        <div class="par-codigo ap-codigo">${codigo.slice(0, 3)} ${codigo.slice(3)}</div>
        <p class="ap-passo">No Admin do Painéis, abra <b>Publicar</b> e clique em <b>Aprovar código</b>.${TIPO === 'tv' ? ' Ou aponte a câmera do celular para o QR.' : ''}</p>`, true, link);
      while (!parar && modo === 'mostrar' && codigo === r.json.codigo){
        await new Promise(ok => setTimeout(ok, 3000));
        if (parar || modo !== 'mostrar' || codigo !== r.json.codigo) return;
        if (Date.now() > vence) return mostrar();
        const e = await pedir('esperar', { codigo, segredo });
        if (e.status === 200 && e.json?.pronto) return pronto(e.json);
        if (e.status === 404 || e.status === 410) return mostrar();
      }
    }

    // jeito 2: digitar o código que o Admin mostrou
    function digitar(inicial){
      modo = 'digitar';
      desenhar(`
        <p class="ap-passo">Digite o código que aparece no Admin do Painéis (Publicar › Novo aparelho).</p>
        <div class="ap-digitos" aria-label="Código">${'<i></i>'.repeat(6)}</div>
        <input class="ap-campo" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" aria-label="Código de 6 números">
        ${TIPO === 'tv' ? '' : '<button type="button" class="ap-btn principal" data-acao="enviar">Parear</button>'}
        <div class="ap-erro" role="alert"></div>`, false, null,
        TIPO === 'tv' ? `<div class="ap-teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'apagar', 0, 'ok'].map(k => `<button type="button" data-tecla="${k}">${k === 'apagar' ? '⌫' : k === 'ok' ? 'OK' : k}</button>`).join('')}</div>` : '');
      const campo = caixa.querySelector('.ap-campo');
      const mostrarDigitos = () => caixa.querySelectorAll('.ap-digitos i').forEach((d, i) => { d.textContent = campo.value[i] || ''; d.classList.toggle('on', i === campo.value.length); });
      campo.addEventListener('input', () => { campo.value = campo.value.replace(/\D/g, '').slice(0, 6); mostrarDigitos(); if (campo.value.length === 6) enviar(campo.value); });
      if (inicial){ campo.value = String(inicial).replace(/\D/g, '').slice(0, 6); mostrarDigitos(); if (campo.value.length === 6) return enviar(campo.value); }
      mostrarDigitos();
      if (TIPO === 'celular') setTimeout(() => campo.focus(), 50);
      else focar(caixa.querySelector('[data-tecla="1"]'));
    }
    async function enviar(c){
      const erro = caixa.querySelector('.ap-erro');
      if (erro) erro.textContent = 'Pareando…';
      const r = await pedir('parear', { codigo: c, ...infoDoAparelho() });
      if (r.status === 200 && (r.json?.painel)) return pronto(r.json);
      if (!caixa.querySelector('.ap-erro')) digitar();
      const campo = caixa.querySelector('.ap-campo');
      if (campo){ campo.value = ''; campo.dispatchEvent(new Event('input')); }
      caixa.querySelector('.ap-erro').textContent = r.status === 0 ? 'Sem internet.' : r.status === 429 ? 'Muitas tentativas. Espere alguns minutos.' : (r.json?.erro || 'Código não encontrado ou vencido. Confira no Admin.');
    }

    function pronto(j){
      parar = true;
      if (!N && j.token){ guardado = { token: j.token, painel: j.painel, aparelho: j.aparelho }; gravar(CHAVE, guardado); avisarWorker({ token: j.token }); }
      desenhar(`<div class="ap-esperando">${ic('check')} Pareado com <b>${esc2(j.painel?.nome || 'o painel')}</b>. Abrindo…</div>`, false);
      setTimeout(() => location.replace(location.pathname), 900);
    }

    function desenhar(meio, comBotoes, link, direita){
      const iphone = ehIphone && !naTelaDeInicio && !N
        ? '<p class="ap-dica">No iPhone: toque em <b>Compartilhar</b> › <b>Adicionar à Tela de Início</b> e abra o painel pelo ícone <b>antes</b> de parear (o iPhone guarda a Tela de Início separada do Safari).</p>' : '';
      caixa.innerHTML = `<div class="par-caixa vidro ap-caixa">
        <div class="par-lado">
          <div class="par-marca">${marca}<b>Integris</b><span>Painéis</span></div>
          <h1 class="ap-titulo">Parear ${TIPO === 'tv' ? 'esta TV' : 'este aparelho'}</h1>
          ${meio}
          ${iphone}
          <div class="ap-botoes">
            ${modo === 'mostrar' ? '<button type="button" class="ap-btn" data-acao="digitar">Tenho um código do Admin</button>' : '<button type="button" class="ap-btn" data-acao="mostrar">Mostrar um código aqui</button>'}
            ${comBotoes && modo === 'mostrar' ? '<button type="button" class="ap-btn" data-acao="novo">Outro código</button>' : ''}
            ${N ? '<button type="button" class="ap-btn" data-acao="ajustes">Ajustes do aparelho</button>' : ''}
          </div>
        </div>
        ${link && TIPO === 'tv' ? `<div class="par-qr ap-qr">${qr(link)}</div>` : direita || ''}
      </div>`;
      if (TIPO === 'tv') focar(caixa.querySelector('[data-tecla="1"]') || caixa.querySelector('.ap-btn'));
    }

    caixa.addEventListener('click', ev => {
      const b = ev.target.closest('[data-acao],[data-tecla]'); if (!b) return;
      const a = b.dataset.acao, t = b.dataset.tecla;
      if (a === 'digitar') return digitar();
      if (a === 'mostrar' || a === 'novo') return mostrar();
      if (a === 'ajustes') return N.ajustes();
      if (a === 'enviar'){ const c = caixa.querySelector('.ap-campo').value; if (c.length === 6) enviar(c); return; }
      if (t !== undefined){
        const campo = caixa.querySelector('.ap-campo');
        if (t === 'apagar') campo.value = campo.value.slice(0, -1);
        else if (t === 'ok'){ if (campo.value.length === 6) enviar(campo.value); return; }
        else if (campo.value.length < 6) campo.value += t;
        campo.dispatchEvent(new Event('input'));
      }
    });

    // controle remoto: setas andam entre os botões; números digitam; Voltar troca de jeito
    if (TIPO === 'tv') addEventListener('keydown', ev => {
      if (parar) return;
      const setas = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
      if (/^[0-9]$/.test(ev.key) && modo === 'digitar'){ ev.preventDefault(); caixa.querySelector(`[data-tecla="${ev.key}"]`)?.click(); return; }
      if (ev.key === 'Backspace' && modo === 'digitar'){ ev.preventDefault(); caixa.querySelector('[data-tecla="apagar"]')?.click(); return; }
      if (setas[ev.key]){ ev.preventDefault(); mover(...setas[ev.key]); return; }
      if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); document.querySelector('.ap-foco')?.click(); }
    });
    function focar(e){ if (!e) return; document.querySelectorAll('.ap-foco').forEach(x => x.classList.remove('ap-foco')); e.classList.add('ap-foco'); e.focus({ preventScroll: true }); }
    function mover(dx, dy){
      const atual = document.querySelector('.ap-foco'), todos = [...caixa.querySelectorAll('button')];
      if (!atual) return focar(todos[0]);
      const a = atual.getBoundingClientRect(), ca = [a.left + a.width / 2, a.top + a.height / 2];
      let melhor = null, nota = Infinity;
      for (const e of todos){
        if (e === atual) continue;
        const b = e.getBoundingClientRect(), cb = [b.left + b.width / 2, b.top + b.height / 2];
        const vx = cb[0] - ca[0], vy = cb[1] - ca[1];
        if ((dx && Math.sign(vx) !== dx) || (dy && Math.sign(vy) !== dy) || (dx && Math.abs(vx) < 4) || (dy && Math.abs(vy) < 4)) continue;
        const n = dx ? Math.abs(vx) + Math.abs(vy) * 2.5 : Math.abs(vy) + Math.abs(vx) * 2.5;
        if (n < nota){ nota = n; melhor = e; }
      }
      if (melhor) focar(melhor);
    }
    window.PaineisVoltar = () => { if (modo === 'digitar'){ mostrar(); return true; } return false; };

    if (codigoPronto) digitar(codigoPronto);
    else if (TIPO === 'celular' && !N) digitar();
    else mostrar();
  }

  function qr(texto){
    if (typeof qrcode !== 'function') return '';
    const q = qrcode(0, 'M'); q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  }
  const esc2 = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // o que outros scripts da TV usam do ONLINE (boot.js): aqui sem login, então api() e supabase() não existem de verdade
  return {
    iniciar, sair, base: BASE, aparelho: true, nativo: !!N, tipo: TIPO,
    ajustesNativos: () => N && N.ajustes(),
    api: caminho => Promise.reject(new Error('aparelho pareado: sem acesso a ' + caminho)),
    token: () => Promise.reject(new Error('aparelho pareado: sem chave do Drive')),
    jwt: () => '', supabase: () => null, mapaMudou: () => {},
  };
})();
