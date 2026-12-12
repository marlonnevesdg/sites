/* Navegação pelo controle remoto: setas movem o foco para o item mais próximo naquela direção, OK ativa, Voltar fecha.
   O mouse também funciona (passar por cima foca, clicar ativa). Vale dentro da camada que está por cima (tela cheia, ajustes) ou do painel. */
'use strict';

const FOCO = (() => {
  let atual = null;
  // seleção some depois de 10 s sem mexer (pedido do Marlon em 21/11/2026): o item continua escolhido, só sem o anel.
  // A primeira seta ou OK só traz o anel de volta (não anda nem abre); o mouse traz ao passar por cima de algo.
  const SOME_EM = 10000;
  let dormindo = false, timerSono = 0;
  function acordar(){ dormindo = false; if (atual && document.body.contains(atual)) atual.classList.add('foco'); contar(); }
  function contar(){ clearTimeout(timerSono); timerSono = setTimeout(() => { dormindo = true; atual?.classList.remove('foco'); }, SOME_EM); }

  function camada(){
    const camadas = $$('.camada:not(.saindo)');
    return camadas.length ? camadas[camadas.length - 1] : $('#palco');
  }
  const selecionavel = e => e.dataset.rolar === undefined || e.scrollHeight > e.clientHeight + 2;
  const itens = () => $$('[data-foco]', camada()).filter(e => e.offsetParent !== null && selecionavel(e));

  // o item aparece na tela: o centro dele está dentro da área visível de quem rola por cima dele (se houver)
  function visivel(e){
    const b = e.getBoundingClientRect(), cy = b.top + b.height / 2;
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement){
      const oy = getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 2){
        const r = p.getBoundingClientRect();
        if (cy < r.top || cy > r.bottom) return false;
      }
    }
    return true;
  }

  /* tela do programa Conteúdos: mapa fixo, desenhado pelo Marlon (21/11/2026) num print com setas.
     vídeo: → 1º item da lista, ↓ play · play: → barra, ↓ descrição, ↑ vídeo · barra: → tela cheia, ← play, ↓ descrição, ↑ vídeo
     tela cheia: → item tocando na lista, ← barra, ↓ comentário, ↑ vídeo · descrição: → comentário, ↑ play
     comentário: → item tocando, ← descrição, ↑ tela cheia · item da lista: ← vídeo, ↑ ↓ itens vizinhos.
     Devolve o alvo, null (fica parado) ou undefined (não é esta tela: segue a regra geral). */
  function navConteudos(e, dir, lista){
    const tela = e.closest('.cheio-conteudos');
    if (!tela) return undefined;
    const q = s => $(s, tela), ok = x => x && lista.includes(x) ? x : null;
    const video = ok(q('.ct-video[data-foco]')), play = ok(q('[data-acao="tocar"]')), barra = ok(q('[data-seek]')), cheia = ok(q('.btn-tela'));
    const desc = ok(q('.ct-texto')), coment = ok(q('.ct-coment')), itens = $$('.cont-item', tela).filter(x => lista.includes(x));
    const primeiroItem = itens.find(visivel) || itens[0], tocando = q('.cont-item.on') || primeiroItem;
    const or = (...xs) => xs.find(Boolean) || null;
    if (e.classList.contains('cont-item')){
      const i = itens.indexOf(e);
      if (dir === 'esq') return or(video, play);
      if (dir === 'baixo') return itens[i + 1] || null;
      if (dir === 'cima') return itens[i - 1] || null;
      return null;
    }
    // "Outros vídeos verticais" (Marlon, 23/11/2026): embaixo da descrição/comentário; ← → entre eles (o 1º ← vídeo, o último → lista)
    const outros = $$('.ct-outro', tela).filter(x => lista.includes(x)), o0 = outros[0] || null;
    const m = new Map([
      [video, { dir: primeiroItem, baixo: or(play, desc) }],
      [play, { dir: or(barra, cheia), baixo: or(desc, coment, o0), cima: video }],
      [barra, { dir: or(cheia, tocando), esq: play, baixo: or(desc, coment, o0), cima: video }],
      [cheia, { dir: tocando, esq: or(barra, play), baixo: or(coment, desc, o0), cima: video }],
      [desc, { dir: or(coment, tocando), baixo: or(coment, o0), cima: or(play, video) }],
      [coment, { dir: tocando, esq: desc, baixo: o0, cima: or(cheia, barra, video) }],
      ...outros.map((x, i) => [x, { esq: outros[i - 1] || video, dir: outros[i + 1] || tocando, cima: or(coment, desc, play) }]),
    ].filter(([k]) => k));
    const r = m.get(e);
    if (!r) return undefined;
    return r[dir] || null;
  }

  function focar(e, rolar = true){
    if (!e) return;
    if (atual && atual !== e) atual.classList.remove('editando');
    if (atual) atual.classList.remove('foco');
    atual = e;
    e.classList.add('foco');
    dormindo = false; contar();
    if (rolar) e.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  function mover(dir){
    if (atual?.classList.contains('editando')){ if (dir === 'esq' || dir === 'dir') pularSegundos(atual, dir === 'dir' ? 10 : -10); return; }   // barra do tempo em modo de avançar
    if (atual?.dataset.rolar !== undefined && (dir === 'cima' || dir === 'baixo')){
      const e = atual, passo = Math.round(e.clientHeight * .6), max = e.scrollHeight - e.clientHeight;
      if (dir === 'baixo' && e.scrollTop < max - 2){ e.scrollBy({ top: passo, behavior: 'smooth' }); return; }
      if (dir === 'cima' && e.scrollTop > 2){ e.scrollBy({ top: -passo, behavior: 'smooth' }); return; }
    }
    const lista = itens();
    if (!lista.length) return;
    if (!atual || !lista.includes(atual)) return focar(lista[0]);
    const mapa = navConteudos(atual, dir, lista);
    if (mapa !== undefined){ if (mapa) focar(mapa); return; }
    const a = atual.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    // para os lados (pedido do Marlon em 21/11/2026): vai para a coluna seguinte e cai no PRIMEIRO item dela (o de cima),
    // não no do meio. Coluna seguinte = os itens daquele lado que começam até 60 px depois do mais próximo.
    // Exceção: grade de quadradinhos iguais (dias do calendário, galerias): fica na mesma linha.
    if (dir === 'dir' || dir === 'esq'){
      const rect = new Map(lista.map(e => [e, e.getBoundingClientRect()]));
      const dist = e => { const b = rect.get(e); return dir === 'dir' ? b.left - a.right : a.left - b.right; };
      // primeiro na mesma faixa (abas, trilho, grade, dock; na tela cheia, cabeçalho e corpo); sem nada daquele lado, a faixa vizinha
      const faixa = e => e.closest('#abas, #trilho, #grade, #paginas, #volume, #dock, .cheio-cab, .cheio-corpo, .cheio-envolta');
      const todosLado = lista.filter(e => e !== atual && dist(e) >= -4), minha = faixa(atual);
      const naFaixa = todosLado.filter(e => faixa(e) === minha);
      let lado = naFaixa.length ? naFaixa : todosLado;
      // seta lateral da tela cheia: para o lado entra no que está na página (não pula para a outra seta) — Marlon, 21/11/2026
      if (atual.classList.contains('cheio-seta')){
        const corpo = todosLado.filter(e => e.closest('.cheio-corpo')), resto = todosLado.filter(e => !e.classList.contains('cheio-seta'));
        if (corpo.length || resto.length) lado = corpo.length ? corpo : resto;
      }
      if (lado.length){
        const d0 = Math.min(...lado.map(dist));
        let col = lado.filter(e => dist(e) <= d0 + 60);
        // calendário completo: saindo de um dia para a lista, vai para a entrada desse dia ou a mais próxima depois dele
        // (sem nada depois, a última antes) — Marlon, 21/11/2026
        if (atual.dataset.dia && atual.closest('.cal-completo') && col.some(e => e.closest('.cal-lista'))){
          const ev = $$('.cal-lista .evento[data-dia]', camada()), dia = atual.dataset.dia;
          const alvo = ev.find(e => e.dataset.dia >= dia) || ev[ev.length - 1];
          if (alvo) return focar(alvo);
        }
        // só o que está aparecendo: numa lista que rola (ex.: calendário aberto em hoje), o "primeiro" é o primeiro VISÍVEL —
        // o dia de hoje ou o mais próximo —, não o primeiro da lista inteira, escondido lá em cima (Marlon, 21/11/2026)
        const visiveis = col.filter(visivel);
        if (visiveis.length) col = visiveis;
        // mesma linha antes de tudo (Marlon, 23/11/2026: "se tem um do lado na mesma linha e mesmo tamanho, tem que ir pra ele"):
        // o que está daquele lado e divide pelo menos metade da altura com o atual (medida pela maior das duas alturas) ganha,
        // o mais perto primeiro. Ex.: do Mês para a esquerda vai para Conteúdos, não sobe para Compras. Do trilho (ícone pequeno)
        // nada divide metade da altura com um módulo, então lá continua valendo "o primeiro da coluna".
        const divide = e => { const b = rect.get(e); return (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) / Math.max(a.height, b.height); };
        const naLinha = lado.filter(e => divide(e) >= .5 && visivel(e)).sort((x, y) => dist(x) - dist(y) || divide(y) - divide(x));
        if (naLinha.length) return focar(naLinha[0]);
        const grade = col.length >= 3 && col.every(e => { const b = rect.get(e); return Math.abs(b.width - a.width) < 3 && Math.abs(b.height - a.height) < 3; });
        const alinhado = grade && col.find(e => Math.abs(rect.get(e).top - a.top) < 6);
        if (alinhado) return focar(alinhado);
        col.sort((x, y) => rect.get(x).top - rect.get(y).top || dist(x) - dist(y));
        return focar(col[0]);
      }
      return;
    }
    // páginas do canal (pedido do Marlon em 21/11/2026): na grade, descer do item de baixo vai para a PRÓXIMA página (não para o
    // rodapé) e subir do item de cima vai para a página ANTERIOR (não para as abas). Na última/primeira página, segue normal.
    if (atual.closest('#grade') && camada().id === 'palco' && typeof trocarPagina === 'function'){
      const naGrade = lista.filter(e => { if (e === atual || !e.closest('#grade')) return false; const b = e.getBoundingClientRect(); return dir === 'baixo' ? b.top >= a.bottom - 4 : b.bottom <= a.top + 4; });
      if (!naGrade.length && trocarPagina(pagina + (dir === 'baixo' ? 1 : -1))){
        const novos = $$('#grade [data-foco]').filter(e => e.offsetParent !== null).map(e => [e, e.getBoundingClientRect()]);
        if (novos.length){
          const linha = dir === 'baixo' ? Math.min(...novos.map(([, b]) => b.top)) : Math.max(...novos.map(([, b]) => b.bottom));
          const ponta = novos.filter(([, b]) => Math.abs((dir === 'baixo' ? b.top : b.bottom) - linha) < 30);
          ponta.sort((x, y) => Math.abs(x[1].left + x[1].width / 2 - ax) - Math.abs(y[1].left + y[1].width / 2 - ax));
          return focar(ponta[0][0], false);
        }
        return;
      }
    }
    let melhor = null, nota = Infinity;
    for (const e of lista){
      if (e === atual) continue;
      const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const dx = bx - ax, dy = by - ay;
      let principal, lateral;
      if (dir === 'dir'){ if (b.left < a.right - 4) continue; principal = b.left - a.right; lateral = Math.abs(dy); }
      else if (dir === 'esq'){ if (b.right > a.left + 4) continue; principal = a.left - b.right; lateral = Math.abs(dy); }
      else if (dir === 'baixo'){ if (b.top < a.bottom - 4) continue; principal = b.top - a.bottom; lateral = Math.abs(dx); }
      else { if (b.bottom > a.top + 4) continue; principal = a.top - b.bottom; lateral = Math.abs(dx); }
      const n = Math.max(0, principal) + lateral * 2.2;
      if (n < nota){ nota = n; melhor = e; }
    }
    if (melhor) return focar(melhor);
    if (dir === 'cima' || dir === 'baixo'){
      const corpo = $('.cheio-corpo', camada());
      if (corpo && corpo.scrollHeight > corpo.clientHeight + 2) corpo.scrollBy({ top: (dir === 'baixo' ? 1 : -1) * corpo.clientHeight * .6, behavior: 'smooth' });
    }
  }

  function primeiro(){ const l = itens(); focar(l.find(e => e.classList.contains('on')) || l[0], false); }

  const SETAS = { ArrowRight: 'dir', ArrowLeft: 'esq', ArrowDown: 'baixo', ArrowUp: 'cima' };
  const VOLTAR = new Set(['Escape', 'Backspace', 'GoBack', 'BrowserBack', 'XF86Back']);

  document.addEventListener('keydown', ev => {
    if (ev.target.matches?.('input')) return;
    // no descanso de tela: ← → passam as cenas; OK/Enter abre o item da cena; Voltar ou Esc volta ao painel; o resto não faz nada
    if (DESCANSO.ativo()){
      ev.preventDefault();
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') return DESCANSO.passar(ev.key === 'ArrowRight' ? 1 : -1);
      if (ev.key === 'Enter' || ev.key === ' ') return DESCANSO.abrirAtual();
      if (VOLTAR.has(ev.key) || ev.keyCode === 10009) return DESCANSO.parar();
      return;
    }
    DESCANSO.mexeu();
    // seleção escondida: seta ou OK só a mostram de novo, no mesmo item
    if (dormindo && (SETAS[ev.key] || ev.key === 'Enter' || ev.key === ' ') && atual && document.body.contains(atual)){ ev.preventDefault(); return acordar(); }
    if (dormindo) acordar();
    contar();
    if (SETAS[ev.key]){ ev.preventDefault(); return mover(SETAS[ev.key]); }
    if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); if (atual && document.body.contains(atual)) atual.click(); return; }
    if (VOLTAR.has(ev.key) || ev.keyCode === 10009){ ev.preventDefault(); return voltar(); }
  });
  document.addEventListener('mouseover', ev => { const e = ev.target.closest('[data-foco]'); if (e && camada().contains(e) && selecionavel(e)) focar(e, false); });

  // Voltar: fecha a camada de cima; no painel, volta o foco para as abas
  function voltar(){
    const ed = document.querySelector('.editando'); if (ed){ ed.classList.remove('editando'); return; }   // sai do modo da barra do tempo
    if (document.fullscreenElement || document.webkitFullscreenElement){ (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const c = $$('.camada:not(.saindo)').pop();
    if (c) return c._fechar ? c._fechar() : null;
    focar($('.aba.on'));
  }

  return { focar, mover, primeiro, atual: () => atual };
})();
