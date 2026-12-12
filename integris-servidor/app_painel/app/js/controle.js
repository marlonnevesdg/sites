/* Controle remoto (Marlon, 21/11/2026). Dois caminhos, mesma mensagem:
   - celular de teste do Admin (admin/controle.html), em outra janela deste PC: teclas por localStorage (evento "storage");
   - celular de verdade (Conectar celular, no Admin): o servidor deste PC (admin/controle-celular.js, porta 8765) repassa
     as teclas por SSE; sem o servidor aberto, tenta de novo a cada 5 s, sem atrapalhar nada.
   A TV recebe como se viessem do controle de verdade: setas, OK, Voltar e volume, pelo mesmo caminho do teclado (foco.js,
   volume.js). Responde a cada mensagem com o canal aberto e o volume, para o celular mostrar "Conectada".
   Canais e vídeo (Marlon, 23/11/2026): a resposta leva também os canais (id, nome, ícone), o canal aberto, o programa aberto em
   tela cheia (com os canais que têm esse programa) e o vídeo do player (tocando, tempo, duração, título). O celular manda
   { tipo: 'canal', canal } (troca de canal; com programa aberto, reabre o mesmo programa no canal novo) e
   { tipo: 'video', acao: 'tocar' | 'pausar' | 'alternar' | 'pular' (s: ±segundos) | 'ir' (t: segundos) }.
   Não vale no editor das Telas. */
'use strict';

(() => {
  if (/[?&]editor\b/.test(location.search)) return;
  const DO_CELULAR = 'painelinfo-controle', DA_TV = 'painelinfo-tv', SERVIDOR = 'http://127.0.0.1:8765';
  const TECLAS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'AudioVolumeUp', 'AudioVolumeDown', 'AudioVolumeMute']);
  const ACOES_VIDEO = new Set(['tocar', 'pausar', 'alternar', 'pular', 'ir']);

  let recebida = '';   // id da última tecla recebida: o celular pisca a TV quando ela confirma
  let rede = null;     // ligação com o servidor do celular de verdade (versão do disco)
  let nuvem = null, nuvemPronta = false, codigoNuvem = '';   // versão online: canal do Supabase Realtime

  /* ---------- o que está na tela ---------- */
  // programa aberto em tela cheia (a camada guarda o tipo do módulo e o canal; cheio.js)
  const cheioAberto = () => $$('#palco .camada.cheio:not(.saindo)').pop() || null;
  // canal que tem o programa: o mesmo critério do trilho
  const temPrograma = (p, prog) => (p.programas || []).includes(prog) && !programaVazio(prog, p.id);
  function estadoCanais(){
    const c = cheioAberto(), tipo = c?.dataset.tipo || '', prog = PROGRAMA_DO_MODULO[tipo] || '', aqui = painelAtual()?.id || '';
    return {
      canalId: aqui,
      canais: CANAIS.map(p => ({ id: p.id, n: p.n, icone: p.icone })),
      programa: c ? { tipo, id: prog, n: PROGRAMAS[prog]?.[0] || '', canais: CANAIS.filter(p => !prog || p.id === aqui || temPrograma(p, prog)).map(p => p.id) } : null,
    };
  }
  // vídeo do player: o do programa Conteúdos (#vid, também na camada preta ou na tela cheia de verdade) ou a lembrança em tela inteira
  function videoAtual(){
    const f = document.fullscreenElement || document.webkitFullscreenElement;
    if (f?.tagName === 'VIDEO' && f.isConnected) return f;
    return $('#palco .camada:not(.saindo) video#vid') || $('#palco .lb-tela:not(.saindo) video') || null;
  }
  function estadoVideo(){
    const v = videoAtual();
    if (!v) return null;
    const x = v.dataset.id ? acharItem(DB.conteudos, v.dataset.id) : null;
    return { tocando: !v.paused && !v.ended, t: Math.round(v.currentTime * 10) / 10 || 0, dur: isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : 0, titulo: x?.titulo || '' };
  }

  // canal aberto, canais, programa, vídeo e volume (nível de 0 a 10 e mudo), para o celular mostrar
  let respondidoEm = 0;
  function responder(){
    let canal = '', vol = null, canais = {}, video = null;
    try { canal = painelAtual()?.n || ''; } catch {}
    try { if (typeof VOLUME !== 'undefined') vol = { nivel: VOLUME.nivel(), passos: 10, mudo: VOLUME.mudo() }; } catch {}
    try { canais = estadoCanais(); } catch {}
    try { video = estadoVideo(); } catch {}
    respondidoEm = Date.now();
    const e = JSON.stringify({ canal, ...canais, video, vol, ack: recebida, em: respondidoEm });
    try { localStorage.setItem(DA_TV, e); } catch {}
    if (rede?.readyState === 1) fetch(SERVIDOR + '/tv/estado', { method: 'POST', body: e }).catch(() => {});
    if (nuvemPronta) nuvem.send({ type: 'broadcast', event: 'tv', payload: JSON.parse(e) }).catch?.(() => {});
  }
  let adiado = 0;
  const responderLogo = () => { clearTimeout(adiado); adiado = setTimeout(responder, 40); };
  // volume, canal ou programa mexidos na própria TV (mouse): o celular fica sabendo na hora
  document.addEventListener('click', e => { if (e.target.closest?.('[data-vol], [data-painel], [data-ir], [data-mod]')) setTimeout(responder, 30); });
  // tela cheia abrindo ou fechando (camadas do palco)
  new MutationObserver(responderLogo).observe($('#palco'), { childList: true });
  // vídeo do player: na hora ao tocar, pausar ou pular; tocando, no máximo uma vez por segundo
  ['play', 'pause', 'seeked', 'loadedmetadata', 'ended'].forEach(t => document.addEventListener(t, ev => { if (ev.target.tagName === 'VIDEO' && ev.target === videoAtual()) responderLogo(); }, true));
  document.addEventListener('timeupdate', ev => { if (Date.now() - respondidoEm > 1000 && ev.target.tagName === 'VIDEO' && ev.target === videoAtual()) responder(); }, true);
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(t => document.addEventListener(t, responderLogo));

  /* ---------- canal ----------
     Igual a escolher a aba. Com um programa aberto em tela cheia, troca de canal e abre o mesmo programa no canal novo
     (o celular só oferece os canais que têm esse programa). */
  function irParaCanal(id){
    if (!CANAIS.some(p => p.id === id)) return;
    if (DESCANSO.ativo()) DESCANSO.parar(); else DESCANSO.mexeu();
    const c = cheioAberto(), tipo = c?.dataset.tipo;
    if (id === painelAtual().id && (!c || c.dataset.canal === id)) return;
    // fecha o que estiver aberto (tela cheia do vídeo, leitura, ajustes) e tira a tela cheia do programa na hora, sem devolver
    // o foco para o canal antigo (o novo entra animado)
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {});
    $$('#palco .camada:not(.saindo)').reverse().forEach(k => {
      if (k === c){ $$('video', k).forEach(v => v.pause()); k.remove(); }
      else k._fechar?.();
    });
    if (id !== painelAtual().id){ trocarPainel(id); animar($(`.aba[data-painel="${CSS.escape(id)}"]`), 'anim-pula'); }
    if (tipo) abrirFuncao(tipo);
    else FOCO.focar($('.aba.on'), false);
    // camada fechada com animação devolve o foco ao item de antes (~260 ms): o foco fica no que acabou de abrir
    const alvo = FOCO.atual();
    setTimeout(() => { if (alvo && document.body.contains(alvo) && FOCO.atual() !== alvo) FOCO.focar(alvo, false); }, 320);
  }

  /* ---------- vídeo ---------- */
  function mexerVideo(m){
    const v = videoAtual(); if (!v) return;
    DESCANSO.mexeu();
    const dur = isFinite(v.duration) ? v.duration : 0;
    if (m.acao === 'tocar' || (m.acao === 'alternar' && (v.paused || v.ended))){ if (v.ended) v.currentTime = 0; v.muted = false; tocarComSom(v); }
    else if (m.acao === 'pausar' || m.acao === 'alternar') v.pause();
    else if (dur){
      const t = m.acao === 'pular' ? v.currentTime + (Number(m.s) || 0) : Number(m.t) || 0;
      v.currentTime = Math.max(0, Math.min(dur - .5, t));
    }
    progressoVideo(v);
  }

  function receber(m){
    if (!m) return;
    if (m.tipo === 'tecla' && TECLAS.has(m.key)){
      recebida = m.id || '';
      const a = document.activeElement, alvo = a && a !== document.body ? a : document;
      alvo.dispatchEvent(new KeyboardEvent('keydown', { key: m.key, bubbles: true, cancelable: true }));
    }
    else if (m.tipo === 'canal' && typeof m.canal === 'string'){ recebida = m.id || ''; irParaCanal(m.canal); }
    else if (m.tipo === 'video' && ACOES_VIDEO.has(m.acao)){ recebida = m.id || ''; mexerVideo(m); }
    else if (m.tipo !== 'oi') return;
    setTimeout(responder, 30);   // depois da tecla, já com o canal novo
  }

  addEventListener('storage', e => {
    if (e.key !== DO_CELULAR || !e.newValue) return;
    try { receber(JSON.parse(e.newValue)); } catch {}
  });

  // celular de verdade, pelo servidor deste PC
  function ligarRede(){
    try { rede = new EventSource(SERVIDOR + '/tv/eventos'); } catch { rede = null; return; }
    rede.onopen = responder;
    rede.onmessage = ev => { try { receber(JSON.parse(ev.data)); } catch {} };
    rede.onerror = () => { rede.close(); rede = null; setTimeout(ligarRede, 5000); };
  }
  // versão online (life-dev, 23/11/2026): o celular fala com a TV pelo canal "painel-ctl-<código>" do Supabase Realtime.
  // O código vem do servidor (api/controle.php) e é conferido a cada 30 s: "Gerar novo link" no Admin troca o canal.
  async function ligarNuvem(){
    try {
      const { codigo } = await ONLINE.api('controle.php');
      if (codigo && codigo !== codigoNuvem){
        const sb = ONLINE.supabase();
        if (nuvem) sb.removeChannel(nuvem);
        codigoNuvem = codigo; nuvemPronta = false;
        nuvem = sb.channel('painel-ctl-' + codigo, { config: { broadcast: { self: false } } });
        nuvem.on('broadcast', { event: 'cel' }, ({ payload }) => receber(payload))
          .subscribe(st => { nuvemPronta = st === 'SUBSCRIBED'; if (nuvemPronta) responder(); });
      }
    } catch (e) { console.warn('Controle pelo celular:', e); }
    setTimeout(ligarNuvem, 30000);
  }
  if (location.protocol === 'file:') ligarRede();
  else if (typeof ONLINE !== 'undefined') ligarNuvem();
  responder();
})();
