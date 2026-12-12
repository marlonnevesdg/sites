/* Painel: palco de 1920 × 1080 que se ajusta à tela. As abas são os canais (vêm do Admin); entrar num canal mostra a
   tela inicial dele com vários módulos. O trilho à esquerda são os programas daquele canal: abrir um mostra só aquela parte.
   Bolinhas das páginas à direita e dock embaixo. Sempre o último script. */
'use strict';

let painelId = pref.ler('painel', 'inicio');
let pagina = 0;

// editor de telas do Admin: o app roda dentro dele (index.html?entrar&editor), só mostrando, e recebe o rascunho por mensagem
const EDITOR_TELAS = /[?&]editor\b/.test(location.search);

// canal = nome, ícone e programas do Admin + as páginas: as que o Marlon montou no Admin (DB.paineis) ou o desenho de
// partida (paineis.js). Canal novo usa o desenho da Família.
function modeloCanal(id){
  const base = PAINEIS.find(p => p.id === 'familia') || PAINEIS[0];
  return { ambiente: base.ambiente, paginas: base.paginas.map(pg => pg.map(m => ({ ...m, fonte: undefined }))) };
}
function montarCanais(){
  return (DB.canais && DB.canais.length ? DB.canais : PAINEIS).map(c => {
    const l = PAINEIS.find(p => p.id === c.id) || modeloCanal(c.id);
    const paginas = DB.paineis?.[c.id]?.length ? DB.paineis[c.id] : l.paginas;
    return { ...l, ...c, paginas: paginas.map(pg => pg.filter(m => MODULOS[m.tipo]).map(m => ({ ...m, area: c.id }))), programas: c.programas || Object.keys(PROGRAMAS) };
  });
}
let CANAIS = montarCanais();
const painelAtual = () => CANAIS.find(p => p.id === painelId) || CANAIS[0];
// módulos da página como a IA desenhou + lembranças nos buracos: célula da grade 6 × 3 sem módulo vira uma lembrança
// de 1 × 1, e módulo que ficou vazio neste canal (ex.: sem recados) vira uma lembrança do mesmo tamanho
// o que tapa o espaço livre no canal: lembranças; sem lembranças no canal, receitas; sem receitas, conteúdos
const TAPA = { lembranca: a => lembrancasDe({ area: a }).length, receitas: a => doCanal(DB.receitas, { area: a }).length, conteudos: a => conteudosDe({ area: a }).length };
function modulosDaPagina(){
  const p = painelAtual(), base = p.paginas[Math.min(pagina, p.paginas.length - 1)] || [];
  if (EDITOR_TELAS) return base;   // no editor do Admin: exatamente o que foi montado (espaço vazio fica vazio)
  const naPagina = new Set(base.map(m => m.tipo === 'fotos' ? 'lembranca' : m.tipo));
  const pode = t => p.id === 'inicio' || (p.programas || []).includes(PROGRAMA_DO_MODULO[t]);
  const tapa = Object.keys(TAPA).find(t => pode(t) && TAPA[t](p.id) && !naPagina.has(t)) || Object.keys(TAPA).find(t => pode(t) && TAPA[t](p.id)) || Object.keys(TAPA).find(t => TAPA[t](p.id)) || 'lembranca';
  // espaço livre: primeiro um módulo do canal que ainda não está na página (sem repetir); lembrança só se combinar com o formato
  const usados = new Set(base.map(m => m.tipo));
  if (usados.has('agora')){ usados.add('datas'); usados.add('relogio'); }   // folhinha e relógio já estão no módulo agora
  const lembs = lembrancasDe({ area: p.id }), temVideo = base.some(m => m.tipo === 'conteudos');
  const temEmPe = lembs.some(x => x.formato !== 'horizontal'), temDeitada = lembs.some(x => x.formato === 'horizontal');
  const serve = (t, w, h) => pode(t) && !usados.has(t) && MODULOS[t] && !programaVazio(PROGRAMA_DO_MODULO[t], p.id) && !MODULOS[t].vazio?.({ tipo: t, area: p.id, w, h });
  function tipoPara(w, h){
    const ordem = w * h === 1 ? ['datas', 'habitos', 'relogio', 'carrossel', 'receitas', 'agenda', 'lista', 'armazem', 'noticias']
                              : ['carrossel', 'agenda', 'lista', 'receitas', 'habitos', 'armazem', 'noticias', 'datas', 'relogio'];
    const t = ordem.find(x => serve(x, w, h));
    if (t){ usados.add(t); return t; }
    const combina = h > w ? temEmPe : w > h ? temDeitada : (!temVideo && lembs.length > 0);
    if (combina && pode('lembranca')) return 'lembranca';
    return tapa;
  }
  let k = 1;   // 0 é o primeiro item, que o módulo de mesmo tipo da página já mostra
  const tapar = (c, r, w, h) => ({ id: `tapa-${c}-${r}`, tipo: tipoPara(w, h), area: p.id, c, r, w, h, idx: k++ });
  const out = [];
  for (const m of base){
    const prog = PROGRAMA_DO_MODULO[m.tipo], semPrograma = prog && (p.id !== 'inicio' && !(p.programas || []).includes(prog) || programaVazio(prog, p.id));
    if (semPrograma || MODULOS[m.tipo]?.vazio?.(m)){ out.push(tapar(m.c, m.r, m.w, m.h)); continue; }   // canal sem o programa, ou ficou vazio no canal
    const h = Math.max(1, Math.min(m.h, MODULOS[m.tipo]?.altura?.(m) || m.h));          // pouco conteúdo: encolhe
    out.push(h < m.h ? { ...m, h } : m);
  }
  const ocupado = new Set(), livre = (c, r) => c <= 6 && r <= 3 && !ocupado.has(`${c}-${r}`);
  const marcar = (m) => { for (let c = m.c; c < m.c + m.w; c++) for (let r = m.r; r < m.r + m.h; r++) ocupado.add(`${c}-${r}`); };
  out.forEach(marcar);
  // espaço livre em blocos: até 3 de largura e 2 de altura, da esquerda para a direita e de cima para baixo
  for (let r = 1; r <= 3; r++) for (let c = 1; c <= 6; c++){
    if (!livre(c, r)) continue;
    let w = 1, h = 1;
    while (w < 3 && livre(c + w, r)) w++;
    while (h < 2 && [...Array(w).keys()].every(i => livre(c + i, r + h))) h++;
    const t = tapar(c, r, w, h); marcar(t); out.push(t);
  }
  return out;
}
const modulosDaArea = p => p.paginas.flat();

// programas do canal no trilho: abrem em tela cheia só aquela parte, com os dados do canal
function renderTrilho(){
  $('#trilho').innerHTML = painelAtual().programas.filter(t => PROGRAMAS[t] && !programaVazio(t, painelAtual().id)).map(t => `<button type="button" class="trilho-btn" data-foco data-ir="${t}" title="${PROGRAMAS[t][0]}">${ICONES[PROGRAMAS[t][1]]}</button>`).join('');
}

// palco fixo em 1920 × 1080, escalado para caber em qualquer TV, projetor ou janela
function escalar(){
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  document.documentElement.style.setProperty('--escala', s);
}
addEventListener('resize', escalar);

function renderAbas(){
  $('#abas').innerHTML = CANAIS.map(p => `<button type="button" class="aba${p.id === painelAtual().id ? ' on' : ''}" data-foco data-painel="${p.id}">${ICONES[p.icone]}<span>${esc(p.n)}</span></button>`).join('');
}

function moduloHtml(p, m, i){
  return `<div class="modulo vidro tipo-${m.tipo} w${m.w} h${m.h}${DESTAQUES.has(chaveDestaque(p, m)) ? ' destacado' : ''}" data-foco data-mod="${m.id}" style="grid-column:${m.c} / span ${m.w};grid-row:${m.r} / span ${m.h};--i:${i}">
    ${MODULOS[m.tipo].mini(m)}<span class="selo-destaque">${ICONES.estrela}</span></div>`;
}

// dir: 1 = a página nova vem de baixo, -1 = vem de cima, 0 = entrada normal
function renderPainel(animado = true, dir = 0){
  const p = painelAtual();
  const g = $('#grade');
  g.innerHTML = modulosDaPagina().map((m, i) => moduloHtml(p, m, i)).join('');
  requestAnimationFrame(tocarConteudos);
  g.style.setProperty('--dy', `${dir < 0 ? -60 : dir > 0 ? 60 : 26}px`);
  if (animado){ g.classList.remove('entrando'); void g.offsetWidth; g.classList.add('entrando'); }
  renderPaginas();
  aplicarFundo();
}

// bolinhas na vertical, à direita: só aparecem quando a área tem mais de uma página
function renderPaginas(){
  const n = painelAtual().paginas.length, nav = $('#paginas');
  nav.classList.toggle('sem', n < 2);
  if (nav.children.length !== n) nav.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" class="pag-btn" data-foco data-pagina="${i}" title="Página ${i + 1}"><i></i></button>`).join('');
  $$('.pag-btn', nav).forEach((b, i) => b.classList.toggle('on', i === pagina));
}

function trocarPagina(i){
  const n = painelAtual().paginas.length;
  i = Math.max(0, Math.min(n - 1, i));
  if (i === pagina) return false;
  const dir = i > pagina ? 1 : -1;
  pagina = i;
  renderPainel(true, dir);
  FUNDO.proximo();
  return true;
}

// redesenha só os módulos de um tipo que estão na página (depois de marcar algo em tela cheia)
function redesenharModulos(tipo){
  const p = painelAtual();
  modulosDaPagina().filter(m => m.tipo === tipo).forEach(m => {
    const e = $(`.modulo[data-mod="${m.id}"]`);
    if (!e) return;
    if (!e.classList.contains(`h${m.h}`)) return renderPainel(false);
    const foco = e.classList.contains('foco');
    const novo = el(moduloHtml(p, m, 0));
    if (foco) novo.classList.add('foco');
    e.replaceWith(novo);
  });
}

function trocarPainel(id){
  if (id === painelAtual().id) return;
  painelId = id; pagina = 0; pref.gravar('painel', id);
  $$('.aba').forEach(a => a.classList.toggle('on', a.dataset.painel === id));
  renderTrilho();
  renderPainel();
  FUNDO.proximo();
}

function abrirFuncao(tipo){
  const p = painelAtual();
  const m = modulosDaArea(p).find(x => x.tipo === tipo) || { id: 'funcao-' + tipo, tipo, area: p.id, w: 2, h: 2, solto: true };
  abrirCheio(p, m);
}

function montar(){
  $('#palco').insertAdjacentHTML('beforeend', `
    <nav id="abas" class="vidro-leve"></nav>
    <aside id="trilho" class="vidro-leve"></aside>
    <main id="grade"></main>
    <div id="lateral">${VOLUME.html()}<nav id="paginas" class="vidro-leve"></nav></div>
    <nav id="dock" class="vidro-leve">
      <button type="button" class="dock-btn on" data-foco data-dock="inicio" title="Início">${ICONES.casa}</button>
      <button type="button" class="dock-btn" data-foco data-dock="descanso" title="Descansar">${ICONES.lua}</button>
      <button type="button" class="dock-btn" data-foco data-dock="ajustes" title="Ajustes">${ICONES.ajustes}</button>
      <span class="dock-sep"></span>
      <span class="dock-hora" data-hora>${horaAgora()}</span>
    </nav>`);
  renderAbas();
  VOLUME.render();
  renderTrilho();
  renderPainel(false);

  $('#palco').addEventListener('click', ev => {
    if (ev.target.closest('.camada')) return;
    const aba = ev.target.closest('[data-painel]');
    if (aba){ trocarPainel(aba.dataset.painel); animar(aba, 'anim-pula'); return; }
    const pg = ev.target.closest('[data-pagina]');
    if (pg){ trocarPagina(+pg.dataset.pagina); return; }
    const mod = ev.target.closest('[data-mod]');
    // conteúdos: a tela cheia abre no vídeo que está passando no módulo (antes abria sempre o primeiro da fila)
    // e continua do ponto em que o vídeo do módulo estava (a posição é gravada na hora do clique, antes de a tela cheia carregar)
    if (mod){
      const m = modulosDaPagina().find(x => x.id === mod.dataset.mod), cid = $('.slide.on[data-cid]', mod)?.dataset.cid;
      const v = $('.slide.on video[data-id]', mod); if (v) guardarPosicao(v, true);
      return abrirCheio(painelAtual(), cid ? { ...m, atual: cid } : m);
    }
    const ir = ev.target.closest('[data-ir]');
    if (ir) return abrirFuncao(ir.dataset.ir);
    const d = ev.target.closest('[data-dock]');
    if (d?.dataset.dock === 'descanso') return DESCANSO.iniciar();
    if (d?.dataset.dock === 'ajustes') return abrirAjustes();
    if (d?.dataset.dock === 'inicio'){ trocarPainel(CANAIS[0].id); if (pagina) trocarPagina(0); return FOCO.focar($('.modulo')); }
  });

  // rodinha do mouse sobre a grade passa as páginas
  let rodou = 0;
  $('#grade').addEventListener('wheel', ev => {
    if (Date.now() - rodou < 700 || Math.abs(ev.deltaY) < 20) return;
    if (trocarPagina(pagina + (ev.deltaY > 0 ? 1 : -1))) rodou = Date.now();
  }, { passive: true });

  FOCO.focar($('.modulo'), false);
}

// relógio, fotos e conteúdos que trocam, notícias e carrossel que giram
setInterval(() => {
  $$('[data-hora]').forEach(e => { const h = horaAgora(); if (e.textContent !== h) e.textContent = h; });
  $$('[data-data]').forEach(e => { const d = dataLonga(); if (e.textContent !== d) e.textContent = d; });
}, 1000);
function girar(sel, filho, grupos){
  if (!grupos && (document.body.classList.contains('com-cheio') || document.body.classList.contains('em-descanso'))) return;   // escondido: não gira por trás
  (grupos || $$(sel)).forEach(g => {
    const it = $$(filho, g); if (it.length < 2) return;
    const i = it.findIndex(x => x.classList.contains('on')), j = (i + 1) % it.length;
    it[i].classList.remove('on'); it[i].classList.add('saiu'); setTimeout(() => it[i].classList.remove('saiu'), 900);
    it[j].classList.add('on');
    $$('.pontinhos i', g).forEach((p, k) => p.classList.toggle('on', k === j));
    // tarefas em destaque: as bolinhas (paradas; a da vez cresce) e o cartão de baixo (sai e entra por baixo) acompanham
    $$('.td-bolhas > i', g).forEach((b, k) => b.classList.toggle('on', k === j));
    const bx = $$('.td-baixo', g);
    if (bx[i] && bx[j]){ bx[i].classList.remove('on'); bx[i].classList.add('saiu'); setTimeout(() => bx[i].classList.remove('saiu'), 900); bx[j].classList.add('on'); }
  });
}
setInterval(() => { girar('[data-slides]', '.slide'); tocarConteudos(); }, 7000);
// como canal de TV: o vídeo do conteúdo da vez toca (mudo) assim que a página aparece
const VOLUME_PAINEL = .6;   // só um pouco mais baixo que o normal (pedido do Marlon)
function tocarConteudos(){
  const todos = $$('#grade video');
  if ($('.camada.cheio:not(.saindo)')){ todos.forEach(v => v.pause()); return; }   // tela cheia aberta: só ela toca
  const conteudo = $('#grade [data-slides-lento] .slide.on video');
  const vez = conteudo || todos.find(v => v.closest('.slide')?.classList.contains('on'));
  const louvor = typeof LOUVOR !== 'undefined' && LOUVOR.tocando();   // louvor tocando: o vídeo do painel fica mudo
  todos.forEach(v => {
    if (v !== vez) return v.pause();
    if (conteudo && (louvor || EDITOR_TELAS)){ v.muted = true; v.play().catch(() => {}); }
    else if (conteudo){ v.volume = VOLUME_PAINEL; v.muted = false; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }
    else { v.muted = true; v.loop = true; v.play().catch(() => {}); }
  });
}
// a TV só libera som depois do primeiro toque: aí o conteúdo do painel sai do mudo, baixinho
['keydown', 'click'].forEach(t => document.addEventListener(t, () => setTimeout(tocarConteudos, 50), { once: true }));
// conteúdos (módulo grande): vídeo fica até acabar e então entra o próximo; o que não é vídeo fica 16 s
function proximoConteudo(g){
  girar(null, '.slide', [g]);
  // o próximo vídeo continua de onde parou (POSICOES em modulos.js); sem posição guardada, do começo
  $$('video', g).forEach(v => { if (v.closest('.slide').classList.contains('on')){ v.preload = 'auto'; v.currentTime = (v.dataset.id && POSICOES[v.dataset.id]) || 0; } });
  tocarConteudos();
}
setInterval(() => $$('[data-slides-lento]').forEach(g => { const v = $('.slide.on video', g); if (v && !v.ended && !v.error) return; proximoConteudo(g); }), 16000);
document.addEventListener('ended', ev => { marcarVisto(ev.target.dataset?.id); const g = ev.target.closest?.('[data-slides-lento]'); if (g) proximoConteudo(g); }, true);
document.addEventListener('timeupdate', ev => { const v = ev.target; if (v.closest?.('[data-slides-lento]') && v.duration && v.currentTime / v.duration > .9) marcarVisto(v.dataset.id); }, true);
setInterval(() => girar('[data-giro]', '.giro-item'), 6000);
setInterval(() => girar('[data-carrossel]', '.carta'), 5000);

document.addEventListener('DOMContentLoaded', () => {
  escalar();
  aplicarFundo();
  FUNDO.proximo();
  if (EDITOR_TELAS) return iniciarEditor();
  if (typeof CELULAR !== 'undefined') return CELULAR.iniciar();   // tela/celular.html: o painel de pé (celular.js)
  const iniciar = () => { montar(); DESCANSO.mexeu(); };
  if (pref.ler('pareado', null) || location.search.includes('entrar')) iniciar();
  else telaPareamento(iniciar);
});

/* Dentro do editor de telas do Admin: só mostra. O Admin manda { tipo: 'telas', db, canal, pagina } a cada mudança
   (db = o rascunho, no mesmo formato do dados-canais.js) e o app redesenha aquele canal e aquela página, sem animação.
   Responde 'pronto' quando carrega e 'grade' com a posição da grade, para o Admin alinhar a moldura por cima. */
function iniciarEditor(){
  document.documentElement.classList.add('editor-telas');
  montar();
  $$('.foco').forEach(e => e.classList.remove('foco'));
  addEventListener('message', ev => {
    const d = ev.data;
    if (ev.source !== parent || d?.tipo !== 'telas') return;
    if (d.db){ for (const k of Object.keys(DB)) delete DB[k]; Object.assign(DB, d.db); CANAIS = montarCanais(); }
    painelId = d.canal || painelId; pagina = d.pagina || 0;
    renderAbas(); renderTrilho(); renderPainel(false);
    $$('.foco').forEach(e => e.classList.remove('foco'));
  });
  parent.postMessage({ tipo: 'telas-pronto' }, '*');
}
