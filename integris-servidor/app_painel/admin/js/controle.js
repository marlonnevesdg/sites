/* Controle remoto de teste (Marlon, 21/11/2026): um celular na tela, aberto pelo botão "Controle remoto" do Admin.
   Mexe na TV (app/index.html) aberta neste PC: manda as teclas por localStorage (chega nas outras abas pelo evento
   "storage") e a TV as recebe como as do controle de verdade (app/js/controle.js). Segurar seta ou volume repete.
   Touchpad: deslizar anda uma casa a cada 42 px; tocar é OK. As teclas do PC também funcionam nesta janela.
   Celular de verdade (Conectar celular, 21/11/2026): a mesma página, servida por admin/controle-celular.js no link do QR
   (http://<IP do PC>:8765/c/<código>/…). Aí as teclas vão por POST e a resposta da TV chega por SSE (modo REDE), sem moldura.
   Voltar: Streamline Flex Solid rotate-left (CC BY 4.0); seta e mudo no mesmo estilo dos ícones do app. */
'use strict';

Object.assign(ICONES, {
  voltar: _s('<path fill-rule="evenodd" d="M11.75 7a4.5 4.5 0 0 0-7.445-3.403c.292.103.577.188.835.255c.4.104.681.413.774.765a.95.95 0 0 1-.406 1.054c-1.023.66-2.185.892-3.459.711a.5.5 0 0 1-.283-.141C.856 5.332.341 4.265.253 3.051a.95.95 0 0 1 .598-.959a1.08 1.08 0 0 1 1.077.158q.233.186.51.38a6.5 6.5 0 1 1-1.244 6.733a1 1 0 0 1 1.862-.727A4.502 4.502 0 0 0 11.75 7" clip-rule="evenodd"/>'),
  volMudo: _s('<path fill-rule="evenodd" d="M8.42 2.54c-.033-.795-.43-1.468-1.051-1.745c-.659-.294-1.4-.07-1.906.604q-.275.365-.525.758a1.89 1.89 0 0 1-1.457.88c-.328.021-.61.05-.855.085C1.446 3.29.599 4.258.405 5.371A9.7 9.7 0 0 0 .25 7c0 .557.067 1.126.155 1.63c.194 1.111 1.041 2.08 2.22 2.247c.246.035.528.065.856.086l.033-.499l-.033.499a1.89 1.89 0 0 1 1.457.88q.25.392.525.758c.507.674 1.247.898 1.906.604c.62-.277 1.018-.95 1.05-1.746c.045-1.094.081-2.562.081-4.46c0-1.896-.036-3.364-.08-4.458m2.11 2.43a.75.75 0 1 0-1.06 1.06l.97.97l-.97.97a.75.75 0 1 0 1.06 1.06l.97-.97l.97.97a.75.75 0 0 0 1.06-1.06L12.56 7l.97-.97a.75.75 0 0 0-1.06-1.06l-.97.97z" clip-rule="evenodd"/>'),
  volAlto: _s('<path fill-rule="evenodd" d="M8.42 2.54c-.033-.795-.43-1.468-1.051-1.745c-.659-.294-1.4-.07-1.906.604q-.275.365-.525.758a1.89 1.89 0 0 1-1.457.88c-.328.021-.61.05-.855.085C1.446 3.29.599 4.258.405 5.371A9.7 9.7 0 0 0 .25 7c0 .557.067 1.126.155 1.63c.194 1.111 1.041 2.08 2.22 2.247c.246.035.528.065.856.086l.033-.499l-.033.499a1.89 1.89 0 0 1 1.457.88q.25.392.525.758c.507.674 1.247.898 1.906.604c.62-.277 1.018-.95 1.05-1.746c.045-1.094.081-2.562.081-4.46c0-1.896-.036-3.364-.08-4.458m3.79.24a.75.75 0 0 0-.996 1.122c.737.653 1.287 1.692 1.287 3.098s-.55 2.444-1.287 3.098a.75.75 0 1 0 .995 1.122c1.067-.945 1.792-2.397 1.792-4.22s-.725-3.275-1.792-4.22m-1.456 2.647a.75.75 0 1 0-1.009 1.11c.087.08.176.222.176.463c0 .24-.089.383-.176.462a.75.75 0 0 0 1.009 1.11c.408-.37.667-.92.667-1.572c0-.653-.259-1.202-.667-1.573" clip-rule="evenodd"/>'),
  // seta para baixo (o CSS gira para as outras direções)
  seta: _s('<path d="M2.9 4.9a1.1 1.1 0 0 1 1.55 0L7 7.45 9.55 4.9a1.1 1.1 0 1 1 1.55 1.55L7.78 9.78a1.1 1.1 0 0 1-1.56 0L2.9 6.45a1.1 1.1 0 0 1 0-1.55Z"/>'),
  // voltar e adiantar 10 s (desenhados no estilo sólido do Streamline Flex: seta em volta e o 10 dentro)
  voltar10: _s('<path d="M7 2.4A5 5 0 1 1 2.67 4.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M4.3 2.4 7.5.3v4.2Z" stroke="currentColor" stroke-width=".8" stroke-linejoin="round"/><rect x="4.25" y="5.65" width="1.25" height="3.7" rx=".62"/><rect x="7.05" y="6.2" width="2.5" height="2.6" rx="1.25" fill="none" stroke="currentColor" stroke-width="1.15"/>'),
  avancar10: _s('<path d="M7 2.4A5 5 0 1 0 11.33 4.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M9.7 2.4 6.5.3v4.2Z" stroke="currentColor" stroke-width=".8" stroke-linejoin="round"/><rect x="4.25" y="5.65" width="1.25" height="3.7" rx=".62"/><rect x="7.05" y="6.2" width="2.5" height="2.6" rx="1.25" fill="none" stroke="currentColor" stroke-width="1.15"/>'),
});

(() => {
  const DO_CELULAR = 'painelinfo-controle', DA_TV = 'painelinfo-tv', MODO = 'painelinfo-controle-modo';
  const REPETE = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AudioVolumeUp', 'AudioVolumeDown']);
  const celular = $('#celular');
  // três jeitos de falar com a TV: localStorage (celular de teste, mesmo navegador); REDE = servidor do PC (link
  // /c/<código>/admin/controle.html, versão do disco); NUVEM = versão online (controle.html?c=<código>), pelo canal
  // "painel-ctl-<código>" do Supabase Realtime (23/11/2026)
  const CODIGO = new URLSearchParams(location.search).get('c') || '';
  const NUVEM = /^https?:$/.test(location.protocol) && !!CODIGO;
  const REDE = !NUVEM && /\/c\/[^/]+\/admin\/controle\.html$/.test(location.pathname), REMOTO = REDE || NUVEM;
  const BASE = location.pathname.replace(/\/admin\/controle\.html$/, '');
  let vencido = false;   // o Admin gerou outro link: este não vale mais
  let canal = null, canalPronto = false;
  document.body.classList.toggle('rede', REMOTO);

  // ícones
  $('#tv-icone').innerHTML = ICONES.tv;
  $$('.seta').forEach(b => { b.innerHTML = ICONES.seta; });
  $('#ic-voltar').innerHTML = ICONES.voltar;
  $('#ic-mudo').innerHTML = ICONES.volAlto;
  $('#ic-mais').innerHTML = ICONES.mais;
  $('#ic-menos').innerHTML = ICONES.menos;
  $('.vd-pulo.esq').innerHTML = ICONES.voltar10;
  $('.vd-pulo.dir').innerHTML = ICONES.avancar10;

  // o celular cabe na janela
  let escala = 1;
  function ajustar(){
    if (REMOTO || matchMedia('(max-width: 500px)').matches){ escala = 1; celular.style.transform = ''; return; }
    escala = Math.min(1, (innerHeight - 32) / 800, (innerWidth - 32) / 380);
    celular.style.transform = `scale(${escala})`;
  }
  addEventListener('resize', ajustar); ajustar();

  // hora da barra de status
  const hora = () => { const d = new Date(); $('#hora').textContent = `${d.getHours()}:${doisDig(d.getMinutes())}`; };
  hora(); setInterval(hora, 10000);

  /* ---------- envio ---------- */
  // dados = { tipo: 'tecla', key } | { tipo: 'oi' } | { tipo: 'canal', canal } | { tipo: 'video', acao, s?, t? }
  function enviar(dados){
    const id = Math.random().toString(36).slice(2), m = JSON.stringify({ ...dados, id, em: Date.now() });
    if (NUVEM){ if (canalPronto && !vencido) canal.send({ type: 'broadcast', event: 'cel', payload: JSON.parse(m) }); }
    else if (REDE){
      if (!vencido) fetch(`${BASE}/tecla`, { method: 'POST', body: m, cache: 'no-store' })
        .then(r => { if (r.status === 404){ vencido = true; mostrarTv(); } }).catch(() => {});
    }
    else try { localStorage.setItem(DO_CELULAR, m); } catch {}
    return id;
  }
  // reinicia uma animação de CSS (cada aperto dispara de novo, mesmo seguido)
  function animar(e, cls){ if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }

  // cada tecla: anel no botão, volume já mostrado como vai ficar e, sem TV, o aviso do topo treme
  function tecla(key, b){
    const id = enviar({ tipo: 'tecla', key });
    navigator.vibrate?.(10);
    animar(b?.matches('.redondo') ? b.querySelector('i') : b, 'toque');
    if (!ligada()) animar($('#cabeca'), 'treme');
    else prever(key, id);
  }
  function piscar(b){ if (!b) return; b.classList.add('apertado'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('apertado'), 200); }

  // botões: aperta ao encostar (como controle de verdade); seta e volume repetem enquanto segura.
  // O aceso fica pelo menos 200 ms, para o clique rápido também aparecer.
  let segurando = 0;
  document.addEventListener('pointerdown', ev => {
    // bullets dos canais e botões do vídeo: um aperto, sem repetir
    const cv = ev.target.closest('[data-canal], [data-video]');
    if (cv && ev.button <= 0){
      ev.preventDefault(); piscar(cv);
      if (cv.dataset.canal) escolherCanal(cv.dataset.canal, cv); else acaoVideo(cv.dataset.video, +cv.dataset.s || 0, cv);
      return;
    }
    const b = ev.target.closest('[data-tecla]');
    if (!b || ev.button > 0) return;
    ev.preventDefault();
    const key = b.dataset.tecla, t0 = Date.now();
    clearTimeout(b._t); b.classList.add('apertado');
    tecla(key, b);
    clearTimeout(segurando);
    if (REPETE.has(key)) segurando = setTimeout(function rep(){ tecla(key, b); segurando = setTimeout(rep, 130); }, 450);
    try { b.setPointerCapture(ev.pointerId); } catch {}
    const soltar = () => {
      clearTimeout(segurando);
      b._t = setTimeout(() => b.classList.remove('apertado'), Math.max(0, 200 - (Date.now() - t0)));
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.removeEventListener(t, soltar));
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, soltar));
  });
  // nada de foco preso nos botões (Enter do teclado iria clicar de novo)
  document.addEventListener('focusin', ev => { if (ev.target.closest?.('[data-tecla], [data-canal], [data-video]')) ev.target.blur(); });

  // teclado do PC nesta janela
  const TECLADO = { ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', Enter: 'Enter', ' ': 'Enter',
    Escape: 'Escape', Backspace: 'Escape', '+': 'AudioVolumeUp', '=': 'AudioVolumeUp', '-': 'AudioVolumeDown', m: 'AudioVolumeMute', M: 'AudioVolumeMute' };
  document.addEventListener('keydown', ev => {
    const key = TECLADO[ev.key];
    if (!key || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    ev.preventDefault();
    // no modo do vídeo: ← → voltam ou adiantam 10 s, OK/espaço toca ou pausa
    if (modo === 'video' && (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Enter')){
      if (ev.repeat && key === 'Enter') return;
      const b = key === 'Enter' ? $('#vd-play') : $(`.vd-pulo.${key === 'ArrowLeft' ? 'esq' : 'dir'}`);
      piscar(b); acaoVideo(b.dataset.video, +b.dataset.s || 0, b);
      return;
    }
    if (ev.repeat && !REPETE.has(key)) return;
    const b = $(`[data-tecla="${key}"]`);
    tecla(key, b);
    piscar(b);
    if (modo === 'touch' && key.startsWith('Arrow')) pulso(key);
  });

  /* ---------- Vídeo | Botões | Touchpad ----------
     "Vídeo" só existe com o player aberto na TV: entra sozinho quando o vídeo aparece e, quando ele fecha, volta para
     Botões ou Touchpad (o que estava escolhido, guardado neste aparelho). */
  let modo = 'botoes', modoGuardado = 'botoes';
  try { modoGuardado = modo = localStorage.getItem(MODO) === 'touch' ? 'touch' : 'botoes'; } catch {}
  function trocarModo(m){
    modo = m; document.body.dataset.modo = m;
    $$('#modo button').forEach(b => b.classList.toggle('on', b.dataset.modo === m));
    if (m !== 'video'){ modoGuardado = m; try { localStorage.setItem(MODO, m); } catch {} }
    if (m === 'video') mostrarVideo();
  }
  $('#modo').addEventListener('click', ev => { const b = ev.target.closest('[data-modo]'); if (b) trocarModo(b.dataset.modo); });
  trocarModo(modo);

  /* ---------- touchpad ---------- */
  const pad = $('#touch'), dedo = $('#dedo'), PASSO = 42;
  const local = ev => { const r = pad.getBoundingClientRect(); return [(ev.clientX - r.left) / escala, (ev.clientY - r.top) / escala]; };
  const DESLOCA = { ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0] };
  const GIRO = { ArrowUp: 180, ArrowDown: 0, ArrowLeft: 90, ArrowRight: -90 };
  function pulso(key){
    const p = document.createElement('i');
    p.className = 'pulso'; p.innerHTML = ICONES.seta;
    p.firstElementChild.style.transform = `rotate(${GIRO[key]}deg)`;
    p.style.setProperty('--px', DESLOCA[key][0] + 'px'); p.style.setProperty('--py', DESLOCA[key][1] + 'px');
    pad.appendChild(p); p.addEventListener('animationend', () => p.remove());
  }
  function onda(x, y){
    const o = document.createElement('i');
    o.className = 'onda'; o.style.left = x + 'px'; o.style.top = y + 'px';
    pad.appendChild(o); o.addEventListener('animationend', () => o.remove());
  }
  let toque = null;
  pad.addEventListener('pointerdown', ev => {
    if (ev.button > 0) return;
    ev.preventDefault();
    try { pad.setPointerCapture(ev.pointerId); } catch {}
    const [x, y] = local(ev);
    toque = { x, y, t: Date.now(), moveu: false };
    dedo.style.left = x + 'px'; dedo.style.top = y + 'px'; dedo.classList.add('on');
  });
  pad.addEventListener('pointermove', ev => {
    if (!toque) return;
    const [x, y] = local(ev), dx = x - toque.x, dy = y - toque.y;
    dedo.style.left = x + 'px'; dedo.style.top = y + 'px';
    if (Math.max(Math.abs(dx), Math.abs(dy)) < PASSO) return;
    const key = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    tecla(key); pulso(key);
    toque.x = x; toque.y = y; toque.moveu = true;
  });
  const fimToque = ev => {
    if (!toque) return;
    if (ev.type === 'pointerup' && !toque.moveu && Date.now() - toque.t < 350){ tecla('Enter'); onda(toque.x, toque.y); }
    toque = null; dedo.classList.remove('on');
  };
  pad.addEventListener('pointerup', fimToque);
  pad.addEventListener('pointercancel', fimToque);

  /* ---------- a TV está aberta? ---------- */
  let tv = null;
  if (!REMOTO) try { tv = JSON.parse(localStorage.getItem(DA_TV)); } catch {}
  const ligada = () => !vencido && !!tv && Date.now() - tv.em < 5000;
  function mostrarTv(){
    const on = ligada(), antiga = on && !tv.vol;   // TV aberta com o script antigo (sem volume na resposta)
    document.body.classList.toggle('ligada', on);
    $('#tv-nome').textContent = vencido ? 'Link vencido' : on ? (tv.canal ? `TV · ${tv.canal}` : 'TV') : 'Nenhuma TV aberta';
    $('#tv-estado').textContent = vencido ? 'Leia o QR de novo no Admin' : antiga ? 'Dê F5 na TV para atualizar' : on ? 'Conectada' : REMOTO ? 'Abra o painel no PC' : 'Abra o painel neste PC';
    $('#tv-estado').classList.toggle('aviso', antiga || vencido);
    mostrarVolume(volAgora());
    mostrarCanais();
    mostrarVideo();
  }

  /* ---------- volume ----------
     O nível e o mudo vêm do que a própria TV grava a cada mudança (localStorage "painel-volume", volume.js), então aparecem
     sempre, mesmo com a TV desatualizada ou fechada (o último volume dela). É a fonte certa: gravado na hora, antes da resposta.
     Ao apertar, o celular já mostra como vai ficar, até a TV confirmar (ou 800 ms). */
  const PASSOS = 10;
  function volGuardado(){
    let v = null;
    if (REMOTO) v = tv?.vol;   // no celular de verdade, o volume vem na resposta da TV
    else try { v = JSON.parse(localStorage.getItem('painel-volume')); } catch {}
    return { nivel: Number.isFinite(v?.nivel) ? v.nivel : PASSOS, passos: PASSOS, mudo: !!v?.mudo };
  }
  let previsto = null;
  function volAgora(){
    if (previsto && Date.now() < previsto.ate) return previsto.vol;
    previsto = null;
    return volGuardado();
  }
  function prever(key, id){
    const p = { ...volAgora() };
    if (key === 'AudioVolumeUp'){ p.nivel = Math.min(p.passos, p.nivel + 1); p.mudo = false; }
    else if (key === 'AudioVolumeDown'){ p.nivel = Math.max(0, p.nivel - 1); p.mudo = false; }
    else if (key === 'AudioVolumeMute') p.mudo = !p.mudo;
    else return;
    previsto = { vol: p, id, ate: Date.now() + 800 };
    mostrarVolume(p);
  }

  // barras que acendem até o nível (todas apagadas no mudo ou no zero); mudo = alto-falante cortado em vermelho, com som = ondas
  const medidor = $('#medidor');
  medidor.innerHTML = Array.from({ length: PASSOS }, (_, i) => `<i style="height:${Math.round(28 + 72 * i / (PASSOS - 1))}%"></i>`).join('');
  function mostrarVolume(v){
    const semSom = v.mudo || v.nivel === 0, acesas = semSom ? 0 : v.nivel;
    [...medidor.children].forEach((b, i) => { b.classList.toggle('on', i < acesas); b.classList.toggle('alto', i < acesas && i >= PASSOS * .7); });
    medidor.title = semSom ? 'Sem som' : `Volume ${v.nivel} de ${PASSOS}`;
    $('#mudo').classList.toggle('ativo', semSom);
    $('#ic-mudo').innerHTML = semSom ? ICONES.volMudo : ICONES.volAlto;
    $('#mudo-txt').textContent = semSom ? 'Sem som' : 'Mudo';
  }

  // respostas da TV: canal, volume e confirmação da última tecla (o ícone da TV pisca verde); volume gravado pela TV
  let ackVisto = tv?.ack || '';
  function daTv(novo){
    if (!novo || typeof novo !== 'object') return;
    tv = novo;
    vid = tv.video ? { ...tv.video, at: performance.now() } : null;
    if (previsto && tv.ack === previsto.id) previsto = null;
    if (canalPrevisto && tv.ack === canalPrevisto.msg) canalPrevisto = null;
    if (vidPrevisto && tv.ack === vidPrevisto.id) vidPrevisto = null;
    if (tv.ack && tv.ack !== ackVisto){ ackVisto = tv.ack; animar($('#tv-icone'), 'recebeu'); }
    mostrarTv();
  }
  addEventListener('storage', e => {
    if (REMOTO) return;
    if (e.key === 'painel-volume'){ previsto = null; mostrarTv(); return; }
    if (e.key !== DA_TV || !e.newValue) return;
    try { daTv(JSON.parse(e.newValue)); } catch {}
  });
  // celular de verdade: a resposta da TV chega pelo servidor do PC
  if (REDE){
    const ouvir = () => {
      const es = new EventSource(`${BASE}/eventos`);
      es.onmessage = ev => { try { daTv(JSON.parse(ev.data)); } catch {} };
      es.onerror = () => { es.close(); if (!vencido) setTimeout(ouvir, 3000); };
    };
    ouvir();
  }
  // versão online: confere o código no servidor (a cada 30 s, para saber se o Admin gerou outro link) e entra no canal
  if (NUVEM){
    const conferir = async () => {
      try { const r = await (await fetch(`../api/controle.php?c=${encodeURIComponent(CODIGO)}`, { cache: 'no-store' })).json(); if (!r.ok){ vencido = true; mostrarTv(); return false; } } catch {}
      return true;
    };
    (async () => {
      if (!await conferir()) return;
      await new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js'; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
      const sb = supabase.createClient('https://liwbuoosxtzjuogphkwn.supabase.co', 'sb_publishable_IZbvVFej1QxKLzxdzzVSzw_UvdYg1i1', { auth: { persistSession: false } });
      canal = sb.channel('painel-ctl-' + CODIGO, { config: { broadcast: { self: false } } });
      canal.on('broadcast', { event: 'tv' }, ({ payload }) => daTv(payload))
        .subscribe(st => { canalPronto = st === 'SUBSCRIBED'; if (canalPronto) enviar({ tipo: 'oi' }); });
      setInterval(async () => { if (!vencido && !await conferir()) sb.removeChannel(canal); }, 30000);
    })();
  }
  /* ---------- canais (Marlon, 23/11/2026) ----------
     Um bullet por canal, na ordem das abas, aceso no canal aberto. Com um programa aberto em tela cheia, só os canais que têm
     aquele programa (a TV reabre o programa no canal escolhido). Acende na hora do toque, até a TV confirmar (ou 1,5 s). */
  const caixaCanais = $('#canais');
  let chaveCanais = '', canalPrevisto = null;
  function mostrarCanais(){
    const todos = ligada() && Array.isArray(tv.canais) ? tv.canais : [], so = tv?.programa?.canais;
    const lista = Array.isArray(so) ? todos.filter(c => so.includes(c.id)) : todos;
    document.body.classList.toggle('com-canais', todos.length > 1);
    const chave = lista.map(c => `${c.id}|${c.n}|${c.icone}`).join('/');
    if (chave !== chaveCanais){
      chaveCanais = chave;
      caixaCanais.innerHTML = lista.map((c, i) => `<button type="button" data-canal="${esc(c.id)}" style="--i:${i}" title="${esc(c.n)}"><i>${ICONES[c.icone] || ICONES.tv}</i><span>${esc(c.n)}</span></button>`).join('');
    }
    if (canalPrevisto && Date.now() > canalPrevisto.ate) canalPrevisto = null;
    const atual = canalPrevisto ? canalPrevisto.id : tv?.canalId;
    $$('[data-canal]', caixaCanais).forEach(b => b.classList.toggle('on', b.dataset.canal === atual));
  }
  function escolherCanal(id, b){
    if (!ligada()){ animar($('#cabeca'), 'treme'); return; }
    canalPrevisto = { id, msg: enviar({ tipo: 'canal', canal: id }), ate: Date.now() + 1500 };
    navigator.vibrate?.(10);
    animar(b, 'toque');
    mostrarCanais();
  }

  /* ---------- vídeo (Marlon, 23/11/2026) ----------
     Com o player aberto na TV, o direcional dá lugar ao painel do vídeo: linha do tempo (arrastar ou tocar leva ao ponto, ao
     soltar; enquanto arrasta mostra o tempo de destino), voltar 10 s, tocar/pausar e adiantar 10 s. A TV manda o tempo a cada
     segundo; entre uma resposta e outra o relógio anda aqui. Cada toque já mostra o resultado até a TV confirmar (ou 1,2 s). */
  let vid = tv?.video ? { ...tv.video, at: performance.now() } : null, vidPrevisto = null, tinhaVideo = false, arrasto = null;
  function videoAgora(){
    if (vidPrevisto && performance.now() > vidPrevisto.ate) vidPrevisto = null;
    const p = vidPrevisto ? vidPrevisto.v : vid;
    if (!p) return null;
    const t = p.tocando ? p.t + (performance.now() - p.at) / 1000 : p.t;
    return { ...p, t: Math.max(0, p.dur ? Math.min(p.dur, t) : t) };
  }
  const tempo = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${doisDig(m)}:${doisDig(s % 60)}` : `${m}:${doisDig(s % 60)}`; };
  function desenharLinha(t, dur){
    $('#vd-linha').style.setProperty('--f', dur ? Math.max(0, Math.min(1, t / dur)).toFixed(4) : 0);   // parte que andou e pino (controle.css)
  }
  const play = $('#vd-play');
  function mostrarVideo(){
    const tem = ligada() && !!tv?.video && !!vid, era = tinhaVideo;
    tinhaVideo = tem;
    document.body.classList.toggle('com-video', tem);
    if (tem && !era && modo !== 'video') return trocarModo('video');   // o vídeo abriu: painel do vídeo
    if (!tem && modo === 'video') return trocarModo(modoGuardado);    // fechou: volta para o direcional (ou touchpad)
    if (!tem) return;
    const v = videoAgora();
    $('#vd-titulo').textContent = vid.titulo || '';
    $('#vd-total').textContent = tempo(v.dur);
    if (play.classList.contains('tocando') !== v.tocando || !play.firstChild){
      play.classList.toggle('tocando', v.tocando);
      play.innerHTML = v.tocando ? ICONES.pausa : ICONES.play;
      play.setAttribute('aria-label', v.tocando ? 'Pausar' : 'Tocar');
    }
    if (arrasto) return;
    $('#vd-agora').textContent = tempo(v.t);
    desenharLinha(v.t, v.dur);
  }
  setInterval(() => { if (modo === 'video' && tinhaVideo) mostrarVideo(); }, 250);
  // acao: 'alternar' | 'pular' (n = ±segundos) | 'ir' (n = segundos)
  function acaoVideo(acao, n, b){
    const atual = videoAgora();
    if (!ligada() || !atual){ animar($('#cabeca'), 'treme'); return; }
    const dados = { tipo: 'video', acao }, p = { ...atual, at: performance.now() };
    if (acao === 'alternar') p.tocando = !atual.tocando;
    else if (acao === 'pular'){ dados.s = n; p.t = Math.max(0, Math.min(Math.max(0, atual.dur - .5), atual.t + n)); }
    else if (acao === 'ir'){ dados.t = n; p.t = n; }
    vidPrevisto = { v: p, id: enviar(dados), ate: performance.now() + 1200 };
    navigator.vibrate?.(10);
    animar(b, 'toque');
    mostrarVideo();
  }
  // linha do tempo: tocar ou arrastar; vai para o ponto ao soltar
  const linha = $('#vd-linha');
  const pontoDaLinha = ev => { const r = $('#vd-trilho').getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); };
  function moverArrasto(ev){
    arrasto.t = pontoDaLinha(ev) * arrasto.dur;
    desenharLinha(arrasto.t, arrasto.dur);
    $('#vd-agora').textContent = $('#vd-bolha').textContent = tempo(arrasto.t);
  }
  linha.addEventListener('pointerdown', ev => {
    const v = videoAgora();
    if (ev.button > 0 || !v?.dur) return;
    ev.preventDefault();
    try { linha.setPointerCapture(ev.pointerId); } catch {}
    arrasto = { dur: v.dur, t: v.t };
    linha.classList.add('arrastando');
    navigator.vibrate?.(8);
    moverArrasto(ev);
  });
  linha.addEventListener('pointermove', ev => { if (arrasto) moverArrasto(ev); });
  const fimArrasto = ev => {
    if (!arrasto) return;
    const t = Math.round(arrasto.t * 10) / 10;
    arrasto = null; linha.classList.remove('arrastando');
    if (ev.type === 'pointerup') acaoVideo('ir', t, $('#vd-pino')); else mostrarVideo();
  };
  ['pointerup', 'pointercancel'].forEach(t => linha.addEventListener(t, fimArrasto));

  $('#abrir-tv').addEventListener('click', () => window.open('../app/index.html?entrar', 'painelinfo-tv'));
  setInterval(() => { enviar({ tipo: 'oi' }); mostrarTv(); }, 1500);
  enviar({ tipo: 'oi' }); mostrarTv();
})();
