/* Editor: o formulário do item escolhido, à direita. Cada mudança grava na hora (SALVAR.salvar) e atualiza a linha da lista.
   Campos que não valem para o item (ex.: valor de um produto que não é conta) ficam apagados, sem sumir, para nada mudar de lugar. */
'use strict';

const EDITOR = (() => {
  let item = null, sec = null;

  const chip = (on, attrs, conteudo, extra = '') => `<button type="button" class="chip${on ? ' on' : ''}${extra}" ${attrs}>${conteudo}</button>`;

  // campo que depende de outro: extra = valor de item.tipo (ex.: 'conta') ou função (x) => vale
  const valeCampo = (tipo, extra) => typeof extra === 'function' ? extra(item) : tipo !== 'opcoes' && typeof extra === 'string' ? item.tipo === extra : true;
  // data e hora que podem ficar vazias: o chip "Sem data"/"Sem hora" limpa
  const opcional = (k, v, input, rotulo) => `<div class="opcional"><div class="entrada curta">${input}</div>${chip(!v, `data-k="${k}" data-limpar`, rotulo)}</div>`;

  function campoHtml([k, tipo, rotulo, extra]){
    if (sec === 'fundos' && k === 'escuro' && item.tom === 'escuro') return '';   // wallpaper escuro: só à noite, sem versão escura
    const v = item[k];
    const vale = tipo === 'nomeicone' || valeCampo(tipo, extra);
    let corpo = '';
    // nome com caixinha antes (feita, comprado ou pago) e, nas tarefas, estrela depois (destaque), como na lista
    if (tipo === 'nomecheck') corpo = `<div class="entrada nome-check">${extra.check ? `<button type="button" class="l-check${item[extra.check] ? ' on' : ''}" data-k="${extra.check}" data-chave title="Feito">${ICONES.check}</button>` : ''}<input type="text" data-k="${k}" value="${esc(v)}" spellcheck="false">${extra.estrela ? `<button type="button" class="l-estrela${sec === 'tarefas' ? ' fav' : ''}${item[extra.estrela] ? ' on' : ''}" data-k="${extra.estrela}" data-chave title="Favorita">${sec === 'tarefas' ? (item[extra.estrela] ? ICONES.marcadorOk : ICONES.marcador) : ICONES.estrela}</button>` : ''}</div>`;
    // em quantos dias vence: setas para baixo e para cima (ou digitar); calcula a data
    // uma peça só: menos | número e "dias" | mais
    else if (tipo === 'contadias') corpo = `<div class="contadias"><button type="button" class="cd-btn" data-dias="${k}" data-passo="-1" title="Menos um dia">${ICONES.menos}</button><label class="cd-valor"><input type="number" min="0" max="999" data-dias="${k}" value="${Math.max(0, diasDe(v) ?? 0)}"><span>${Math.max(0, diasDe(v) ?? 0) === 1 ? 'dia' : 'dias'}</span></label><button type="button" class="cd-btn" data-dias="${k}" data-passo="1" title="Mais um dia">${ICONES.mais}</button></div>`;
    // nome com o ícone antes: o botão abre o popup com todos os ícones do Streamline Flex (extra = chave do ícone, ex.: 'icone')
    else if (tipo === 'nomeicone') corpo = `<div class="entrada com-icone"><button type="button" class="btn-emoji${sec === 'habitos' ? ' circulo' : ''}" data-popup-icone="${extra}" title="Escolher ícone"${sec === 'habitos' ? ` style="--cor:${corDoHabito(item)}"` : ''}>${iconeDoItem()}</button>${sec === 'habitos' ? `<button type="button" class="btn-cor" data-popup-cor title="Escolher a cor" style="--cor:${corDoHabito(item)}"><i></i></button>` : ''}<input type="text" data-k="${k}" value="${esc(v)}" spellcheck="false"></div>`;
    // arquivo do PC copiado para app/<pasta>/ (ex.: áudio e capa dos Louvores); extra = { pasta, aceita }
    // imagem com prévia: clicar na imagem a seleciona (anel azul só nela) e Ctrl+V cola a imagem copiada ali (com o item aberto,
    // o Ctrl+V também cai no campo de imagem). Imagem colada sem a pasta conectada fica no rascunho (data:) até virar arquivo.
    else if (tipo === 'arquivo' && extra.previa){
      const foco = item[k + 'Foco'], comFoco = extra.foco && v, src = esc(srcApp(v)), cola = extra.aceita.startsWith('image') ? ` tabindex="0" data-cola="${k}" title="Clique e cole com Ctrl+V"` : '';
      const prev = !v ? `<span class="arq-vazio arq-sel"${cola}>${ICONES[extra.icone || 'foto']}</span>`
        : comFoco ? `<span class="arq-foco" data-foco-arq="${k}" title="Clique no que mais importa na imagem"><img class="arq-previa" src="${src}" alt=""><i class="mp-ponto" style="left:${foco?.x ?? 50}%;top:${foco?.y ?? 50}%"${foco ? '' : ' hidden'}></i></span>`
        : `<span class="arq-sel"${cola}><img class="arq-previa" src="${src}" alt=""></span>`;
      corpo = `<div class="arquivo-campo grande">${prev}${comFoco ? '<small class="mp-dica">Clique na imagem no que mais importa: quando a TV precisar cortar, essa parte fica à mostra</small>' : ''}<div class="arq-botoes"><button type="button" class="btn" data-arquivo="${k}">${ICONES[extra.icone || 'mais']}${v ? 'Trocar' : 'Escolher no PC'}</button>${v && extra.tirar ? `<button type="button" class="btn" data-tirar-arquivo="${k}">${ICONES.lixeira}Tirar</button>` : ''}</div></div>`;
    }
    // cor do cartão da tarefa em destaque: as poucas cores de CORES_TAREFA (app/js/cores-tarefa.js) ou a cor da pessoa
    else if (tipo === 'corestarefa') corpo = `<div class="cores-tarefa">${chip(!CORES_TAREFA[v], `data-k="${k}" data-v=""`, `<i class="ct-amostra" style="--a:${PESSOAS[item.quem]?.[1] || '#888'};--b:${PESSOAS[item.quem]?.[1] || '#888'}"></i>Cor da pessoa`)}${Object.entries(CORES_TAREFA).map(([id, [a, b]]) => `<button type="button" class="ct-cor${v === id ? ' on' : ''}" data-k="${k}" data-v="${id}" title="${NOMES_COR_TAREFA[id]}" style="--a:${a};--b:${b}"></button>`).join('')}</div>`;
    else if (tipo === 'arquivo') corpo = `<div class="arquivo-campo">${v ? `<span class="arq-nome">${extra.aceita.startsWith('image') ? `<img src="../app/${esc(v)}" alt="">` : ICONES.musica}<small>${esc(v.split('/').pop())}</small></span>` : ''}<button type="button" class="btn" data-arquivo="${k}">${ICONES[extra.icone || 'mais']}${v ? 'Trocar' : 'Escolher no PC'}</button></div>`;
    // prioridade: só as bandeiras (1 vermelha, 2 amarela, 3 azul, 4 transparente); sem valor = 4
    else if (tipo === 'prioridade') corpo = `<div class="prioridades">${[1, 2, 3, 4].map(p => `<button type="button" class="btn-icone band p${p}${(+v || 4) === p ? ' on' : ''}" data-k="${k}" data-v="${p}" title="Prioridade ${p}">${ICONES[p === 4 ? 'bandeiraVazia' : 'bandeira']}</button>`).join('')}</div>`;
    else if (tipo === 'texto' || tipo === 'link') corpo = `<div class="entrada">${tipo === 'link' ? ICONES.link : ''}<input type="text" data-k="${k}" value="${esc(v)}" spellcheck="false"></div>`;
    else if (tipo === 'area') corpo = `<textarea data-k="${k}" rows="4">${esc(v)}</textarea>`;
    else if (tipo === 'data') corpo = `<div class="entrada curta"><input type="date" data-k="${k}" value="${esc(v)}"></div>`;
    else if (tipo === 'dataopc') corpo = opcional(k, v, `<input type="date" data-k="${k}" value="${esc(v)}">`, 'Sem data');
    else if (tipo === 'horaopc') corpo = opcional(k, v, `<input type="time" data-k="${k}" value="${esc(v)}">`, 'Sem hora');
    else if (tipo === 'midia') corpo = `<div class="midia-campo"><div class="midia-prev">${MIDIA.previa(item)}</div>${v && item.tipo !== 'video' ? '<small class="mp-dica">Toque na foto no que mais importa: quando a TV precisar cortar, essa parte fica à mostra</small>' : ''}<button type="button" class="btn" data-midia>${ICONES.foto}${v ? 'Trocar' : 'Escolher no PC'}</button></div>`;
    else if (tipo === 'hora') corpo = `<div class="entrada curta"><input type="time" data-k="${k}" value="${esc(v)}"></div>`;
    else if (tipo === 'numero') corpo = `<div class="entrada curta"><input type="number" min="1" max="999" data-k="${k}" value="${esc(v)}"></div>`;
    else if (tipo === 'pessoa') corpo = `<div class="chips">${Object.entries(PESSOAS).map(([id, [n, cor]]) => chip(v === id, `data-k="${k}" data-v="${id}"`, `<i class="ponto" style="--cor:${cor}"></i>${n}`)).join('')}</div>`;
    // recorrência: só as opções; a escolhida ganha um × que volta para sem recorrência ('nao')
    else if (tipo === 'recorrencia') corpo = `<div class="chips">${extra.filter(([val]) => val !== 'nao').map(([val, n]) => chip(v === val, `data-k="${k}" data-v="${val}"`, `${n}<i class="tira" data-tira="${k}" title="Tirar">${ICONES.fechar}</i>`, ' com-tira')).join('')}</div>`;
    else if (tipo === 'opcoes') corpo = `<div class="chips">${extra.map(([val, n]) => chip(String(v) === String(val), `data-k="${k}" data-v="${val}"`, n)).join('')}</div>`;
    // chave ao contrário: ligada = o campo está desligado (ex.: wallpaper "Aparece na TV" = não desativado)
    else if (tipo === 'ativo') corpo = `<button type="button" class="chave${v ? '' : ' on'}" data-k="${k}" data-chave data-inverso><i></i></button>`;
    // canais do wallpaper: "Todos os canais" (nenhum marcado) ou os escolhidos, Início incluído
    else if (tipo === 'canaisfundo') corpo = `<div class="chips canais-fundo">${chip(!(v || []).length, `data-k="${k}" data-todos`, 'Todos os canais')}${D.canais.filter(c => !c.arquivado).map(c => chip((v || []).includes(c.id), `data-k="${k}" data-multi="${c.id}"`, `${ICONES[c.icone] || ''}${esc(c.n)}`)).join('')}</div>`;
    else if (tipo === 'simnao') corpo = `<button type="button" class="chave${v ? ' on' : ''}" data-k="${k}" data-chave><i></i></button>`;
    // Início vem marcado; dá para tirar quando o item já está em outro canal (foraDoInicio). Sem outro canal, fica travado.
    // com mais de um painel (Painéis, 12/12/2026): em que painéis e, em cada um, em que canais (admin/js/multi.js)
    else if (tipo === 'canais' && MULTI.varios() && sec !== 'tempo') corpo = MULTI.ondeHtml(item, chip);
    else if (tipo === 'canais') corpo = `<div class="chips">${chip(!item.foraDoInicio || !(v || []).length, `data-k="foraDoInicio" data-inicio title="${(v || []).length ? 'Clique para tirar ou pôr no Início' : 'Escolha outro canal para poder tirar do Início'}"`, `${ICONES.casa}Início`, (v || []).length ? '' : ' travado')}${D.canais.filter(c => c.id !== 'inicio' && !c.arquivado).map(c => chip((v || []).includes(c.id), `data-k="${k}" data-multi="${c.id}"`, `${ICONES[c.icone] || ''}${esc(c.n)}`)).join('')}</div>`;
    // várias opções marcáveis ao mesmo tempo (ex.: parte do dia do hábito)
    else if (tipo === 'multiopcoes') corpo = `<div class="chips">${extra.map(([val, n]) => chip((v || []).includes(val), `data-k="${k}" data-multi="${val}"`, n)).join('')}</div>`;
    else if (tipo === 'programas') corpo = `<div class="chips">${Object.entries(PROGRAMAS).map(([id, [n, ic]]) => chip((v || []).includes(id), `data-k="${k}" data-multi="${id}"`, `${ICONES[ic]}${n}`)).join('')}</div>`;
    else if (tipo === 'situacao') corpo = `<div class="situacao grande ${v ? 'ok' : 'aviso'}"><i></i><span>${v ? `Feito${item.feitoEm ? ' em ' + dataBR(item.feitoEm.slice(0, 10)) : ''}` : 'Na fila da IA'}</span></div>`;
    else if (tipo === 'leitura' && sec === 'fundos' && !v) return '';
    else if (tipo === 'leitura') corpo = `<div class="leitura${v ? '' : ' vazia'}">${v ? esc(v) : 'A IA escreve aqui quando fizer o pedido'}</div>`;
    else if (tipo === 'painel') corpo = MULTI.acoesHtml(item);   // seção Painéis: abrir canais, telas e publicar
    else if (tipo === 'icone') corpo = `<div class="icones">${ICONES_CANAL.map(ic => `<button type="button" class="btn-icone${v === ic ? ' on' : ''}" data-k="${k}" data-v="${ic}">${ICONES[ic]}</button>`).join('')}</div>`;
    // só campo de digitação é <label> (clicar no rótulo foca a entrada); nos de botões, um <label> clicaria o primeiro botão
    const tag = /^(texto|link|area|data|hora|numero|dataopc|horaopc)$/.test(tipo) ? 'label' : 'div';
    if (tipo === 'contadias') return `<div class="campo" data-campo="${k}-dias"><span>${esc(rotulo)}</span>${corpo}</div>`;
    // limite de caracteres: o campo não deixa passar e mostra o contador (vermelho se o que já estava passou)
    const lim = LIMITES[sec]?.[k];
    if (lim) corpo = corpo.replace(new RegExp(`(<(?:input type="text"|textarea) data-k="${k}")`), `$1 maxlength="${lim}"`);
    const conta = lim ? `<em class="conta-car${String(v || '').length > lim ? ' passou' : ''}" data-conta="${k}">${String(v || '').length}/${lim}</em>` : '';
    return `<${tag} class="campo${vale ? '' : ' desligado'}" data-campo="${k}"><span>${esc(rotulo)}${conta}</span>${corpo}</${tag}>`;
  }

  function abrir(s, x, quieto){
    sec = s; item = x;
    const ed = $('#editor');
    if (!x){ ed.innerHTML = `<div class="ed-vazio">${ICONES[SECOES[s].icone]}</div>`; return; }
    const S = SECOES[s];
    const fixo = S.unico || S.fixo?.(x);
    ed.innerHTML = `<div class="ed-cab"><span class="ed-icone">${ICONES[S.icone]}</span><b>${esc(S.titulo(x) || (S.semTitulo ? '' : 'Novo'))}</b></div>
      <div class="ed-corpo">${S.campos.map(campoHtml).join('')}</div>
      <div class="ed-pe">${fixo ? '' : peHtml()}</div>`;
    if (!quieto) animar(ed, 'anim-troca');
  }

  // rodapé: lixeira à esquerda, arquivar/restaurar à direita; a lixeira troca o rodapé pela confirmação
  const peHtml = () => `<button type="button" class="btn-icone btn-lixeira" data-ed="apagar" title="Apagar">${ICONES.lixeira}</button>
    ${sec === 'fundos'
      ? `<button type="button" class="btn" data-ed="desativar">${ICONES[item.desativado ? 'olho' : 'olhoFechado']}${item.desativado ? 'Ativar' : 'Desativar'}</button>`
      : item.arquivado
      ? `<button type="button" class="btn" data-ed="restaurar">${ICONES.restaurar}Restaurar</button>`
      : `<button type="button" class="btn" data-ed="arquivar">${ICONES.caixa}Arquivar</button>`}`;
  const confirmaHtml = () => `<span class="ed-pergunta">${ICONES.lixeira}Apagar de vez?</span>
    <button type="button" class="btn" data-ed="cancelar">Cancelar</button>
    <button type="button" class="btn btn-perigo" data-ed="confirmar">Apagar</button>`;
  function trocarPe(html){ const pe = $('#editor .ed-pe'); pe.innerHTML = html; animar(pe, 'anim-troca'); }

  // arquivo de wallpaper usado por outro item (ex.: o Odin escuro, que é a versão da noite do Odin): não apaga
  const emUso = (p, menos) => (D.fundos || []).some(f => f !== menos && (f.arquivo === p || f.escuro === p));

  function apagar(){
    // tira da lista de verdade (o painel novo fica em D.multi.paineis; os canais de um painel novo, nele)
    const l = sec === 'paineis' ? D.multi.paineis : listaDe(sec), i = l.indexOf(item);
    if (i >= 0) l.splice(i, 1);
    if (sec === 'lembrancas') MIDIA.apagar(item);
    // apagar tira de app/fundos/ as duas versões (a não ser que outro wallpaper use o mesmo arquivo)
    if (sec === 'tarefas' && item.imagem) SALVAR.apagarArquivo(item.imagem);
    if (sec === 'fundos') [item.arquivo, item.escuro].forEach(p => { if (p && !emUso(p, item)){ SALVAR.apagarArquivo(p); MIDIA.apagarMiniFundo(p); } });
    if (sec === 'louvores') ['arquivo', 'capa'].forEach(k => item[k] && SALVAR.apagarArquivo(item[k]));
    // canal apagado: sai do "Onde aparece" de todos os itens
    const doPrincipal = MULTI.ehPrincipal();
    if (sec === 'canais' && doPrincipal) delete D.paineis?.[item.id];   // as telas do canal saem junto
    if (sec === 'canais' && doPrincipal) SECOES_LISTA.forEach(s => D[SECOES[s].lista].forEach(x => { if (Array.isArray(x.canais)) x.canais = x.canais.filter(c => c !== item.id); }));
    if (sec === 'canais' && !doPrincipal) MULTI.aoApagarCanal(item.id);   // canal de um painel novo: só nele
    if (sec !== 'canais' && sec !== 'paineis') MULTI.aoApagar(item);       // item apagado sai do "onde" dos painéis novos
    if (sec === 'paineis') MULTI.escolher(MULTI.atualId());
    selId = null;
    SALVAR.salvar(D);
    if (sec === 'canais' || sec === 'paineis') renderTopo();
    if (sec === 'paineis') renderPublicar();
    LISTA.render();
    abrir(sec, null);
  }

  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('#editor [data-ed="confirmar"]')) trocarPe(peHtml()); });

  // Ctrl+V com uma imagem copiada e um item aberto que tenha campo de imagem: a imagem vai para esse campo (texto colado segue normal)
  document.addEventListener('paste', ev => {
    if (!item || !sec || !SECOES[sec]?.campos) return;
    const img = [...(ev.clipboardData?.items || [])].find(i => i.kind === 'file' && i.type.startsWith('image/'));
    if (!img) return;
    const sel = document.activeElement?.closest?.('[data-cola]')?.dataset.cola;
    const campo = sel || SECOES[sec].campos.find(([k, tipo, , extra]) => tipo === 'arquivo' && extra?.previa && extra.aceita?.startsWith('image') && (sec !== 'fundos' || k === 'arquivo'))?.[0];
    if (!campo) return;
    ev.preventDefault();
    escolherArquivo(campo, img.getAsFile());
  });

  // ícone do item no botão antes do nome: evento do calendário (ICONES_CAL) ou hábito (ICONES_HAB)
  const iconeDoItem = () => sec === 'agenda' ? (iconeEvento(item) || ICONES.calendario) : iconeDoHabito(item);
  // popup dos ícones: abre embaixo do botão, fecha ao escolher, com Esc ou clicando fora
  function abrirIcones(b){
    fecharIcones();
    const k = b.dataset.popupIcone, atual = item[k];
    const p = document.createElement('div');
    p.className = 'popup-icones';
    const cal = sec === 'agenda', mapa = cal ? ICONES_CAL : ICONES_HAB, grupos = cal ? GRUPOS_ICONES_CAL : GRUPOS_ICONES;
    const atualIc = atual || '';
    const icones = () => grupos.map(([n, l]) => `<h5>${esc(n)}</h5><div class="pi-grade">${l.filter(ic => mapa[ic]).map(ic => `<button type="button" class="${ic === atualIc ? 'on' : ''}" data-icone="${ic}">${mapa[ic]}</button>`).join('')}</div>`).join('');
    const emojis = () => GRUPOS_EMOJIS.map(([n, l]) => `<h5>${esc(n)}</h5><div class="pi-grade emojis-g">${l.map(e => `<button type="button" class="${!item.icone && item.emoji === e ? 'on' : ''}" data-emoji="${e}">${e}</button>`).join('')}</div>`).join('');
    // hábito: botão de duas partes Ícones | Emojis em cima; abre na galeria do que o hábito usa agora
    if (cal) p.innerHTML = icones();
    else {
      const aba = !item.icone && item.emoji ? 'emojis' : 'icones';
      p.innerHTML = `<div class="segmento pi-abas"><button type="button" class="${aba === 'icones' ? 'on' : ''}" data-pi-aba="icones">Ícones</button><button type="button" class="${aba === 'emojis' ? 'on' : ''}" data-pi-aba="emojis">Emojis</button></div><div class="pi-corpo">${aba === 'icones' ? icones() : emojis()}</div>`;
      p._galerias = { icones, emojis };
    }
    p._k = k; p._botao = b;
    $('#editor').append(p);
    const r = b.getBoundingClientRect(), ed = $('#editor').getBoundingClientRect();
    p.style.left = `${r.left - ed.left}px`;
    p.style.top = `${r.bottom - ed.top + 8}px`;
    // usa o espaço que tem: até o rodapé do editor e quase toda a largura
    const pe = $('#editor .ed-pe')?.getBoundingClientRect();
    p.style.maxHeight = `${Math.max(320, (pe ? pe.top : ed.bottom) - r.bottom - 20)}px`;
    p.style.width = `${Math.max(404, ed.right - r.left - 22)}px`;
    animar(p, 'anim-troca');
  }
  function fecharIcones(){ $('.popup-icones')?.remove(); }
  // cor do hábito: popup com as cores (CORES_HAB), embaixo do quadrinho
  function abrirCores(b){
    fecharIcones();
    const p = document.createElement('div');
    p.className = 'popup-icones popup-cores';
    p.innerHTML = `<h5>Cor do círculo</h5><div class="pc-grade">${CORES_HAB.map(c => `<button type="button" class="${c === item.cor ? 'on' : ''}" data-cor="${c}" style="--cor:${c}" title="${c}"></button>`).join('')}</div>${item.cor ? '<button type="button" class="pc-tirar" data-cor="">Usar a cor da pessoa</button>' : ''}`;
    $('#editor').append(p);
    const r = b.getBoundingClientRect(), ed = $('#editor').getBoundingClientRect();
    p.style.left = `${r.left - ed.left}px`;
    p.style.top = `${r.bottom - ed.top + 8}px`;
    animar(p, 'anim-troca');
  }
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') fecharIcones(); });
  document.addEventListener('mousedown', ev => { if (!ev.target.closest('.popup-icones, [data-popup-icone], [data-popup-cor]')) fecharIcones(); });

  function mudou(campo){
    // a seção pode ajustar outros campos (ex.: compras e contas calcula a próxima data); os campos na tela acompanham
    if (SECOES[sec].aoMudar){
      SECOES[sec].aoMudar(item, campo);
      $$('#editor input[data-k]').forEach(i => { if (i.dataset.k !== campo && i.value !== String(item[i.dataset.k] ?? '')) i.value = item[i.dataset.k] ?? ''; });
    }
    // data e contador de dias andam juntos
    $$('#editor input[data-dias]').forEach(i => { const n = String(Math.max(0, diasDe(item[i.dataset.dias]) ?? 0)); if (campo !== 'contadias' && i.value !== n) i.value = n; if (i.nextElementSibling) i.nextElementSibling.textContent = n === '1' ? 'dia' : 'dias'; });
    $$('#editor input[data-k]').forEach(i => { if (campo === 'contadias' && i.value !== String(item[i.dataset.k] ?? '')) i.value = item[i.dataset.k] ?? ''; });
    // campos que dependem de outro (valor e vencimento só para conta)
    SECOES[sec].campos.forEach(([k, tipo, , extra]) => {
      // nomeicone: o extra é a chave do ícone, não uma condição (sem isso o campo do nome ficava apagado ao digitar)
      if (extra && tipo !== 'opcoes' && tipo !== 'nomeicone') $(`[data-campo="${k}"]`)?.classList.toggle('desligado', !valeCampo(tipo, extra));
      if (tipo === 'dataopc' || tipo === 'horaopc') $(`#editor [data-limpar][data-k="${k}"]`)?.classList.toggle('on', !item[k]);
    });
    $('.ed-cab b').textContent = SECOES[sec].titulo(item) || (SECOES[sec].semTitulo ? '' : 'Novo');
    SALVAR.salvar(D);
    LISTA.atualizarLinha(item, campo);
    if (sec === 'fundos' && campo === 'tom') mudouTom();
  }

  // digitação
  document.addEventListener('input', ev => {
    const nd = ev.target.closest('#editor input[data-dias]');
    if (nd && item){ item[nd.dataset.dias] = GERAR.maisDias(new Date(), Math.max(0, +nd.value || 0)); mudou('contadias'); return; }
    const e = ev.target.closest('#editor [data-k]');
    if (!e || !item || !('value' in e) || e.tagName === 'BUTTON') return;
    item[e.dataset.k] = e.type === 'number' ? Math.max(1, +e.value || 1) : e.value;
    const ct = $(`#editor [data-conta="${e.dataset.k}"]`), lim = LIMITES[sec]?.[e.dataset.k];
    if (ct && lim){ ct.textContent = `${e.value.length}/${lim}`; ct.classList.toggle('passou', e.value.length > lim); ct.classList.toggle('quase', e.value.length >= lim * .9 && e.value.length <= lim); }
    if (e.dataset.k === 'dia' && !item.dia && 'hora' in item) limparCampo('hora');
    mudou(e.dataset.k);
  });

  function limparCampo(k){
    item[k] = '';
    const i = $(`#editor input[data-k="${k}"]`); if (i) i.value = '';
    if (k === 'dia' && 'hora' in item) limparCampo('hora');
  }

  // trocar a foto ou o vídeo da lembrança (precisa da pasta conectada)
  async function trocarMidia(){
    if (!SALVAR.conectado()){ await publicar(); if (!SALVAR.conectado()) return; }
    const [arq] = await MIDIA.escolher(false);
    if (!arq) return;
    const x = item, velho = { arquivo: x.arquivo };
    Object.assign(x, await MIDIA.gravar(arq, x.id));
    MIDIA.apagar(velho);
    SALVAR.salvar(D); LISTA.atualizarLinha(x);
    if (item === x) abrir(sec, x, true);
  }

  // versão escura gerada do wallpaper (à noite); sem a imagem em mãos, lê o arquivo do app pela pasta conectada
  async function gerarEscuro(x, arq){
    arq = arq || (x.arquivo && await SALVAR.lerArquivoApp(x.arquivo));
    const escuro = arq && await MIDIA.versaoEscura(arq), antigo = x.escuro;
    if (!escuro) return false;
    const n = `${x.id}-escuro-${Date.now().toString(36)}.webp`;
    try {
      await SALVAR.gravarArquivo('fundos', n, escuro); x.escuro = `fundos/${n}`; x.escuroAuto = true;
      await MIDIA.gravarMiniFundo(x.escuro, escuro);
      if (antigo && !emUso(antigo, x)){ SALVAR.apagarArquivo(antigo); MIDIA.apagarMiniFundo(antigo); }
      return true;
    } catch (e) { console.error(e); return false; }
  }

  // tom do wallpaper: escuro = só à noite (a versão escura não vale e some do editor); claro sem versão escura ganha a gerada
  async function mudouTom(){
    const x = item;
    if (x.tom !== 'escuro' && !x.escuro && SALVAR.conectado() && await gerarEscuro(x)){ SALVAR.salvar(D); LISTA.atualizarLinha(x); }
    if (item === x) abrir(sec, x, true);
  }

  // arquivo do PC (áudio, capa): copia para app/<pasta>/<id>-<carimbo>.<ext> e guarda o caminho a partir de app/.
  // Áudio também guarda a duração (dur, em segundos).
  // imagem colada sem a pasta: compacta (webp) e guarda como data: no próprio item; a prévia e a TV já mostram
  async function colarSemPasta(k, blob){
    const x = item, s = sec;
    let arq = blob.name ? blob : new File([blob], 'colada.png', { type: blob.type });
    arq = await MIDIA.paraWebp(arq, s === 'tarefas' ? 900 : 2400, s === 'tarefas' ? .7 : .85);
    x[k] = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(arq); });
    if (k === 'imagem') delete x.imagemCredito;
    SALVAR.salvar(D); LISTA.atualizarLinha(x);
    if (item === x) abrir(s, x, true);
  }

  // dado = arquivo já em mãos (imagem colada com Ctrl+V); sem ele, abre a janela para escolher no PC
  async function escolherArquivo(k, dado){
    // colada (Ctrl+V) sem a pasta conectada: nada de abrir seletor; a imagem fica no rascunho e vira arquivo quando a pasta
    // conectar ou ao publicar (gravarColadas em app.js)
    if (dado && !SALVAR.conectado()) return colarSemPasta(k, dado);
    if (!SALVAR.conectado()){ await publicar(); if (!SALVAR.conectado()) return; }
    const extra = SECOES[sec].campos.find(c => c[0] === k)[3];
    let arq = dado || await new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = extra.aceita; i.onchange = () => ok(i.files[0]); i.addEventListener('cancel', () => ok(null)); i.click(); });
    if (!arq) return;
    if (dado && !arq.name) arq = new File([arq], `colada.${(arq.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: arq.type });
    delete item[k + 'Foco'];   // imagem nova: o ponto de interesse volta para o centro
    if (sec === 'fundos') arq = await MIDIA.paraWebp(arq);   // wallpaper: mais leve para a TV
    if (sec === 'tarefas') arq = await MIDIA.paraWebp(arq, 900, .7);   // imagem da tarefa compactada (Marlon, 21/11/2026): 900 px, webp 70%
    const x = item, velho = x[k];
    const ext = (arq.name.match(/\.[a-z0-9]+$/i)?.[0] || '').toLowerCase();
    const nome = `${x.id}-${k}-${Date.now().toString(36)}${ext}`;
    try { await SALVAR.gravarArquivo(extra.pasta, nome, arq); } catch (e) { console.error(e); return; }
    x[k] = `${extra.pasta}/${nome}`;
    if (sec === 'fundos') await MIDIA.gravarMiniFundo(x[k], arq);   // miniatura da galeria
    if (velho && velho !== x[k]){ if (!emUso(velho, x)){ SALVAR.apagarArquivo(velho); if (sec === 'fundos') MIDIA.apagarMiniFundo(velho); } if (k === 'imagem') delete x.imagemCredito; }
    // wallpaper: versão escura escolhida à mão fica; trocou a de dia, a escura gerada sozinha é refeita
    if (sec === 'fundos' && k === 'escuro') delete x.escuroAuto;
    if (sec === 'fundos' && k === 'arquivo' && x.tom !== 'escuro' && (x.escuroAuto || !x.escuro)) await gerarEscuro(x, arq);
    if (extra.aceita.startsWith('audio')){
      if (!x.titulo) x.titulo = arq.name.replace(/\.[^.]+$/, '').slice(0, LIMITES[sec]?.titulo || 60);
      const dur = await new Promise(ok => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => ok(Math.round(a.duration) || 0); a.onerror = () => ok(0); a.src = URL.createObjectURL(arq); });
      if (dur) x.dur = dur;
    }
    SALVAR.salvar(D); LISTA.atualizarLinha(x);
    if (item === x) abrir(sec, x, true);
  }

  // chips, chaves, ícones, arquivar
  document.addEventListener('click', ev => {
    const ed = ev.target.closest('#editor');
    if (!ed || !item) return;
    const a = ev.target.closest('[data-ed]');
    const acao = a?.dataset.ed;
    if (acao === 'apagar'){ trocarPe(confirmaHtml()); $('#editor [data-ed="cancelar"]').focus(); return; }
    if (acao === 'cancelar'){ trocarPe(peHtml()); return; }
    if (acao === 'confirmar'){ apagar(); return; }
    // wallpaper: desativar guarda, mas não vai para a TV
    if (acao === 'desativar'){ if (item.desativado) delete item.desativado; else item.desativado = true; abrir(sec, item, true); mudou('desativado'); return; }
    if (a){ item.arquivado = a.dataset.ed === 'arquivar'; if (sec === 'paineis'){ MULTI.escolher(MULTI.atualId()); renderPublicar(); } SALVAR.salvar(D); LISTA.render(); abrir(sec, item.arquivado && !LISTA.verArquivados() ? null : item); return; }
    if (ev.target.closest('[data-midia]')){ trocarMidia(); return; }
    // ponto de interesse da foto (foco = { x, y } em %): onde clicar na prévia
    const fp = ev.target.closest('[data-foco-pick]');
    if (fp){
      const r = fp.getBoundingClientRect();
      item.foco = { x: Math.round((ev.clientX - r.left) / r.width * 100), y: Math.round((ev.clientY - r.top) / r.height * 100) };
      const p = $('.mp-ponto', fp); p.hidden = false; p.style.left = `${item.foco.x}%`; p.style.top = `${item.foco.y}%`;
      animar(p, 'anim-pula');
      mudou('foco');
      return;
    }
    const ba = ev.target.closest('[data-arquivo]');
    if (ba){ escolherArquivo(ba.dataset.arquivo); return; }
    // tirar a imagem (tarefa): apaga o arquivo e limpa o campo
    // ponto de interesse da imagem (tarefas): onde clicar na prévia
    const fa = ev.target.closest('[data-foco-arq]');
    if (fa){
      const r = fa.getBoundingClientRect(), k = fa.dataset.focoArq;
      item[k + 'Foco'] = { x: Math.round((ev.clientX - r.left) / r.width * 100), y: Math.round((ev.clientY - r.top) / r.height * 100) };
      const p = $('.mp-ponto', fa); p.hidden = false; p.style.left = `${item[k + 'Foco'].x}%`; p.style.top = `${item[k + 'Foco'].y}%`;
      animar(p, 'anim-pula'); mudou(k + 'Foco');
      return;
    }
    const ta = ev.target.closest('[data-tirar-arquivo]');
    if (ta){ const k = ta.dataset.tirarArquivo; if (item[k] && SALVAR.conectado()) SALVAR.apagarArquivo(item[k]); item[k] = ''; abrir(sec, item, true); mudou(k); return; }
    const tira = ev.target.closest('.on [data-tira]');
    if (tira){
      const k = tira.dataset.tira;
      item[k] = 'nao';
      $$(`button[data-k="${k}"]`, ed).forEach(x => x.classList.remove('on'));
      mudou(k);
      return;
    }
    const pc = ev.target.closest('[data-popup-cor]');
    if (pc){ $('.popup-cores') ? fecharIcones() : abrirCores(pc); return; }
    const cor = ev.target.closest('.popup-cores [data-cor]');
    if (cor){
      if (cor.dataset.cor) item.cor = cor.dataset.cor; else delete item.cor;
      $$('#editor .btn-cor, #editor .btn-emoji.circulo').forEach(x => x.style.setProperty('--cor', corDoHabito(item)));
      animar($('#editor .btn-cor'), 'anim-pula');
      fecharIcones();
      mudou('cor');
      return;
    }
    const pb = ev.target.closest('[data-popup-icone]');
    if (pb){ $('.popup-icones:not(.popup-cores)') ? fecharIcones() : abrirIcones(pb); return; }
    // abas do popup do hábito: troca a galeria sem fechar
    const pa = ev.target.closest('.popup-icones [data-pi-aba]');
    if (pa){
      const p = pa.closest('.popup-icones');
      $$('[data-pi-aba]', p).forEach(b => b.classList.toggle('on', b === pa));
      const c = $('.pi-corpo', p); c.innerHTML = p._galerias[pa.dataset.piAba](); c.scrollTop = 0; p.scrollTop = 0;
      animar(c, 'anim-troca');
      return;
    }
    // emoji escolhido: vale o emoji (o ícone do Streamline sai)
    const em = ev.target.closest('.popup-icones [data-emoji]');
    if (em){
      const p = em.closest('.popup-icones');
      item.emoji = em.dataset.emoji; delete item.icone;
      p._botao.innerHTML = iconeDoItem();
      animar(p._botao, 'anim-pula');
      fecharIcones();
      mudou('emoji');
      return;
    }
    const ic = ev.target.closest('.popup-icones [data-icone]');
    if (ic){
      const p = ic.closest('.popup-icones'), k = p._k;
      item[k] = ic.dataset.icone;
      if (sec === 'habitos') delete item.emoji;   // escolheu um ícone: o emoji antigo sai
      p._botao.innerHTML = iconeDoItem();
      animar(p._botao, 'anim-pula');
      fecharIcones();
      mudou(k);
      return;
    }
    const pd = ev.target.closest('button[data-passo]');
    if (pd){
      const k = pd.dataset.dias, n = Math.max(0, (diasDe(item[k]) ?? 0) + +pd.dataset.passo);
      item[k] = GERAR.maisDias(new Date(), n);
      animar(pd, 'anim-pula'); mudou('contadias');
      return;
    }
    // "Onde aparece" de dois níveis: painel ligado ou desligado, e os canais de um painel novo
    const op = ev.target.closest('button[data-onde-painel], button[data-onde-canal]');
    if (op){
      if (!MULTI.clicarOnde(item, op)){ animar(op, 'anim-pula'); return; }
      const c = $('[data-campo="canais"]', ed), def = SECOES[sec].campos.find(f => f[1] === 'canais');
      if (c && def) c.outerHTML = campoHtml(def);
      animar($(`[data-campo="canais"] button[data-onde-painel="${op.dataset.ondePainel || op.dataset.ondeDe}"]`, ed), 'anim-pula');
      mudou('canais');
      return;
    }
    const b = ev.target.closest('button[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if ('limpar' in b.dataset){ if (!item[k]) return; limparCampo(k); }
    else if ('inicio' in b.dataset){
      if (!(item.canais || []).length){ animar(b, 'anim-pula'); return; }   // sem outro canal não sai do Início
      if (item.foraDoInicio) delete item.foraDoInicio; else item.foraDoInicio = true;
      b.classList.toggle('on', !item.foraDoInicio);
    }
    else if ('todos' in b.dataset){ item[k] = []; $$(`button[data-k="${k}"]`, ed).forEach(x => x.classList.toggle('on', x === b)); }
    else if ('chave' in b.dataset){
      item[k] = !item[k]; b.classList.toggle('on', 'inverso' in b.dataset ? !item[k] : item[k]);
      if (k === 'desativado'){ if (!item[k]) delete item[k]; $('#editor .ed-pe').innerHTML = peHtml(); } if (b.classList.contains('fav')) b.innerHTML = item[k] ? ICONES.marcadorOk : ICONES.marcador; }
    else if (b.dataset.multi){
      const l = new Set(item[k] || []), id = b.dataset.multi;
      l.has(id) ? l.delete(id) : l.add(id);
      item[k] = [...l]; b.classList.toggle('on', l.has(id));
      if (k === 'programas') item[k] = Object.keys(PROGRAMAS).filter(p => l.has(p));
      $(`button[data-k="${k}"][data-todos]`, ed)?.classList.toggle('on', !l.size);   // canais do wallpaper
      // canais do item: sem nenhum outro canal, volta para o Início (e o chip trava); com algum, o chip do Início destrava
      if (k === 'canais'){
        if (!l.size) delete item.foraDoInicio;
        const bi = $('button[data-inicio]', ed);
        if (bi){ bi.classList.toggle('on', !item.foraDoInicio); bi.classList.toggle('travado', !l.size); bi.title = l.size ? 'Clique para tirar ou pôr no Início' : 'Escolha outro canal para poder tirar do Início'; }
      }
    } else {
      const v = b.dataset.v;
      item[k] = k === 'prioridade' ? +v : v;
      $$(`button[data-k="${k}"]`, ed).forEach(x => x.classList.toggle('on', x === b));
    }
    animar(b, 'anim-pula');
    mudou(k);
  });

  return { abrir, atual: () => item };
})();
