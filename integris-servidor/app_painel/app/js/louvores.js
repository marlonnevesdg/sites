/* Louvores: tocam como uma playlist. Um tocador só para a TV inteira (LOUVOR): continua tocando ao fechar a tela cheia,
   trocar de canal ou de página. Módulo: o que está tocando (ou o primeiro da lista), com a capa do álbum e, no largo, o que vem
   depois. Tela cheia: capa grande, título, artista, barra do tempo, botões e a lista "A seguir".
   Só entram louvores com áudio (arquivo, a partir de app/). Carrega depois de modulos.js. */
'use strict';

const louvoresDe = m => doCanal(DB.louvores, m).filter(x => x.arquivo && (x.titulo || '').trim());
const capaLouvor = (x, cls = '') => x?.capa ? `<img class="${cls}" src="${esc(x.capa)}" alt="">` : `<span class="lv-sem ${cls}">${ICONES.musica}</span>`;
const equalizador = () => `<i class="eq"><b></b><b></b><b></b></i>`;

const LOUVOR = (() => {
  const a = new Audio();
  a.preload = 'auto';
  let fila = [], i = -1, aleatorio = false, repetir = false, area = null;
  const atual = () => fila[i] || null;

  function carregar(lista, id, ar){
    fila = lista; area = ar;
    i = Math.max(0, lista.findIndex(x => x.id === id));
    a.src = fila[i].arquivo;
  }
  // toca o louvor id (da lista do canal); sem id, continua ou começa do primeiro
  function tocar(lista, id, ar){
    if (!lista.length) return;
    if (!id && atual() && lista.some(x => x.id === atual().id)) return a.paused ? a.play().catch(() => {}) : null;
    if (atual()?.id !== id || !a.src) carregar(lista, id || lista[0].id, ar);
    a.play().catch(() => {});
    mudou();
  }
  function pular(n){
    if (!fila.length) return;
    if (n < 0 && a.currentTime > 4){ a.currentTime = 0; return; }   // voltar: primeiro para o começo do louvor
    i = aleatorio && fila.length > 1 ? (() => { let j; do j = Math.floor(Math.random() * fila.length); while (j === i); return j; })() : (i + n + fila.length) % fila.length;
    a.src = fila[i].arquivo;
    a.play().catch(() => {});
    mudou();
  }
  const alternar = () => { if (!a.src) return; a.paused ? a.play().catch(() => {}) : a.pause(); };

  // o que vem depois do que está tocando (na ordem da lista, dando a volta)
  const aSeguir = (lista, quantos = 99) => {
    const k = Math.max(0, lista.findIndex(x => x.id === atual()?.id));
    return [...lista.slice(k + 1), ...lista.slice(0, atual() && lista.some(x => x.id === atual().id) ? k : 0)].slice(0, quantos);
  };

  // tela e módulos acompanham: tempo (sem redesenhar) e troca de louvor ou play/pausa (redesenha)
  function tempo(){
    const p = a.duration ? a.currentTime / a.duration * 100 : 0;
    $$('[data-louvor-barra]').forEach(b => { b.style.width = p + '%'; });
    $$('[data-louvor-tempo]').forEach(e => { e.textContent = duracao(a.currentTime || 0); });
    $$('[data-louvor-total]').forEach(e => { e.textContent = a.duration ? duracao(a.duration) : (atual()?.dur ? duracao(atual().dur) : '0:00'); });
  }
  function mudou(){
    document.documentElement.classList.toggle('louvor-tocando', !a.paused);
    const cont = $('.cheio-louvores');
    if (cont) atualizarPlayer(cont);
    if (typeof redesenharModulos === 'function') redesenharModulos('louvores');
    if (typeof tocarConteudos === 'function') tocarConteudos();
    tempo();
  }
  a.addEventListener('timeupdate', tempo);
  a.addEventListener('loadedmetadata', tempo);
  a.addEventListener('play', mudou);
  a.addEventListener('pause', mudou);
  a.addEventListener('ended', () => { if (repetir){ a.currentTime = 0; a.play().catch(() => {}); } else pular(1); });
  a.addEventListener('error', () => { if (fila.length > 1) setTimeout(() => pular(1), 800); });

  return {
    tocar, alternar, proximo: () => pular(1), anterior: () => pular(-1), atual, aSeguir,
    tocando: () => !!a.src && !a.paused,
    aleatorio: () => aleatorio, repetir: () => repetir,
    trocarAleatorio(){ aleatorio = !aleatorio; mudou(); },
    trocarRepetir(){ repetir = !repetir; mudou(); },
    irPara(frac){ if (a.duration) a.currentTime = Math.max(0, Math.min(a.duration - .5, a.duration * frac)); tempo(); },
  };
})();

// o louvor mostrado num canal: o que está tocando (se for deste canal) ou o primeiro da lista
const louvorDaVez = l => l.find(x => x.id === LOUVOR.atual()?.id) || l[0];

function htmlPlayer(m){
  const l = louvoresDe(m), x = louvorDaVez(l), on = LOUVOR.atual()?.id === x.id, tocando = on && LOUVOR.tocando();
  const prox = on ? LOUVOR.aSeguir(l) : l.slice(1);
  return `<div class="lp-fundo">${capaLouvor(x)}</div>
    <div class="lp-tocando">
      <div class="lp-capa">${capaLouvor(x)}</div>
      <div class="lp-info">${x.album ? `<small>${esc(x.album)}</small>` : ''}<b>${esc(x.titulo)}</b>${x.artista ? `<span>${esc(x.artista)}</span>` : ''}</div>
      <div class="lp-tempo"><span data-louvor-tempo>0:00</span><div class="lp-barra" data-louvor-pular><i data-louvor-barra></i></div><span data-louvor-total>${x.dur ? duracao(x.dur) : '0:00'}</span></div>
      <div class="lp-botoes">
        <button type="button" class="lp-play" data-foco data-acao="play" title="${tocando ? 'Pausar' : 'Tocar'}">${tocando ? ICONES.pausa : ICONES.play}</button>
        <button type="button" class="lp-btn lp-ale${LOUVOR.aleatorio() ? ' on' : ''}" data-foco data-acao="aleatorio" title="Aleatório">${ICONES.aleatorio}</button>
        <button type="button" class="lp-btn" data-foco data-acao="anterior" title="Anterior">${ICONES.faixaAnterior}</button>
        <button type="button" class="lp-btn" data-foco data-acao="proximo" title="Próximo">${ICONES.faixaProxima}</button>
        <button type="button" class="lp-btn lp-rep${LOUVOR.repetir() ? ' on' : ''}" data-foco data-acao="repetir" title="Repetir este">${ICONES.repetir}</button>
      </div>
    </div>
    <div class="lp-fila"><h3>A seguir</h3>
      <div class="cont-lista lp-lista">${prox.map(y => `<button type="button" class="cont-item lp-item" data-foco data-acao="tocar" data-id="${y.id}">
        <span class="lp-thumb">${capaLouvor(y)}</span><span class="cont-txt"><b>${esc(y.titulo)}</b><small>${esc(y.artista || '')}</small></span><em>${y.dur ? duracao(y.dur) : ''}</em></button>`).join('')}</div></div>`;
}
// redesenha a tela cheia aberta mantendo o botão focado
function atualizarPlayer(cont){
  const m = cont._m; if (!m) return;
  const foco = $('.foco', cont), acao = foco?.dataset.acao, id = foco?.dataset.id;
  cont.innerHTML = htmlPlayer(m);
  const novo = (id && $(`[data-acao="tocar"][data-id="${id}"]`, cont)) || (acao && acao !== 'tocar' && $(`[data-acao="${acao}"]`, cont)) || (foco && $('[data-acao="play"]', cont));
  if (novo) FOCO.focar(novo, false);
}

Object.assign(MODULOS, {
  louvores: {
    n: 'Louvores', icone: 'musica',
    vazio: m => !louvoresDe(m).length,
    // o que está tocando (ou o primeiro): capa, título e artista; largo (3+ colunas) também com o que vem depois
    mini(m){
      const l = louvoresDe(m);
      if (!l.length) return vazio('musica');
      const x = louvorDaVez(l), on = LOUVOR.atual()?.id === x.id, largo = m.w >= 3, baixo = m.h === 1;
      const prox = (on ? LOUVOR.aSeguir(l) : l.slice(1)).slice(0, m.h > 2 ? 5 : m.h > 1 ? 3 : 0);
      return `<div class="louv${largo ? ' largo' : ''}${baixo ? ' baixo' : ''}${on && LOUVOR.tocando() ? ' tocando' : ''}">
        <div class="lv-fundo">${capaLouvor(x)}</div>
        <div class="lv-capa">${capaLouvor(x)}</div>
        <div class="lv-info"><small class="lv-estado">${on && LOUVOR.tocando() ? `${equalizador()}Tocando agora` : `${ICONES.musica}Louvores`}</small>
          <b class="lv-tit">${esc(x.titulo)}</b>${x.artista ? `<span class="lv-art">${esc(x.artista)}</span>` : ''}
          <div class="lv-barra">${on ? '<i data-louvor-barra></i>' : ''}</div></div>
        ${largo && prox.length ? `<div class="lv-fila"><h4>A seguir</h4>${prox.map(y => `<div class="lv-item"><span class="lv-thumb">${capaLouvor(y)}</span><span><b>${esc(y.titulo)}</b><small>${esc(y.artista || '')}</small></span></div>`).join('')}</div>` : ''}
      </div>`;
    },
    // abrir o player já toca (ou continua) o louvor da vez
    cheio(m){
      const l = louvoresDe(m);
      if (!l.length) return vazio('musica');
      if (!LOUVOR.tocando() || !l.some(x => x.id === LOUVOR.atual()?.id)) setTimeout(() => LOUVOR.tocar(l, louvorDaVez(l).id, m.area), 350);
      setTimeout(() => { const c = $('.cheio-louvores'); if (c) c._m = m; }, 0);
      return `<div class="cheio-louvores">${htmlPlayer(m)}</div>`;
    },
    acao(acao, alvo, m){
      const l = louvoresDe(m);
      if (acao === 'tocar') return LOUVOR.tocar(l, alvo.dataset.id, m.area);
      if (acao === 'play') return LOUVOR.atual() && l.some(x => x.id === LOUVOR.atual().id) ? LOUVOR.alternar() : LOUVOR.tocar(l, louvorDaVez(l).id, m.area);
      if (acao === 'proximo') return LOUVOR.proximo();
      if (acao === 'anterior') return LOUVOR.anterior();
      if (acao === 'aleatorio') return LOUVOR.trocarAleatorio();
      if (acao === 'repetir') return LOUVOR.trocarRepetir();
    },
  },
});
PROGRAMAS.louvores = ['Louvores', 'musica'];
PROGRAMA_DO_MODULO.louvores = 'louvores';
GRANDES.add('louvores');

// barra do tempo: clicar pula para o ponto (só mouse; no controle remoto, anterior e próximo)
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-louvor-pular]');
  if (!b) return;
  const r = b.getBoundingClientRect();
  LOUVOR.irPara((ev.clientX - r.left) / r.width);
});
