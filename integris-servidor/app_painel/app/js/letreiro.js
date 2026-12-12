/* Letreiro: nome que não cabe na linha passa devagar até o fim, espera um instante e volta rápido para o começo.
   Vale para os nomes das listas (painel e tela cheia). Confere sozinho sempre que algo muda na tela. */
'use strict';

const LETREIRO = (() => {
  const SEL = ['.linha-c div > b', '.checks .item > span:not(.t-nome)', '.item .t-nome > span', '.evento > span', '.cont-txt b', '.vencendo > div > span', '.cal-lista .evento > span'].join(',');
  let pendente = 0;

  function ajustar(el){
    if (el.classList.contains('lt') || el.closest('.lt')) return;   // trava: nunca embrulhar o envoltório do próprio letreiro
    let t = el.firstElementChild;
    if (!t || !t.classList.contains('lt')){ t = document.createElement('span'); t.className = 'lt'; while (el.firstChild) t.append(el.firstChild); el.append(t); }
    el.classList.add('letreiro');
    const d = t.scrollWidth - el.clientWidth;
    if (d > 4){
      // só grava quando muda (regravar a mesma coisa recalculava o estilo e reiniciava nada, mas custava)
      const dist = `${-d - 6}px`, dur = `${(d / 45 + 4).toFixed(1)}s`;
      if (el.style.getPropertyValue('--dist') !== dist) el.style.setProperty('--dist', dist);
      if (el.style.getPropertyValue('--dur') !== dur) el.style.setProperty('--dur', dur);
      el.classList.add('corre');
    } else el.classList.remove('corre');
  }
  function conferir(){ pendente = 0; document.querySelectorAll(SEL).forEach(ajustar); }
  const agendar = () => { if (!pendente) pendente = setTimeout(conferir, 120); };

  new MutationObserver(m => { if (m.some(x => [...x.addedNodes].some(n => n.nodeType === 1 && !n.classList.contains('lt')))) agendar(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.fonts?.ready.then(agendar);
  addEventListener('resize', agendar);
  return { conferir: agendar };
})();
