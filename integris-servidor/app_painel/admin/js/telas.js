/* Telas: o Marlon monta as páginas de cada canal, como widgets do Android.
   Por baixo, a TV de verdade (app/index.html?entrar&editor num iframe), que recebe o rascunho a cada mudança; por cima,
   a moldura da grade de 6 × 3: clicar num espaço vazio abre a lista de módulos (por programa, com os tamanhos);
   clicar num módulo seleciona; arrastar move; as alças das bordas redimensionam (só o que é redimensionável, CATALOGO
   em app/js/paineis.js). Tudo é salvo no rascunho (D.paineis) e vai para a TV ao publicar.
   Painéis (12/12/2026): edita as telas do painel aberto no Admin (o principal em D.paineis; um painel novo nas telas dele). */
'use strict';

const TELAS = (() => {
  const COLS = 6, ROWS = 3;
  // geometria do palco da TV (1920 × 1080): grade em left 210, top 167, células de 230 com vão de 24 (app/css/painel.css)
  const G = { x: 210, y: 167, cel: 230, vao: 24, passo: 254 };
  // desfazer: seta para trás (desenhada no estilo do Flex)
  ICONES.desfazer = _s('<path d="M5.2 1.6a1 1 0 0 1 0 1.4l-.8.8h3.4a4.7 4.7 0 0 1 0 9.4H5a1 1 0 1 1 0-2h2.8a2.7 2.7 0 0 0 0-5.4H4.4l.8.8a1 1 0 1 1-1.4 1.4L1.3 5.5a1 1 0 0 1 0-1.4l2.5-2.5a1 1 0 0 1 1.4 0Z"/>');
  let painelAberto = null, canal = 'inicio', pag = 0, sel = null, escala = 1, pronto = false, montado = false, picker = null, confirmarPagina = false;

  /* ---------- dados ---------- */
  const T = () => MULTI.telas();   // telas do painel aberto no Admin
  // desenho de partida (o que a IA tinha feito): { canal: [página, ...] }
  const inicial = () => Object.fromEntries(PAINEIS.map(p => [p.id, p.paginas.map(pg => semOcultos(pg).map(m => ({ ...m })))]));
  // Notícias e Lembretes estão escondidos: os módulos deles não entram nas telas
  const semOcultos = pg => pg.filter(m => !OCULTOS_TV.has(cat(m.tipo).programa));
  // canal sem desenho: o da Família (como na TV), gravado na primeira mudança
  const doCanal = c => T()[c] || (T().familia || inicial().familia || [[]]).map(pg => pg.map(m => { const x = { ...m }; delete x.fonte; return x; }));
  const paginas = () => doCanal(canal);
  const pagina = () => paginas()[Math.min(pag, paginas().length - 1)] || [];
  const editar = () => { if (!T()[canal]) T()[canal] = doCanal(canal); return T()[canal][Math.min(pag, T()[canal].length - 1)]; };
  const canalObj = () => MULTI.canais().find(c => c.id === canal);
  const canais = () => MULTI.canais().filter(c => !c.arquivado);
  const temPrograma = prog => canal === 'inicio' || (canalObj()?.programas || []).includes(prog);
  const OCULTOS_TV = new Set(['recado', 'noticias']);   // programas escondidos por enquanto (como na TV)

  // tamanhos que o módulo aceita: os prontos ou, se livre, qualquer um entre o menor e o maior
  const cat = t => CATALOGO[t] || { n: t, programa: '', tam: [[1, 1]] };
  const limites = t => { const l = cat(t).tam; return { w0: Math.min(...l.map(x => x[0])), w1: Math.max(...l.map(x => x[0])), h0: Math.min(...l.map(x => x[1])), h1: Math.max(...l.map(x => x[1])) }; };
  const redimensiona = t => cat(t).tam.length > 1;
  const aceita = (t, w, h) => { if (!cat(t).livre) return cat(t).tam.some(([a, b]) => a === w && b === h); const L = limites(t); return w >= L.w0 && w <= L.w1 && h >= L.h0 && h <= L.h1; };

  // cabe: dentro da grade e sem passar por cima de outro módulo (ignora o próprio)
  function cabe(r, ignorar){
    if (r.c < 1 || r.r < 1 || r.c + r.w - 1 > COLS || r.r + r.h - 1 > ROWS) return false;
    return !pagina().some(m => m.id !== ignorar && m.c < r.c + r.w && r.c < m.c + m.w && m.r < r.r + r.h && r.r < m.r + m.h);
  }
  // onde pôr um módulo w × h que cubra a célula alvo (tenta primeiro com o canto nela); sem alvo, o primeiro lugar livre
  function lugar(w, h, alvo, ignorar){
    if (alvo){
      for (let r = alvo.r; r > alvo.r - h; r--) for (let c = alvo.c; c > alvo.c - w; c--) if (cabe({ c, r, w, h }, ignorar)) return { c, r, w, h };
      return null;
    }
    for (let r = 1; r <= ROWS; r++) for (let c = 1; c <= COLS; c++) if (cabe({ c, r, w, h }, ignorar)) return { c, r, w, h };
    return null;
  }
  const ocupada = (c, r) => pagina().some(m => c >= m.c && c < m.c + m.w && r >= m.r && r < m.r + m.h);

  /* ---------- desfazer (Ctrl+Z) e refazer (Ctrl+Y): fotos das telas e dos programas dos canais antes de cada mudança ---------- */
  const voltas = [], idas = [];
  const foto = () => JSON.stringify({ paineis: T(), programas: MULTI.canais().map(c => [c.id, c.programas]), canal, pag });
  function guardar(){ voltas.push(foto()); if (voltas.length > 60) voltas.shift(); idas.length = 0; }
  function aplicarFoto(f){
    const x = JSON.parse(f);
    MULTI.porTelas(x.paineis);
    x.programas.forEach(([id, p]) => { const c = MULTI.canais().find(k => k.id === id); if (c) c.programas = p; });
    canal = x.canal; pag = x.pag; sel = null; confirmarPagina = false;
    fecharPicker(true); picker = null;
    renderTopo(); mudou();
  }
  function desfazer(){ if (!voltas.length) return; idas.push(foto()); aplicarFoto(voltas.pop()); animar($('[data-tl-desfazer]'), 'anim-pula'); }
  function refazer(){ if (!idas.length) return; voltas.push(foto()); aplicarFoto(idas.pop()); }

  function mudou(){
    SALVAR.salvar(D);
    enviar();
    renderGrade();
    renderLado();
  }

  /* ---------- TV por baixo ---------- */
  function enviar(){
    const d = $('[data-tl-desfazer]'); if (d) d.disabled = !voltas.length;
    const f = $('#tl-tv');
    if (!f || !pronto) return;
    const db = GERAR.db(MULTI.ehPrincipal() ? D : MULTI.vista(MULTI.atualId()));
    db.paineis = { ...(T() || {}), [canal]: paginas() };
    f.contentWindow.postMessage({ tipo: 'telas', db, canal, pagina: pag }, '*');
  }
  addEventListener('message', ev => {
    if (ev.data?.tipo !== 'telas-pronto' || ev.source !== $('#tl-tv')?.contentWindow) return;
    pronto = true; enviar();
    $('#tl-palco')?.classList.add('pronto');
  });

  /* ---------- montar a seção ---------- */
  function montar(){
    if (montado) return;
    montado = true;
    document.body.insertAdjacentHTML('beforeend', `<section id="telas">
      <header class="tl-topo">
        <div class="tl-titulo"><span class="tl-icone">${ICONES.telas}</span><b>Telas</b><small>Clique num espaço vazio para pôr um módulo; arraste para mover; puxe as bordas para mudar o tamanho</small></div>
        <div id="tl-canais" class="chips"></div>
      </header>
      <div class="tl-corpo">
        <div class="tl-centro">
          <div class="tl-paginas" id="tl-paginas"></div>
          <div class="tl-area" id="tl-area">
            <div class="tl-palco" id="tl-palco">
              <iframe id="tl-tv" src="../app/index.html?entrar&editor" tabindex="-1" title="Prévia da TV"></iframe>
              <div class="tl-grade" id="tl-grade"></div>
            </div>
          </div>
        </div>
        <aside class="tl-lado" id="tl-lado"></aside>
      </div>
    </section>`);
    new ResizeObserver(medir).observe($('#tl-area'));
    ligar();
  }

  // palco 16:9 do maior tamanho que cabe; a moldura acompanha a escala
  function medir(){
    const a = $('#tl-area'), w = Math.min(a.clientWidth, a.clientHeight * 16 / 9);
    escala = w / 1920;
    const p = $('#tl-palco');
    p.style.width = `${w}px`; p.style.height = `${w * 9 / 16}px`;
    p.style.setProperty('--s', escala);
  }

  /* ---------- topo: canais e páginas ---------- */
  function renderTopo(){
    if (!canais().some(c => c.id === canal)) canal = canais()[0]?.id || 'inicio';
    // com mais de um painel, o título diz de qual painel são as telas (no celular os módulos descem em colunas, na ordem da página)
    const pa = MULTI.painel(MULTI.atualId());
    $('.tl-titulo b').textContent = MULTI.varios() ? `Telas · ${pa.nome}` : 'Telas';
    $('.tl-titulo small').textContent = pa.tipo === 'celular' ? 'No celular, os módulos descem em colunas, na ordem da página. Clique num espaço vazio para pôr um módulo; arraste para mover' : 'Clique num espaço vazio para pôr um módulo; arraste para mover; puxe as bordas para mudar o tamanho';
    $('#tl-canais').innerHTML = canais().map(c => `<button type="button" class="chip${c.id === canal ? ' on' : ''}" data-tl-canal="${c.id}">${ICONES[c.icone] || ''}${esc(c.n)}</button>`).join('');
    const n = paginas().length;
    pag = Math.min(pag, n - 1);
    $('#tl-paginas').innerHTML = `<div class="tl-pags">${paginas().map((_, i) => `<button type="button" class="tl-pag${i === pag ? ' on' : ''}" data-tl-pag="${i}">Página ${i + 1}</button>`).join('')}
        <button type="button" class="tl-pag tl-nova" data-tl-nova title="Nova página">${ICONES.mais}</button></div>
      <div class="tl-pag-acoes"><button type="button" class="btn tl-desfazer" data-tl-desfazer title="Desfazer (Ctrl+Z)"${voltas.length ? '' : ' disabled'}>${ICONES.desfazer}Desfazer</button>${confirmarPagina
        ? `<span class="ed-pergunta">${ICONES.lixeira}Apagar a página ${pag + 1}?</span><button type="button" class="btn" data-tl-pagina="cancelar">Cancelar</button><button type="button" class="btn btn-perigo" data-tl-pagina="confirmar">Apagar</button>`
        : `${n > 1 ? `<button type="button" class="btn-icone" data-tl-pagina="esquerda" title="Mover para a esquerda"${pag === 0 ? ' disabled' : ''}>${ICONES.anterior}</button><button type="button" class="btn-icone tl-dir" data-tl-pagina="direita" title="Mover para a direita"${pag === n - 1 ? ' disabled' : ''}>${ICONES.anterior}</button>` : ''}
           <button type="button" class="btn-icone btn-lixeira" data-tl-pagina="apagar" title="Apagar esta página"${n < 2 ? ' disabled' : ''}>${ICONES.lixeira}</button>`}</div>`;
  }

  /* ---------- moldura da grade ---------- */
  const px = v => `calc(${v}px * var(--s))`;
  const caixa = r => `left:${px(G.x + (r.c - 1) * G.passo)};top:${px(G.y + (r.r - 1) * G.passo)};width:${px(r.w * G.cel + (r.w - 1) * G.vao)};height:${px(r.h * G.cel + (r.h - 1) * G.vao)}`;
  const tam = m => `${m.w} × ${m.h}`;

  function renderGrade(){
    const g = $('#tl-grade');
    let html = '';
    for (let r = 1; r <= ROWS; r++) for (let c = 1; c <= COLS; c++) if (!ocupada(c, r))
      html += `<button type="button" class="tl-cel${picker?.alvo?.c === c && picker?.alvo?.r === r && !picker.trocar ? ' on' : ''}" data-tl-cel="${c},${r}" style="${caixa({ c, r, w: 1, h: 1 })}" title="Pôr um módulo aqui">${ICONES.mais}</button>`;
    for (const m of pagina()){
      const k = cat(m.tipo), fora = !temPrograma(k.programa) || OCULTOS_TV.has(k.programa);
      const alcas = m.id === sel && redimensiona(m.tipo) ? ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => `<i class="tl-alca a-${d}" data-tl-alca="${d}"></i>`).join('') : '';
      html += `<div class="tl-mod${m.id === sel ? ' on' : ''}${fora ? ' fora' : ''}" data-tl-mod="${m.id}" style="${caixa(m)}">
        <span class="tl-rotulo">${ICONES[PROGRAMAS[k.programa]?.[1]] || ICONES.telas}<b>${esc(k.n)}</b><em>${tam(m)}</em></span>${alcas}</div>`;
    }
    g.innerHTML = html + '<div class="tl-fantasma" id="tl-fantasma"></div>';
  }

  /* ---------- lado: módulo escolhido ou a lista de módulos ---------- */
  function renderLado(){
    const l = $('#tl-lado'), m = pagina().find(x => x.id === sel);
    if (!m){
      const cheia = !lugar(1, 1);
      l.innerHTML = `<div class="tl-lado-cab"><b>Programas e módulos</b><small>${cheia ? 'Página cheia: tire ou diminua um módulo, ou crie outra página' : 'Cada programa tem seus módulos. Clique num formato para pôr no primeiro espaço livre'}</small></div><div class="tl-cat">${catalogoHtml(null)}</div>`;
      return;
    }
    const k = cat(m.tipo), prog = PROGRAMAS[k.programa] || [CATALOGO[m.tipo]?.n || m.tipo, 'telas'], fora = !temPrograma(k.programa) && !OCULTOS_TV.has(k.programa);
    l.innerHTML = `<div class="tl-lado-cab"><span class="tl-icone">${ICONES[prog?.[1]] || ICONES.telas}</span><div><b>${esc(k.n)}</b><small>${esc(prog?.[0] || '')}${k.desc ? ` · ${esc(k.desc)}` : ''}</small></div></div>
      <div class="tl-sel">
        ${OCULTOS_TV.has(k.programa) ? `<div class="tl-aviso">${ICONES.robo}<span>${esc(k.n)} está escondido por enquanto: na TV este espaço é preenchido com outra coisa.</span></div>` : ''}
        ${fora ? `<div class="tl-aviso">${ICONES.robo}<span>O canal ${esc(canalObj()?.n || '')} não tem o programa ${esc(prog?.[0] || '')}: na TV este espaço é preenchido com outra coisa.</span><button type="button" class="btn" data-tl-programa="${k.programa}">Pôr no canal</button></div>` : ''}
        <div class="campo"><span>Formato</span><div class="tl-tams">${k.tam.map(([w, h]) => tamBotao(m.tipo, w, h, cabe({ c: m.c, r: m.r, w, h }, m.id) || !!lugar(w, h, { c: m.c, r: m.r }, m.id), m.w === w && m.h === h, `data-tl-tam="${w},${h}"`)).join('')}</div>
          <small class="tl-nota">${!redimensiona(m.tipo) ? 'Este módulo tem um tamanho só.' : k.livre ? `Também dá para puxar as bordas (de ${limites(m.tipo).w0} × ${limites(m.tipo).h0} até ${limites(m.tipo).w1} × ${limites(m.tipo).h1}).` : 'Puxe as bordas para trocar entre estes tamanhos.'}</small></div>
        <div class="campo"><span>Posição</span><div class="tl-pos">Coluna ${m.c} · Linha ${m.r} · ${tam(m)}</div></div>
      </div>
      <div class="ed-pe tl-pe"><button type="button" class="btn-icone btn-lixeira" data-tl-acao="remover" title="Tirar da tela">${ICONES.lixeira}</button>
        <button type="button" class="btn" data-tl-acao="trocar">${ICONES.restaurar}Trocar módulo</button></div>`;
  }

  // formato do módulo pelo tamanho: pequeno (1 × 1), quadrado, comprido (mais largo) ou vertical (mais alto)
  const formato = (w, h) => w === 1 && h === 1 ? 'Pequeno' : w === h ? 'Quadrado' : w > h ? 'Comprido' : 'Vertical';
  // miniatura do tamanho: os quadradinhos que o módulo ocupa, com o nome do formato
  const tamBotao = (t, w, h, pode, on, attrs) => `<button type="button" class="tl-tam${on ? ' on' : ''}" ${attrs}${pode ? '' : ' disabled'} title="${pode ? `${formato(w, h)}, ${w} × ${h}` : 'Não cabe aqui'}">
    <span class="tl-forma" style="--w:${w};--h:${h}">${Array.from({ length: w * h }, () => '<i></i>').join('')}</span><b>${formato(w, h)}</b><em>${w} × ${h}</em></button>`;

  /* lista dos módulos, em uma coluna: cada PROGRAMA é um bloco (ícone e nome) e dentro dele os MÓDULOS daquele programa,
     cada um com o que mostra na TV e os formatos (tamanhos) que tem. Os programas do canal vêm primeiro.
     alvo = célula clicada (ou o lugar do módulo a trocar); formato que não cabe ali fica apagado. */
  // em que páginas do canal cada módulo já está (pontinho amarelo e "Já está na página 1")
  function usadosNoCanal(){
    const u = {};
    paginas().forEach((pg, i) => pg.forEach(m => { (u[m.tipo] = u[m.tipo] || new Set()).add(i + 1); }));
    return u;
  }
  // pontinho amarelo = módulo que já está neste canal (para não repetir);
  // programa do canal sem nenhum módulo em nenhuma página = bloco em destaque, no topo da lista
  function catalogoHtml(alvo, trocar){
    const usados = usadosNoCanal(), progCanal = new Set(canalObj()?.programas || []);
    const semModulo = p => progCanal.has(p) && !Object.keys(CATALOGO).some(t => CATALOGO[t].programa === p && usados[t]);
    const nota = p => semModulo(p) ? 0 : temPrograma(p) ? 1 : 2;
    const progs = Object.keys(PROGRAMAS).filter(p => !OCULTOS_TV.has(p)).sort((a, b) => nota(a) - nota(b));
    return progs.map(p => {
      const tipos = Object.keys(CATALOGO).filter(t => CATALOGO[t].programa === p);
      if (!tipos.length) return '';
      return `<section class="tl-prog${temPrograma(p) ? '' : ' fora'}${semModulo(p) ? ' falta' : ''}">
        <header class="tl-prog-cab"><span class="tl-prog-ic">${ICONES[PROGRAMAS[p][1]]}</span><div><small>Programa</small><b>${esc(PROGRAMAS[p][0])}</b></div>${semModulo(p) ? `<em class="tl-falta">Nenhum módulo neste canal: escolha um</em>` : temPrograma(p) ? '' : `<em>Este canal ainda não tem; entra junto com o módulo</em>`}</header>
        <div class="tl-mods">${tipos.map(t => `<div class="tl-tipo${usados[t] ? ' usado' : ''}">
          <div class="tl-tipo-n"><small>Módulo</small><b>${esc(CATALOGO[t].n)}${usados[t] ? `<i class="tl-usado" title="Já está neste canal"></i>` : ''}</b>${usados[t] ? `<span class="tl-usado-pag">Já está na ${[...usados[t]].map(n => `página ${n}`).join(' e ')}</span>` : ''}${CATALOGO[t].desc ? `<p>${esc(CATALOGO[t].desc)}</p>` : ''}</div>
          <div class="tl-tams">${CATALOGO[t].tam.map(([w, h]) => tamBotao(t, w, h, !!lugar(w, h, alvo, trocar), false, `data-tl-por="${t}" data-w="${w}" data-h="${h}"`)).join('')}</div></div>`).join('')}</div>
      </section>`;
    }).join('');
  }

  /* ---------- escolher módulo (popup sobre a TV) ---------- */
  function abrirPicker(alvo, trocar){
    picker = { alvo, trocar };
    fecharPicker(true);
    const m = trocar && pagina().find(x => x.id === trocar);
    $('#tl-centro-pop')?.remove();
    $('.tl-centro').insertAdjacentHTML('beforeend', `<div class="tl-pop" id="tl-centro-pop"><div class="tl-pop-caixa">
      <div class="tl-pop-cab"><b>${m ? `Trocar ${esc(cat(m.tipo).n)}` : 'Escolher módulo'}</b><small>${m ? 'O novo fica no mesmo lugar' : `Coluna ${alvo.c} · Linha ${alvo.r} · escolha o programa, o módulo e o formato`}</small><button type="button" class="btn-icone" data-tl-fechar title="Fechar">${ICONES.fechar}</button></div>
      <div class="tl-cat">${catalogoHtml(alvo, trocar)}</div></div></div>`);
    animar($('.tl-pop-caixa'), 'anim-troca');
    renderGrade();
  }
  function fecharPicker(quieto){
    $('#tl-centro-pop')?.remove();
    if (!quieto){ picker = null; renderGrade(); }
  }

  // põe o módulo t (w × h) no lugar do alvo (ou no primeiro livre); trocando, tira o antigo
  function por(t, w, h){
    const alvo = picker?.alvo || null, trocar = picker?.trocar || null;
    const r = lugar(w, h, alvo, trocar);
    if (!r) return;
    guardar();
    const pg = editar();
    if (trocar){ const i = pg.findIndex(x => x.id === trocar); if (i >= 0) pg.splice(i, 1); }
    const m = { id: `${t}-${Math.random().toString(36).slice(2, 7)}`, tipo: t, ...r };
    pg.push(m);
    // programa que o canal não tinha entra junto (o Marlon escolheu o módulo dele)
    const prog = cat(t).programa, c = canalObj();
    if (c && prog && PROGRAMAS[prog] && !(c.programas || []).includes(prog)) c.programas = Object.keys(PROGRAMAS).filter(p => p === prog || (c.programas || []).includes(p));
    sel = m.id; picker = null;
    fecharPicker(true);
    mudou();
  }

  /* ---------- arrastar (mover) e alças (redimensionar) ---------- */
  let arraste = null;
  function inicioArraste(ev, m, dir){
    ev.preventDefault();
    arraste = { m, dir, x: ev.clientX, y: ev.clientY, andou: false, r: { c: m.c, r: m.r, w: m.w, h: m.h } };
    $('#tl-grade').setPointerCapture?.(ev.pointerId);
  }
  // novo retângulo do arraste: mover (sem dir) ou puxar a borda dir; tamanho só entre os que o módulo aceita
  function retangulo(ev){
    const a = arraste, step = G.passo * escala, dc = Math.round((ev.clientX - a.x) / step), dr = Math.round((ev.clientY - a.y) / step), m = a.m;
    if (!a.dir) return { c: m.c + dc, r: m.r + dr, w: m.w, h: m.h };
    let c = m.c, r = m.r, w = m.w, h = m.h;
    if (a.dir.includes('e')) w = m.w + dc;
    if (a.dir.includes('w')){ w = m.w - dc; c = m.c + dc; }
    if (a.dir.includes('s')) h = m.h + dr;
    if (a.dir.includes('n')){ h = m.h - dr; r = m.r + dr; }
    w = Math.max(1, w); h = Math.max(1, h);
    if (!aceita(m.tipo, w, h)){
      // o tamanho aceito mais perto do que foi puxado, mantendo a borda oposta no lugar
      const L = limites(m.tipo), op = cat(m.tipo).livre ? [[Math.min(L.w1, Math.max(L.w0, w)), Math.min(L.h1, Math.max(L.h0, h))]] : cat(m.tipo).tam;
      const [nw, nh] = [...op].sort((p, q) => (Math.abs(p[0] - w) + Math.abs(p[1] - h)) - (Math.abs(q[0] - w) + Math.abs(q[1] - h)))[0];
      if (a.dir.includes('w')) c = m.c + m.w - nw;
      if (a.dir.includes('n')) r = m.r + m.h - nh;
      w = nw; h = nh;
    }
    return { c, r, w, h };
  }
  function moverArraste(ev){
    const a = arraste; if (!a) return;
    if (!a.andou && Math.hypot(ev.clientX - a.x, ev.clientY - a.y) < 5) return;
    if (!a.andou){ a.andou = true; $('#tl-grade').classList.add('arrastando'); $(`.tl-mod[data-tl-mod="${a.m.id}"]`)?.classList.add('saindo'); }
    a.r = retangulo(ev);
    a.ok = cabe(a.r, a.m.id);
    const f = $('#tl-fantasma');
    f.setAttribute('style', caixa(a.r));
    f.className = `tl-fantasma on${a.ok ? '' : ' erro'}`;
    f.innerHTML = `<em>${tam(a.r)}</em>`;
  }
  function fimArraste(){
    const a = arraste; arraste = null;
    if (!a) return;
    $('#tl-grade').classList.remove('arrastando');
    if (!a.andou){ if (sel !== a.m.id){ sel = a.m.id; renderGrade(); renderLado(); } return; }
    const igual = a.r.c === a.m.c && a.r.r === a.m.r && a.r.w === a.m.w && a.r.h === a.m.h;
    if (!a.ok || igual){ renderGrade(); return; }
    guardar();
    const m = editar().find(x => x.id === a.m.id);
    Object.assign(m, a.r);
    sel = m.id;
    mudou();
  }

  function remover(id){
    const pg = editar(), i = pg.findIndex(x => x.id === id);
    if (i < 0) return;
    guardar();
    pg.splice(i, 1);
    sel = null;
    mudou();
  }

  /* ---------- eventos ---------- */
  function ligar(){
    const g = $('#tl-grade');
    g.addEventListener('pointerdown', ev => {
      const al = ev.target.closest('[data-tl-alca]'), mod = ev.target.closest('[data-tl-mod]');
      if (!mod) return;
      const m = pagina().find(x => x.id === mod.dataset.tlMod);
      if (m) inicioArraste(ev, m, al?.dataset.tlAlca || '');
    });
    g.addEventListener('pointermove', moverArraste);
    g.addEventListener('pointerup', fimArraste);
    g.addEventListener('pointercancel', () => { arraste = null; renderGrade(); });

    $('#telas').addEventListener('click', ev => {
      const t = ev.target;
      const cel = t.closest('[data-tl-cel]');
      if (!cel && t.closest('#tl-grade')) return;   // módulo: o arraste já cuidou (selecionar ou mover)
      if (cel){ const [c, r] = cel.dataset.tlCel.split(',').map(Number); sel = null; renderLado(); abrirPicker({ c, r }); return; }
      if (t.closest('[data-tl-fechar]') || t.classList.contains('tl-pop')){ fecharPicker(); return; }
      const p = t.closest('[data-tl-por]');
      if (p){ if (!$('#tl-centro-pop')) picker = null; por(p.dataset.tlPor, +p.dataset.w, +p.dataset.h); return; }
      const c = t.closest('[data-tl-canal]');
      if (c){ canal = c.dataset.tlCanal; pag = 0; sel = null; confirmarPagina = false; fecharPicker(); renderTudo(); enviar(); return; }
      const pg = t.closest('[data-tl-pag]');
      if (pg){ pag = +pg.dataset.tlPag; sel = null; confirmarPagina = false; fecharPicker(); renderTudo(); enviar(); return; }
      if (t.closest('[data-tl-nova]')){ guardar(); if (!T()[canal]) T()[canal] = doCanal(canal); T()[canal].push([]); pag = T()[canal].length - 1; sel = null; confirmarPagina = false; renderTopo(); mudou(); return; }
      if (t.closest('[data-tl-desfazer]')){ desfazer(); return; }
      const pa = t.closest('[data-tl-pagina]')?.dataset.tlPagina;
      if (pa === 'apagar'){ confirmarPagina = true; renderTopo(); return; }
      if (pa === 'cancelar'){ confirmarPagina = false; renderTopo(); return; }
      if (pa === 'confirmar'){ guardar(); editar(); T()[canal].splice(pag, 1); pag = Math.max(0, pag - 1); sel = null; confirmarPagina = false; renderTopo(); mudou(); return; }
      if (pa === 'esquerda' || pa === 'direita'){
        const fotoAntes = foto(); editar(); const l = T()[canal], j = pag + (pa === 'esquerda' ? -1 : 1);
        if (j < 0 || j >= l.length) return;
        voltas.push(fotoAntes); idas.length = 0;
        [l[pag], l[j]] = [l[j], l[pag]]; pag = j; renderTopo(); mudou(); return;
      }
      const tm = t.closest('[data-tl-tam]');
      if (tm && !tm.disabled){
        const [w, h] = tm.dataset.tlTam.split(',').map(Number), m = editar().find(x => x.id === sel);
        const r = cabe({ c: m.c, r: m.r, w, h }, m.id) ? { c: m.c, r: m.r, w, h } : lugar(w, h, { c: m.c, r: m.r }, m.id);
        if (r){ guardar(); Object.assign(m, r); mudou(); }
        return;
      }
      const ac = t.closest('[data-tl-acao]')?.dataset.tlAcao;
      if (ac === 'remover') return remover(sel);
      if (ac === 'trocar'){ const m = pagina().find(x => x.id === sel); if (m) abrirPicker({ c: m.c, r: m.r }, m.id); return; }
      const pr = t.closest('[data-tl-programa]');
      if (pr){ guardar(); const c = canalObj(); c.programas = Object.keys(PROGRAMAS).filter(p => p === pr.dataset.tlPrograma || (c.programas || []).includes(p)); SALVAR.salvar(D); enviar(); renderGrade(); renderLado(); return; }
      // clicar fora de tudo tira a seleção
      if (sel && !t.closest('.tl-lado, [data-tl-mod]')){ sel = null; renderGrade(); renderLado(); }
    });

    document.addEventListener('keydown', ev => {
      if (!document.body.classList.contains('modo-telas') || ev.target.closest?.('input, textarea')) return;
      if (ev.key === 'Escape'){ if ($('#tl-centro-pop')) fecharPicker(); else if (sel){ sel = null; renderGrade(); renderLado(); } }
      if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel){ ev.preventDefault(); remover(sel); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !ev.shiftKey){ ev.preventDefault(); desfazer(); }
      if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === 'y' || (ev.key.toLowerCase() === 'z' && ev.shiftKey))){ ev.preventDefault(); refazer(); }
    });
  }

  function renderTudo(){ renderTopo(); renderGrade(); renderLado(); }

  // abrir a seção (manter = voltar sem perder o canal e a página, ex.: depois de reler o arquivo)
  function abrir(manter){
    montar();
    if (!manter){ sel = null; confirmarPagina = false; }
    // trocou de painel: o desfazer era do outro
    if (painelAberto !== MULTI.atualId()){ painelAberto = MULTI.atualId(); voltas.length = 0; idas.length = 0; canal = 'inicio'; pag = 0; sel = null; }
    const t = T();
    for (const c in t) t[c] = t[c].map(semOcultos);
    fecharPicker();
    medir();
    renderTudo();
    enviar();
  }

  return { abrir, inicial };
})();
