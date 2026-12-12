/* Tela cheia de um módulo: abre ao dar OK num widget; mostra mais informação e deixa interagir. Estrela = destacar no descanso de tela. */
'use strict';

const chaveDestaque = (p, m) => `${p.id}/${m.id}`;
let DESTAQUES = new Set(pref.ler('destaques', ['inicio/carrossel', 'cozinha/lista']));
const gravarDestaques = () => pref.gravar('destaques', [...DESTAQUES]);

// programas que usam a tela quase toda; os outros (listas) abrem numa janela do tamanho do conteúdo
const GRANDES = new Set(['agora', 'conteudos', 'receitas', 'fotos', 'lembranca', 'agenda', 'datas', 'proximos', 'relogio', 'tempo', 'previsao']);
/* telas de um programa (pedido do Marlon em 19/11/2026): programa com mais de uma tela cheia ganha setas squircle do lado de fora
   da caixa para passar por todas, não importa por onde entrou (módulo, trilho). Cada tela = o tipo de módulo que a monta. */
const TELAS_PROGRAMA = { tarefas: ['tarefas', 'carrossel'], agenda: ['agenda', 'relogio'] };
const telasDe = t => { const l = TELAS_PROGRAMA[PROGRAMA_DO_MODULO[t]]; return l ? { l, i: l.includes(t) ? l.indexOf(t) : 0 } : null; };
const nomeTela = t => MODULOS[t].nCheio || MODULOS[t].n;

function abrirCheio(painel, m){
  let tipo, chave, corpo;
  const c = el(`<div class="camada cheio"><div class="cheio-envolta"><div class="cheio-caixa vidro"></div></div></div>`);
  const caixa = $('.cheio-caixa', c), envolta = $('.cheio-envolta', c);
  // monta (ou remonta, ao passar de tela) o cabeçalho, o corpo e as setas
  function montar(){
    tipo = MODULOS[m.tipo]; chave = chaveDestaque(painel, m);
    c.dataset.tipo = m.tipo; c.dataset.canal = painel.id;   // o controle pelo celular lê qual programa está aberto (controle.js)
    const telas = telasDe(m.tipo);
    // tarefas: janela bem mais larga (pedido do Marlon)
    caixa.className = `cheio-caixa vidro${GRANDES.has(m.tipo) ? '' : ' compacto'}${m.tipo === 'tarefas' || m.tipo === 'carrossel' ? ' largo' : ''}`;
    caixa.innerHTML = `<div class="cheio-cab">
        <span class="cheio-icone">${ICONES[tipo.icone]}</span>
        <div class="cheio-titulo"><b>${esc(tipo.nCheio || tipo.n)}</b><small>${esc(painel.n)}${telas ? ` · ${telas.i + 1} de ${telas.l.length}` : ''}</small></div>
        ${m.solto ? '' : `<button type="button" class="btn-redondo estrela${DESTAQUES.has(chave) ? ' on' : ''}" data-foco data-cheio="destacar" title="Destacar">${DESTAQUES.has(chave) ? ICONES.estrela : ICONES.estrelaVazia}</button>`}
        <button type="button" class="btn-redondo" data-foco data-cheio="fechar" title="Fechar">${ICONES.fechar}</button>
      </div>
      <div class="cheio-corpo">${tipo.cheio(m)}</div>`;
    corpo = $('.cheio-corpo', caixa);
    $$('.cheio-seta, .cheio-canal', envolta).forEach(s => s.remove());
    // pílula do canal no meio da borda de cima (o mesmo programa existe em vários canais; Marlon, 23/11/2026). Não é selecionável.
    envolta.insertAdjacentHTML('beforeend', `<span class="cheio-canal">${ICONES[painel.icone] || ''}<span>${esc(painel.n)}</span></span>`);
    envolta.classList.toggle('com-telas', !!telas);
    if (telas){
      const l = telas.l, ant = l[(telas.i - 1 + l.length) % l.length], prox = l[(telas.i + 1) % l.length];
      envolta.insertAdjacentHTML('beforeend', `<button type="button" class="cheio-seta esq" data-foco data-cheio="tela" data-passo="-1" title="${esc(nomeTela(ant))}">${ICONES.anterior}</button>
        <button type="button" class="cheio-seta dir" data-foco data-cheio="tela" data-passo="1" title="${esc(nomeTela(prox))}">${ICONES.anterior}</button>`);
    }
    // primeiro item que faz alguma coisa (área que rola só conta se tiver o que rolar)
    const primeiro = $$('[data-acao], [data-foco]', corpo).find(e => e.dataset.rolar === undefined || e.scrollHeight > e.clientHeight + 2);
    return primeiro;
  }
  const primeiro = montar();
  $('#palco').append(c);
  const anterior = FOCO.atual();
  c._fechar = () => sairAnimado(c, () => { FUNDO.voltouAoPainel(); if (anterior && document.body.contains(anterior)) FOCO.focar(anterior, false); });
  c.addEventListener('click', ev => {
    if (ev.target === c || ev.target === envolta) return c._fechar();
    const b = ev.target.closest('[data-cheio]');
    if (b?.dataset.cheio === 'fechar') return c._fechar();
    // passar para a outra tela do programa: usa o módulo daquele tipo no canal (se tiver) ou um solto
    if (b?.dataset.cheio === 'tela'){
      const t = telasDe(m.tipo), novo = t.l[(t.i + +b.dataset.passo + t.l.length) % t.l.length];
      m = modulosDaArea(painel).find(x => x.tipo === novo) || { id: 'funcao-' + novo, tipo: novo, area: painel.id, w: 2, h: 2, solto: true };
      montar();
      animar(caixa, b.dataset.passo > 0 ? 'anim-tela-dir' : 'anim-tela-esq');
      FOCO.focar($(`.cheio-seta.${b.dataset.passo > 0 ? 'dir' : 'esq'}`, envolta), false);
      return;
    }
    if (b?.dataset.cheio === 'destacar'){
      const on = !DESTAQUES.has(chave);
      on ? DESTAQUES.add(chave) : DESTAQUES.delete(chave);
      gravarDestaques();
      b.classList.toggle('on', on);
      b.innerHTML = on ? ICONES.estrela : ICONES.estrelaVazia;
      animar(b, 'anim-pula');
      $(`.modulo[data-mod="${m.id}"]`)?.classList.toggle('destacado', on);
      return;
    }
    const a = ev.target.closest('[data-acao]');
    if (a && tipo.acao){ tipo.acao(a.dataset.acao, a, m, corpo); const novo = corpo.querySelector('.foco') || $(`[data-acao][data-i="${a.dataset.i}"]`, corpo); if (novo) FOCO.focar(novo, false); }
  });
  FOCO.focar(primeiro || $('[data-cheio="fechar"]', c), false);
}

// com uma camada aberta (tela cheia, ajustes, leitura), o fundo da tela inteira também fica borrado: a camada só cobre o palco 16:9
// e, em tela mais larga, as laterais ficavam nítidas
// com-cheio: tela cheia ou ajustes abertos (o painel por trás fica borrado num filtro parado e para de animar; cheio.css)
new MutationObserver(() => {
  document.body.classList.toggle('com-camada', !!document.querySelector('#palco .camada:not(.saindo)'));
  document.body.classList.toggle('com-cheio', !!document.querySelector('#palco .camada.cheio:not(.saindo)'));
})
  .observe(document.getElementById('palco'), { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] });