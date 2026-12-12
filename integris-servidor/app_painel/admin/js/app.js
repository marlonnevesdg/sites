/* Admin do Painel Info: roda só neste PC. O Marlon cadastra aqui o que quer na TV (canais e programas);
   tudo é salvo (rascunho) em admin/dados/painel.json; o botão Publicar grava app/js/dados-canais.js, o que a TV mostra.
   O que depende da IA fica na fila de Pedidos; a IA faz quando o Marlon avisa e marca como feito no painel.json.
   Menu de seções à esquerda, lista no meio, editor à direita. Sempre o último script.
   Painéis (12/12/2026): vários painéis (TV, PC e celular) no mesmo Admin; o aberto no Admin escolhe os canais, as telas, o
   filtro das listas e o que o botão Publicar manda (admin/js/multi.js). A página Publicar fica em admin/js/publicar.js. */
'use strict';

let D = SALVAR.carregarInicial();
ICONES.voltarLista = _s('<path d="M6.3 2.8a1 1 0 0 1 0 1.4L4.5 6h7a1 1 0 1 1 0 2h-7l1.8 1.8a1 1 0 1 1-1.4 1.4L1.4 7.7a1 1 0 0 1 0-1.4l3.5-3.5a1 1 0 0 1 1.4 0Z"/>');
let secao = 'canais', filtro = 'todos', verArq = false, selId = null;
// ordem escolhida em cada seção (ex.: tarefas por data ou por nome) e o sentido de cada ordem (1 ou -1; começa no padrão da
// ordem, 3º item em SECOES[s].ordens, e a seta inverte). Ficam guardados neste navegador (só preferência de tela, fora do
// rascunho, para não contar como alteração): ao voltar, a lista abre do jeito que estava (pedido do Marlon em 21/11/2026).
const ORDEM_CHAVE = 'painelinfo-admin-ordem';
const { ordem: ORDEM, sentido: SENTIDO } = (() => { try { const o = JSON.parse(localStorage.getItem(ORDEM_CHAVE) || '{}'); return { ordem: o.ordem || {}, sentido: o.sentido || {} }; } catch { return { ordem: {}, sentido: {} }; } })();
const guardarOrdem = () => { try { localStorage.setItem(ORDEM_CHAVE, JSON.stringify({ ordem: ORDEM, sentido: SENTIDO })); } catch {} };
const sentido = (s, id) => [1, -1].includes(SENTIDO[`${s}/${id}`]) ? SENTIDO[`${s}/${id}`] : SECOES[s].ordens[id][2];
// a ordem guardada só vale se ainda existir na seção
const ordemAtual = S => S.ordens[ORDEM[secao]] ? ORDEM[secao] : Object.keys(S.ordens)[0];

// garante que toda seção existe no arquivo
function completar(){
  // wallpapers: sem a lista no arquivo, começa pelos de partida (app/js/fundos-padrao.js), todos ativos em todos os canais
  if (!Array.isArray(D.fundos)) D.fundos = FUNDOS_PADRAO.map(f => ({ ...f, canais: [] }));
  // versão escura (21/11/2026): os de partida que ainda não têm ganham a deles; nada do que foi preenchido muda
  D.fundos.forEach(x => { const p = FUNDOS_PADRAO.find(f => f.id === x.id); if (p?.escuro && !('escuro' in x) && x.arquivo === p.arquivo) x.escuro = p.escuro; });
  // imagens das tarefas em destaque buscadas pela IA (admin/dados/imagens-tarefas.js): só na tarefa que nunca teve imagem
  const IMG = window.IMAGENS_TAREFAS || {};
  (D.tarefas || []).forEach(x => { const i = IMG[x.id]; if (i && !('imagem' in x)){ x.imagem = i.imagem; if (i.credito) x.imagemCredito = i.credito; } });
  // tom (21/11/2026): os de partida escuros por natureza viram "só à noite" e perdem a versão escura que tinha sido gerada (o arquivo saiu);
  // o resto sem tom é claro
  D.fundos.forEach(x => {
    if ('tom' in x) return;
    const p = FUNDOS_PADRAO.find(f => f.id === x.id);
    if (p?.tom === 'escuro' && x.arquivo === p.arquivo){ x.tom = 'escuro'; if (x.escuro === p.arquivo.replace(/\.webp$/, '-escuro.webp')) delete x.escuro; }
    else x.tom = 'claro';
  });
  // "Odin escuro" separado sai (pedido do Marlon em 21/11/2026): ele já é a versão da noite do Odin. O arquivo fica (o Odin usa).
  D.fundos = D.fundos.filter(x => !(x.id === 'fu-el-odin-dark' && D.fundos.some(f => f !== x && f.escuro === x.arquivo)));
  SECOES_LISTA.forEach(s => { const k = SECOES[s].lista; if (!Array.isArray(D[k])) D[k] = []; });
  // telas de cada canal: sem nada salvo, começa pelo desenho que a IA tinha feito (app/js/paineis.js)
  if (!D.paineis || typeof D.paineis !== 'object' || Array.isArray(D.paineis)) D.paineis = TELAS.inicial();
  if (!D.tempo.length) D.tempo.push({ id: 'tempo', cidade: '', canais: [] });
  if (!D.canais.some(c => c.id === 'inicio')) D.canais.unshift({ id: 'inicio', n: 'Início', icone: 'casa', programas: Object.keys(PROGRAMAS) });
  // formato antigo: tarefa com "quando" em texto vira dia (Hoje = hoje; o resto, sem data)
  D.tarefas.forEach(x => {
    if ('quando' in x){ if (!('dia' in x)) x.dia = /hoje/i.test(x.quando) ? hojeISO() : ''; delete x.quando; }
    if (!('dia' in x)) x.dia = '';
    if (!('hora' in x)) x.hora = '';
  });
  // formato antigo: lembrança como álbum (título, quando, pasta) vira foto ou vídeo com legenda
  D.lembrancas.forEach(x => {
    if (!('legenda' in x)) x.legenda = x.titulo || '';
    delete x.titulo; delete x.quando; delete x.pasta;
    if (!('arquivo' in x)) x.arquivo = '';
    if (!x.tipo) x.tipo = 'foto';
  });
}
completar();

// pedido de um programa escondido (ex.: notícias): fica no arquivo, mas não aparece na fila nem na contagem
const pedidoOculto = x => !!x.lista && OCULTAS.has(x.lista);

/* ---------- menu ---------- */
function renderMenu(){
  $('#abrir-controle').innerHTML = `${ICONES.controle}<span>Controle remoto</span>`;
  $('#conectar-celular').innerHTML = `${ICONES.qr}<span>Conectar celular</span>`;
  const pa = MULTI.painel(MULTI.atualId());
  $('#painel-atual').hidden = !MULTI.varios();
  $('#painel-atual').innerHTML = `${MULTI.tipoIcone(pa.tipo)}<span>${esc(pa.nome)}</span>`;
  $('#painel-atual').title = `Painel aberto no Admin: ${pa.nome}. Clique para trocar`;
  $('#secoes').innerHTML = ORDEM_SECOES.map(s => {
    const S = SECOES[s], n = s === 'paineis' ? (MULTI.varios() ? MULTI.ativos().length : 0) : S.lista ? listaDe(s).filter(x => !x.arquivado && !x.desativado && !(s === 'pedidos' && (x.feito || pedidoOculto(x)))).length : 0;
    return `<button type="button" class="secao${s === secao ? ' on' : ''}${s === 'pedidos' ? ' pedidos' : ''}" data-secao="${s}">${ICONES[S.icone]}<span>${S.n}</span><em>${n || ''}</em></button>`;
  }).join('');
}

/* ---------- lista ---------- */
const LISTA = (() => {
  const tagsCanais = x => {
    if (!('canais' in x) || secao === 'paineis') return '';   // painel novo tem canais, mas são os dele (não "onde aparece")
    // os canais do item no painel aberto no Admin (wallpapers: os canais do principal); fora dele, diz que está fora
    const o = secao === 'fundos' ? { canais: x.canais || [] } : MULTI.onde(x);
    if (!o) return `<span class="tags"><i class="so-inicio">Fora deste painel</i></span>`;
    const lista = secao === 'fundos' ? D.canais : MULTI.canais();
    const cs = o.canais.map(id => lista.find(c => c.id === id)).filter(Boolean);
    const vazio = secao === 'fundos' ? 'Todos os canais' : 'Só no Início';   // wallpaper sem canal marcado entra em todos
    return `<span class="tags">${cs.length ? cs.map(c => `<i>${esc(c.n)}</i>`).join('') : `<i class="so-inicio">${vazio}</i>`}</span>`;
  };
  const marcas = (S, x) => (S.marcas?.(x) || []).filter(Boolean).map(m => `<i class="marca m-${m}">${ICONES[m]}</i>`).join('');

  // tarefas: caixinha de feita antes do nome e estrela de destaque, clicáveis na própria lista; lembranças: miniatura
  function linhaHtml(x){
    const S = SECOES[secao];
    const check = S.check ? `<span class="l-check${x[S.check] ? ' on' : ''}" data-marcar="${S.check}" title="Feita">${ICONES.check}</span>` : '';
    const mini = S.mini ? `<span class="l-mini${S.miniLargo ? ' largo' : ''}">${S.mini(x)}</span>` : '';
    const marcador = secao === 'tarefas' || S.favMarcador;   // tarefas e conteúdos: marcador para favoritar
    const icFav = marcador ? (x[S.estrela] ? ICONES.marcadorOk : ICONES.marcador) : ICONES.estrela;
    const estrela = S.estrela ? `<span class="l-estrela${marcador ? ' fav' : ''}${x[S.estrela] ? ' on' : ''}" data-marcar="${S.estrela}" title="Favorita">${icFav}</span>` : '';
    const cls = [x.id === selId && 'on', x.arquivado && 'arquivada', x.desativado && 'desativada', S.galeria === 'larga' && 'larga', S.check && 'com-check', S.mini && 'com-mini', S.miniLargo && 'mini-largo', S.check && x[S.check] && 'feita', S.atrasada?.(x) && 'atrasada', S.compacta && 'compacta', S.estrela && 'com-estrela'].filter(Boolean).join(' ');
    // galeria (lembranças): cartões em pé, 2:3, com a foto ou o vídeo (play por cima), a legenda (se tiver) e os canais
    // wallpapers (galeria larga, 16:9): olho no canto para ativar ou desativar sem abrir
    const olho = S.olho ? `<span class="c-olho${x.desativado ? '' : ' on'}" data-marcar="desativado" title="${x.desativado ? 'Desativado: clique para ativar' : 'Aparece na TV: clique para desativar'}">${ICONES[x.desativado ? 'olhoFechado' : 'olho']}</span>` : '';
    if (S.galeria) return `<button type="button" class="linha cartao ${cls}" data-id="${x.id}"><span class="l-mini">${S.mini(x)}</span>${olho}
      ${S.titulo(x) ? `<b class="c-leg">${esc(S.titulo(x))}</b>` : ''}${tagsCanais(x)}</button>`;
    // linha curta (compras e contas): ícone do tipo antes do nome, valor ao lado do nome, o resto à direita numa linha só
    if (S.compacta) return `<button type="button" class="linha ${cls}" data-id="${x.id}">${check}
      <span class="l-txt"><i class="l-ic">${ICONES[S.iconeLinha(x)] || ''}</i><b>${S.titulo(x) ? esc(S.titulo(x)) : S.semTitulo ? '' : '<i class="sem-titulo">Sem título</i>'}</b>${S.valor(x) ? `<em class="l-valor">${esc(S.valor(x))}</em>` : ''}</span>
      <small class="l-meta">${esc(S.meta(x) || '')}</small>${tagsCanais(x)}</button>`;
    return `<button type="button" class="linha ${cls}" data-id="${x.id}">${check}${mini}
      <span class="l-txt"><b class="l-nome"><span>${S.titulo(x) ? esc(S.titulo(x)) : S.semTitulo ? '' : '<i class="sem-titulo">Sem título</i>'}</span>${S.bandeira?.(x) ? `<i class="l-band p${S.bandeira(x)}">${ICONES.bandeira}</i>` : ''}</b><small>${esc(S.meta(x) || '')}</small></span>
      <span class="l-marcas">${marcas(S, x)}</span>${tagsCanais(x)}${estrela}</button>`;
  }

  function itens(){
    const S = SECOES[secao];
    let l = listaDe(secao).filter(x => (verArq ? x.arquivado : !x.arquivado) && !(secao === 'pedidos' && pedidoOculto(x)));
    // wallpapers: canal = os marcados nele e os de todos os canais; Desativados à parte
    if (secao === 'fundos'){
      if (filtro === 'desativados') l = l.filter(x => x.desativado);
      else if (filtro !== 'todos') l = l.filter(x => !(x.canais || []).length || x.canais.includes(filtro));
    }
    // filtros pelo painel aberto no Admin: os canais dele, só no Início e fora dele
    else if (filtro === 'so-inicio') l = l.filter(x => { const o = MULTI.onde(x); return o && !o.canais.length; });
    else if (filtro === 'fora') l = l.filter(x => !MULTI.onde(x));
    else if (filtro !== 'todos') l = l.filter(x => MULTI.onde(x)?.canais.includes(filtro));
    if (S.ordens){
      const id = ordemAtual(S), [, f, padrao] = S.ordens[id];
      return [...l].sort((a, b) => f(a, b, padrao ? sentido(secao, id) : 1));
    }
    return S.ordem ? [...l].sort(S.ordem) : l;
  }

  // calendário: os feriados do Rio dos próximos 12 meses no fim da lista, só para ver (entram sozinhos na TV, em todos os canais;
  // app/js/feriados.js). Não são itens: não abrem no editor nem podem ser apagados.
  function feriadosHtml(){
    const hoje = hojeISO(), fim = (() => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return isoDe(d); })();
    const l = feriados().filter(f => f.dia >= hoje && f.dia < fim).sort((a, b) => a.dia.localeCompare(b.dia));
    if (!l.length) return '';
    const sem = iso => DIAS_SEMANA[new Date(iso + 'T00:00').getDay()].toLowerCase();
    return `<h4 class="lista-sub">${ICONES.feriado}<span>Feriado</span></h4>
      ${l.map(f => `<div class="linha-feriado"><i>${ICONES.feriado}</i><span><b>${esc(f.titulo)}</b><small>${esc(f.esfera)} · ${sem(f.dia)}, ${dataBR(f.dia)}</small></span></div>`).join('')}`;
  }

  function render(){
    const l = itens();
    $('#lista').classList.toggle('galeria', !!SECOES[secao].galeria && l.length > 0);
    $('#lista').classList.toggle('galeria-larga', SECOES[secao].galeria === 'larga' && l.length > 0);
    $('#lista').innerHTML = (l.length ? l.map(linhaHtml).join('') : `<div class="lista-vazia">${ICONES[verArq ? 'caixa' : SECOES[secao].icone]}</div>`)
      + (secao === 'agenda' && !verArq ? feriadosHtml() : '');
    renderTopo();   // o botão de arquivados aparece/some conforme houver arquivados
    renderMenu();
  }

  function atualizarLinha(x){
    const e = $(`.linha[data-id="${x.id}"]`);
    if (e) e.outerHTML = linhaHtml(x);
    renderMenu();
  }

  return { render, atualizarLinha, verArquivados: () => verArq };
})();

/* ---------- topo ---------- */
function renderTopo(){
  const S = SECOES[secao];
  $('#titulo-icone').innerHTML = ICONES[S.icone];
  $('#titulo b').textContent = S.n;
  $('#descricao').textContent = S.sub || '';
  $('#descricao').hidden = !S.sub;
  const temCanais = S.campos.some(c => c[1] === 'canais');
  // wallpapers: todos os canais (o Início também escolhe os seus) e os desativados
  const chipsFiltro = secao === 'fundos' ? [['todos', 'Todos'], ...D.canais.filter(c => !c.arquivado).map(c => [c.id, c.n]), ['desativados', 'Desativados']]
    : temCanais ? [['todos', 'Todos'], ...MULTI.canais().filter(c => c.id !== 'inicio' && !c.arquivado).map(c => [c.id, c.n]), ['so-inicio', 'Só no Início'],
      ...(MULTI.varios() || listaDe(secao).some(x => x.foraDoPrincipal) ? [['fora', 'Fora deste painel']] : [])] : null;
  $('#filtro').innerHTML = chipsFiltro ? chipsFiltro
    .map(([id, n]) => `<button type="button" class="chip${filtro === id ? ' on' : ''}" data-filtro="${id}">${esc(n)}</button>`).join('') : '';
  const ords = S.ordens ? Object.entries(S.ordens) : [], atual = S.ordens ? ordemAtual(S) : '';
  // ordem com sentido: seta ao lado (para baixo = A-Z, mais perto, recém-criadas; para cima = o contrário), clicar na escolhida inverte
  const dica = { data: ['Mais perto primeiro', 'Mais longe primeiro'], nome: ['De A a Z', 'De Z a A'], criacao: ['Mais antigas primeiro', 'Recém-criadas primeiro'] };
  $('#ordem').innerHTML = ords.map(([id, [n, , padrao]]) => {
    const s = padrao ? sentido(secao, id) : 0, baixo = id === 'criacao' ? s < 0 : s > 0;
    return `<button type="button" class="${id === atual ? 'on' : ''}" data-ordem="${id}"${s ? ` title="${dica[id]?.[s > 0 ? 0 : 1] || ''}"` : ''}>${n}${s ? `<i class="seta-ordem${baixo ? '' : ' cima'}">${ICONES.setaOrdem}</i>` : ''}</button>`;
  }).join('');
  $('#ordem').style.display = ords.length ? '' : 'none';
  $('#sub-linha').hidden = !chipsFiltro && !ords.length;
  $('#ver-arquivados').innerHTML = ICONES.caixa;
  $('#ver-arquivados').classList.toggle('on', verArq);
  // ver arquivados: só aparece se a seção tiver arquivado; vendo os arquivados, ele some e o Novo vira Voltar (Marlon, 25/11/2026)
  const nArquivados = ehLista(secao) && (secao !== 'paineis' || D.multi) ? listaDe(secao).filter(x => x.arquivado).length : 0;
  $('#ver-arquivados').style.visibility = S.unico || secao === 'fundos' || verArq || !nArquivados ? 'hidden' : '';   // wallpaper não arquiva: desativa
  $('#novo').innerHTML = verArq ? `${ICONES.voltarLista}<span>Voltar</span>` : `${ICONES.mais}<span>Novo</span>`;
  $('#novo').style.visibility = S.unico || secao === 'publicar' ? 'hidden' : '';
  $('#copiar-ia').innerHTML = `${ICONES.robo}<span>Copiar para a IA</span>`;
  $('#copiar-ia').style.display = secao === 'pedidos' ? '' : 'none';
  $('#topo').classList.toggle('com-copiar', secao === 'pedidos');
}

function irPara(s){
  secao = s; filtro = 'todos'; verArq = false;
  document.body.classList.toggle('modo-telas', s === 'telas');
  if (s === 'telas'){ renderMenu(); TELAS.abrir(); return; }
  if (s === 'publicar'){ renderTopo(); renderMenu(); PUBLICAR.abrir(); animar($('#principal'), 'anim-troca'); return; }
  const S = SECOES[s];
  selId = S.unico ? listaDe(s)[0]?.id : s === 'paineis' ? MULTI.atualId() : null;
  renderTopo(); LISTA.render();
  EDITOR.abrir(s, selId ? listaDe(s).find(x => x.id === selId) : null);
  animar($('#principal'), 'anim-troca');
}

// recarrega a tela sem perder a seção e o item abertos (depois de ler o arquivo da pasta)
function recarregar(){
  if (secao === 'telas'){ renderMenu(); TELAS.abrir(true); renderPublicar(); return; }
  if (secao === 'publicar'){ renderMenu(); PUBLICAR.abrir(true); renderPublicar(); return; }
  const S = SECOES[secao], x = listaDe(secao).find(i => i.id === selId);
  if (!x) selId = S.unico ? listaDe(secao)[0]?.id : null;
  renderTopo(); LISTA.render();
  EDITOR.abrir(secao, x || (selId ? listaDe(secao)[0] : null));
  renderPublicar();
}

/* ---------- salvar e publicar: canto de baixo do menu ---------- */
// linha 1: rascunho (navegador / pasta); linha 2: o que está na TV; botão: conectar a pasta ou publicar
const ESTADOS = {
  local: ['Só neste navegador', 'aviso'],
  permissao: ['Pasta sem permissão', 'aviso'],
  pastaerrada: ['Escolha a pasta do projeto', 'erro'],
  pronto: ['Pasta conectada', 'ok'],
  salvando: ['Salvando…', 'ok'],
  salvo: ['Salvo', 'ok'],
  publicando: ['Publicando…', 'ok'],
  erro: ['Erro ao gravar', 'erro'],
  semsuporte: ['Use o Chrome ou o Edge', 'erro'],
  falhou: ['Não conectou', 'erro'],
};
let estadoSalvar = 'local';

// o botão do menu publica o painel aberto no Admin (o principal, como sempre, ou um painel novo)
const pendentePublicar = () => MULTI.pendente(MULTI.atualId());
function quandoPublicado(iso = MULTI.publicadoEm(MULTI.atualId())){
  const [dia, hora = ''] = (iso || '').split('T');
  return dia === hojeISO() ? `hoje às ${hora.slice(0, 5)}` : `${dataBR(dia)}`;
}

function renderPublicar(){
  const con = SALVAR.conectado(), pend = pendentePublicar(), b = $('#publicar');
  const pid = MULTI.atualId(), quando = MULTI.publicadoEm(pid), pa = MULTI.painel(pid);
  const onde = MULTI.varios() ? pa.nome : pa.tipo === 'celular' ? 'No celular' : pa.tipo === 'pc' ? 'No PC' : 'Na TV';
  $('#publicado').className = `situacao ${!quando ? '' : pend ? 'aviso' : 'ok'}`;
  $('#publicado span').textContent = !quando ? (MULTI.varios() ? `${pa.nome}: nunca publicado` : 'Nunca publicado') : pend ? (MULTI.varios() ? `${pa.nome}: alterações não publicadas` : 'Alterações não publicadas') : `${onde} desde ${quandoPublicado(quando)}`;
  if (!con){
    b.className = 'btn-salvar';
    b.innerHTML = `${ICONES.pasta}<span>${estadoSalvar === 'permissao' ? 'Liberar pasta' : 'Conectar pasta'}</span>`;
  } else {
    b.className = `btn-salvar publicar${pend ? '' : ' em-dia'}`;
    b.innerHTML = `${ICONES.publicar}<span>${estadoSalvar === 'publicando' ? 'Publicando…' : 'Publicar'}</span>`;
  }
  b.disabled = estadoSalvar === 'semsuporte' || estadoSalvar === 'publicando';
}

SALVAR.ouvir((e, hora) => {
  estadoSalvar = e;
  const [txt, cor] = ESTADOS[e];
  $('#estado').className = `situacao ${cor}`;
  $('#estado span').textContent = e === 'salvo' ? `Rascunho salvo às ${hora}` : e === 'falhou' ? `${txt}: ${SALVAR.motivo()}` : txt;
  $('#estado').title = e === 'falhou' ? SALVAR.motivo() : '';
  if (typeof D !== 'undefined') renderPublicar();
});

// arrastar a pasta do projeto do Explorer para cima do botão (ou do canto do menu) também conecta
(() => {
  const alvo = $('#salvar'), temPasta = ev => [...(ev.dataTransfer?.items || [])].some(i => i.kind === 'file');
  let dentro = 0;
  alvo.addEventListener('dragenter', ev => { if (!temPasta(ev)) return; ev.preventDefault(); if (!dentro++) alvo.classList.add('soltar'); });
  alvo.addEventListener('dragover', ev => { if (!temPasta(ev)) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'link'; });
  alvo.addEventListener('dragleave', () => { if (!--dentro) alvo.classList.remove('soltar'); });
  alvo.addEventListener('drop', async ev => {
    ev.preventDefault(); dentro = 0; alvo.classList.remove('soltar');
    const item = [...ev.dataTransfer.items].find(i => i.kind === 'file');
    if (!item?.getAsFileSystemHandle) return;
    const arq = await SALVAR.soltar(item.getAsFileSystemHandle());   // tem que ser pedido ainda dentro do "soltar"
    if (SALVAR.conectado()) aposConectar(arq);
  });
  // soltar fora do canto não abre a pasta no lugar do Admin
  ['dragover', 'drop'].forEach(t => window.addEventListener(t, ev => { if (!alvo.contains(ev.target)) ev.preventDefault(); }));
})();

// quando a pasta conecta: usa o arquivo se ele for mais novo; senão grava o que está aqui
function aposConectar(arq){
  if (arq && SALVAR.novo(arq, D) === arq){ D = arq; completar(); recarregar(); }
  else SALVAR.gravarAgora(D);
  gravarColadas().then(n => { if (n) recarregar(); });
}

// imagens coladas (Ctrl+V) sem a pasta ficam no rascunho como data:; com a pasta, viram arquivo em app/<pasta>/ (ao conectar e ao publicar)
async function gravarColadas(){
  if (!SALVAR.conectado()) return 0;
  let n = 0;
  for (const s of SECOES_LISTA){
    const S = SECOES[s], campos = S.campos.filter(c => c[1] === 'arquivo' && c[3]?.pasta);
    if (!campos.length) continue;
    for (const x of D[S.lista]) for (const [k, , , extra] of campos){
      const v = x[k];
      if (typeof v !== 'string' || !v.startsWith('data:')) continue;
      try {
        const blob = await (await fetch(v)).blob();
        const ext = blob.type === 'image/webp' ? '.webp' : blob.type === 'image/png' ? '.png' : '.jpg';
        const nome = `${x.id}-${k}-${Date.now().toString(36)}${ext}`;
        await SALVAR.gravarArquivo(extra.pasta, nome, blob);
        x[k] = `${extra.pasta}/${nome}`; n++;
      } catch (e) { console.error(e); }
    }
  }
  if (n) SALVAR.salvar(D);
  return n;
}

// conteúdo, notícia ou receita com link ainda não completado vira pedido na fila da IA (um por item); não vai para a TV
function pedidosAutomaticos(){
  let n = 0;
  GERAR.pendentes(D).forEach(({ lista, item, texto }) => {
    if (D.pedidos.some(p => p.ref === item.id && !p.arquivado)) return;
    D.pedidos.unshift({ id: novoId('pe'), texto, data: agoraISO(), feito: false, ref: item.id, lista, auto: true });
    n++;
  });
  return n;
}

// botão "Copiar para a IA": caminho do projeto e o que fazer; o Marlon cola no chat
function textoParaIA(){
  const pasta = decodeURIComponent(location.pathname).replace(/^\//, '').replace(/\/admin\/[^/]*$/, '').replace(/\//g, '\\');
  return [
    'Painel Info: faça os pedidos da fila do Admin e complete tudo o que estiver em aberto ou incompleto.',
    `Projeto: ${pasta}`,
    '1. Leia o CLAUDE.md do projeto.',
    '2. Rode: node admin/pedidos.js (mostra a fila de pedidos e os itens incompletos).',
    '3. Faça cada pedido. Complete conteúdos, notícias e receitas com link (baixar, resumo breve, título, imagem, comentários que vão passar) e qualquer item em aberto ou incompleto, mesmo fora da fila.',
    '4. Marque cada pedido: node admin/pedidos.js feito <id> "<resposta curta>"',
    '5. Publique: node admin/aplicar.js',
  ].join('\n');
}
async function copiarParaIA(b){
  const t = textoParaIA();
  try { await navigator.clipboard.writeText(t); }
  catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  b.innerHTML = `${ICONES.check}<span>Copiado</span>`; animar(b, 'anim-pula');
  setTimeout(() => { b.innerHTML = `${ICONES.robo}<span>Copiar para a IA</span>`; }, 1800);
}

// publica o painel aberto no Admin (ou o pedido pela página Publicar); o principal pelo caminho de sempre
async function publicar(id = MULTI.atualId()){
  if (!SALVAR.conectado()){
    const arq = await SALVAR.conectar();
    if (SALVAR.conectado()) aposConectar(arq);
    return;   // primeiro conecta; publicar é um segundo clique, já vendo o que vai
  }
  await gravarColadas();   // imagem colada sem a pasta vira arquivo antes de ir para a TV
  if (!MULTI.ehPrincipal(id)){ await PUBLICAR.publicar(id); renderPublicar(); return; }
  const novos = pedidosAutomaticos();
  if (await SALVAR.publicar(D)){
    renderMenu();
    // publicar pode arquivar ou adiantar compras e contas pagas: a lista e o editor acompanham
    if (secao === 'produtos' || (secao === 'pedidos' && novos)){
      LISTA.render();
      const x = listaDe(secao).find(i => i.id === selId);
      EDITOR.abrir(secao, x && !x.arquivado ? x : null, true);
    }
    animar($('#salvar'), 'anim-pula');
  }
  renderPublicar();
  if (secao === 'publicar') PUBLICAR.abrir(true);
}

// a IA marca pedidos como feitos direto no arquivo: ao voltar para a janela, lê de novo se lá estiver mais novo
window.addEventListener('focus', async () => {
  const arq = await SALVAR.verificar();
  if (arq && (arq.salvoEm || '') > (D.salvoEm || '')){ D = arq; completar(); recarregar(); }
});

/* ---------- cliques ---------- */
document.addEventListener('click', async ev => {
  const s = ev.target.closest('[data-secao]');
  if (s){ if (s.dataset.secao !== secao) irPara(s.dataset.secao); return; }
  const f = ev.target.closest('[data-filtro]');
  if (f){ filtro = f.dataset.filtro; renderTopo(); LISTA.render(); return; }
  const o = ev.target.closest('[data-ordem]');
  if (o){
    const S = SECOES[secao], id = o.dataset.ordem, atual = ordemAtual(S);
    if (id === atual && S.ordens[id][2]) SENTIDO[`${secao}/${id}`] = -sentido(secao, id);   // já escolhida: inverte o sentido
    ORDEM[secao] = id; guardarOrdem(); renderTopo(); LISTA.render();
    animar($(`#ordem [data-ordem="${id}"] .seta-ordem`), 'anim-pula');
    return;
  }
  // caixinha de feita e estrela na lista: muda sem abrir o item
  const mk = ev.target.closest('[data-marcar]');
  if (mk){
    const id = mk.closest('.linha').dataset.id, x = listaDe(secao).find(i => i.id === id), k = mk.dataset.marcar;
    x[k] = !x[k];
    SECOES[secao].aoMudar?.(x, k);
    SALVAR.salvar(D); LISTA.atualizarLinha(x);
    animar($(`.linha[data-id="${id}"] [data-marcar="${k}"]`), 'anim-pula');
    if (selId === id) EDITOR.abrir(secao, x, true);
    return;
  }
  const l = ev.target.closest('.linha');
  if (l && secao !== 'publicar'){
    selId = l.dataset.id;
    // Painéis: clicar no painel abre ele no Admin (canais, telas, filtros e o Publicar do menu passam a ser dele)
    if (secao === 'paineis'){ const p = listaDe('paineis').find(x => x.id === selId); if (p && !p.arquivado){ MULTI.escolher(selId); LISTA.render(); renderPublicar(); } }
    $$('.linha').forEach(x => x.classList.toggle('on', x.dataset.id === selId));
    EDITOR.abrir(secao, listaDe(secao).find(x => x.id === selId));
    if (matchMedia('(max-width: 760px)').matches) $('#editor').scrollIntoView({ behavior: 'smooth' });   // no celular o editor fica embaixo da lista
    return;
  }
  if (ev.target.closest('#painel-atual')){ irPara('paineis'); return; }
  if (ev.target.closest('#novo') && verArq){ verArq = false; selId = null; renderTopo(); LISTA.render(); EDITOR.abrir(secao, null); return; }
  if (ev.target.closest('#novo')){
    if (secao === 'lembrancas') return novasLembrancas();
    if (secao === 'fundos') return novosFundos();
    if (secao === 'paineis'){ const p = MULTI.novoPainel(); MULTI.escolher(p.id); selId = p.id; SALVAR.salvar(D); renderTopo(); LISTA.render(); renderPublicar(); EDITOR.abrir(secao, p); $('#editor input')?.select(); return; }
    const S = SECOES[secao], x = { id: novoId(secao.slice(0, 2)), ...S.novo() };
    if (secao === 'canais') x.id = 'canal-' + Date.now().toString(36);
    else MULTI.aoCriar(x);   // com um painel novo aberto, o item já entra nele
    listaDe(secao).unshift(x); selId = x.id;
    SALVAR.salvar(D); LISTA.render(); EDITOR.abrir(secao, x);
    $('#editor input, #editor textarea')?.focus();
    return;
  }
  if (ev.target.closest('#ver-arquivados')){ verArq = !verArq; selId = null; renderTopo(); LISTA.render(); EDITOR.abrir(secao, null); return; }
  if (ev.target.closest('#publicar')){ publicar(); return; }
  // celular de teste numa janelinha do tamanho de um celular, para a TV continuar à vista ao lado
  // celular de verdade como controle: QR com o link (admin/js/conectar.js)
  if (ev.target.closest('#conectar-celular')){ CONECTAR.abrir(); return; }
  if (ev.target.closest('#abrir-controle')){
    const w = 420, h = Math.min(900, screen.availHeight - 40);
    window.open('controle.html', 'painelinfo-controle', `popup,width=${w},height=${h},left=${screen.availWidth - w - 24},top=20`)?.focus();
    return;
  }
  const cp = ev.target.closest('#copiar-ia');
  if (cp) copiarParaIA(cp);
});

// Lembranças: "Novo" escolhe fotos e vídeos (vários de uma vez); cada arquivo vira uma lembrança, copiado para app/lembrancas/
async function novasLembrancas(){
  if (!SALVAR.conectado()){ await publicar(); if (!SALVAR.conectado()) return; }
  const arqs = await MIDIA.escolher(true);
  if (!arqs.length) return;
  const novos = [];
  for (const arq of arqs){
    const x = { id: novoId('le'), ...SECOES.lembrancas.novo() };
    try { Object.assign(x, await MIDIA.gravar(arq, x.id)); } catch (e) { console.error(e); continue; }
    novos.push(x);
  }
  if (!novos.length) return;
  D.lembrancas.unshift(...novos); selId = novos[0].id;
  SALVAR.salvar(D); LISTA.render(); EDITOR.abrir('lembrancas', novos[0]);
}

// Wallpapers: "Novo" escolhe imagens (várias de uma vez); cada uma vira webp em app/fundos/ e entra ativa em todos os canais
async function novosFundos(){
  if (!SALVAR.conectado()){ await publicar(); if (!SALVAR.conectado()) return; }
  const arqs = await new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; i.onchange = () => ok([...i.files]); i.addEventListener('cancel', () => ok([])); i.click(); });
  const novos = [];
  for (const original of arqs){
    const x = { id: novoId('fu'), ...SECOES.fundos.novo(), nome: original.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, LIMITES.fundos.nome) };
    const arq = await MIDIA.paraWebp(original);
    const nome = `${x.id}${(arq.name.match(/\.[a-z0-9]+$/i)?.[0] || '.webp').toLowerCase()}`;
    try { await SALVAR.gravarArquivo('fundos', nome, arq); } catch (e) { console.error(e); continue; }
    x.arquivo = 'fundos/' + nome;
    await MIDIA.gravarMiniFundo(x.arquivo, arq);
    // imagem já escura (foto de noite, fundo escuro): tom escuro, só à noite, sem versão escura
    x.brilho = Math.round(await MIDIA.brilho(arq)); x.brilhoEscuro = Math.round(x.brilho * .45);   // a TV ajusta o vidro ao brilho do fundo
    if (x.brilho < MIDIA.BRILHO_ESCURO){ x.tom = 'escuro'; delete x.brilhoEscuro; novos.push(x); continue; }
    // claro: versão escura (à noite), gerada daqui
    const escuro = await MIDIA.versaoEscura(arq);
    if (escuro){ try { await SALVAR.gravarArquivo('fundos', `${x.id}-escuro.webp`, escuro); x.escuro = `fundos/${x.id}-escuro.webp`; x.escuroAuto = true; await MIDIA.gravarMiniFundo(x.escuro, escuro); } catch (e) { console.error(e); } }
    novos.push(x);
  }
  if (!novos.length) return;
  D.fundos.unshift(...novos); selId = novos[0].id;
  SALVAR.salvar(D); LISTA.render(); EDITOR.abrir('fundos', novos[0]);
}

/* ---------- início ---------- */
// #telas, #tarefas... no endereço abre direto naquela seção
// #aprovar=<código>: o QR que a TV mostra abre a página Publicar com o código para aprovar
if (/^#aprovar=\d{6}$/.test(location.hash)) PUBLICAR.aprovarDoLink(location.hash.slice(9));
// com o Admin já aberto nesta aba, o mesmo link só troca o # do endereço
addEventListener('hashchange', () => { if (/^#aprovar=\d{6}$/.test(location.hash)){ PUBLICAR.aprovarDoLink(location.hash.slice(9)); irPara('publicar'); } });
irPara(/^#aprovar=/.test(location.hash) ? 'publicar' : SECOES[location.hash.slice(1)] && ORDEM_SECOES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'canais');
renderPublicar();
SALVAR.reconectar().then(arq => { if (arq) aposConectar(arq); });
