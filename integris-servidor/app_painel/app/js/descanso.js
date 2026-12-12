/* Descanso de tela: depois de um tempo parado, passa em tela cheia as cenas — fotos, relógio, datas, destaques e conteúdos favoritos.
   Mexer o mouse não tira do descanso (pedido do Marlon em 19/11/2026). ← → passam as cenas (troca suave); OK/Enter ou clicar
   abre o item da cena no programa dele; Voltar ou Esc volta para o painel. */
'use strict';

const DESCANSO = (() => {
  let ativo = false, ultimo = Date.now(), giro = 0, idx = 0, cenas = [], giroFundo = 0, fundoI = -1, fundoFrente = 0;
  const DUR = 9000, DUR_FUNDO = 20000;
  // wallpapers rodando atrás das cenas (pedido do Marlon em 19/11/2026): troca suave a cada 20 s, com um véu escuro por cima
  // para os textos ficarem legíveis. O fundo fica parado quando as cenas passam (só o conteúdo se move).
  function trocarFundo(){
    const camadas = $$('#descanso .d-papel');
    if (camadas.length < 2) return;
    // os wallpapers do canal (seção Wallpapers do Admin; fundos.js), na versão da hora (escura à noite)
    const l = fundosDoCanal(canalDoFundo(), FUNDO.noite()).map(f => versaoDoFundo(f, FUNDO.noite()));
    if (!l.length) return;
    let k = Math.floor(Math.random() * l.length);
    if (l.length > 1 && l[k] === fundoI) k = (k + 1) % l.length;
    const src = fundoI = l[k];
    const img = new Image();
    img.onload = () => { fundoFrente = 1 - fundoFrente; const c = camadas[fundoFrente]; c.style.backgroundImage = `url("${src}")`; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); camadas[1 - fundoFrente].classList.remove('on'); };
    img.src = src;
  }

  function montarCenas(){
    const p = painelAtual();
    const out = [];
    const fotos = doCanal(DB.lembrancas, { area: p.id });
    // lembranças em mosaico: em pé vale 1, deitada vale 2; cada cena junta até somar 3 (ou 4, se a última for deitada)
    const mosaicos = [];
    let grupo = [], soma = 0;
    fotos.forEach(f => { const u = f.formato === 'horizontal' ? 2 : 1; grupo.push(f); soma += u; if (soma >= 3){ mosaicos.push(grupo); grupo = []; soma = 0; } });
    if (grupo.length) mosaicos.push(grupo);
    out.push({ tipo: 'relogio' });
    if (mosaicos[0]) out.push({ tipo: 'mosaico', fs: mosaicos[0] });
    // destaques: viram cena (de qualquer painel? não: só os deste painel, para não mostrar o que não foi liberado aqui)
    // tarefas em destaque (pedido do Marlon em 21/11/2026): cada tarefa vira uma cena grande e limpa, não o módulo em miniatura;
    // até 6 por volta, as com imagem primeiro, depois pela prioridade
    modulosDaArea(p).filter(m => DESTAQUES.has(chaveDestaque(p, m))).forEach(m => {
      if (m.tipo !== 'carrossel') return out.push({ tipo: 'destaque', m });
      const pr = x => +x.prioridade >= 1 && +x.prioridade <= 3 ? +x.prioridade : 4;
      tarefasDe(m).filter(x => x.destaque && !x.feita && (x.titulo || '').trim())
        .sort((a, b) => !!b.imagem - !!a.imagem || pr(a) - pr(b)).slice(0, 6)
        .forEach(x => out.push({ tipo: 'tarefa', x, m }));
    });
    // data especial só se estiver perto (até 14 dias, como na folhinha); longe não entra (pedido do Marlon)
    if (datasDe({ area: p.id }).some(d => d.n <= 14)) out.push({ tipo: 'data' });
    mosaicos.slice(1).forEach(fs => out.push({ tipo: 'mosaico', fs }));
    // conteúdos favoritos (marcador no Admin) têm preferência: entram intercalados com as outras cenas, os menos vistos antes
    const favs = conteudosDe({ area: p.id }).filter(x => x.favorito).map(x => ({ tipo: 'conteudo', x }));
    if (!favs.length) return out;
    const misturado = [];
    out.forEach((c, i) => { misturado.push(c); if (favs.length && i % 2 === 0) misturado.push(favs.shift()); });
    return [...misturado, ...favs];
  }

  function cenaHtml(c){
    // conteúdo favorito: o vídeo tocando sem som (ou a capa), inteiro, sobre a capa borrada, com o título
    if (c.tipo === 'conteudo'){
      const x = c.x, fundo = x.capa ? `<img class="cf-fundo" src="${esc(x.capa)}" alt="">` : '';
      const tela = x.arquivo && x.tipo === 'video' ? `<video class="cf-video" data-id="${esc(x.id)}" src="${esc(x.arquivo)}"${x.capa ? ` poster="${esc(x.capa)}"` : ''} muted autoplay loop playsinline></video>` : x.capa ? `<img class="cf-video" src="${esc(x.capa)}" alt="">` : '';
      return `<div class="cena cena-conteudo">${fundo}${tela}<div class="cf-tit"><small>${ICONES.marcadorOk || ICONES.estrela}Favorito</small><b>${esc(x.titulo || '')}</b></div></div>`;
    }
    if (c.tipo === 'relogio'){ const k = DADOS.clima; return `<div class="cena cena-relogio"><div class="hora" data-hora>${horaAgora()}</div><div class="data" data-data>${dataLonga()}</div><div class="clima">${CLIMA[k.ceu]}<b>${k.agora}°</b><span>${esc(k.descricao)}</span></div></div>`; }
    if (c.tipo === 'mosaico') return `<div class="cena cena-mosaico"><div class="mosaico">${c.fs.map((f, i) => `<div class="mos-item" style="--i:${i};flex-grow:${f.formato === 'horizontal' ? 2 : 1}">${midia(f, 960, 1080)}${f.legenda ? `<b class="mos-legenda">${esc(f.legenda)}</b>` : ''}</div>`).join('')}</div></div>`;
    if (c.tipo === 'foto') return `<div class="cena cena-foto"><div class="kb">${midia(c.f, 1920, 1080)}</div>${c.f.legenda ? `<div class="legenda-grande"><b>${esc(c.f.legenda)}</b></div>` : ''}</div>`;
    if (c.tipo === 'data'){ const d = datasDe({ area: painelAtual().id }).filter(x => x.n <= 14).sort((a, b) => a.n - b.n)[0]; if (!d) return '<div class="cena"></div>'; return `<div class="cena cena-data">${ICONES.presente}<b>${esc(d.titulo)}</b><span>${esc([d.tipo, emDias(d.n)].filter(Boolean).join(' · '))}</span></div>`; }
    // tarefa em destaque: a imagem bem grande em cima (se tiver) e o título grande; quando, subtítulo (parênteses), pessoa e prioridade
    if (c.tipo === 'tarefa'){
      const x = c.x, p = pessoa(x.quem), q = quandoDestaque(x), { tit, sub } = partesTitulo(x.titulo), prio = +x.prioridade;
      return `<div class="cena cena-tarefa${x.imagem ? ' com-img' : ''}" style="${degradeTarefa(x, p.cor)}"><i class="dt-brilho"></i><div class="destaque-selo">${ICONES.estrela}Destaque</div>
        ${x.imagem ? `<div class="dt-img${PRIO_NOME[prio] ? ` prio${prio}` : ''}"><img src="${esc(x.imagem)}" alt=""${focoImg(x)}></div>` : ''}
        <div class="dt-texto">${q.txt ? `<span class="dt-pill${q.cls}">${esc(q.txt)}</span>` : ''}<b class="dt-tit">${esc(tit)}</b>${sub ? `<span class="dt-sub">${esc(sub)}</span>` : ''}
          <div class="dt-meta"><span class="dt-quem"><i style="--cor:${p.cor}"></i>${esc(p.n)}</span>${PRIO_NOME[prio] ? `<span class="dt-prio p${prio}" title="${PRIO_NOME[prio]}">${ICONES.bandeira}</span>` : ''}</div></div></div>`;
    }
    const t = MODULOS[c.m.tipo];
    return `<div class="cena cena-destaque"><div class="destaque-selo">${ICONES.estrela}Destaque</div><div class="modulo vidro tipo-${c.m.tipo} w${c.m.w} h${c.m.h} destaque-mod">${t.mini(c.m)}</div></div>`;
  }

  // mostra a cena idx; dir = 1 ou -1 quando foi passada pelas setas: a nova entra pelo lado e a velha sai pelo outro
  function mostrar(dir = 0){
    const d = $('#descanso .d-palco');
    const velha = $('.cena.on', d);
    const nova = el(cenaHtml(cenas[((idx % cenas.length) + cenas.length) % cenas.length]));
    if (dir){ nova.classList.add('lado'); nova.style.setProperty('--de', `${dir * 70}px`); }
    d.append(nova);
    $('.relogio-canto', d)?.classList.toggle('some', cenaAtual(0)?.tipo === 'relogio');
    requestAnimationFrame(() => requestAnimationFrame(() => nova.classList.add('on')));
    if (velha){
      velha.classList.remove('on');
      if (dir){ velha.style.setProperty('--para', `${-dir * 70}px`); velha.classList.add('saindo-lado'); }
      setTimeout(() => velha.remove(), 1400);
    }
    idx++;
  }
  // cena que está na tela (depois de mostrar, idx já aponta a próxima)
  const cenaAtual = (ajuste = -1) => cenas.length ? cenas[(((idx + ajuste) % cenas.length) + cenas.length) % cenas.length] : null;
  // abrir o item da cena no programa dele (OK/Enter ou clique): sai do descanso e abre a tela cheia daquele item
  function abrirAtual(){
    const c = cenaAtual();
    parar();
    if (!c) return;
    setTimeout(() => {
      const p = painelAtual();
      if (c.tipo === 'conteudo'){ abrirFuncao('conteudos'); setTimeout(() => $(`.cheio-conteudos .cont-item[data-id="${c.x.id}"]`)?.click(), 60); }
      else if (c.tipo === 'destaque' || c.tipo === 'tarefa') abrirCheio(p, c.m);
      else if (c.tipo === 'mosaico'){ abrirFuncao('fotos'); setTimeout(() => $(`.camada.cheio [data-id="${c.fs[0].id}"]`)?.click(), 60); }
      else if (c.tipo === 'relogio') abrirFuncao('relogio');
      else if (c.tipo === 'data') abrirFuncao('agenda');
    }, 350);
  }
  // ← → no controle: volta ou avança uma cena e recomeça a contar o tempo dela
  function passar(dir){
    if (!ativo || !cenas.length) return;
    idx = idx - 1 + dir;
    clearInterval(giro);
    mostrar(dir);
    giro = setInterval(mostrar, DUR);
  }

  function iniciar(){
    if (ativo || $('#pareamento') || EDITOR_TELAS) return;   // no editor de telas do Admin, nunca
    ativo = true;
    cenas = montarCenas(); idx = 0;
    const d = el(`<div id="descanso"><div class="d-fundo"><div class="d-papel"></div><div class="d-papel"></div><div class="d-veu"></div></div><div class="d-palco"><div class="relogio-canto"><span data-hora>${horaAgora()}</span></div></div></div>`);
    d.addEventListener('click', abrirAtual);   // clicar na cena abre o item
    document.body.append(d);
    requestAnimationFrame(() => d.classList.add('on'));
    trocarFundo();
    clearTimeout(iniciar._t); iniciar._t = setTimeout(() => { if (ativo) document.body.classList.add('em-descanso'); }, 650);
    giroFundo = setInterval(trocarFundo, DUR_FUNDO);
    mostrar();
    giro = setInterval(mostrar, DUR);
  }

  function parar(){
    if (!ativo) return;
    ativo = false; clearInterval(giro); clearInterval(giroFundo); ultimo = Date.now();
    clearTimeout(iniciar._t); document.body.classList.remove('em-descanso');
    FUNDO.proximo();
    const d = $('#descanso');
    d.classList.remove('on');
    setTimeout(() => d.remove(), 600);
  }

  function mexeu(){ ultimo = Date.now(); }

  setInterval(() => {
    const seg = AJ.descanso;
    if ($$('video').some(v => !v.paused && !v.ended)) return;   // com vídeo tocando, o descanso não entra
    if (!ativo && seg > 0 && Date.now() - ultimo > seg * 1000) iniciar();
  }, 1000);
  // mexer o mouse ou a rodinha só conta como atividade fora do descanso; dentro, nada (sai com clique, Voltar ou Esc)
  ['mousemove', 'mousedown', 'touchstart', 'wheel'].forEach(t => document.addEventListener(t, () => { if (!ativo) mexeu(); }, { passive: true }));

  return { iniciar, parar, passar, abrirAtual, mexeu, ativo: () => ativo };
})();
