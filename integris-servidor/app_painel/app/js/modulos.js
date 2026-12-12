/* Módulos (widgets): cada tipo tem nome, ícone, a versão no painel (mini) e a versão em tela cheia (cheio).
   Os programas (calendário, lembranças, compras e contas, conteúdos, tarefas, recados) leem o DB que vem do Admin
   e filtram pelo canal: no Início aparece tudo; nos outros canais, só o que foi marcado para aquele canal.
   Itens que se mexem em tela cheia levam data-foco e data-acao; a ação é tratada em acao(). */
'use strict';

const pessoa = id => PESSOAS[id] || PESSOAS.todos;
const ponto = id => `<i class="ponto" style="--cor:${pessoa(id).cor}"></i>`;
const emDias = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 0 ? `há ${-n} ${n === -1 ? 'dia' : 'dias'}` : `em ${n} dias`;
const vazio = icone => `<div class="mod-vazio">${ICONES[icone]}</div>`;

// canal: o Início é o canal geral e mostra tudo; os outros só o que tem o canal na lista "canais" do item
const doCanal = (lista, m) => {
  const c = m.area || 'inicio';
  // o Início mostra tudo, menos o que foi tirado dele no Admin (foraDoInicio, que só vale se o item estiver em algum outro canal)
  return (lista || []).filter(x => c === 'inicio' ? !(x.foraDoInicio && (x.canais || []).length) : (x.canais || []).includes(c));
};
const acharItem = (lista, id) => (lista || []).find(x => x.id === id);

// datas em ISO (AAAA-MM-DD) vindas do Admin
const hojeZero = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const deISO = iso => new Date(iso + 'T00:00');
const diasAte = (iso, anual) => {
  const h = hojeZero(); let d = deISO(iso);
  if (anual){ d.setFullYear(h.getFullYear()); if (d < h) d.setFullYear(h.getFullYear() + 1); }
  return Math.round((d - h) / 864e5);
};
// recorrência (Admin): nao, dias (a cada "cada" dias), semana (de 7 em 7 dias), mes (todo mês no dia da data) ou ano. Dá as próximas vezes a partir de hoje.
const isoDe = d => `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`;
function proximasVezes(iso, x, quantas = 1, ateDias = 400, desde = hojeZero()){
  if (!iso) return [];
  if (!x.repete || x.repete === 'nao') return [iso];
  const h = desde, limite = new Date(h); limite.setDate(limite.getDate() + ateDias);
  const dia0 = deISO(iso).getDate(), passo = Math.max(1, +x.cada || 1), out = [];
  let d = deISO(iso), i = 0;
  const avancar = () => {
    if (x.repete === 'mes'){ i++; const b = deISO(iso); d = new Date(b.getFullYear(), b.getMonth() + i, Math.min(dia0, new Date(b.getFullYear(), b.getMonth() + i + 1, 0).getDate())); }
    else if (x.repete === 'ano'){ i++; const b = deISO(iso); d = new Date(b.getFullYear() + i, b.getMonth(), Math.min(dia0, new Date(b.getFullYear() + i, b.getMonth() + 1, 0).getDate())); }
    else d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (x.repete === 'semana' ? 7 : passo));
  };
  for (let g = 0; d < h && g < 5000; g++) avancar();
  while (out.length < quantas && d <= limite){ out.push(isoDe(d)); avancar(); }
  return out;
}
const proximaVez = (iso, x) => proximasVezes(iso, x)[0] || iso;
// dia curto para listas: Hoje, Amanhã, dia da semana (até 6 dias) ou 12 dez
const diaCurto = n => { if (n === 0) return 'Hoje'; if (n === 1) return 'Amanhã'; const d = diaMais(n); return n < 7 ? DIAS_CURTOS[d.getDay()] : `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
const quandoDia = n => n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `${DIAS[diaMais(n).getDay()]}, ${diaMais(n).getDate()}`;
// módulo Próximos eventos: tarefas abertas com dia que já passou (as mais antigas primeiro), o quando de cada linha e a data completa
const atrasadasProx = m => tarefasDe(m).filter(x => x.dia && !x.feita && (x.titulo || '').trim() && diasAte(x.dia) < 0)
  .map(x => ({ id: x.id, titulo: x.titulo, dia: x.dia, hora: x.hora || '', quem: x.quem, fonte: 'tarefa', n: diasAte(x.dia) })).sort((a, b) => a.dia.localeCompare(b.dia));
const quandoProx = n => n < 0 ? 'Atrasada' : n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n < 7 ? DIAS[diaMais(n).getDay()] : `Em ${n} dias`;
const dataCompleta = iso => { const [a, mm, d] = iso.split('-'); return `${d}/${mm}/${a}`; };
const linhaProximo = e => `<div class="px${e.n < 0 ? ' atrasada' : ''}">${marcaEvento(e)}<em class="px-quando">${quandoProx(e.n)}</em><span class="px-data">${ICONES.calendario}${dataCompleta(e.dia)}</span>${e.hora ? `<span class="px-hora">${ICONES.relogio}${e.hora}</span>` : '<i class="px-linha"></i>'}<span class="px-tit">${esc(e.titulo)}</span></div>`;
const dataCurtaTV = iso =>{ const d = deISO(iso); return `${d.getDate()} de ${MESES[d.getMonth()]}`; };

// anel de progresso
function anel(feito, total, tam = 92, cor = 'var(--destaque)'){
  const r = tam / 2 - 7, c = 2 * Math.PI * r, p = total ? Math.min(1, feito / total) : 0;
  return `<svg class="anel" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="var(--superficie-2)" stroke-width="8"/><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${cor}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/></svg>`;
}

const marca = (n, icone, sub = '') => `<div class="mod-cab">${ICONES[icone]}<b>${esc(n)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;

/* ---------- tempo ---------- */
// tempo de uma hora do dia (demonstração): [hora, céu, temperatura, chance de chuva]
const CEU = { sol: 'Ensolarado', solNuvem: 'Sol entre nuvens', nuvem: 'Nublado', chuva: 'Chuva', noite: 'Céu limpo' };
function climaHora(h){
  const hh = ((h % 24) + 24) % 24, noite = hh < 6 || hh >= 19;
  const ceu = hh >= 20 && hh <= 23 ? 'chuva' : noite ? 'noite' : hh < 11 ? 'sol' : 'solNuvem';
  return [hh, ceu, Math.round(19 + 6 * Math.sin((hh - 9) / 24 * 2 * Math.PI)), ceu === 'chuva' ? 70 : noite ? 10 : 5];
}
// o "hoje" do tempo vai até as 6h de amanhã (de madrugada, até as 6h de hoje)
function horasDoDia(){
  const h0 = new Date().getHours(), fim = h0 < 6 ? 6 : 30, out = [];
  for (let h = h0 + 1; h <= fim; h++) out.push(climaHora(h));
  return out;
}

/* ---------- tarefas ---------- */
// tarefa pode ter dia (e hora) ou não. Em breve = as com dia: hoje, atrasadas e futuras; as sem dia ficam à parte.
const tarefasDe = m => doCanal(DB.tarefas, m).filter(x => (x.titulo || '').trim());   // sem título não aparece
const abertasPrimeiro = l => [...l.filter(x => !x.feita), ...l.filter(x => x.feita)];
const mesCurto = d => MESES[d.getMonth()].slice(0, 3);
function quandoTarefa(x){
  if (!x.dia) return { grupo: 'semdata', n: null, tag: '', cab: 'Sem data' };
  const n = diasAte(x.dia), d = deISO(x.dia), h = x.hora || '';
  if (n === 0) return { grupo: 'hoje', n, tag: h, cab: h ? `Hoje · ${h}` : 'Hoje' };
  if (n < 0){ const dt = n === -1 ? 'ontem' : `${d.getDate()} ${mesCurto(d)}`; return { grupo: 'atrasada', n, tag: dt, cab: `Atrasada · ${dt}` }; }
  const dt = n === 1 ? 'amanhã' : n < 7 ? DIAS_CURTOS[d.getDay()].toLowerCase() : `${d.getDate()} ${mesCurto(d)}`;
  return { grupo: 'futura', n, tag: h ? `${dt} ${h}` : dt, cab: n === 1 ? `Amanhã${h ? ' · ' + h : ''}` : `${DIAS[d.getDay()]}, ${d.getDate()}${h ? ' · ' + h : ''}` };
}
// grupos na ordem da TV; feitas: só as de hoje e as sem data continuam (riscadas, no fim do grupo)
function gruposTarefas(m, so = () => true){
  const t = tarefasDe(m).filter(so).map(x => ({ ...x, q: quandoTarefa(x) }));
  const porData = (a, b) => (a.dia + (a.hora || '99')).localeCompare(b.dia + (b.hora || '99'));
  const g = k => t.filter(x => x.q.grupo === k && (!x.feita || k === 'hoje' || k === 'semdata'));
  return {
    hoje: abertasPrimeiro(g('hoje').sort(porData)),
    atrasada: g('atrasada').sort(porData),
    futura: g('futura').sort(porData),
    semdata: abertasPrimeiro(g('semdata').sort((a, b) => a.titulo.localeCompare(b.titulo))),
  };
}
const bandeira = x => +x.prioridade >= 1 && +x.prioridade <= 3 ? `<i class="bandeira p${+x.prioridade}">${ICONES.bandeira}</i>` : '';
const linhaTarefa = (x, grande) => `<i class="caixa">${x.feita ? ICONES.check : ''}</i><span class="t-nome"><span>${esc(x.titulo)}</span>${bandeira(x)}</span>${x.q.tag ? `<em class="quando ${x.q.grupo}">${esc(x.q.tag)}</em>` : ''}${x.destaque ? `<i class="estrelinha">${ICONES.marcadorOk}</i>` : ''}${grande ? `<small>${esc(pessoa(x.quem).n)}</small>` : ''}${ponto(x.quem)}`;

// marcar uma tarefa como feita (na lista ou no carrossel) e atualizar os dois no painel
function marcarTarefa(alvo){
  const x = acharItem(DB.tarefas, alvo.dataset.id);
  x.feita = !x.feita;
  alvo.classList.toggle('feito', x.feita); alvo.classList.toggle('feita', x.feita);
  $('.caixa', alvo).innerHTML = x.feita ? ICONES.check : '';
  animar($('.caixa', alvo), 'anim-pula');
  redesenharModulos('tarefas'); redesenharModulos('carrossel');
}
/* tarefas em destaque (Marlon, 21/11/2026, a partir do cartão de saldo que ele mandou), em três camadas:
   - em cima, o painel (a cor escolhida no Admin ou a da pessoa, ou a imagem da tarefa) com um escurecido no alto para ler: a pessoa
     (ponto e nome sobre fundo escuro, sem avatar) e, no meio, a etiqueta de quando (atrasada em vermelho, falta pouco em amarelo);
   - sobre a borda do painel, as bolinhas de todas as tarefas em destaque, paradas no lugar: a cor de cada uma e a bandeira da
     prioridade; a da vez cresce, a anterior diminui;
   - embaixo, o cartão de vidro com o título (e a prioridade).
   Na troca, o painel sai e entra por cima e o cartão de baixo por baixo (girar em app.js troca .on nas três camadas).
   Em 1 de altura ou de largura fica só o painel, com o título dentro. */
const PRIO_NOME = { 1: 'Prioridade alta', 2: 'Prioridade média', 3: 'Prioridade baixa' };
// etiqueta de quando: hoje e amanhã pelo nome, até 3 dias "Em x dias" (falta pouco), atrasada, ou o dia
function quandoDestaque(x){
  const q = quandoTarefa(x);
  if (!x.dia) return { txt: x.feita ? 'Feita' : '', cls: '' };   // sem data: sem etiqueta (pedido do Marlon)
  if (x.feita) return { txt: q.cab, cls: '' };
  const n = diasAte(x.dia), h = x.hora ? ` · ${x.hora}` : '';
  if (n < 0) return { txt: q.cab, cls: ' atrasada' };
  if (n === 0) return { txt: `Hoje${h}`, cls: ' perto' };
  if (n === 1) return { txt: `Amanhã${h}`, cls: ' perto' };
  if (n <= 3) return { txt: `Em ${n} dias${h}`, cls: ' perto' };
  return { txt: q.cab, cls: '' };
}
// o que está entre parênteses no nome vira subtítulo menor no cartão em destaque (Marlon, 21/11/2026):
// "Limpar a geladeira (Sangue secou nas prateleiras)" → título "Limpar a geladeira", subtítulo "Sangue secou nas prateleiras"
function partesTitulo(t){
  const s = String(t || ''), sub = [...s.matchAll(/\(([^)]*)\)/g)].map(m => m[1].trim()).filter(Boolean).join(' · ');
  const tit = s.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return tit ? { tit, sub } : { tit: sub, sub: '' };
}
const tituloDestaque = (x, cls) => { const { tit, sub } = partesTitulo(x.titulo); return `<b class="${cls}">${esc(tit)}</b>${sub ? `<span class="${cls}-sub">${esc(sub)}</span>` : ''}`; };
const topoTarefa = x => {
  const p = pessoa(x.quem), q = quandoDestaque(x), prio = +x.prioridade;
  // borda interna semitransparente na cor da bandeira (prioridade 1 a 3)
  return `<div class="td-painel${x.imagem ? ' com-img' : ''}${PRIO_NOME[prio] ? ` prio${prio}` : ''}" style="${degradeTarefa(x, p.cor)}">${x.imagem ? `<img class="td-img" src="${esc(x.imagem)}" alt=""${focoImg(x)}>` : ''}<i class="td-brilho"></i><i class="td-sombra"></i>${PRIO_NOME[prio] ? '<i class="td-anel"></i>' : ''}
    <span class="td-quem"><i style="--cor:${p.cor}"></i>${esc(p.n)}</span>
    <div class="td-centro">${q.txt ? `<span class="td-pill${q.cls}">${x.feita ? `<i class="caixa">${ICONES.check}</i>` : ''}${esc(q.txt)}</span>` : ''}${tituloDestaque(x, 'td-tit-topo')}</div>
  </div>`;
};
// cartão de baixo: título e subtítulo (o que estava entre parênteses); a prioridade fica só na bandeira da bolinha e na borda
// ponto de interesse da imagem da tarefa (marcado no Admin): quando a imagem é cortada, essa parte fica à mostra
const focoImg = x => x.imagemFoco ? ` style="object-position:${+x.imagemFoco.x}% ${+x.imagemFoco.y}%"` : '';
const baixoTarefa = x => tituloDestaque(x, 'td-tit');
const bolhaTarefa = (x, on) => { const prio = +x.prioridade; return `<i class="${on ? 'on' : ''}" style="${degradeTarefa(x, pessoa(x.quem).cor)}">${PRIO_NOME[prio] ? `<span class="td-band p${prio}">${ICONES.bandeira}</span>` : ''}</i>`; };

/* ---------- lembranças ---------- */
// cada lembrança é uma foto ou um vídeo copiado pelo Admin para app/lembrancas/ (arquivo); sem arquivo, fundo neutro
const lembrancasDe = m => doCanal(DB.lembrancas, m);
const girarLista = (l, k = 0) => l.length ? [...l.slice(k % l.length), ...l.slice(0, k % l.length)] : l;
function midia(x, w = 800, h = 600, parado = false){
  if (!x.arquivo) return semFoto('l');
  // nunca corta: a lembrança aparece inteira; o espaço que sobra leva a própria foto borrada (vídeo: fundo escuro)
  return x.tipo === 'video'
    ? `<div class="img encaixe escuro"><video class="encaixada" src="${esc(x.arquivo)}"${parado ? '' : ' autoplay loop'} muted playsinline preload="metadata"></video></div>`
    : `<div class="img encaixe"><img class="borrado" src="${esc(x.arquivo)}" alt=""><img class="encaixada" src="${esc(x.arquivo)}" alt=""${posFoco(x)}></div>`;
}
// ponto de interesse da foto (marcado no Admin): quando a foto é cortada para encaixar, essa parte fica à mostra
const posFoco = x => x.foco ? ` style="object-position:${+x.foco.x}% ${+x.foco.y}%"` : '';
const legendaLembranca = x => x.legenda ? `<div class="legenda"><b>${esc(x.legenda)}</b></div>` : '';
// slides de lembranças no formato do módulo: em pé num módulo largo/quadrado vão 2 ou 3 lado a lado; deitada fica sozinha.
// Vídeo de lembrança fica parado (só um vídeo toca por página: tocarConteudos escolhe qual).
// o que entra no módulo pelo formato dele: alto = só em pé, largo = só deitadas, quadrado = só foto.
// Separação estrita (Marlon, 23/11/2026): sem nenhuma do formato, o módulo fica vazio (não mostra as do outro formato).
const lembrancasDoFormato = (f, m) => m.h > m.w ? f.filter(x => x.formato !== 'horizontal') : m.w > m.h ? f.filter(x => x.formato === 'horizontal') : f.filter(x => x.tipo !== 'video' && x.arquivo);
function slidesLembrancas(f, m, legenda){
  // módulo alto mostra as em pé, módulo largo as deitadas
  const alto = m.h > m.w, largo = m.w > m.h;
  // módulo quadrado (pedido do Marlon em 19/11/2026): só foto, uma por vez, preenchendo tudo (pode cortar; nada de fundo).
  // Vídeo não entra: cortado nos cantos não dá certo.
  if (!alto && !largo){
    const fotos = f.filter(x => x.tipo !== 'video' && x.arquivo);
    if (!fotos.length) return semFoto('l');
    return `<div class="fotos" data-slides>${fotos.map((x, i) => `<div class="slide cobre quadrada${i === 0 ? ' on' : ''}"><img class="img" src="${esc(x.arquivo)}" alt="" style="object-fit:cover${x.foco ? `;object-position:${+x.foco.x}% ${+x.foco.y}%` : ''}">${legenda ? legendaLembranca(x) : ''}</div>`).join('')}</div>`;
  }
  f = lembrancasDoFormato(f, m);
  if (!f.length) return semFoto('l');
  const cabe = alto || largo ? 1 : Math.max(1, Math.min(3, Math.round((m.w / m.h) / .62)));
  const emPe = x => x.formato !== 'horizontal';
  // começa pela que combina com o módulo (em pé para módulo alto, deitada para largo quando só cabe uma)
  const l = [...f].sort((a, b) => (cabe === 1 ? (emPe(b) === (m.h > m.w)) - (emPe(a) === (m.h > m.w)) : 0));
  const grupos = []; let g = [];
  for (const x of l){
    if (!emPe(x) || cabe === 1){ if (g.length){ grupos.push(g); g = []; } grupos.push([x]); continue; }
    g.push(x); if (g.length === cabe){ grupos.push(g); g = []; }
  }
  if (g.length) grupos.push(g);
  return `<div class="fotos" data-slides>${grupos.map((gr, i) => gr.length > 1
    ? `<div class="slide mosaico-l${i === 0 ? ' on' : ''}">${gr.map(x => `<div class="mos-cel">${midia(x, 400, 800, true)}</div>`).join('')}</div>`
    : `<div class="slide${i === 0 ? ' on' : ''}${(alto && emPe(gr[0])) || (largo && !emPe(gr[0])) ? ' cobre' : ''}">${midia(gr[0], 800, 600, true)}${legenda ? legendaLembranca(gr[0]) : ''}</div>`).join('')}</div>`;
}
// lembrança em tela cheia de verdade, no fundo preto (foto inteira; vídeo tocando com som). Voltar/Esc ou OK fecham (Marlon, 23/11/2026)
function ampliarLembranca(x){
  if (!x?.arquivo) return;
  const c = el(`<div class="camada lb-tela"><div class="lb-tela-midia" data-foco title="Voltar: fechar">${x.tipo === 'video'
    ? `<video src="${esc(x.arquivo)}" autoplay loop playsinline></video>` : `<img src="${esc(x.arquivo)}" alt="">`}</div></div>`);
  const anterior = FOCO.atual(), emTela = () => document.fullscreenElement || document.webkitFullscreenElement;
  const aoSair = () => { if (!emTela() && document.body.contains(c)) c._fechar(); };
  c._fechar = () => {
    document.removeEventListener('fullscreenchange', aoSair); document.removeEventListener('webkitfullscreenchange', aoSair);
    if (emTela() === c) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    $('video', c)?.pause(); c.classList.add('saindo'); setTimeout(() => c.remove(), 250);
    if (anterior && document.body.contains(anterior)) FOCO.focar(anterior, false);
  };
  c.addEventListener('click', () => c._fechar());
  $('#palco').append(c);
  const v = $('video', c); if (v) tocarComSom(v);
  const p = (c.requestFullscreen || c.webkitRequestFullscreen)?.call(c);
  if (p?.then) p.then(() => { document.addEventListener('fullscreenchange', aoSair); document.addEventListener('webkitfullscreenchange', aoSair); }).catch(() => {});
  // depois do foco que a tela cheia devolve ao item escolhido
  setTimeout(() => FOCO.focar($('.lb-tela-midia', c), false), 0);
}
function cheioLembrancas(f){
  if (!f.length) return vazio('foto');
  // setas dos lados (anterior/próxima) e a mídia grande selecionável: OK abre em tela cheia no fundo preto (Marlon, 23/11/2026)
  const seta = (lado, passo, t) => f.length > 1 ? `<button type="button" class="lb-seta ${lado}" data-foco data-acao="passo" data-passo="${passo}" title="${t}">${ICONES.anterior}</button>` : '';
  return `<div class="cheio-fotos">
    <div class="lb-palco">
      <div class="palco-foto" id="palco-foto" data-foco data-acao="ampliar" title="OK: tela cheia">${midia(f[0], 1600, 900)}${legendaLembranca(f[0])}</div>
      ${seta('esq', -1, 'Anterior')}${seta('dir', 1, 'Próxima')}
    </div>
    <div class="miniaturas">${f.map((x, i) => `<button type="button" class="mini-foto${i === 0 ? ' on' : ''}" data-foco data-acao="foto" data-id="${x.id}">${midia(x, 320, 240, true)}${x.tipo === 'video' ? `<i class="play">${ICONES.play}</i>` : ''}</button>`).join('')}</div>
  </div>`;
}

/* ---------- compras e contas ---------- */
// o que tem data (vence ou próxima compra) só aparece a partir de 5 dias antes; o que não tem data aparece sempre
const ANTECEDENCIA = 5;
const produtosDe = m => doCanal(DB.produtos, m).filter(x => (x.nome || '').trim() && (!x.vence || diasAte(x.vence) <= ANTECEDENCIA));
const linhaProduto = x => {
  const n = x.vence ? diasAte(x.vence) : null, info = [x.valor, n !== null && !x.feito ? emDias(n) : ''].filter(Boolean).join(' · ');
  return `<i class="caixa">${x.feito ? ICONES.check : ''}</i><span>${esc(x.nome)}</span>${info ? `<em class="conta${!x.feito && n !== null && n <= 1 ? ' urgente' : ''}">${esc(info)}</em>` : ''}`;
};

/* ---------- conteúdos ---------- */
/* continuar de onde parou (pedido do Marlon em 21/11/2026): cada vídeo de conteúdo (com data-id) guarda a posição nesta TV;
   ao carregar de novo — no player em tela cheia, no módulo ou no descanso — volta dali. Perto do começo (< 3 s) ou do fim
   (últimos 5 s) não guarda; ao acabar, apaga (a próxima vez começa do início). Eventos de mídia não sobem: escuta na captura. */
const POSICOES = pref.ler('posicoes', {});
let posGravadaEm = 0;
function guardarPosicao(v, agora){
  const id = v.dataset.id;
  if (!id || !v.duration || !isFinite(v.duration)) return;
  const t = v.currentTime;
  if (t < 3 || t > v.duration - 5) delete POSICOES[id]; else POSICOES[id] = Math.floor(t);
  if (agora || Date.now() - posGravadaEm > 3000){ posGravadaEm = Date.now(); pref.gravar('posicoes', POSICOES); }
}
const videoDeConteudo = e => e.target?.tagName === 'VIDEO' && e.target.dataset.id;
document.addEventListener('loadedmetadata', e => { if (!videoDeConteudo(e)) return; const v = e.target, t = POSICOES[v.dataset.id]; if (t && t < v.duration - 5 && v.currentTime < 1) v.currentTime = t; }, true);
document.addEventListener('timeupdate', e => { if (videoDeConteudo(e)) guardarPosicao(e.target); }, true);
document.addEventListener('pause', e => { if (videoDeConteudo(e)) guardarPosicao(e.target, true); }, true);
document.addEventListener('ended', e => { if (videoDeConteudo(e)){ delete POSICOES[e.target.dataset.id]; pref.gravar('posicoes', POSICOES); } }, true);
const VISTOS = new Set(pref.ler('vistos', []));
function marcarVisto(id){ if (!id || VISTOS.has(id)) return; VISTOS.add(id); pref.gravar('vistos', [...VISTOS]); }
// quantas vezes cada conteúdo já passou na TV (conta cada vez que o vídeo começa a tocar no painel ou na tela cheia)
const EXIBIDOS = pref.ler('exibidos', {});
function contarExibicao(id){ if (!id) return; EXIBIDOS[id] = (EXIBIDOS[id] || 0) + 1; pref.gravar('exibidos', EXIBIDOS); }
document.addEventListener('play', ev => { const v = ev.target; if (v.closest?.('[data-slides-lento], .cheio-conteudos')) contarExibicao(v.dataset.id); }, true);
/* Tela cheia do vídeo (Marlon, 23/11/2026: "cliquei e não funciona em tela cheia"). Um lugar só para pedir (antes o clique no
   vídeo pedia duas vezes: pelo data-acao do .ct-video e por um ouvinte de clique; a segunda falhava). Primeiro a tela cheia do
   navegador; ele só deixa com clique ou tecla de verdade — a tecla que chega do controle pelo celular é simulada e é recusada —,
   então, recusada (ou sem gesto), o vídeo vai para uma camada que cobre o palco inteiro no fundo preto. Voltar, Esc ou clique
   saem e o vídeo volta para o lugar, tocando de onde estava. */
function telaCheiaVideo(v){
  if (!v || document.fullscreenElement || document.webkitFullscreenElement || v.closest('.video-cheio')) return;
  if (v.paused) tocarComSom(v);
  const f = v.requestFullscreen || v.webkitRequestFullscreen;
  const comGesto = navigator.userActivation ? navigator.userActivation.isActive : true;
  if (!f || !comGesto) return videoNaCamada(v);
  const p = f.call(v);
  if (p?.catch) p.catch(() => videoNaCamada(v));
}
function videoNaCamada(v){
  if (v.closest('.video-cheio')) return;
  const volta = v.parentElement, prox = v.nextSibling, anterior = FOCO.atual();
  const c = el(`<div class="camada video-cheio"><div class="vc-midia" data-foco title="Voltar: sair da tela cheia"></div></div>`);
  $('.vc-midia', c).appendChild(v);   // mover não pausa: o vídeo continua tocando
  c._fechar = () => {
    if (volta.isConnected) volta.insertBefore(v, prox && prox.parentNode === volta ? prox : null);
    c.classList.add('saindo'); setTimeout(() => c.remove(), 250);
    if (anterior && document.body.contains(anterior)) FOCO.focar(anterior, false);
  };
  c.addEventListener('click', () => c._fechar());
  $('#palco').append(c);
  setTimeout(() => FOCO.focar($('.vc-midia', c), false), 0);
}
// os que passaram menos vezes vêm primeiro (pedido do Marlon em 19/11/2026): saiu e voltou, entra outro;
// empate: o que ainda não foi visto até o fim antes; depois, a ordem do Admin
const naoVistosPrimeiro = l => l.map((x, i) => [x, i]).sort(([a, i], [b, j]) => (EXIBIDOS[a.id] || 0) - (EXIBIDOS[b.id] || 0) || VISTOS.has(a.id) - VISTOS.has(b.id) || i - j).map(([x]) => x);
const conteudosDe = m => naoVistosPrimeiro(doCanal(DB.conteudos, m));
// o que entra no módulo pelo formato dele (Marlon, 23/11/2026): mais alto que largo = só vídeo em pé; o resto (largo, e o 2 × 2
// antigo, que não existe mais no catálogo) = só o deitado e artigos
const conteudosDoModulo = m => conteudosDe(m).filter(x => m.h > m.w ? x.tipo === 'video' && x.formato === 'vertical' : !(x.tipo === 'video' && x.formato === 'vertical'));
// imagem do item: a que a IA baixou (capa ou imagem, caminho a partir de app/) ou a de demonstração
// sem foto de verdade, nada de imagem inventada: fundo neutro com o ícone do programa (c = conteúdo, r = receita)
const SEM_FOTO = { c: 'video', r: 'prato', l: 'foto' };
const semFoto = p => `<div class="img sem-foto">${ICONES[SEM_FOTO[p] || 'imagem']}</div>`;
const capa = (x, p, w, h) => x.capa || x.imagem ? `<img class="img" src="${esc(x.capa || x.imagem)}" alt="" style="object-fit:cover">` : semFoto(p);
const junto = (...l) => l.filter(Boolean).map(esc).join(' · ');
// vídeo em pé (TikTok, Reels) ou deitado (YouTube): o em pé leva título, resumo e comentários ao lado; o deitado, embaixo
const formatoDe = x => x.formato === 'vertical' ? 'vertical' : 'horizontal';
// comentários do post: com rótulo "Comentários", um por vez, passando sozinhos (data-giro)
const blocoComentarios = (x, cls) => (x.comentarios || []).length ? `<div class="${cls}">
  <div class="coment-giro" data-giro>${x.comentarios.map((c, k) => `<div class="giro-item${k === 0 ? ' on' : ''}"><div class="coment"><i class="coment-ic">${ICONES.comentario}</i><p><span>${esc(c)}</span></p></div></div>`).join('')}</div></div>` : '';
// barra e tempo do vídeo da tela cheia (o vídeo já começa tocando)
function progressoVideo(v){
  const ct = v.closest('.ct'); if (!ct) return;
  const b = $('#vid-barra', ct), t = $('#vid-tempo', ct), bt = $('[data-acao="tocar"]', ct);
  if (b) b.style.width = (v.currentTime / (v.duration || 1) * 100) + '%';
  if (t) t.textContent = `${duracao(v.currentTime)} / ${duracao(v.duration || 0)}`;
  if (bt) bt.innerHTML = v.paused ? ICONES.play : ICONES.pausa;
  if (v.duration && v.currentTime / v.duration > .9) marcarVisto(v.dataset.id);
}
// janelinha para ler um texto inteiro (descrição): por cima da tela cheia; Voltar ou o botão fecham
function abrirLeitura(titulo, sub, texto){
  const c = el(`<div class="camada leitura"><div class="leitura-caixa vidro">
    <div class="leitura-cab"><div><b>${esc(titulo || '')}</b>${sub ? `<small>${sub}</small>` : ''}</div>
      <button type="button" class="btn-redondo" data-foco data-fechar title="Fechar">${ICONES.fechar}</button></div>
    <div class="leitura-texto"><p>${esc(texto || '')}</p></div></div></div>`);
  c._fechar = () => { c.classList.add('saindo'); setTimeout(() => c.remove(), 250); FOCO.primeiro(); };
  c.addEventListener('click', ev => { if (ev.target.closest('[data-fechar]') || ev.target === c) c._fechar(); });
  $('#palco').append(c);
  requestAnimationFrame(() => {
    c.classList.add('on');
    const t = $('.leitura-texto', c);
    if (t.scrollHeight > t.clientHeight + 2){ t.classList.add('rolavel'); t.dataset.foco = ''; t.dataset.rolar = ''; FOCO.focar(t, false); }
    else FOCO.focar($('[data-fechar]', c), false);
  });
}
// barra do tempo: clique com o mouse pula para o ponto; OK do controle (clique sem posição) só alterna tocar/pausar
function pularVideo(ev, barra){
  const v = $('video', barra.closest('.ct')); if (!v || !v.duration) return;
  if (!ev.detail){ barra.classList.toggle('editando'); return; }   // OK do controle: entra/sai do modo de avançar e voltar
  const r = barra.getBoundingClientRect();
  v.currentTime = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * v.duration;
  progressoVideo(v);
}
// ← → na barra do tempo: 10 s para trás ou para frente
function pularSegundos(barra, s){ const v = $('video', barra.closest('.ct')); if (!v || !v.duration) return; v.currentTime = Math.max(0, Math.min(v.duration - .5, v.currentTime + s)); progressoVideo(v); }
// fim do vídeo na tela cheia: o próximo da lista
function proximoDaLista(v){ const c = v.closest('.cheio-conteudos'), on = c && $('.cont-item.on', c); const prox = on?.nextElementSibling || (c && $('.cont-item', c)); if (prox && prox !== on) prox.click(); }
// tela cheia tenta tocar com som; se o navegador não deixar, toca mudo
function tocarComSom(v){ $$('#grade video').forEach(x => x.pause()); if (typeof LOUVOR !== 'undefined' && LOUVOR.tocando()) LOUVOR.alternar(); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }
// vídeo em pé na tela cheia: até 2 outros vídeos em pé do canal no espaço embaixo da descrição (Marlon, 23/11/2026)
const ehVertical = x => x?.tipo === 'video' && formatoDe(x) === 'vertical';
const outrosVerticais = (cs, x) => ehVertical(x) ? cs.filter(y => y.id !== x.id && ehVertical(y)).slice(0, 2) : [];
const blocoOutros = l => l.length ? `<div class="ct-outros"><h4>Outros vídeos verticais</h4><div class="ct-outros-l">${l.map(y => `<button type="button" class="ct-outro" data-foco data-acao="outro" data-id="${y.id}">
    <span class="ct-outro-capa">${capa(y, 'c')}<i class="play">${ICONES.play}</i></span><b>${esc(y.titulo)}</b></button>`).join('')}</div></div>` : '';
function telaConteudo(x, outros = []){
  const quando = dataCurtaTV(x.enviado);
  if (x.tipo === 'video') return `<div class="ct ct-${formatoDe(x)}">
    <div class="ct-video"${x.arquivo ? ' data-foco data-acao="telacheia" title="OK: tela cheia"' : ''}>${x.arquivo ? `<video class="img" id="vid" data-id="${x.id}" src="${esc(x.arquivo)}"${x.capa ? ` poster="${esc(x.capa)}"` : ''} preload="auto" playsinline oncanplay="if(!this._ja){this._ja=1;tocarComSom(this)}" ontimeupdate="progressoVideo(this)" onplay="progressoVideo(this)" onpause="progressoVideo(this)" onended="proximoDaLista(this)"></video>` : capa(x, 'c')}</div>
    <div class="ct-info">
      <div class="controles"><button type="button" class="btn-redondo" data-foco data-acao="tocar">${ICONES.play}</button><div class="barra" data-foco data-seek onclick="pularVideo(event, this)" title="OK e depois ← → para avançar ou voltar"><i id="vid-barra"></i></div><span id="vid-tempo">0:00 / ${duracao(x.dur)}</span>${x.arquivo ? `<button type="button" class="btn-redondo btn-tela" data-foco data-acao="telacheia" title="Tela cheia">${ICONES.telaCheia}</button>` : ''}</div>
      <div class="ct-texto" data-foco data-acao="descricao"><div class="titulo-video"><b>${esc(x.titulo)}</b><small>${junto(x.origem, quando)}</small></div>${x.resumo ? `<p class="ct-resumo">${esc(x.resumo)}</p>` : ''}</div>
      ${blocoComentarios(x, 'ct-coment" data-foco data-acao="comentario')}
      ${formatoDe(x) === 'vertical' ? blocoOutros(outros) : ''}
    </div></div>`;
  return `<div class="tela-artigo"><div class="artigo-capa">${capa(x, 'c', 1200, 400)}</div>
    <small>${junto(x.origem, x.min && `${x.min} min de leitura`, quando)}</small><b>${esc(x.titulo)}</b><p>${esc(x.resumo || '')}</p></div>`;
}

/* ---------- receitas ---------- */
const infoReceita = x => [x.tempo && `${x.tempo} min`, x.porcoes && `${x.porcoes} porções`].filter(Boolean).join(' · ');
const linhas = t => String(t || '').split('\n').map(s => s.trim()).filter(Boolean);
function telaReceita(x){
  const ing = linhas(x.ingredientes), passos = linhas(x.preparo);
  return `<div class="rec-capa">${capa(x, 'r', 1000, 420)}<div class="sombra"></div><div class="legenda"><b>${esc(x.titulo)}</b></div></div>
    ${x.tempo || x.porcoes ? `<div class="rec-info">${x.tempo ? `<span>${ICONES.relogio}${x.tempo} min</span>` : ''}${x.porcoes ? `<span>${ICONES.familia}${x.porcoes} ${+x.porcoes === 1 ? 'porção' : 'porções'}</span>` : ''}</div>` : ''}
    <div class="rec-corpo">
      <div class="rolavel" data-foco data-rolar><h3>Ingredientes</h3>${ing.length ? `<ul>${ing.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '<p class="rec-vazio">–</p>'}</div>
      <div class="rolavel" data-foco data-rolar><h3>Modo de preparo</h3>${passos.length ? `<ol>${passos.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="rec-vazio">–</p>'}</div>
    </div>`;
}

/* ---------- agenda ---------- */
// datas especiais (o módulo Datas e o descanso de tela) = eventos anuais do calendário
const datasDe = m => doCanal(DB.agenda, m).filter(e => e.repete === 'ano').map(e => ({ ...e, tipo: e.tipo || '', n: diasAte(e.dia, true) }));
// o calendário mostra só eventos (tarefas não entram; pedido do Marlon em 19/11/2026); evento sem hora vai depois dos horários do dia
// evento com recorrência entra em cada vez dos próximos 60 dias; o anual (aniversários), na próxima vez do ano
// TUDO que tem data entra no calendário, mesmo sem ser cadastrado nele (regra do Marlon): eventos, tarefas abertas com dia,
// compras e contas com vencimento (e a recorrência delas) e lembranças com dia
function entradasCalendario(m){
  return [
    ...doCanal(DB.agenda, m).filter(e => (e.titulo || '').trim()).map(e => ({ ...e, fonte: 'evento' })),
    ...tarefasDe(m).filter(x => x.dia && !x.feita).map(x => ({ id: x.id, titulo: x.titulo, dia: x.dia, hora: x.hora || '', quem: x.quem, fonte: 'tarefa' })),
    ...doCanal(DB.produtos, m).filter(x => (x.nome || '').trim() && x.vence && !x.feito).map(x => ({ id: x.id, titulo: `${x.tipo === 'conta' ? 'Pagar' : 'Comprar'} ${x.nome}`, valor: x.valor || '', dia: x.vence, hora: '', quem: x.quem || 'todos', repete: x.repete, cada: x.cada, fonte: 'conta' })),
    ...lembrancasDe(m).filter(x => x.dia).map(x => ({ id: x.id, titulo: x.legenda || 'Lembrança', dia: x.dia, hora: '', quem: 'todos', repete: x.repete, fonte: 'lembranca', lembranca: x })),
    ...feriados(),   // feriados do Rio (feriados.js), calculados para cada ano
  ];
}
const vezesEntre = (e, desde, quantas, dias) => e.repete && e.repete !== 'nao' ? proximasVezes(e.dia, e, quantas, dias, desde) : [e.dia];
const porHora = (a, b) => a.n - b.n || (a.hora || '99').localeCompare(b.hora || '99');
const eventosDe = m => entradasCalendario(m)
  .flatMap(e => vezesEntre(e, hojeZero(), e.repete === 'ano' ? 1 : 12, e.repete === 'ano' ? 370 : 60).map(d => ({ ...e, origem: e.dia, dia: d })))
  .map(e => ({ ...e, n: diasAte(e.dia) })).filter(e => e.n >= 0).sort(porHora);
// marcador: ponto da pessoa (evento); caixinha (tarefa); carrinho ou conta (compras e contas); miniatura (lembrança)
// painel: só o que acontece nos próximos 30 dias (longe não aparece; sem nada, o módulo some)
const LIMITE_PAINEL = 30;
const eventosPerto = m => eventosDe(m).filter(e => e.n <= LIMITE_PAINEL);
// cor de cada coisa do calendário: conta em amarelo, feriado no coral suave, o resto na cor da pessoa
const corEv = e => e.fonte === 'conta' ? 'var(--alerta)' : e.fonte === 'feriado' ? 'var(--feriado)' : pessoa(e.quem).cor;
const marcaEvento = e =>
  e.fonte === 'tarefa' ? `<i class="caixa caixa-ev${e.feita ? ' ok' : ''}" style="--cor:${pessoa(e.quem).cor}">${e.feita ? ICONES.check : ''}</i>`
  : e.fonte === 'conta' ? `<i class="ev-ic">${ICONES.carrinho}</i>`
  : e.fonte === 'lembranca' ? `<i class="ev-foto">${e.lembranca.tipo === 'foto' && e.lembranca.arquivo ? `<img src="${esc(e.lembranca.arquivo)}" alt="">` : ICONES.foto}</i>`
  : iconeEvento(e) ? `<i class="ev-ic ev-cor" style="--cor:${corEv(e)}">${iconeEvento(e)}</i>` : ponto(e.quem);

// programa Tempo inteiro (qualquer módulo do tempo abre este): agora, as próximas horas (até as 6h) e os próximos dias
function cheioTempo(){
  const k = DADOS.clima, h0 = new Date().getHours(), t = horasDoDia().map(h => h[2]);
  // próximas horas: só uma linha (13 = as 2 que passaram e as 11 seguintes), pedido do Marlon; o máx/mín até as 6h continua
  const hs = [climaHora(h0 - 2), climaHora(h0 - 1)].map(h => [...h, true]).concat(horasDoDia()).slice(0, 13);
  const chuva = c => c === 'chuva' ? 80 : c === 'nuvem' ? 30 : 10;
  return `<div class="cheio-tempo completo">
    <div class="tc-topo">
      <div class="agora">${CLIMA[k.ceu]}<div><b>${k.agora}°</b><span>${esc(k.descricao)}${DB.tempo?.[0]?.cidade ? ` · ${esc(DB.tempo[0].cidade)}` : ''}</span><span>${ICONES.gota} ${k.umidade}% · ${ICONES.vento} ${k.vento} km/h</span></div></div>
      <div class="tc-hoje"><small>De agora até as 6h da manhã</small><div class="tc-mm"><span><i>Máxima</i><b>${Math.max(...t)}°</b></span><span class="min"><i>Mínima</i><b>${Math.min(...t)}°</b></span></div></div>
    </div>
    <h3>Próximas horas</h3>
    <div class="horas-grade">${hs.map(h => `<div class="hora-c${h[4] ? ' passou' : ''}"><small>${doisDig(h[0])}h</small>${CLIMA[h[1]]}<b>${h[2]}°</b><em>${ICONES.gota}${h[3]}%</em></div>`).join('')}</div>
    <h3>Próximos dias</h3>
    <div class="dias-grade">${DADOS.clima.dias.slice(1).map((d, i) => { const dt = diaMais(i + 1); return `<div class="dia-c">
      <small>${i === 0 ? 'Amanhã' : DIAS[dt.getDay()]}, ${dt.getDate()}</small>${CLIMA[d[0]]}<span>${CEU[d[0]]}</span><div><b>${d[1]}°</b><em>${d[2]}°</em></div><i>${ICONES.gota}${chuva(d[0])}%</i></div>`; }).join('')}</div>
  </div>`;
}

/* ---------- calendário em tela cheia: a data em destaque (mês, dia grande, dia da semana e título) e a lista ao lado ---------- */
const chaveEv = e => `${e.id}|${e.dia}`;
const anosDe = e => e.repete === 'ano' && e.origem && /anivers/i.test(e.titulo) ? deISO(e.dia).getFullYear() - deISO(e.origem).getFullYear() : 0;
const quandoLongo = n => n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n === -1 ? 'Ontem' : n < 0 ? `Há ${-n} dias` : `Em ${n} dias`;
function cartaoData(e){
  const d = deISO(e.dia), anos = anosDe(e);
  return `<div class="cc-folha">${iconeEvento(e) ? `<i class="cc-ic" style="--cor:${corEv(e)}">${iconeEvento(e)}</i>` : ''}<span class="cc-mes">${MESES[d.getMonth()]}</span><b class="cc-dia">${d.getDate()}</b><span class="cc-sem">${DIAS[d.getDay()]}</span></div>
    <div class="cc-info"><h2>${esc(e.titulo)}</h2><small>${[quandoLongo(e.n), e.esfera, e.feita && 'Feita', e.hora, e.valor, anos > 0 && `${anos} ${anos === 1 ? 'ano' : 'anos'}`, e.quem && e.quem !== 'todos' && pessoa(e.quem).n].filter(Boolean).map(esc).join(' · ')}</small></div>${e.fonte === 'lembranca' ? `<div class="cc-foto">${midia(e.lembranca, 600, 400, true)}</div>` : ''}`;
}
// dia sem nada (escolhido no calendário completo): só a data no destaque (Marlon, 23/11/2026)
const cartaoDia = iso => { const d = deISO(iso); return `<div class="cc-folha"><span class="cc-mes">${MESES[d.getMonth()]}</span><b class="cc-dia">${d.getDate()}</b><span class="cc-sem">${DIAS[d.getDay()]}</span></div>
    <div class="cc-info"><small>${esc(quandoLongo(diasAte(iso)))}</small></div>`; };
// título do dia na lista: Hoje, Amanhã, "Sexta, 21" na semana; mais longe, com o mês ("Sexta, 9 de janeiro")
const diaLista = n => { const d = diaMais(n), t = `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()} · ${DIAS[d.getDay()]}`; return n === 0 ? `Hoje · ${t}` : n === 1 ? `Amanhã · ${t}` : n === -1 ? `Ontem · ${t}` : t; };

/* registro: o calendário em tela cheia também mostra o que já passou, acima de hoje (pedido do Marlon em 19/11/2026).
   Do que está no app: as vezes dos últimos 400 dias (eventos, tarefas atrasadas, contas, lembranças); do Admin:
   DB.historico (tarefas feitas, também arquivadas; eventos arquivados; compras e contas pagas). */
const PASSADO_DIAS = 400;
function passadosDe(m){
  const ini = hojeZero(); ini.setDate(ini.getDate() - PASSADO_DIAS);
  const hoje = isoDe(hojeZero());
  // feriado que passou não entra no registro (só aparece na semana e no mês)
  const jaPassou = entradasCalendario(m).filter(e => e.fonte !== 'feriado').flatMap(e => (e.repete && e.repete !== 'nao' ? proximasVezes(e.dia, e, 500, PASSADO_DIAS, ini) : [e.dia])
    .filter(d => d && d < hoje).map(d => ({ ...e, origem: e.dia, dia: d })));
  return [...jaPassou, ...doCanal(DB.historico || [], m).filter(e => (e.titulo || '').trim())].map(e => ({ ...e, n: diasAte(e.dia) }));
}
const eventosTodos = m => [...eventosDe(m), ...passadosDe(m)].sort(porHora);

const linhaEvento = (e, d0) => `<button type="button" class="evento grande${chaveEv(e) === chaveEv(d0) ? ' on' : ''}${e.n < 0 && !(e.fonte === 'tarefa' && !e.feita) ? ' passou' : ''}${e.n < 0 && e.fonte === 'tarefa' && !e.feita ? ' atrasada' : ''}${e.feita || e.pago ? ' feito' : ''}" data-foco data-acao="ver" data-ev="${esc(chaveEv(e))}" data-dia="${e.dia}">${marcaEvento(e)}${e.hora ? `<b>${e.hora}</b>` : ''}<span>${esc(e.titulo)}</span>${e.quem && e.quem !== 'todos' ? `<small>${esc(pessoa(e.quem).n)}</small>` : ''}</button>`;

function cheioCalendario(m, primeiro){
  const ev = eventosTodos(m);
  if (!ev.length) return vazio('calendario');
  const d0 = primeiro || ev.find(e => e.n >= 0) || ev[ev.length - 1], dias = [...new Set(ev.map(e => e.n))];
  // abre em hoje (ou no próximo dia com alguma coisa): o que passou fica para cima
  setTimeout(() => irParaDia($('.cheio-cal'), isoDe(hojeZero()), false), 0);
  return `<div class="cheio-cal"><div class="cal-esq">
      <button type="button" class="cal-relogio" data-foco data-acao="completo" title="Ver calendário completo"><b data-hora>${horaAgora()}</b><span data-data>${dataLonga()}</span><em>${ICONES.calendario}Ver calendário completo</em></button>
      <div class="cal-destaque" id="cal-destaque">${cartaoData(d0)}</div>
      <div class="cal-completo" hidden></div></div>
    <div class="cal-lista">${dias.map(n => { const iso = isoDe(diaMais(n)); return `<h3 class="${n < 0 ? 'passou' : ''}${classesDia(iso)}" data-dia="${iso}">${diaLista(n)}${ehFeriado(iso) ? `<em class="h-feriado">${ICONES.feriado}Feriado</em>` : ''}</h3>${ev.filter(e => e.n === n).map(e => linhaEvento(e, d0)).join('')}`; }).join('')}</div></div>`;
}
// leva a lista até o dia iso (ou o primeiro dia depois dele que tenha alguma coisa)
function irParaDia(cal, iso, suave = true){
  if (!cal) return;
  const lista = $('.cal-lista', cal), hs = $$('h3[data-dia]', lista);
  const h = hs.find(x => x.dataset.dia >= iso) || hs[hs.length - 1];
  if (!h) return;
  lista.scrollTo({ top: h.offsetTop - hs[0].offsetTop, behavior: suave ? 'smooth' : 'auto' });
  $$('.evento', lista).forEach(b => b.classList.toggle('do-dia', suave && b.dataset.dia === h.dataset.dia));
}

/* calendário completo (no lugar do destaque, à esquerda): o mês com pontinhos embaixo dos números, um por coisa naquele dia
   (até 4, na cor da pessoa). Setas trocam o mês; escolher um dia leva a lista até ele. */
function calCompleto(m, ym, sel){
  const [a, mm] = ym.split('-').map(Number), mes = mm - 1, hoje = isoDe(hojeZero());
  const comeca = new Date(a, mes, 1).getDay(), dias = new Date(a, mes + 1, 0).getDate(), por = {};
  eventosTodos(m).forEach(e => { if (e.dia.slice(0, 7) === ym) (por[e.dia] = por[e.dia] || []).push(e); });
  const cel = Array.from({ length: comeca }, () => '<i class="ccp-d fora"></i>');
  for (let d = 1; d <= dias; d++){
    const iso = `${ym}-${doisDig(d)}`, l = por[iso] || [];
    cel.push(`<button type="button" class="ccp-d${iso === hoje ? ' hoje' : ''}${iso === sel ? ' on' : ''}${classesDia(iso)}" data-foco data-acao="dia" data-dia="${iso}"><b>${d}</b><span class="ccp-pts">${l.slice(0, 4).map(e => `<i style="--cor:${corEv(e)}"></i>`).join('')}</span></button>`);
  }
  return `<div class="ccp-cab"><button type="button" class="ccp-seta" data-foco data-acao="mes" data-passo="-1" title="Mês anterior">${ICONES.anterior}</button>
      <b>${MESES[mes][0].toUpperCase() + MESES[mes].slice(1)} <small>${a}</small></b>
      <button type="button" class="ccp-seta dir" data-foco data-acao="mes" data-passo="1" title="Próximo mês">${ICONES.anterior}</button></div>
    <div class="ccp-sem">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, i) => `<span${i === 0 || i === 6 ? ' class="fds"' : ''}>${x}</span>`).join('')}</div>
    <div class="ccp-grade">${cel.join('')}</div>`;
}
function alternarCompleto(cont, m){
  const cal = $('.cheio-cal', cont), comp = $('.cal-completo', cal), dest = $('#cal-destaque', cal), bt = $('.cal-relogio em', cal);
  const abrir = comp.hidden;
  if (abrir){ cal._ym = cal._ym || isoDe(hojeZero()).slice(0, 7); comp.innerHTML = calCompleto(m, cal._ym, cal._sel); }
  comp.hidden = !abrir; dest.hidden = abrir;
  if (bt) bt.innerHTML = `${ICONES.calendario}${abrir ? 'Ver o destaque' : 'Ver calendário completo'}`;
  animar(abrir ? comp : dest, 'anim-troca');
}
function verEvento(alvo, m, cont){
  const a = alvo.dataset.acao, cal = $('.cheio-cal', cont);
  if (a === 'completo') return alternarCompleto(cont, m);
  if (a === 'mes' || a === 'dia'){
    if (a === 'mes'){ const [y, mm] = cal._ym.split('-').map(Number), d = new Date(y, mm - 1 + +alvo.dataset.passo, 1); cal._ym = isoDe(d).slice(0, 7); }
    else {
      // escolher um dia sai do calendário completo e mostra o dia no destaque: a 1ª coisa dele ou só a data (Marlon, 23/11/2026)
      cal._sel = alvo.dataset.dia; irParaDia(cal, cal._sel);
      const e = eventosTodos(m).find(x => x.dia === cal._sel), b = e && $(`.cal-lista .evento[data-ev="${CSS.escape(chaveEv(e))}"]`, cont);
      alternarCompleto(cont, m);
      $$('.cal-lista .evento', cont).forEach(x => x.classList.toggle('on', x === b));
      $('#cal-destaque', cont).innerHTML = e ? cartaoData(e) : cartaoDia(cal._sel);
      FOCO.focar(b || $('.cal-relogio', cal), false);
      return;
    }
    const comp = $('.cal-completo', cal);
    comp.innerHTML = calCompleto(m, cal._ym, cal._sel);
    if (a === 'mes') animar($('.ccp-grade', comp), 'anim-troca');
    FOCO.focar($(a === 'mes' ? `[data-acao="mes"][data-passo="${alvo.dataset.passo}"]` : `[data-acao="dia"][data-dia="${cal._sel}"]`, comp), false);
    return;
  }
  const e = eventosTodos(m).find(x => chaveEv(x) === alvo.dataset.ev);
  if (!e) return;
  if (!$('.cal-completo', cal).hidden) alternarCompleto(cont, m);   // escolheu um item: volta o destaque
  $$('.cal-lista .evento', cont).forEach(b => b.classList.toggle('on', b === alvo));
  const c = $('#cal-destaque', cont); c.innerHTML = cartaoData(e); animar(c, 'anim-troca');
}
// a data em destaque do módulo: a próxima data especial (aniversários, anuais); sem nenhuma, o próximo evento
// próximo evento perto (hoje ou nas próximas 2 semanas); longe não vira destaque
const proximoPerto = m => eventosDe(m).find(e => e.n <= 14);
const destaqueDe = m => { const ev = eventosDe(m), d = datasDe(m).sort((a, b) => a.n - b.n)[0]; return (d && ev.find(e => e.id === d.id)) || ev[0]; };

/* ---------- relógio em tela cheia: a hora e a semana (hoje e os 6 dias seguintes) com os eventos ---------- */
// eventos da semana atual (domingo a sábado), inclusive os dias que já passaram
function eventosSemana(m){
  const h = hojeZero(), ini = new Date(h); ini.setDate(h.getDate() - h.getDay());
  const fim = new Date(ini); fim.setDate(ini.getDate() + 6);
  const a = isoDe(ini), b = isoDe(fim), naSemana = d => d >= a && d <= b;
  // o que tem data (com as repetições), o registro do que já foi feito e os hábitos de cada dia (pedido do Marlon em 19/11/2026)
  const ev = entradasCalendario(m).flatMap(e => vezesEntre(e, ini, 10, 7).filter(naSemana).map(d => ({ ...e, origem: e.dia, dia: d })));
  const hist = doCanal(DB.historico || [], m).filter(e => e.dia && naSemana(e.dia) && (e.titulo || '').trim());
  const habs = doCanal(DB.habitos, m).flatMap(hb => {
    const dias = !hb.repete || hb.repete === 'nao' || (hb.repete === 'dias' && (+hb.cada || 1) === 1)
      ? [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(ini); d.setDate(ini.getDate() + i); return isoDe(d); })
      : proximasVezes(hb.proxima || a, hb, 10, 7, ini).filter(naSemana);
    return dias.map(d => ({ id: hb.id, titulo: (hb.nome || '').trim() || pessoa(hb.quem).n, dia: d, hora: '', quem: hb.quem, fonte: 'habito', hab: hb }));
  });
  return [...ev, ...hist, ...habs].map(e => ({ ...e, n: diasAte(e.dia) }))
    .sort((x, y) => (x.fonte === 'habito') - (y.fonte === 'habito') || porHora(x, y));
}
// ícone de cada coisa da semana: o do evento/tarefa/conta/lembrança (como no calendário) ou o círculo do hábito
const iconeSemana = e => e.fonte === 'habito' ? circuloHabito(e.hab, 'mini') : marcaEvento(e);
function gradeSemana(m){
  const ev = eventosSemana(m), h = hojeZero(), agora = horaAgora();
  // tarefa não concluída de um dia que passou não fica riscada (parecia feita): continua no dia dela, marcada como atrasada (pedido do Marlon)
  const atrasada = e => e.fonte === 'tarefa' && !e.feita && e.n < 0;
  const passou = e => e.fonte !== 'habito' && !atrasada(e) && (e.feita || e.pago || e.n < 0 || (e.n === 0 && e.hora && e.hora < agora));
  return `<div class="semana-grade">${[0, 1, 2, 3, 4, 5, 6].map(i => { const n = i - h.getDay(), d = diaMais(n), l = ev.filter(e => e.n === n); return `<div class="sem-dia${n === 0 ? ' hoje' : n < 0 ? ' passou' : ''}${classesDia(isoDe(d))}">
      <small>${n === 0 ? 'Hoje' : DIAS_CURTOS[d.getDay()]}</small><b>${d.getDate()}</b>
      <div class="sem-ev">${l.map(e => `<p class="${passou(e) ? 'passou' : ''}${atrasada(e) ? ' atrasada' : ''}${e.fonte === 'habito' ? ' hab' : ''}" style="--cor:${e.fonte === 'habito' ? corDoHabito(e.hab) : corEv(e)}"><i class="sem-ic">${iconeSemana(e)}</i><span>${e.hora ? `<em>${e.hora}</em>` : ''}${esc(e.titulo)}</span></p>`).join('')}</div></div>`; }).join('')}</div>
`;
}
function cheioRelogio(m){
  return `<div class="cheio-relogio com-semana">
    <div class="cr-topo"><div class="hora" data-hora>${horaAgora()}</div><div class="data" data-data>${dataLonga()}</div></div>
    ${gradeSemana(m)}
  </div>`;
}

// ordem do rodízio dos lembretes: cada um entra uma vez por volta; os em destaque entram duas vezes, espalhados
function rodizioLembretes(l){
  const d = l.filter(x => x.destaque), n = l.filter(x => !x.destaque);
  if (!d.length) return n;
  const out = [];
  const total = Math.max(n.length, d.length * 2);
  let i = 0, j = 0;
  for (let k = 0; k < total; k++){
    out.push(d[j++ % d.length]);
    if (i < n.length) out.push(n[i++]);
  }
  while (i < n.length) out.push(n[i++]);
  return out;
}

// parte do dia e o céu de agora (ícone realista), para o lado da hora do módulo "agora"
const parteDoDia = () => { const h = new Date().getHours(); return h < 6 ? 'Madrugada' : h < 12 ? 'Manhã' : h < 18 ? 'Tarde' : 'Noite'; };
const ceuAgora = () => { const h = new Date().getHours(); return h < 6 || h >= 19 ? 'noite' : DADOS.clima.ceu; };

const MODULOS = {
  agora: {
    n: 'Calendário', icone: 'calendario',
    mini(m){
      const d = hojeZero(), e = proximoPerto(m), anos = e ? anosDe(e) : 0;
      return `<div class="agora-mod">
        <div class="ag-folha"><div class="cm-topo"><span class="cm-mes">${MESES[d.getMonth()].slice(0, 3)}</span><span class="cm-sem">${DIAS_CURTOS[d.getDay()]}</span></div>
          <b class="cm-dia">${d.getDate()}</b>${e ? `<span class="cm-tit">${esc(e.titulo)}</span><em class="cm-quando">${[quandoLongo(e.n), e.hora, anos > 0 && `${anos} anos`].filter(Boolean).join(' · ')}</em>` : ''}</div>
        <i class="ag-picote"></i>
        <div class="ag-hora"><b data-hora>${horaAgora()}</b><span>${CLIMA[ceuAgora()]}${parteDoDia()}</span></div>
      </div>`;
    },
    cheio(m){ return cheioCalendario(m, proximoPerto(m)); },
    acao(acao, alvo, m, cont){ verEvento(alvo, m, cont); },
  },
  // relógio: só hora e data (o tempo tem os seus dois módulos)
  relogio: {
    n: 'Relógio', nCheio: 'Esta semana', icone: 'relogio',
    mini(m){
      const hora = `<div class="relogio"><div class="hora" data-hora>${horaAgora()}</div><div class="data" data-data>${dataLonga()}</div></div>`;
      if ((m?.w || 1) < 3) return hora;
      const k = DADOS.clima, t = horasDoDia().map(h => h[2]), h0 = new Date().getHours();
      const prox = [1, 2, 3, 4, 5].map(d => climaHora(h0 + d));
      return `<div class="relogio-tempo">${hora}
        <div class="rt-agora">${CLIMA[ceuAgora()]}<div><b>${k.agora}°</b><span>${esc(k.descricao)}</span><small>Máx ${Math.max(...t)}° · mín ${Math.min(...t)}° até as 6h</small></div></div>
        <div class="rt-horas">${prox.map(h => `<div><small>${doisDig(h[0])}h</small>${CLIMA[h[1]]}<b>${h[2]}°</b></div>`).join('')}</div></div>`;
    },
    cheio(m){ return cheioRelogio(m); },
  },

  // tempo agora: as 2 últimas horas e as próximas 5
  tempo: {
    n: 'Tempo agora', nCheio: 'Tempo', icone: 'nuvem',
    vazio: m => !doCanal(DB.tempo, m).length,
    mini(){
      const k = DADOS.clima, h0 = new Date().getHours(), t = horasDoDia().map(h => h[2]);
      const faixa = [-2, -1, 1, 2, 3, 4, 5].map(d => [...climaHora(h0 + d), d < 0]);
      return `<div class="tempo">
        <div class="t-agora">${CLIMA[k.ceu]}<b>${k.agora}°</b><div><span>${esc(k.descricao)}</span><small>Máx ${Math.max(...t)}° · mín ${Math.min(...t)}° até as 6h</small></div></div>
        <div class="t-faixa">${faixa.map(h => `<div class="${h[4] ? 'passou' : ''}"><small>${doisDig(h[0])}h</small>${CLIMA[h[1]]}<b>${h[2]}°</b></div>`).join('')}</div>
      </div>`;
    },
    cheio(){ return cheioTempo(); },
  },

  // previsão do tempo dos próximos dias
  previsao: {
    n: 'Previsão do tempo', nCheio: 'Tempo', icone: 'nuvem',
    vazio: m => !doCanal(DB.tempo, m).length,
    mini(m){
      const dias = DADOS.clima.dias.slice(1, m.w > 2 ? 7 : 6);
      return `${marca('Previsão', 'nuvem', 'próximos dias')}<div class="p-dias">${dias.map((d, i) => `<div><small>${DIAS_CURTOS[diaMais(i + 1).getDay()]}</small>${CLIMA[d[0]]}<b>${d[1]}°</b><em>${d[2]}°</em></div>`).join('')}</div>`;
    },
    cheio(){ return cheioTempo(); },
  },

  // lembranças: fotos e vídeos da família, um por vez
  fotos: {
    n: 'Lembranças', icone: 'foto',
    vazio: m => !lembrancasDoFormato(lembrancasDe(m), m).length,
    mini(m){
      const f = lembrancasDe(m);
      if (!f.length) return vazio('foto');
      return slidesLembrancas(f, m, true);
    },
    cheio(m){ return cheioLembrancas(lembrancasDe(m)); },
    acao(acao, alvo, m, cont){
      const minis = $$('.mini-foto', cont), on = minis.find(b => b.classList.contains('on')) || minis[0];
      if (acao === 'ampliar') return ampliarLembranca(acharItem(DB.lembrancas, on?.dataset.id));
      if (acao === 'passo'){
        const prox = minis[(minis.indexOf(on) + +alvo.dataset.passo + minis.length) % minis.length];
        MODULOS.fotos.acao('foto', prox, m, cont);
        prox.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        FOCO.focar(alvo, false);
        return;
      }
      const x = acharItem(DB.lembrancas, alvo.dataset.id);
      minis.forEach(b => b.classList.toggle('on', b === alvo));
      const p = $('#palco-foto', cont);
      p.innerHTML = `${midia(x)}${legendaLembranca(x)}`;
      animar(p, 'anim-troca');
    },
  },

  // uma lembrança sozinha: tapa buraco da grade (célula sem módulo ou módulo que ficou vazio no canal).
  // m.idx faz cada buraco começar numa lembrança diferente.
  lembranca: {
    n: 'Lembrança', icone: 'foto',
    mini(m){
      const f = girarLista(lembrancasDe(m), m.idx);
      if (!f.length) return vazio('foto');
      return slidesLembrancas(f, m, m.w > 1);
    },
    cheio(m){ return cheioLembrancas(girarLista(lembrancasDe(m), m.idx)); },
    acao(...a){ MODULOS.fotos.acao(...a); },
  },

  agenda: {
    n: 'Calendário', icone: 'calendario',
    vazio: m => !eventosPerto(m).length,
    // os próximos eventos, de hoje em diante: o dia (Hoje, Amanhã, sex, 12 dez) e a hora só quando tiver
    mini(m){
      const ev = eventosPerto(m), hoje = ev.filter(e => e.n === 0).length;
      // até 2 colunas: cada evento em duas partes, dia e hora em cima e o título embaixo (até 2 linhas);
      // o que não cabe inteiro fica de fora (vai para uma coluna escondida), nada cortado ao meio
      if (m.w <= 2) return `${marca('Calendário', 'calendario', hoje && m.w > 1 ? `${hoje} hoje` : '')}<div class="eventos duas">${ev.slice(0, 12).map(e => `<div class="evento2${e.n === 0 ? ' hoje' : ''}">
        <div class="ev-quando">${marcaEvento(e)}<em>${diaCurto(e.n)}</em>${e.hora ? `<b>${e.hora}</b>` : ''}</div><span class="ev-tit">${esc(e.titulo)}</span></div>`).join('')}</div>`;
      return `${marca('Calendário', 'calendario', hoje ? `${hoje} hoje` : '')}<div class="eventos">${ev.slice(0, m.h > 2 ? 11 : m.h > 1 ? 7 : 3).map(e => `<div class="evento${e.n === 0 ? ' hoje' : ''}">${marcaEvento(e)}<em>${diaCurto(e.n)}</em>${e.hora ? `<b>${e.hora}</b>` : ''}<span>${esc(e.titulo)}</span></div>`).join('')}</div>`;
    },
    cheio(m){ return cheioCalendario(m); },
    acao(acao, alvo, m, cont){ verEvento(alvo, m, cont); },
  },

  // próximos eventos: a agenda dos dias seguintes (e, antes, as tarefas atrasadas). Cada linha (Marlon, 21/11/2026): quando
  // (Atrasada, Amanhã, o dia da semana ou "Em x dias"), a data completa com o calendário, a hora com o relógio (sem hora, uma linha
  // liga a data ao texto) e o texto. No módulo largo tudo numa linha; no estreito o texto vai embaixo.
  proximos: {
    n: 'Próximos eventos', icone: 'calendario',
    vazio: m => !eventosPerto(m).some(e => e.n > 0) && !atrasadasProx(m).length,
    mini(m){
      const larga = m.w > 2, max = larga ? (m.h > 1 ? 7 : 3) : (m.h > 1 ? 5 : 2);
      // atrasadas primeiro, mas sem tomar o módulo: 1 linha no de 1 de altura, 2 nos maiores
      const ev = [...atrasadasProx(m).slice(0, max > 3 ? 2 : 1), ...eventosPerto(m).filter(e => e.n > 0)].slice(0, max);
      return `${marca('Próximos eventos', 'calendario')}<div class="prox${larga ? ' larga' : ''}">${ev.map(linhaProximo).join('')}</div>`;
    },
    cheio(m){ return MODULOS.agenda.cheio(m); },
  },

  // compras e contas (antes "lista de compras" e "produtos e contas"): o que comprar e o que pagar
  lista: {
    n: 'Compras e contas', icone: 'carrinho',
    vazio: m => !produtosDe(m).length,
    altura: m => produtosDe(m).length <= 4 ? 1 : 2,
    mini(m){
      const l = abertasPrimeiro(produtosDe(m).map(x => ({ ...x, feita: x.feito })));
      const falta = l.filter(x => !x.feito).length;
      return `${marca('Compras e contas', 'carrinho', m.w > 1 ? plural(falta, 'item', 'itens') : '')}<div class="checks">${l.slice(0, m.h > 1 ? 9 : 4).map(x => `<div class="item${x.feito ? ' feito' : ''}">${linhaProduto(x)}</div>`).join('')}</div>`;
    },
    cheio(m){
      const l = produtosDe(m), grupo = (tipo, n) => { const g = l.filter(x => x.tipo === tipo); return g.length ? `<h3>${n}</h3><div class="cheio-checks">${g.map(x => `<button type="button" class="item grande${x.feito ? ' feito' : ''}" data-foco data-acao="marcar" data-id="${x.id}">${linhaProduto(x)}</button>`).join('')}</div>` : ''; };
      return `<div class="cheio-produtos">${grupo('produto', 'Compras')}${grupo('conta', 'Contas')}</div>`;
    },
    acao(acao, alvo){
      const x = acharItem(DB.produtos, alvo.dataset.id);
      x.feito = !x.feito;
      alvo.classList.toggle('feito', x.feito);
      alvo.innerHTML = linhaProduto(x);
      animar($('.caixa', alvo), 'anim-pula');
      redesenharModulos('lista');
    },
  },

  // tarefas do canal: "Em breve" (hoje com a hora, se tiver; depois atrasadas; depois futuras) e, à parte, as sem data.
  // A estrela marca as que estão em destaque no carrossel.
  tarefas: {
    n: 'Tarefas', icone: 'tarefa',
    altura: m => { const g = gruposTarefas(m), breve = g.hoje.length + g.atrasada.length + g.futura.length; return breve + g.semdata.length + (breve ? 1 : 0) + (g.semdata.length ? 1 : 0) <= 4 ? 1 : 2; },
    mini(m){
      const g = gruposTarefas(m), breve = [...g.hoje, ...g.atrasada, ...g.futura];
      const falta = tarefasDe(m).filter(x => !x.feita).length;
      const linha = x => `<div class="item${x.feita ? ' feito' : ''}">${linhaTarefa(x)}</div>`;
      const bloco = (n, l) => l.length ? `<div class="grupo-t"><h4>${n}</h4>${l.map(linha).join('')}</div>` : '';
      return `${marca('Tarefas', 'tarefa', plural(falta, 'aberta', 'abertas'))}<div class="checks tarefas-t${m.w > 2 ? ' colunas' : ''}">${bloco('Em breve', breve)}${bloco('Sem data', g.semdata)}</div>`;
    },
    cheio(m){
      const g = gruposTarefas(m, m.soDestaque ? x => x.destaque : undefined);
      if (!tarefasDe(m).filter(x => !m.soDestaque || x.destaque).length) return vazio('tarefa');
      const linha = x => `<button type="button" class="item grande${x.feita ? ' feito' : ''}" data-foco data-acao="marcar" data-id="${x.id}">${linhaTarefa(x, true)}</button>`;
      const sub = (n, l, cls = '') => l.length ? `<h4 class="${cls}">${n}</h4>${l.map(linha).join('')}` : '';
      const breve = sub('Hoje', g.hoje) + sub('Atrasadas', g.atrasada, 'atrasada') + sub('Futuras', g.futura);
      const sem = sub('', g.semdata);
      return `<div class="cheio-tarefas">${breve ? `<section><h3>Em breve</h3>${breve}</section>` : ''}${sem ? `<section><h3>Sem data</h3>${sem}</section>` : ''}${!breve && !sem ? `<div class="t-nada">${ICONES.check}</div>` : ''}</div>`;
    },
    acao(acao, alvo){ marcarTarefa(alvo); },
  },

  // carrossel das tarefas em destaque do canal: uma carta por vez, gira sozinho
  carrossel: {
    n: 'Tarefas em destaque', icone: 'estrela',
    vazio: m => !tarefasDe(m).some(x => x.destaque && !x.feita),
    mini(m){
      const t = tarefasDe(m).filter(x => x.destaque);
      if (!t.length) return `<div class="carrossel vazio">${ICONES.check}</div>`;
      // três camadas: painéis (.carta, que girar() troca), bolinhas paradas e cartões de baixo (.td-baixo), na mesma ordem
      return `<div class="carrossel td-carrossel" data-carrossel>
        <div class="td-topos">${t.map((x, k) => `<div class="carta${k === 0 ? ' on' : ''}${x.feita ? ' feita' : ''}">${topoTarefa(x)}</div>`).join('')}</div>
        <div class="td-bolhas" style="--n:${t.length}">${t.map((x, k) => bolhaTarefa(x, k === 0)).join('')}</div>
        <div class="td-baixos">${t.map((x, k) => `<div class="td-baixo${k === 0 ? ' on' : ''}${x.feita ? ' feita' : ''}">${baixoTarefa(x)}</div>`).join('')}</div>
        <div class="pontinhos">${t.map((_, k) => `<i class="${k === 0 ? 'on' : ''}"></i>`).join('')}</div></div>`;
    },
    cheio(m){ return MODULOS.tarefas.cheio({ ...m, soDestaque: true }); },   // em lista, como as tarefas
    acao(acao, alvo){ marcarTarefa(alvo); },
  },

  // cartão de calendário (o antigo "Datas"): a próxima data especial como folhinha (mês, dia grande, título);
  // abre o Calendário com essa data em destaque
  datas: {
    n: 'Calendário', icone: 'calendario',
    vazio: m => !proximoPerto(m),
    // folhinha de hoje: o dia grande e, embaixo, o que tem hoje ou o próximo evento das próximas 2 semanas
    mini(m){
      const d = hojeZero(), e = proximoPerto(m), anos = e ? anosDe(e) : 0;
      return `<div class="cal-mini"><div class="cm-topo"><span class="cm-mes">${MESES[d.getMonth()].slice(0, 3)}</span><span class="cm-sem">${DIAS_CURTOS[d.getDay()]}</span></div>
        <b class="cm-dia">${d.getDate()}</b>${e ? `<span class="cm-tit">${esc(e.titulo)}</span><em class="cm-quando">${[quandoLongo(e.n), e.hora, anos > 0 && `${anos} anos`].filter(Boolean).join(' · ')}</em>` : `<span class="cm-tit cm-nada">Nada nos próximos dias</span>`}</div>`;
    },
    cheio(m){ return cheioCalendario(m, proximoPerto(m)); },
    acao(acao, alvo, m, cont){ verEvento(alvo, m, cont); },
  },

  // receitas (no lugar do cardápio): carrossel que passa sozinho; em tela cheia, ingredientes e modo de preparo
  receitas: {
    n: 'Receitas', icone: 'prato',
    vazio: m => !doCanal(DB.receitas, m).length,
    mini(m){
      const l = girarLista(doCanal(DB.receitas, m), m.idx);
      if (!l.length) return vazio('prato');
      return `<div class="receitas" data-slides>${l.map((x, i) => `<div class="slide${i === 0 ? ' on' : ''}">${capa(x, 'r', 640, 640)}<div class="sombra"></div>
        <span class="selo-tipo">${ICONES.prato}Receita</span>
        <div class="legenda">${infoReceita(x) ? `<small>${esc(infoReceita(x))}</small>` : ''}<b>${esc(x.titulo)}</b></div></div>`).join('')}
        ${l.length > 1 ? `<div class="pontinhos">${l.map((_, k) => `<i class="${k === 0 ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>`;
    },
    cheio(m){
      const l = doCanal(DB.receitas, m);
      if (!l.length) return vazio('prato');
      return `<div class="cheio-receitas"><div class="rec-tela" id="rec-tela">${telaReceita(l[0])}</div>
        <div class="cont-lista">${l.map((x, i) => `<button type="button" class="cont-item${i === 0 ? ' on' : ''}" data-foco data-acao="escolher" data-id="${x.id}">
          <span class="cont-thumb">${capa(x, 'r', 240, 140)}</span>
          <span class="cont-txt"><small>${esc(infoReceita(x) || 'Receita')}</small><b>${esc(x.titulo)}</b></span></button>`).join('')}</div></div>`;
    },
    acao(acao, alvo, m, cont){
      $$('.cont-item', cont).forEach(b => b.classList.toggle('on', b === alvo));
      const t = $('#rec-tela', cont);
      t.innerHTML = telaReceita(acharItem(DB.receitas, alvo.dataset.id));
      animar(t, 'anim-troca');
    },
  },

  // lembretes: sem data, sempre aparecem; passam um por vez e os em destaque (estrela) aparecem mais
  recado: {
    n: 'Lembretes', icone: 'recado',
    vazio: m => OCULTOS.has('recado') || !doCanal(DB.recados, m).some(r => (r.texto || '').trim()),
    mini(m){
      const l = rodizioLembretes(doCanal(DB.recados, m).filter(r => (r.texto || '').trim()));
      if (!l.length) return vazio('recado');
      return `<div class="lembretes" data-slides>${l.map((r, i) => `<div class="slide recado${i === 0 ? ' on' : ''}" style="--cor:${pessoa(r.quem).cor}">${r.destaque ? `<i class="lem-estrela">${ICONES.estrela}</i>` : ''}<p>${esc(r.texto)}</p><small>${ponto(r.quem)}${esc(pessoa(r.quem).n)}</small></div>`).join('')}</div>`;
    },
    cheio(m){
      const l = doCanal(DB.recados, m).filter(r => (r.texto || '').trim()).sort((a, b) => !!b.destaque - !!a.destaque);
      return `<div class="cheio-recados">${l.map(r => `<div class="recado grande${r.destaque ? ' destaque' : ''}" style="--cor:${pessoa(r.quem).cor}">${r.destaque ? `<i class="lem-estrela">${ICONES.estrela}</i>` : ''}<p>${esc(r.texto)}</p><small>${ponto(r.quem)}${esc(pessoa(r.quem).n)}</small></div>`).join('')}</div>`;
    },
  },

  habitos: {
    n: 'Hábitos', icone: 'habito',
    vazio: m => !habitosDoModulo(m).length,
    // pílulas (pedido do Marlon em 19/11/2026): o ícone num círculo da cor do hábito, uma linha de quem é e outra de quando;
    // os de intervalo longo (mais de 10 dias) só aparecem faltando 3 dias, com o selo "Faltam X dias".
    // Passam em páginas (1 pílula no módulo de 1 de altura, 3 no de 2, 5 no de 3); os pontinhos no rodapé contam as páginas.
    mini(m){
      const l = habitosDoModulo(m);
      if (!l.length) return vazio('habito');
      const cabe = m.h >= 3 ? 5 : m.h === 2 ? 3 : 1, pags = [];
      for (let i = 0; i < l.length; i += cabe) pags.push(l.slice(i, i + cabe));
      const pontos = pags.length > 1 ? `<div class="pontinhos hab-pontos">${pags.map((_, k) => `<i class="${k === 0 ? 'on' : ''}"></i>`).join('')}</div>` : '';
      return `${marca('Hábitos', 'habito')}<div class="hab-giro" data-slides><div class="hab-pags">${pags.map((p, i) => `<div class="slide hab-pag${i === 0 ? ' on' : ''}">${p.map(h => pilulaHabito(h)).join('')}</div>`).join('')}</div>${pontos}</div>`;
    },
    // tela cheia: todos os hábitos (também os que ainda estão longe), em pílulas maiores, com as partes do dia
    cheio(m){
      return `<div class="cheio-habitos pilulas">${porPeriodo(doCanal(DB.habitos, m)).map(h => pilulaHabito(h, true)).join('')}</div>`;
    },
    // marcar como feito: fora por enquanto (pedido do Marlon em 19/11/2026)
  },

  noticias: {
    n: 'Notícias', icone: 'noticia',
    vazio: m => OCULTOS.has('noticias') || !doCanal(DB.noticias, m).length,
    mini(m){
      const n = doCanal(DB.noticias, m);
      if (!n.length) return vazio('noticia');
      return `${marca('Notícias', 'noticia')}<div class="giro" data-giro>${n.map((x, i) => `<div class="giro-item${i === 0 ? ' on' : ''}"><small>${esc(x.categoria)}</small><b>${esc(x.titulo)}</b></div>`).join('')}</div>`;
    },
    cheio(m){
      return `<div class="cheio-lista">${doCanal(DB.noticias, m).map(x => `<div class="linha-c noticia">${x.imagem ? `<span class="not-img"><img src="${esc(x.imagem)}" alt=""></span>` : ICONES.noticia}<div><b>${esc(x.titulo)}</b><span>${esc(x.categoria || '')}</span>${x.resumo ? `<p>${esc(x.resumo)}</p>` : ''}</div></div>`).join('')}</div>`;
    },
  },

  // conteúdos de terceiros (vídeos e artigos) que o Marlon manda pelo Admin
  conteudos: {
    n: 'Conteúdos', icone: 'video',
    vazio: m => !conteudosDoModulo(m).length,
    // módulo grande (3 × 3) com subdivisões: a capa e, ao lado (em pé) ou embaixo (deitado), título, resumo e comentários.
    // Em módulo pequeno, só a capa com o título. Os conteúdos trocam devagar (data-slides-lento).
    // Módulo em pé (1 × 2, 2 × 3) só mostra vídeo em pé; o largo só o deitado (Marlon, 23/11/2026). O 2 × 3 é o "grande em pé":
    // vídeo tocando na altura toda, com o título e o começo da descrição por cima, embaixo.
    mini(m){
      const cs = girarLista(conteudosDoModulo(m), m.idx).slice(0, 6);
      if (!cs.length) return vazio('video');
      const grande = m.w >= 3 && m.h >= 2, altoGrande = m.h > m.w && m.w >= 2;
      if (altoGrande) return `<div class="conteudo em-pe" data-slides-lento>${cs.map((x, i) => `<div class="slide cg-pe${i === 0 ? ' on' : ''}" data-cid="${x.id}">
          ${x.arquivo ? `<video class="img" data-id="${x.id}" src="${esc(x.arquivo)}"${x.capa ? ` poster="${esc(x.capa)}"` : ''} muted playsinline preload="${i === 0 ? 'auto' : 'none'}"${i === 0 ? ' autoplay' : ''}></video>` : `${capa(x, 'c')}<i class="play">${ICONES.play}</i>`}
          <div class="sombra"></div><span class="selo-tipo">${ICONES.video}${x.dur ? duracao(x.dur) : 'Vídeo'}</span>
          <div class="legenda"><small>${junto(x.origem, dataCurtaTV(x.enviado))}</small><b>${esc(x.titulo)}</b>${x.resumo ? `<p>${esc(x.resumo)}</p>` : ''}</div></div>`).join('')}</div>`;
      return `<div class="conteudo${grande ? ' grande' : ''}" data-slides-lento>${cs.map((x, i) => {
        const tag = `<span class="selo-tipo">${x.tipo === 'video' ? ICONES.video : ICONES.noticia}${x.tipo === 'video' ? (x.dur ? duracao(x.dur) : 'Vídeo') : 'Artigo'}</span>`;
        const play = x.tipo === 'video' ? `<i class="play">${ICONES.play}</i>` : '';
        if (!grande) return `<div class="slide${i === 0 ? ' on' : ''}" data-cid="${x.id}">${capa(x, 'c', 640, 320)}<div class="sombra"></div>${play}${tag}
          <div class="legenda"><small>${junto(x.origem) || (x.tipo === 'video' ? 'Vídeo' : 'Artigo')}</small><b>${esc(x.titulo)}</b></div></div>`;
        return `<div class="slide cg cg-${formatoDe(x)}${i === 0 ? ' on' : ''}" data-cid="${x.id}">
          <div class="cg-capa">${x.arquivo && x.tipo === 'video' ? `<video class="img" data-id="${x.id}" src="${esc(x.arquivo)}"${x.capa ? ` poster="${esc(x.capa)}"` : ''} muted playsinline preload="${i === 0 ? 'auto' : 'none'}"${i === 0 ? ' autoplay' : ''}></video>` : `${capa(x, 'c', 640, 360)}${play}`}${tag}</div>
          <div class="cg-info"><small>${junto(x.origem, dataCurtaTV(x.enviado))}</small><b>${esc(x.titulo)}</b>${x.resumo ? `<p>${esc(x.resumo)}</p>` : ''}
            ${blocoComentarios(x, 'cg-coment')}</div>
        </div>`;
      }).join('')}</div>`;
    },
    // abre no conteúdo que estava passando no módulo (m.atual, vindo do clique); sem ele, no primeiro da fila
    cheio(m){
      const cs = conteudosDe(m);
      if (!cs.length) return vazio('video');
      const sel = cs.find(x => x.id === m.atual) || cs[0];
      // na lista, vídeo em pé tem a miniatura em pé (Marlon, 23/11/2026)
      return `<div class="cheio-conteudos"><div class="cont-tela" id="cont-tela">${telaConteudo(sel, outrosVerticais(cs, sel))}</div>
        <div class="cont-lista">${cs.map(x => `<button type="button" class="cont-item${x === sel ? ' on' : ''}${ehVertical(x) ? ' vert' : ''}" data-foco data-acao="escolher" data-id="${x.id}">
          <span class="cont-thumb">${capa(x, 'c', 240, 140)}</span>
          <span class="cont-txt"><small>${junto(x.tipo === 'video' ? 'Vídeo' : 'Artigo', x.origem)}</small><b>${esc(x.titulo)}</b></span></button>`).join('')}</div></div>`;
    },
    acao(acao, alvo, m, cont){
      if (acao === 'escolher'){
        clearInterval(cont._tocando); cont._tocando = 0; cont._t = 0; cont._id = alvo.dataset.id;
        $$('.cont-item', cont).forEach(b => b.classList.toggle('on', b === alvo));
        const t = $('#cont-tela', cont);
        const esc_ = acharItem(DB.conteudos, cont._id);
        if (esc_?.tipo !== 'video') marcarVisto(cont._id);
        t.innerHTML = telaConteudo(esc_, outrosVerticais(conteudosDe(m), esc_));
        animar(t, 'anim-troca');
        return;
      }
      // um dos "Outros vídeos verticais": o mesmo que escolher na lista; o foco vai para o vídeo
      if (acao === 'outro'){
        const it = $(`.cont-item[data-id="${CSS.escape(alvo.dataset.id)}"]`, cont); if (!it) return;
        MODULOS.conteudos.acao('escolher', it, m, cont);
        it.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        FOCO.focar($('.ct-video[data-foco]', cont) || it, false);
        return;
      }
      if (acao === 'descricao'){ const x = acharItem(DB.conteudos, cont._id || m.atual) || conteudosDe(m)[0]; return abrirLeitura(x.titulo, junto(x.origem, dataCurtaTV(x.enviado)), x.resumo); }
      if (acao === 'comentario'){ const g = $('.coment-giro', alvo); if (g) girar(null, '.giro-item', [g]); return; }
      // tela cheia de verdade (o vídeo ocupa a TV inteira; Voltar sai)
      if (acao === 'telacheia'){
        telaCheiaVideo($('#vid', cont));
        return;
      }
      // tocar: o vídeo da demonstração só anda a barra
      const v = acharItem(DB.conteudos, cont._id) || conteudosDe(m)[0];
      const vid = $('#vid', cont);
      if (vid){
        if (vid.paused){ vid.muted = false; tocarComSom(vid); } else vid.pause();
        return;
      }
      cont._t = cont._t || 0;
      if (cont._tocando){ clearInterval(cont._tocando); cont._tocando = 0; alvo.innerHTML = ICONES.play; return; }
      alvo.innerHTML = ICONES.pausa;
      cont._tocando = setInterval(() => {
        if (!document.body.contains(cont)) return clearInterval(cont._tocando);
        cont._t = Math.min(v.dur, cont._t + 1);
        $('#vid-barra', cont).style.width = (cont._t / v.dur * 100) + '%';
        $('#vid-tempo', cont).textContent = `${duracao(cont._t)} / ${duracao(v.dur)}`;
      }, 1000);
    },
  },

  // armazém: validade do que tem em casa, o que vence antes primeiro
  armazem: {
    n: 'Armazém', icone: 'caixa',
    vazio: m => !armazemDe(m).length,
    mini(m){
      const l = armazemDe(m), v = m.h > 1 ? l : l.filter(x => x.n <= 7);
      const cabe = m.h > 2 ? 11 : m.h > 1 ? 7 : 2;
      // faltando 2 dias ou menos: em destaque
      return `${marca('Armazém', 'caixa')}<div class="vencendo">${v.slice(0, cabe).map(x => `<div class="${x.n <= 2 ? 'destaque' : ''}"><span>${esc(x.nome)}</span><em class="${x.n <= 2 ? 'urgente' : ''}">${emDias(x.n)}</em></div>`).join('')}</div>`;
    },
    cheio(m){
      return `<div class="cheio-lista">${armazemDe(m).map(x => `<div class="linha-c${x.n <= 2 ? ' destaque' : ''}">${ICONES.caixa}<div><b>${esc(x.nome)}</b><span>${esc(x.local)}</span></div><div class="validade"><i style="width:${Math.max(4, Math.min(100, x.n / 30 * 100))}%" class="${x.n <= 2 ? 'urgente' : x.n <= 7 ? 'atencao' : ''}"></i></div><em>${emDias(x.n)}</em></div>`).join('')}</div>`;
    },
  },
};

// hábito: ícone do Streamline Flex. Periódico = com recorrência que não é de todo dia: mostra quanto falta.
const iconeHabito = h => iconeDoHabito(h);   // Streamline Flex (icones-habito.js); emoji antigo vira o ícone equivalente
// "Diariamente", "A cada 25 dias", "Toda segunda", "Todo dia 6", "Todo ano"
function recorrenciaHabito(h){
  const v = h.proxima;
  if (h.repete === 'semana'){ if (!v) return 'Toda semana'; const d = deISO(v).getDay(); return `${d === 0 || d === 6 ? 'Todo' : 'Toda'} ${DIAS[d].toLowerCase()}`; }
  if (h.repete === 'mes') return v ? `Todo dia ${deISO(v).getDate()}` : 'Todo mês';
  if (h.repete === 'ano') return 'Todo ano';
  if (h.repete === 'dias' && +h.cada > 1) return `A cada ${h.cada} dias`;
  return 'Diariamente';
}
// como está agora: de todo dia, feito hoje ou falta; com recorrência, hoje ou em quantos dias
function situacaoHabito(h){
  if (habitoPeriodico(h)){ const p = periodo(h); return p.n === 0 ? { txt: 'Hoje', cls: 'falta' } : { txt: emDias(p.n), cls: '' }; }
  return h.feito ? { txt: 'Feito hoje', cls: 'ok' } : { txt: 'Falta hoje', cls: 'falta' };
}
// parte do dia de agora: manhã (5h–12h), tarde (12h–18h), noite (o resto)
const periodoAgora = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite'; };
// os da parte do dia de agora primeiro, depois os sem parte marcada, depois os outros
const porPeriodo = l => { const p = periodoAgora(), nota = h => (h.periodos || []).includes(p) ? 0 : !(h.periodos || []).length ? 1 : 2; return [...l].sort((a, b) => nota(a) - nota(b)); };
const PARTES = [['manha', 'manha'], ['tarde', 'solDia'], ['noite', 'luaNoite']];
const partesHabito = h => `<div class="partes-hab">${PARTES.map(([p, ic]) => `<i class="ph ph-${p}${(h.periodos || []).includes(p) ? ' on' : ''}">${ICONES[ic]}</i>`).join('<b></b>')}</div>`;
// linha de baixo: de quem · de quanto em quanto tempo (e quando é a próxima, se não for de todo dia)
const infoHabito = h => [pessoa(h.quem).n, recorrenciaHabito(h), habitoPeriodico(h) && situacaoHabito(h).txt].filter(Boolean).map(esc).join(' · ');
const habitoPeriodico = h => h.repete === 'mes' || h.repete === 'semana' || (h.repete === 'dias' && +h.cada > 1);
// dias entre uma vez e outra; "longo" = mais de 10 dias (ex.: a cada 25 dias, mensal): no módulo só aparece faltando 3 dias
const intervaloHabito = h => h.repete === 'ano' ? 365 : h.repete === 'mes' ? 30 : h.repete === 'semana' ? 7 : h.repete === 'dias' ? Math.max(1, +h.cada || 1) : 1;
const comData = h => habitoPeriodico(h) || h.repete === 'ano';
const habitoLongo = h => comData(h) && intervaloHabito(h) > 10;
const HABITO_AVISO = 3;
const habitosDoModulo = m => porPeriodo(doCanal(DB.habitos, m)).filter(h => !habitoLongo(h) || periodo(h).n <= HABITO_AVISO);
// pílula: círculo colorido com o ícone; linha 1 = de quem (com o nome do hábito, se tiver); linha 2 = quando;
// à direita, o selo "Faltam X dias" nos longos que estão chegando (na tela cheia também as partes do dia)
function pilulaHabito(h, grande){
  const n = comData(h) ? periodo(h).n : null, longo = habitoLongo(h), perto = longo && n <= HABITO_AVISO;
  const quando = comData(h) && !perto ? `${recorrenciaHabito(h)} · ${n === 0 ? 'hoje' : emDias(n)}` : recorrenciaHabito(h);
  // nome grande; embaixo, de quem (menor); por último, um calendário pequenino com o tempo do hábito.
  // Hábito sem nome: a pessoa fica no lugar do nome.
  const nome = (h.nome || '').trim();
  return `<div class="hab-pil${grande ? ' grande' : ''}">${circuloHabito(h)}<div class="hp-txt"><b class="hp-nome">${esc(nome || pessoa(h.quem).n)}</b>${nome ? `<small class="hp-quem">${ponto(h.quem)}${esc(pessoa(h.quem).n)}</small>` : ''}<small class="hp-quando">${ICONES.calendario}${esc(quando)}</small></div>
    ${perto ? `<em class="hab-falta${n === 0 ? ' hoje' : ''}">${faltamHabito(h)}</em>` : grande ? partesHabito(h) : ''}</div>`;
}
// selo em destaque: "Hoje", "Falta 1 dia", "Faltam 3 dias"
const faltamHabito = h => { const n = periodo(h).n; return n === 0 ? 'Hoje' : n === 1 ? 'Falta 1 dia' : `Faltam ${n} dias`; };
// linha de baixo do módulo: de quem · de quanto em quanto tempo (o quanto falta vai no selo)
const infoCurta = h => [pessoa(h.quem).n, recorrenciaHabito(h)].filter(Boolean).join(' · ');
function periodo(h){
  const prox = proximaVez(h.proxima || isoDe(hojeZero()), h), n = diasAte(prox);
  const total = h.repete === 'mes' ? 30 : h.repete === 'semana' ? 7 : +h.cada;
  return { prox, n, total, feito: Math.max(0, total - n) };
}
function botaoHabito(h){
  const selo = habitoPeriodico(h) ? `<em class="hab-falta${periodo(h).n === 0 ? ' hoje' : ''}">${faltamHabito(h)}</em>` : '';
  return `<div class="habito grande"><div class="num">${iconeHabito(h)}</div><span>${esc(h.nome || '')}</span><small>${ponto(h.quem)}${esc(infoCurta(h))}</small>${selo}${partesHabito(h)}</div>`;
}
function botaoHabitoAntigo(h, foco){
  const quem = h.quem ? `<small>${ponto(h.quem)}${esc(pessoa(h.quem).n)}</small>` : '';
  if (habitoPeriodico(h)){
    const p = periodo(h);
    return `<button type="button" class="habito grande periodico${p.n === 0 ? ' hoje' : ''}${foco ? ' foco' : ''}" data-foco data-acao="mais" data-id="${h.id}">${anel(p.feito, p.total, 180)}<div class="num">${iconeHabito(h)}<b>${p.n === 0 ? 'hoje' : emDias(p.n)}</b></div><span>${esc(h.nome || dataCurtaTV(p.prox))}</span>${quem}<em class="hab-rec">${esc(recorrenciaHabito(h))}</em></button>`;
  }
  return `<button type="button" class="habito grande${h.feito ? ' feito' : ''}${foco ? ' foco' : ''}" data-foco data-acao="mais" data-id="${h.id}">${anel(h.feito ? 1 : 0, 1, 180)}<div class="num">${iconeHabito(h)}${h.feito ? `<b class="ok">${ICONES.check}</b>` : ''}</div><span>${esc(h.nome)}</span>${quem}<em class="hab-rec">${esc(recorrenciaHabito(h))}</em></button>`;
}
function armazemDe(m){ return doCanal(DB.armazem, m).map(x => ({ ...x, n: diasAte(x.validade) })).sort((a, b) => a.n - b.n); }

// programas escondidos por enquanto (dados e código ficam; tirar daqui para voltar): Lembretes
const OCULTOS = new Set(['recado', 'noticias']);
// de que programa é cada módulo: módulo de programa que o canal não tem não aparece (o espaço é preenchido)
const PROGRAMA_DO_MODULO = { agora: 'agenda', tempo: 'tempo', previsao: 'tempo', agenda: 'agenda', proximos: 'agenda', datas: 'agenda', relogio: 'agenda', fotos: 'fotos', lembranca: 'fotos',
  lista: 'lista', conteudos: 'conteudos', tarefas: 'tarefas', carrossel: 'tarefas', recado: 'recado', receitas: 'receitas', habitos: 'habitos', noticias: 'noticias', armazem: 'armazem' };
// programa sem nada para aquele canal não aparece no trilho (ex.: Tempo fora do "Onde aparece")
const programaVazio = (t, area) => OCULTOS.has(t) || (t === 'tempo' && !doCanal(DB.tempo, { area }).length);

// programas: o que aparece no trilho de cada canal (o Admin escolhe quais cada canal tem)
const PROGRAMAS = {
  agenda: ['Calendário', 'calendario'],
  fotos: ['Lembranças', 'foto'],
  lista: ['Compras e contas', 'carrinho'],
  conteudos: ['Conteúdos', 'video'],
  tarefas: ['Tarefas', 'tarefa'],
  recado: ['Lembretes', 'recado'],
  receitas: ['Receitas', 'prato'],
  habitos: ['Hábitos', 'habito'],
  noticias: ['Notícias', 'noticia'],
  armazem: ['Armazém', 'caixa'],
  tempo: ['Tempo', 'nuvem'],
};
