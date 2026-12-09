'use strict';
// App Memor.ia (Integris): o manual do Integris e dos apps (como o sistema deve funcionar) e, embaixo, a parte da IA.
// 08/12/2026, pedido do Marlon: sem "Oficial | Só IA". O manual (para o usuário final) fica em Integris, Perfis e
// Aplicativos (um lugar por app; clicar abre a página principal, como numa wiki). A parte IA tem Orientações, Logs e
// Skills; Orientações e Logs separados por Integris, Memor e cada um dos aplicativos.
// Arquivos (api.php): <grupo>/<item>/<lado>/<Nome>.md, lado = oficial (manual) | ia (orientação para a IA) | log (log da IA).
// Lugar da IA: integris = geral/geral e perfil/perfis · memor = app/memoria · <app> = app/<id>.
// Tela (Kit UI do DEV): topo com a marca, a busca no meio e Nova → Configurações → Visualização; à esquerda os lugares;
// no meio a nota aberta (o editor do Anotar: /app_anotar/editor.js + md.js) ou a lista; à direita os dados da nota.
// Salva sozinho 0,9 s depois de parar de escrever; Ctrl+S salva na hora.
// Rotas: #i/<grupo>/<item> (manual) · #ia/<ia|log>[/<lugar>] (parte da IA) · #n/<id> (a nota) · #skills
const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- ícones (pacote do Painel TV e os do Anotar) ---------- */
const icN = (...ds) => `<svg class="ic" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor">${ds.map(d => `<path fill-rule="evenodd" clip-rule="evenodd" d="${d}"/>`).join('')}</svg>`;
const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}Z`;
const png = (f, cls = '') => `<i class="ic-png ${cls}" style="--ic:url(${String(f).includes('/') ? '/' + f : '/app_painel/app/icones/' + f})" aria-hidden="true"></i>`;
const SVG = {
  menu: IC_TAREFAS.menu, mais: IC_TAREFAS.mais, fechar: IC_TAREFAS.fechar, lixo: IC_TAREFAS.lixo, busca: IC_TAREFAS.busca, perfis: IC_TAREFAS.perfis, seta: IC_TAREFAS.seta,
  nota: icN('M3.3 .8h4.9l3.5 3.5v8a1 1 0 0 1 -1 1H3.3a1 1 0 0 1 -1 -1V1.8a1 1 0 0 1 1 -1Z' + 'M7.9 1.6v2.3a.7 .7 0 0 0 .7 .7h2.3Z' + rr(4.3, 7, 5.4, 1.1, .55) + rr(4.3, 9.5, 3.8, 1.1, .55)),
  info: icN('M7 .8a6.2 6.2 0 1 1 0 12.4A6.2 6.2 0 0 1 7 .8Z' + rr(6.25, 6, 1.5, 4.6, .75) + 'M7 3.2a.95 .95 0 1 1 0 1.9a.95 .95 0 0 1 0 -1.9Z'),
  integris: png('home-2-solid.svg'),
  orientacoes: png('notepad-text-solid.svg'),
  logs: png('time-lapse-solid.svg'),
  // brilhos (PNG do Streamline que o Marlon mandou, 30/11/2026), como máscara: pega a cor do texto
  skills: '<i class="ic-png" style="--ic:url(/app_memoria/ic-skills.png)" aria-hidden="true"></i>',
  memoria: png('critical-thinking-2-solid.svg'),
};
const TIPOS = { ia: 'Orientações', log: 'Logs' };          // a parte da IA
const TIPO1 = { ia: 'Orientação', log: 'Log' };
const ICT = { ia: () => SVG.orientacoes, log: () => SVG.logs };

/* ---------- estado ---------- */
let NOTAS = [], APPS_L = [], CFG = { so_com_notas: false }, SKILLS = null;
let A = null;          // a nota aberta: {id, nota, versao, sujo, timer, salvando, md, novo, grupo, item, lado, carregando}
let BUSCA = '', ACHADOS = null, SK_VER = null, SK_FILTRO = null;
const LS = (k, padrao) => { try { const v = localStorage.getItem(k); return v === null ? padrao : JSON.parse(v); } catch { return padrao; } };
const LSg = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* só preferência */ } };
SK_FILTRO = LS('me-sk', 'usadas');

/* ---------- chamadas ---------- */
async function chamar(url, corpo) {
  const r = await fetch(url, {
    method: corpo === undefined ? 'GET' : 'POST', cache: 'no-store',
    headers: corpo instanceof FormData ? { 'X-Sessao': await token() } : { 'X-Sessao': await token(), 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : corpo instanceof FormData ? corpo : JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({ erro: 'Resposta inválida' }));
  if (!r.ok || j.erro) { const e = new Error(j.erro || ('Erro ' + r.status)); e.status = r.status; e.dados = j; throw e; }
  return j;
}
const meApi = (rota, corpo) => chamar('api.php?' + rota, corpo);
// imagem colada, solta ou escolhida no texto: vai para o servidor (integris-dados/memoria-anexos) e entra como ![[nome]]
function subirImagem(blob, nome) {
  const fd = new FormData();
  const ext = blob.type === 'image/webp' ? '.webp' : blob.type === 'image/jpeg' ? '.jpg' : blob.type === 'image/png' ? '.png' : blob.type === 'image/gif' ? '.gif' : '';
  fd.append('arquivo', blob, nome + ext); fd.append('nome', nome);
  return meApi('a=anexo', fd);
}

/* ---------- ajudantes ---------- */
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const nota = id => NOTAS.find(n => n.id === id);
const app = id => APPS_L.find(a => a.id === id);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function quando(iso) {
  const d = new Date(iso), h = new Date();
  if (!iso || isNaN(d)) return '';
  const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dif = Math.round((dia(h) - dia(d)) / 864e5);
  if (dif === 0) return d.toTimeString().slice(0, 5);
  if (dif === 1) return 'Ontem';
  return `${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() !== h.getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
function dataHora(iso) { const d = new Date(iso); return isNaN(d) ? '' : `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}, ${d.toTimeString().slice(0, 5)}`; }
const ordemNome = (a, b) => a.nome.localeCompare(b.nome, 'pt', { numeric: true });
const daqui = (g, i, l) => NOTAS.filter(n => n.grupo === g && n.item === i && (!l || n.lado === l));
const existe = alvo => { const k = norm(String(alvo || '').split('/').pop().replace(/\.md$/i, '').replace(/[#^].*$/, '')); return NOTAS.some(n => norm(n.nome) === k); };
// a ligação [[Nome]] abre a nota do manual quando há duas com o mesmo nome
const notaPeloNome = alvo => { const k = norm(String(alvo || '').split('/').pop().replace(/\.md$/i, '').replace(/[#^].*$/, '')); const l = NOTAS.filter(n => norm(n.nome) === k); return l.find(n => n.lado === 'oficial') || l[0]; };
const icApp = a => a && a.mini ? png(a.mini) : SVG.nota;
// o lugar do manual (grupo + item): nome e ícone
function lugar(g, i) {
  if (g === 'geral') return { nome: 'Integris', ic: SVG.integris };
  if (g === 'perfil') return { nome: 'Perfis', ic: SVG.perfis };
  const a = app(i); return { nome: a ? a.nome : i, grupoNome: 'Aplicativos', ic: icApp(a) };
}
// a parte da IA: o lugar de uma nota (integris | memor | <id do app>) e o grupo/item onde a nota nova nasce
const lugarIA = n => n.grupo !== 'app' ? 'integris' : n.item === 'memoria' ? 'memor' : n.item;
const giIA = lug => lug === 'integris' ? { g: 'geral', i: 'geral' } : lug === 'memor' ? { g: 'app', i: 'memoria' } : { g: 'app', i: lug };
function nomeIA(lug) {
  if (lug === 'integris') return { nome: 'Integris', ic: SVG.integris };
  if (lug === 'memor') return { nome: 'Memor.ia', ic: SVG.memoria };
  const a = app(lug); return { nome: a ? a.nome : lug, ic: icApp(a) };
}
const notasIA = (t, lug) => NOTAS.filter(n => n.lado === t && (!lug || lugarIA(n) === lug));
// os apps que aparecem na parte da IA: todos (menos a Memor.ia, que tem o seu lugar)
const appsIA = () => APPS_L.filter(a => a.id !== 'memoria');

/* ---------- rotas ---------- */
function rota() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('n/')) return { tipo: 'nota', id: h.slice(2) };
  if (h === 'skills') return { tipo: 'skills' };
  let m = /^ia\/(ia|log)(?:\/([a-z0-9_-]+))?$/.exec(h);
  if (m) return { tipo: 'ia', t: m[1], lug: m[2] || '' };
  m = /^i\/(geral|perfil|app)\/([a-z0-9_-]+)(?:\/(oficial|ia|log))?$/.exec(h);
  if (m) {
    // endereço antigo de antes de 08/12 (#i/<g>/<i>/ia): vai para a parte da IA
    if (m[3] && m[3] !== 'oficial') return { tipo: 'ia', t: m[3], lug: lugarIA({ grupo: m[1], item: m[2] }) };
    return { tipo: 'item', g: m[1], i: m[2] };
  }
  return { tipo: 'item', g: 'geral', i: 'geral' };
}
const ir = h => { if (location.hash.slice(1) === h) seguir(); else location.hash = h; };
// onde estou (para o Nova e para marcar a lateral): {g, i, l} e, na parte da IA, o lugar
function aqui() {
  const v = rota();
  if (v.tipo === 'item') return { g: v.g, i: v.i, l: 'oficial' };
  if (v.tipo === 'ia') { const gi = giIA(v.lug || 'integris'); return { g: gi.g, i: gi.i, l: v.t, lug: v.lug || 'integris' }; }
  const n = A && A.novo ? A : (v.tipo === 'nota' ? nota(v.id) : null);
  if (n) return { g: n.grupo, i: n.item, l: n.lado, lug: n.lado !== 'oficial' ? lugarIA(n) : '' };
  return { g: 'geral', i: 'geral', l: 'oficial' };
}

// a página principal de um lugar do manual (como wiki: clicar no lugar abre direto nela)
function nomePrincipal(g, i) { return g === 'geral' ? 'Integris' : lugar(g, i).nome; }
// quando o nome do app já é o de outra nota (Perfis), a principal do app se chama "<App> - O app"
function paginas(g, i) {
  const base = nomePrincipal(g, i), alvos = [norm(base), norm(base + ' - O app')];
  const peso = n => alvos.includes(norm(n.nome)) ? 1 : 0;
  return daqui(g, i, 'oficial').sort((a, b) => peso(b) - peso(a) || ordemNome(a, b));
}
const principal = (g, i) => paginas(g, i)[0] || null;

/* ---------- lateral: Integris, Perfis, Aplicativos e, embaixo, a parte da IA ---------- */
function desenharLado() {
  const lado = $('#lado');
  const v = rota(), ag = !BUSCA && v.tipo !== 'skills' ? aqui() : null;
  const manual = ag && ag.l === 'oficial';
  const linhaNotas = ns => ns.length > 1 ? `<div class="me-notas">${ns.map(x => `<a class="an-no an-nota${A && A.id === x.id ? ' ativo' : ''}" href="#n/${encodeURIComponent(x.id)}" style="--nivel:1" title="${esc(x.nome)}">${SVG.nota}<span class="an-no-nome">${esc(x.nome)}</span></a>`).join('')}</div>` : '';
  const nav = (g, i, nome, ic) => {
    const ativo = manual && ag.g === g && ag.i === i;
    const n = daqui(g, i, 'oficial').length;
    // as páginas só aparecem quando o lugar tem mais de uma (pedido dele, 30/11/2026)
    return `<a class="tf-nav${ativo ? ' ativo' : ''}" href="#i/${g}/${i}" title="${esc(nome)}">${ic}<span>${esc(nome)}</span><i>${n || ''}</i></a>` + (ativo ? linhaNotas(paginas(g, i)) : '');
  };
  const so = CFG.so_com_notas;
  let h = nav('geral', 'geral', 'Integris', SVG.integris);
  // perfis: uma página só, com o documento que explica o perfil (pedido dele, 30/11/2026)
  h += nav('perfil', 'perfis', 'Perfis', SVG.perfis);
  const aps = APPS_L.filter(a => !so || daqui('app', a.id, 'oficial').length || (manual && ag.g === 'app' && ag.i === a.id));
  if (aps.length) h += `<h6 class="an-lado-tit"><span>Aplicativos</span></h6>` + aps.map(a => nav('app', a.id, a.nome, icApp(a))).join('');
  // a parte da IA: Orientações e Logs (abertos mostram Integris, Memor.ia e cada app) e Skills
  h += `<h6 class="an-lado-tit"><span>IA</span></h6>`;
  for (const t of ['ia', 'log']) {
    const aberto = ag && ag.l === t;
    h += `<a class="tf-nav${v.tipo === 'ia' && v.t === t && !v.lug ? ' ativo' : ''}" href="#ia/${t}" title="${TIPOS[t]} da IA">${ICT[t]()}<span>${TIPOS[t]}</span><i>${notasIA(t).length || ''}</i></a>`;
    if (!aberto) continue;
    const sub = (lug) => {
      const nm = nomeIA(lug), ns = notasIA(t, lug), at = ag.lug === lug;
      return `<a class="an-no me-sub${at ? ' ativo' : ''}" href="#ia/${t}/${lug}" style="--nivel:1" title="${esc(nm.nome)}">${nm.ic}<span class="an-no-nome">${esc(nm.nome)}</span><i>${ns.length || ''}</i></a>` +
        (at ? linhaNotas(ns.slice().sort(ordemNome)).replace(/--nivel:1/g, '--nivel:2') : '');
    };
    const apsIA = appsIA().filter(a => !so || notasIA(t, a.id).length || ag.lug === a.id);
    h += `<div class="me-ia-sub">${sub('integris')}${sub('memor')}<div class="me-ia-tit">Aplicativos</div>${apsIA.map(a => sub(a.id)).join('')}</div>`;
  }
  const nSk = SKILLS ? SKILLS.skills.filter(s => s.usos).length : 0;
  h += `<a class="tf-nav${v.tipo === 'skills' && !BUSCA ? ' ativo' : ''}" href="#skills">${SVG.skills}<span>Skills</span><i>${nSk || ''}</i></a>`;
  const rol = lado.scrollTop;
  lado.innerHTML = h;
  lado.scrollTop = rol;
}

/* ---------- o meio: listas ---------- */
function ondeNota(n) {
  if (n.lado === 'oficial') { const lg = lugar(n.grupo, n.item); return { ic: lg.ic, txt: lg.nome }; }
  const nm = nomeIA(lugarIA(n)); return { ic: nm.ic, txt: `IA · ${TIPOS[n.lado]} · ${nm.nome}` };
}
function linhaNota(n, i, trechos, mostrarOnde) {
  const o = ondeNota(n);
  const sub = trechos && trechos.length ? trechos.map(t => `<span class="an-trecho">${marcarBusca(t)}</span>`).join('') : `<span class="an-resumo">${esc(n.resumo || '')}</span>`;
  return `<a class="an-linha" href="#n/${encodeURIComponent(n.id)}" style="--i:${Math.min(i, 30)}">
    <span class="an-linha-ic">${SVG.nota}</span>
    <span class="an-linha-info"><b>${esc(n.nome)}</b>${sub}
      ${trechos || mostrarOnde ? `<small><span class="me-onde">${o.ic}${esc(o.txt)}</span></small>` : ''}</span>
    <span class="an-linha-dia">${esc(quando(n.mudado))}</span></a>`;
}
function marcarBusca(t) {
  let h = esc(t);
  BUSCA.split(/\s+/).filter(Boolean).forEach(q => {
    const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').map(c => { const b = norm(c); return /[aeiouc]/.test(b) ? `[${b}${{ a: 'áàâãä', e: 'éèêë', i: 'íìîï', o: 'óòôõö', u: 'úùûü', c: 'ç' }[b]}]` : c; }).join('') + ')', 'gi');
    h = h.replace(re, '<mark class="an-achado">$1</mark>');
  });
  return h;
}
const vazio = svg => `<div class="an-vazio">${svg}</div>`;
const btnNova = rot => `<button type="button" class="tf-nova an-nova" data-nova><span class="tf-nova-mais">${SVG.mais}</span><span>${esc(rot)}</span></button>`;
function desenharLista() {
  document.body.classList.add('sem-nota');
  document.body.classList.remove('me-dir');
  $('#direita').innerHTML = '';
  const v = rota(), m = $('#centro');
  if (BUSCA) {
    document.title = 'Busca · Memor.ia · Integris';
    const cab = n => `<header class="tf-cab an-cab"><h1><span>“${esc(BUSCA)}”</span></h1><span class="tf-conta">${n ? `${n} ${n === 1 ? 'nota' : 'notas'}` : ''}</span></header>`;
    if (!ACHADOS) { m.innerHTML = cab(0) + '<div class="tf-carregando"></div>'; return; }
    const ls = ACHADOS.map(x => ({ n: nota(x.id), t: x.trechos })).filter(x => x.n);
    m.innerHTML = cab(ls.length) + (ls.length ? `<div class="an-lista">${ls.map((x, i) => linhaNota(x.n, i, x.t)).join('')}</div>` : vazio(SVG.busca));
    return;
  }
  if (v.tipo === 'skills') return desenharSkills();
  if (v.tipo === 'ia') return desenharIA(v);
  // lugar do manual sem nenhuma página ainda
  const lg = lugar(v.g, v.i);
  document.title = lg.nome + ' · Memor.ia · Integris';
  m.innerHTML = `<header class="tf-cab an-cab"><h1><span class="an-h1-ic me-h1-ic">${lg.ic}</span><span>${esc(lg.nome)}</span></h1></header>${btnNova('Nova página')}`;
}
// a parte da IA: Orientações ou Logs, por Integris, Memor.ia e cada app
function desenharIA(v) {
  const m = $('#centro'), t = v.t;
  const cab = (ic, nome, n) => `<header class="tf-cab an-cab"><h1><span class="an-h1-ic me-h1-ic">${ic}</span><span>${nome}</span></h1><span class="tf-conta">${n ? `${n} ${n === 1 ? 'nota' : 'notas'}` : ''}</span></header>`;
  const ord = l => l.slice().sort(t === 'log' ? (a, b) => b.nome.localeCompare(a.nome, 'pt', { numeric: true }) : ordemNome);
  if (v.lug) {
    const nm = nomeIA(v.lug), l = ord(notasIA(t, v.lug));
    document.title = `${TIPOS[t]} · ${nm.nome} · Memor.ia`;
    m.innerHTML = cab(nm.ic, `<small class="an-h1-cam">IA › ${TIPOS[t]} ›</small> ${esc(nm.nome)}`, l.length) + btnNova(t === 'log' ? 'Novo log' : 'Nova orientação') +
      (l.length ? `<div class="an-lista">${l.map((n, i) => linhaNota(n, i)).join('')}</div>` : '');
    return;
  }
  document.title = `${TIPOS[t]} · Memor.ia`;
  const grupo = (lug) => { const nm = nomeIA(lug), l = ord(notasIA(t, lug)); return l.length ? `<section class="me-sk-grupo"><a class="me-ia-grupo" href="#ia/${t}/${lug}">${nm.ic}<span>${esc(nm.nome)}</span><i>${l.length}</i></a><div class="an-lista">${l.map((n, i) => linhaNota(n, i)).join('')}</div></section>` : ''; };
  const corpo = grupo('integris') + grupo('memor') + appsIA().map(a => grupo(a.id)).join('');
  m.innerHTML = cab(ICT[t](), TIPOS[t], notasIA(t).length) + (corpo || vazio(ICT[t]()));
}
// o fundo da escolhida desliza até a outra (Kit UI, kit-comum.js: segDeslizar)
function segDeslizar(nav) {
  if (nav.querySelector(':scope > .seg-fundo')) return;
  const f = document.createElement('i'); f.className = 'seg-fundo'; nav.prepend(f); nav.classList.add('desliza');
  let visto = false;
  const por = (animar = true) => {
    const a = nav.querySelector(':scope > .ativo');
    if (!a || !a.offsetWidth) { f.style.opacity = 0; visto = false; return; }
    const pula = !animar || !visto;
    if (pula) f.style.transition = 'none';
    f.style.width = a.offsetWidth + 'px'; f.style.transform = `translateX(${a.offsetLeft}px)`; f.style.opacity = 1;
    if (pula) { f.offsetWidth; f.style.transition = ''; }
    visto = true;
  };
  new MutationObserver(() => por()).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
  new ResizeObserver(() => por()).observe(nav);
  por(false);
}

/* ---------- Skills: todas as que a IA tem e quantas vezes usou cada uma (skills.json, gerado no PC) ---------- */
async function carregarSkills() {
  try { SKILLS = await meApi('a=skills'); } catch (e) { SKILLS = { skills: [] }; selo('erro', e.message); }
  if (!Array.isArray(SKILLS.skills)) SKILLS.skills = [];
}
function desenharSkills() {
  document.title = 'Skills · Memor.ia · Integris';
  const m = $('#centro');
  if (!SKILLS) { m.innerHTML = '<div class="tf-carregando"></div>'; carregarSkills().then(() => { desenharLado(); if (rota().tipo === 'skills' && !BUSCA) desenharSkills(); }); return; }
  const todas = SKILLS.skills;
  const usadas = todas.filter(s => s.usos);
  const l = (SK_FILTRO === 'usadas' ? usadas : todas).slice().sort((a, b) => (b.usos || 0) - (a.usos || 0) || a.nome.localeCompare(b.nome, 'pt'));
  const grupos = [];
  l.forEach(s => { let g = grupos.find(x => x.nome === s.origem); if (!g) grupos.push(g = { nome: s.origem, l: [] }); g.l.push(s); });
  const seg = `<nav class="seg me-seg" data-seg-sk><button type="button" class="${SK_FILTRO === 'usadas' ? 'ativo' : ''}" data-sk="usadas" title="Ver só as skills que a IA já usou">Usadas<i>${usadas.length || ''}</i></button><button type="button" class="${SK_FILTRO === 'todas' ? 'ativo' : ''}" data-sk="todas" title="Ver todas as skills que a IA tem">Todas<i>${todas.length || ''}</i></button></nav>`;
  m.innerHTML = `<header class="tf-cab an-cab"><h1><span class="an-h1-ic me-h1-ic">${SVG.skills}</span><span>Skills</span></h1>${SKILLS.gerado ? `<span class="tf-conta" title="Quando a lista foi atualizada no PC">${esc(dataHora(SKILLS.gerado))}</span>` : ''}<span class="an-espaco"></span>${seg}</header>` +
    (l.length ? grupos.map(g => `<section class="me-sk-grupo"><h6 class="me-sk-tit">${esc(g.nome)}</h6><div class="an-lista">${g.l.map((s, i) => `
      <button type="button" class="an-linha me-sk${SK_VER === s.id ? ' ativo' : ''}" data-skill="${esc(s.id)}" style="--i:${Math.min(i, 30)}">
        <span class="an-linha-ic">${SVG.skills}</span>
        <span class="an-linha-info"><b>${esc(s.nome)}</b><span class="an-resumo">${esc(s.desc || '')}</span></span>
        <span class="me-sk-usos${s.usos ? '' : ' zero'}" title="${s.usos ? `Usada ${s.usos} ${s.usos === 1 ? 'vez' : 'vezes'}${s.ultima ? ', a última em ' + esc(dataHora(s.ultima)) : ''}` : 'Ainda não usada'}"><b>${s.usos || 0}</b><small>${s.ultima ? esc(quando(s.ultima)) : ''}</small></span>
      </button>`).join('')}</div></section>`).join('') : vazio(SVG.skills));
  $$('.seg', m).forEach(segDeslizar);
  desenharSkill();
}
// a skill escolhida, no painel da direita: o que faz, onde está e onde foi usada
function desenharSkill() {
  const d = $('#direita');
  const s = SKILLS && SKILLS.skills.find(x => x.id === SK_VER);
  document.body.classList.toggle('me-dir', !!s);
  if (!s) { d.innerHTML = ''; return; }
  const onde = (s.onde || []).slice().sort((a, b) => String(b.ultima).localeCompare(String(a.ultima)));
  d.innerHTML = `<div class="an-dir-cab"><span class="me-dir-tit">${SVG.skills}<b>${esc(s.nome)}</b></span><span class="an-espaco"></span><button type="button" class="btn-icone an-dir-fechar" data-fechar-skill title="Fechar os dados da skill">${SVG.fechar}</button></div>
    <div class="an-dir-corpo">
      <p class="me-sk-desc">${esc(s.desc || '')}</p>
      <div class="an-info">
        <div><span>Usos</span><b>${s.usos || 0}</b></div>
        <div><span>Última vez</span><b>${s.ultima ? esc(quando(s.ultima)) : '—'}</b></div>
        <div class="largo"><span>Origem</span><b>${esc(s.origem || '')}</b></div>
        ${s.caminho ? `<div class="largo me-cam"><span>Arquivo</span><b title="${esc(s.caminho)}">${esc(s.caminho)}</b></div>` : ''}
      </div>
      ${onde.length ? `<h6 class="me-sk-tit">Onde foi usada</h6><div class="me-onde-lista">${onde.map(o => `<div><b title="${esc(o.projeto)}">${esc(o.projeto)}</b><span>${o.usos}× · ${esc(quando(o.ultima))}</span></div>`).join('')}</div>` : ''}
    </div>`;
}

/* ---------- o meio: a nota ---------- */
function montarNota() {
  document.body.classList.remove('sem-nota', 'me-dir');
  $('#centro').innerHTML = `<div class="an-barra" id="an-barra"></div>
    <div class="an-folha" id="an-folha"><article class="an-pagina">
      <div class="an-caminho" id="an-caminho"></div>
      <h1 class="an-titulo" id="an-titulo" spellcheck="false" data-placeholder="Sem título"></h1>
      <div id="an-texto"><div class="tf-carregando"></div></div>
    </article></div>`;
}
function desenharCaminho() {
  const c = $('#an-caminho'); if (!c || !A) return;
  const n = A.novo ? A : nota(A.id) || A;
  if (n.lado !== 'oficial') {
    const lug = lugarIA(n), nm = nomeIA(lug);
    c.innerHTML = `<span>IA</span><i>›</i><a href="#ia/${n.lado}">${TIPOS[n.lado]}</a><i>›</i><a href="#ia/${n.lado}/${lug}">${esc(nm.nome)}</a>`;
    return;
  }
  const lg = lugar(n.grupo, n.item);
  c.innerHTML = `${lg.grupoNome ? `<span>${esc(lg.grupoNome)}</span><i>›</i>` : ''}<a href="#i/${n.grupo}/${n.item}">${esc(lg.nome)}</a>`;
}
async function abrirNota(id) {
  if (A && A.id === id && !A.novo) return;
  fecharNota();
  const meta = nota(id);
  A = Object.assign({ id, nota: meta || null, carregando: true }, meta ? { grupo: meta.grupo, item: meta.item, lado: meta.lado } : {});
  montarNota();
  $('#an-titulo').textContent = meta ? meta.nome : '';
  document.title = (meta ? meta.nome : 'Nota') + ' · Memor.ia';
  desenharCaminho(); desenharLado(); desenharDireita();
  let r;
  try { r = await meApi('a=nota&id=' + encodeURIComponent(id)); }
  catch (e) { if (!A || A.id !== id) return; $('#an-texto').innerHTML = vazio(SVG.nota); selo('erro', e.message); return; }
  if (!A || A.id !== id) return;
  guardarNota(r.nota);
  Object.assign(A, { nota: r.nota, versao: r.versao, carregando: false, grupo: r.nota.grupo, item: r.nota.item, lado: r.nota.lado });
  ligarEditor(r.md, r.imagens);
}
// nota nova: nasce no primeiro texto (ou no nome), no lugar que está aberto
function novaNota() {
  const ag = aqui();
  fecharNota();
  if (BUSCA) { BUSCA = ''; ACHADOS = null; $('#busca').value = ''; }
  A = { id: null, novo: true, grupo: ag.g, item: ag.i, lado: ag.l, nota: null };
  const volta = ag.l === 'oficial' ? `#i/${ag.g}/${ag.i}` : `#ia/${ag.l}/${ag.lug || 'integris'}`;
  history.replaceState(null, '', location.pathname + location.search + volta);
  montarNota();
  document.title = 'Nota nova · Memor.ia';
  ligarEditor('');
  desenharCaminho();
  setTimeout(() => $('#an-titulo') && $('#an-titulo').focus(), 30);
}
function ligarEditor(md, imagens) {
  const caixa = $('#an-texto'); if (!caixa) return;
  caixa.innerHTML = '';
  const el = document.createElement('div'); caixa.appendChild(el);
  Editor.abrir(el, {
    mudou: () => mudou(),
    notas: () => NOTAS.map(n => ({ nome: n.nome, caminho: ondeNota(n).txt, mudado: n.mudado })),
    existe,
    abrirLigacao: (alvo, novaAba) => { const n = notaPeloNome(alvo); if (!n) return; if (novaAba) window.open('#n/' + encodeURIComponent(n.id), '_blank', 'noopener'); else ir('n/' + encodeURIComponent(n.id)); },
    abrirEtiqueta: t => { $('#busca').value = '#' + t; BUSCA = '#' + t; aplicarBusca(true); },
    erro: msg => selo('erro', msg),
    subirImagem,
  });
  Editor.carregar(md, imagens || {});
  Editor.barra($('#an-barra'));
  const tt = $('#an-titulo');
  tt.setAttribute('contenteditable', 'plaintext-only');
  if (A.novo) tt.textContent = '';
  desenharLado(); desenharDireita();
}
function fecharNota() {
  if (!A) return;
  const Q = A;
  if (!Q.carregando && Editor.aberto()) {
    const t = lerTitulo();
    if (Q.novo) { if (Q.sujo || t) { Q.md = Editor.md(); Q.nomePedido = t; gravar(Q, false, true); } }
    else {
      if (t && t !== (nota(Q.id) || {}).nome) Q.nomePedido = t;
      if (Q.sujo || Q.nomePedido) { Q.md = Q.sujo ? Editor.md() : undefined; clearTimeout(Q.timer); gravar(Q, false, true); }
    }
  }
  Editor.fechar();
  A = null;
}
const lerTitulo = () => { const t = $('#an-titulo'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; };
function guardarNota(n) { const i = NOTAS.findIndex(x => x.id === n.id); if (i >= 0) NOTAS[i] = n; else NOTAS.push(n); }

/* ---------- salvar ---------- */
let tCont = 0;
function mudou() {
  if (!A || A.carregando) return;
  A.sujo = true; marcarSalvar();
  clearTimeout(A.timer); A.timer = setTimeout(() => gravar(A), 900);
  clearTimeout(tCont); tCont = setTimeout(atualizarContagem, 700);
}
async function gravar(Q, forcar, fechando) {
  if (!Q) return;
  if (Q.salvando) { Q.denovo = true; return; }
  if (Q === A && Editor.aberto() && !fechando) { if (Q.sujo) Q.md = Editor.md(); const t = lerTitulo(); if (t && (Q.novo || t !== (nota(Q.id) || {}).nome)) Q.nomePedido = t; }
  if (!Q.sujo && !Q.nomePedido && !Q.extra && !forcar) return;
  const corpo = Object.assign({}, Q.extra || {});
  if (Q.novo) Object.assign(corpo, { md: Q.md ?? '', nome: Q.nomePedido || 'Sem título', grupo: Q.grupo, item: Q.item, lado: corpo.lado || Q.lado });
  else {
    corpo.id = Q.id;
    if (Q.sujo && Q.md !== undefined) { corpo.md = Q.md; corpo.versao = Q.versao; }
    if (Q.nomePedido) corpo.nome = Q.nomePedido;
    if (forcar) corpo.forcar = true;
  }
  Q.salvando = true; const eraSujo = Q.sujo; Q.sujo = false; const extra = Q.extra; Q.extra = null; const pedido = Q.nomePedido; Q.nomePedido = '';
  marcarSalvar();
  try {
    const r = await meApi('a=salvar', corpo);
    if (r.antes && r.antes !== r.nota.id) NOTAS = NOTAS.filter(n => n.id !== r.antes);
    guardarNota(r.nota);
    const trocou = Q.id !== r.nota.id;
    Object.assign(Q, { novo: false, id: r.nota.id, nota: r.nota, versao: r.versao || Q.versao, grupo: r.nota.grupo, item: r.nota.item, lado: r.nota.lado });
    if (Q === A) {
      if (trocou) history.replaceState(null, '', location.pathname + location.search + '#n/' + encodeURIComponent(Q.id));
      const tt = $('#an-titulo');
      if (tt && document.activeElement !== tt && r.nota.nome !== lerTitulo()) tt.textContent = r.nota.nome;
      document.title = r.nota.nome + ' · Memor.ia';
      Editor.marcarFaltando && Editor.marcarFaltando(existe);
      desenharCaminho(); desenharNotaDir();
    }
    desenharLado();
  } catch (e) {
    if (e.status === 409 && e.dados && e.dados.mudou) { Q.sujo = true; Q.salvando = false; marcarSalvar(); conflito(Q, e.dados); return; }
    Q.sujo = Q.sujo || eraSujo; if (extra) Q.extra = Object.assign({}, extra, Q.extra || {}); if (pedido && !Q.nomePedido) Q.nomePedido = pedido;
    selo('erro', e.message);
  }
  Q.salvando = false; marcarSalvar();
  if (Q.denovo) { Q.denovo = false; gravar(Q); }
}
function marcarSalvar() {
  const b = $('#an-salvar'); if (!b) return;
  const est = !A ? '' : A.salvando ? 'salvando' : (A.sujo || A.nomePedido) ? 'sujo' : 'salvo';
  b.dataset.estado = est;
  b.title = est === 'salvando' ? 'Salvando a nota' : est === 'sujo' ? 'Salvar a nota agora (Ctrl+S)' : 'A nota está salva';
}
// a nota mudou em outro lugar (a IA, outra aba): escolher qual fica
function conflito(Q, d) {
  const j = janela('A nota mudou em outro lugar', `<div class="an-conflito">
      <div class="an-conflito-btns"><button type="button" class="btn txt" data-ficar="la">Ficar com a de lá</button><button type="button" class="btn txt primario" data-ficar="minha">Ficar com a minha</button></div></div>`, 'an-jan-conflito');
  j.f.addEventListener('click', e => {
    const b = e.target.closest('[data-ficar]'); if (!b) return;
    j.fechar();
    if (b.dataset.ficar === 'minha') gravar(Q, true);
    else { Q.sujo = false; Q.versao = d.versao; if (Q === A) { Editor.carregar(d.md, d.imagens || {}); marcarSalvar(); } }
  });
}

/* ---------- direita: os dados da nota, a lixeira e o Salvar ---------- */
function desenharDireita() {
  const d = $('#direita');
  if (!A) { d.innerHTML = ''; return; }
  d.innerHTML = `<div class="an-dir-cab"><span class="me-dir-tit">${SVG.info}<b>Nota</b></span>
      <span class="an-espaco"></span><button type="button" class="btn-icone an-dir-fechar" data-painel="dir" title="Esconder o painel da nota">${SVG.fechar}</button></div>
    <div class="an-dir-corpo" id="dir-corpo"></div>
    <footer class="an-dir-pe" id="dir-pe"></footer>`;
  desenharNotaDir(); desenharPe();
}
function desenharNotaDir() {
  const c = $('#dir-corpo'); if (!c || !A) return;
  if (A.carregando || !Editor.aberto()) { c.innerHTML = '<div class="tf-carregando"></div>'; return; }
  const n = A.novo ? null : nota(A.id);
  const lado = (A.extra && A.extra.lado) || A.lado;
  const cont = Editor.contagem();
  const o = ondeNota({ grupo: A.grupo, item: A.item, lado: A.lado });
  const vai = Editor.ligacoes();
  // nota da parte da IA: muda entre Orientação e Log
  const tipo = lado !== 'oficial' ? `<div class="an-campos"><label class="rot">Tipo</label>
      <nav class="seg me-seg me-seg-largo" data-mover-tipo>${Object.keys(TIPO1).map(k => `<button type="button" class="${lado === k ? 'ativo' : ''}" data-mover="${k}" title="Passar a nota para ${TIPOS[k]} da IA">${TIPO1[k]}</button>`).join('')}</nav></div>` : '';
  c.innerHTML = `${tipo}
    <div class="an-info">
      <div><span>Palavras</span><b data-cont-pal>${cont.palavras.toLocaleString('pt-BR')}</b></div>
      <div><span>Leitura</span><b data-cont-min>${cont.minutos} min</b></div>
      <div class="largo"><span>Lugar</span><b>${esc(o.txt)}</b></div>
      ${n ? `<div class="largo"><span>Mudada</span><b>${esc(dataHora(n.mudado))}</b></div>` : ''}
    </div>
    ${vai.length ? `<h6 class="me-sk-tit">Ligações</h6><div class="me-ligs">${vai.map(x => { const k = notaPeloNome(x); return k ? `<a href="#n/${encodeURIComponent(k.id)}">${SVG.nota}<span>${esc(x)}</span></a>` : `<span class="falta">${SVG.nota}<span>${esc(x)}</span></span>`; }).join('')}</div>` : ''}`;
  $$('.seg', c).forEach(segDeslizar);
}
function atualizarContagem() {
  if (!Editor.aberto()) return;
  const c = Editor.contagem();
  const p = $('[data-cont-pal]'), m = $('[data-cont-min]');
  if (p) p.textContent = c.palavras.toLocaleString('pt-BR');
  if (m) m.textContent = c.minutos + ' min';
}
function desenharPe() {
  const p = $('#dir-pe'); if (!p || !A) return;
  p.innerHTML = `${!A.novo ? `<button type="button" class="btn-icone" data-apagar title="Excluir a nota (vai para a lixeira da Memor.ia)">${SVG.lixo}</button>` : ''}
    <span class="an-espaco"></span>
    <button type="button" class="btn txt primario an-salvar" id="an-salvar" data-salvar>${IC_ACOES.salvar}<span>Salvar</span></button>`;
  marcarSalvar();
}
// excluir: dupla confirmação no próprio rodapé
function pedirExcluir() {
  const p = $('#dir-pe'); if (!p || !A || A.novo) return;
  p.innerHTML = `<b class="me-excluir">Excluir de vez?</b><span class="an-espaco"></span><button type="button" class="btn txt" data-nao>Não</button><button type="button" class="btn txt perigo" data-excluir>Excluir</button>`;
}

/* ---------- janela (desfoca o fundo, como todas do Integris) ---------- */
function janela(titulo, corpoHtml, classe = '') {
  const f = document.createElement('div');
  f.id = 'folha-fundo';
  f.className = 'an-fundo';
  f.innerHTML = `<div class="janela an-jan ${classe}" role="dialog" aria-label="${esc(titulo)}">
    <header class="janela-barra"><div class="janela-titulo"><b>${esc(titulo)}</b></div><button type="button" class="btn-icone" data-jan-fechar title="Fechar a janela">${SVG.fechar}</button></header>
    <div class="an-jan-corpo">${corpoHtml}</div></div>`;
  document.body.appendChild(f);
  requestAnimationFrame(() => f.classList.add('aberta'));
  const tecla = e => { if (e.key === 'Escape' && !document.querySelector('.sel-int.aberto')) { e.stopPropagation(); fechar(); } };
  function fechar() { f.classList.remove('aberta'); setTimeout(() => f.remove(), 220); document.removeEventListener('keydown', tecla, true); }
  document.addEventListener('keydown', tecla, true);
  f.addEventListener('mousedown', e => { if (e.target === f) fechar(); });
  f.addEventListener('click', e => { if (e.target.closest('[data-jan-fechar]')) fechar(); });
  if (typeof INTEGRIS_UM_ABERTO === 'function') INTEGRIS_UM_ABERTO('memoria-janela', fechar);
  return { f, fechar };
}

/* ---------- Configurações ---------- */
function abrirConfig() {
  const j = janela('Configurações', `<div class="an-cfg">
      <h6>Barra lateral</h6>
      <button type="button" class="tf-interruptor ${CFG.so_com_notas ? 'ligado' : ''}" data-cf-so>${SVG.nota}<span>Só aplicativos com notas</span><i></i></button>
    </div>`, 'an-jan-config');
  j.f.addEventListener('click', async e => {
    const b = e.target.closest('[data-cf-so]'); if (!b) return;
    b.classList.toggle('ligado');
    CFG.so_com_notas = b.classList.contains('ligado');
    desenharLado();
    try { CFG = await meApi('a=config', { so_com_notas: CFG.so_com_notas }); } catch (x) { selo('erro', x.message); }
  });
  chaveIA(j.f.querySelector('.an-cfg'));
}

/* ---------- chave da IA (09/12/2026) ----------
   A IA (o Claude) entra pela ia.php com esta chave: lê tudo, mas só escreve em Orientações e Logs,
   nunca no oficial e nunca apaga. O servidor guarda só o hash: a chave aparece uma vez, ao gerar. */
const iaApi = corpo => chamar('ia.php?a=chave', corpo);
async function chaveIA(caixa) {
  if (!caixa) return;
  const sec = document.createElement('div');
  sec.className = 'me-chave';
  sec.innerHTML = `<h6>Chave da IA</h6><div class="me-chave-caixa"><p>Carregando…</p></div>`;
  caixa.appendChild(sec);
  const c = sec.querySelector('.me-chave-caixa');
  let info;
  try { info = await iaApi(); } catch (x) { if (x.status === 403) { sec.remove(); return; } c.innerHTML = `<p>${esc(x.message)}</p>`; return; }
  const explica = 'Com a chave, a IA lê a Memor.ia e escreve só em Orientações e Logs. Ela nunca mexe no oficial e nunca apaga nada.';
  const desenhar = (nova) => {
    if (nova) {
      c.innerHTML = `<p>Copie agora: depois de fechar, a chave não aparece de novo.</p>
        <div class="me-chave-valor"><code>${esc(nova)}</code><button type="button" class="btn txt primario" data-ch-copiar>Copiar</button></div>`;
      return;
    }
    if (!info.existe) {
      c.innerHTML = `<p>${explica}</p><div class="an-conflito-btns"><button type="button" class="btn txt primario" data-ch-gerar>Gerar chave</button></div>`;
      return;
    }
    const usada = info.usada ? `Usada pela última vez em ${esc(dataHora(info.usada))}.` : 'Ainda não foi usada.';
    const grav = info.gravacoes ? ` ${info.gravacoes} ${info.gravacoes === 1 ? 'gravação' : 'gravações'}.` : '';
    c.innerHTML = `<p>Chave ativa, criada em ${esc(dataHora(info.criada))}. ${usada}${grav}</p>
      <div class="an-conflito-btns" data-ch-btns><button type="button" class="btn txt" data-ch-gerar>Gerar outra</button><button type="button" class="btn txt perigo" data-ch-apagar>Apagar</button></div>`;
  };
  desenhar();
  sec.addEventListener('click', async e => {
    const copiar = e.target.closest('[data-ch-copiar]');
    if (copiar) {
      const v = sec.querySelector('.me-chave-valor code').textContent;
      try { await navigator.clipboard.writeText(v); copiar.textContent = 'Copiada'; }
      catch { const r = document.createRange(); r.selectNodeContents(sec.querySelector('.me-chave-valor code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); selo('erro', 'Não deu para copiar sozinho: a chave ficou selecionada, use Ctrl+C.'); }
      return;
    }
    const gerar = e.target.closest('[data-ch-gerar]');
    if (gerar) {
      if (info.existe && !gerar.dataset.certeza) {
        gerar.dataset.certeza = '1'; gerar.textContent = 'A antiga para de funcionar. Gerar?'; return;
      }
      gerar.disabled = true;
      try { const r = await iaApi({ acao: 'gerar' }); info = await iaApi(); desenhar(r.chave); }
      catch (x) { gerar.disabled = false; selo('erro', x.message); }
      return;
    }
    if (e.target.closest('[data-ch-apagar]')) {
      const btns = sec.querySelector('[data-ch-btns]');
      btns.innerHTML = `<span class="me-chave-pergunta">Apagar a chave? A IA perde o acesso.</span><button type="button" class="btn txt" data-ch-nao>Não</button><button type="button" class="btn txt perigo" data-ch-sim>Apagar</button>`;
      return;
    }
    if (e.target.closest('[data-ch-nao]')) { desenhar(); return; }
    const sim = e.target.closest('[data-ch-sim]');
    if (sim) {
      sim.disabled = true;
      try { await iaApi({ acao: 'apagar' }); info = { existe: false }; desenhar(); selo('ok', 'Chave apagada.'); }
      catch (x) { sim.disabled = false; selo('erro', x.message); }
    }
  });
}

/* ---------- desenhar ---------- */
function seguir() {
  const v = rota();
  document.body.classList.remove('menu-aberto');
  if (BUSCA) { desenharLado(); desenharLista(); return; }
  if (v.tipo === 'nota') { abrirNota(v.id); return; }
  const ag = aqui();
  if (A && !(A.novo && ag.g === A.grupo && ag.i === A.item && ag.l === A.lado)) fecharNota();
  if (A && A.novo) return;
  if (v.tipo !== 'skills') SK_VER = null;
  // lugar do manual com páginas: abre direto a principal
  if (v.tipo === 'item') { const p = principal(v.g, v.i); if (p) { history.replaceState(null, '', location.pathname + location.search + '#n/' + encodeURIComponent(p.id)); abrirNota(p.id); return; } }
  desenharLado(); desenharLista();
  $('#centro').scrollTop = 0;
}
window.addEventListener('hashchange', () => {
  if (BUSCA) { BUSCA = ''; ACHADOS = null; $('#busca').value = ''; }
  document.body.classList.remove('menu-aberto', 'dir-aberta');
  seguir();
  mostrarAtivo();
});
// a lateral rola até o lugar aberto (a parte da IA fica embaixo, depois de todos os apps)
function mostrarAtivo() { setTimeout(() => { const a = $('#lado .me-sub.ativo') || $('#lado .tf-nav.ativo'); if (a) a.scrollIntoView({ block: 'nearest' }); }, 60); }

/* ---------- busca: barra de carregar enquanto digita; resultado 1 s depois de parar ou no Enter ---------- */
let esperaBusca = 0, nBusca = 0;
async function aplicarBusca(agora) {
  clearTimeout(esperaBusca);
  const q = $('#busca').value.trim();
  const caixa = $('.an-busca');
  if (!q) { caixa.classList.remove('buscando'); if (BUSCA) { BUSCA = ''; ACHADOS = null; seguir(); } return; }
  caixa.classList.add('buscando');
  const vai = async () => {
    const k = ++nBusca;
    if (A) fecharNota();
    BUSCA = q; ACHADOS = null; desenharLado(); desenharLista();
    try { const r = await meApi('a=busca&q=' + encodeURIComponent(q.replace(/^#/, ''))); if (k !== nBusca) return; ACHADOS = r; }
    catch (e) { if (k !== nBusca) return; ACHADOS = []; selo('erro', e.message); }
    caixa.classList.remove('buscando');
    desenharLista();
  };
  if (agora) vai(); else esperaBusca = setTimeout(vai, 1000);
}
$('#busca').addEventListener('input', () => aplicarBusca(false));
$('#busca').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); aplicarBusca(true); } if (e.key === 'Escape') { $('#busca').value = ''; aplicarBusca(true); } });

/* ---------- eventos ---------- */
function alternarPainel(q) {
  const estreito = matchMedia('(max-width: 860px)').matches;
  if (q === 'esq') {
    if (estreito) { document.body.classList.toggle('menu-aberto'); document.body.classList.remove('dir-aberta'); return; }
    document.body.classList.toggle('sem-lado'); LSg('me-sem-lado', document.body.classList.contains('sem-lado'));
  } else {
    if (matchMedia('(max-width: 1100px)').matches) { document.body.classList.toggle('dir-aberta'); document.body.classList.remove('menu-aberto'); return; }
    document.body.classList.toggle('sem-dir'); LSg('me-sem-dir', document.body.classList.contains('sem-dir'));
  }
}
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#btn-menu')) return alternarPainel('esq');
  if (t.closest('#lado-fundo')) { document.body.classList.remove('menu-aberto', 'dir-aberta'); return; }
  if (t.closest('#btn-config')) return abrirConfig();
  if (t.closest('#btn-novo') || t.closest('[data-nova]')) return novaNota();
  const pn = t.closest('[data-painel]'); if (pn) return alternarPainel(pn.dataset.painel);
  const sk = t.closest('[data-seg-sk] [data-sk]');
  if (sk) { SK_FILTRO = sk.dataset.sk; LSg('me-sk', SK_FILTRO); return desenharSkills(); }
  const so = t.closest('[data-skill]');
  if (so) { SK_VER = SK_VER === so.dataset.skill ? null : so.dataset.skill; $$('[data-skill]').forEach(b => b.classList.toggle('ativo', b.dataset.skill === SK_VER)); if (matchMedia('(max-width: 1100px)').matches && SK_VER) document.body.classList.add('dir-aberta'); return desenharSkill(); }
  if (t.closest('[data-fechar-skill]')) { SK_VER = null; $$('[data-skill]').forEach(b => b.classList.remove('ativo')); document.body.classList.remove('dir-aberta'); return desenharSkill(); }
  const mv = t.closest('[data-mover-tipo] [data-mover]');
  if (mv && A) {
    const l = mv.dataset.mover; if (l === ((A.extra && A.extra.lado) || A.lado)) return;
    $$('[data-mover]').forEach(b => b.classList.toggle('ativo', b === mv));
    if (A.novo) { A.lado = l; desenharCaminho(); desenharLado(); return; }
    A.extra = Object.assign({}, A.extra || {}, { lado: l }); gravar(A, true);
    return;
  }
  if (t.closest('[data-salvar]')) { if (A) { clearTimeout(A.timer); gravar(A, !A.novo); } return; }
  if (t.closest('[data-apagar]')) return pedirExcluir();
  if (t.closest('[data-nao]')) return desenharPe();
  if (t.closest('[data-excluir]') && A && !A.novo) {
    const Q = A, volta = Q.lado === 'oficial' ? `i/${Q.grupo}/${Q.item}` : `ia/${Q.lado}/${lugarIA(Q)}`;
    clearTimeout(Q.timer);
    meApi('a=excluir', { id: Q.id }).then(() => { NOTAS = NOTAS.filter(n => n.id !== Q.id); Editor.fechar(); A = null; ir(volta); }).catch(x => selo('erro', x.message));
    return;
  }
  // clicar num link da lateral no celular fecha o menu
  if (t.closest('#lado a')) document.body.classList.remove('menu-aberto');
});
// o título: Enter vai para o texto; mudar o título grava o nome
document.addEventListener('keydown', e => {
  if (e.target.id === 'an-titulo' && e.key === 'Enter') { e.preventDefault(); Editor.focar(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (A) { clearTimeout(A.timer); gravar(A, !A.novo); } return; }
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'n') { e.preventDefault(); novaNota(); }
});
document.addEventListener('input', e => { if (e.target.id === 'an-titulo' && A) mudou(); });
window.addEventListener('beforeunload', e => { if (A && (A.sujo || A.salvando)) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- começar ---------- */
(async () => {
  if (!(await entrar())) return;
  if (!SESSAO.admin) { $('#centro').innerHTML = vazio(SVG.memoria); return; }
  $('#btn-menu').innerHTML = SVG.menu;
  $('#btn-novo').innerHTML = SVG.mais + '<span>Nova</span>';
  $('#btn-config').innerHTML = IC_ACOES.config;
  $('#ic-busca').innerHTML = SVG.busca;
  // o ícone escolhido no DEV (enquanto não tem, fica a letra)
  fetch('/inicio/icones/apps/atuais.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
    const ic = j && j.memoria && j.memoria.icone; if (!ic) return;
    const s = $('#me-marca-ic'); s.classList.remove('sem-img'); s.removeAttribute('style'); s.innerHTML = `<img src="/${esc(ic)}" alt="">`;
    $('#me-favicon').href = '/' + ic;
  }).catch(() => { });
  if (LS('me-sem-lado', false)) document.body.classList.add('sem-lado');
  if (LS('me-sem-dir', false)) document.body.classList.add('sem-dir');
  if (typeof LateralAjustavel !== 'undefined') {
    LateralAjustavel.ligar({ chave: 'memoria-lado', variavel: '--an-lado', padrao: 280, min: 220, max: 440, lado: 'esquerda', elemento: () => $('#lado'), ativo: () => matchMedia('(min-width: 861px)').matches && !document.body.classList.contains('sem-lado') });
    LateralAjustavel.ligar({ chave: 'memoria-dir', variavel: '--an-dir', padrao: 340, min: 300, max: 540, lado: 'direita', elemento: () => $('#direita'), ativo: () => matchMedia('(min-width: 1101px)').matches && !document.body.classList.contains('sem-dir') && !document.body.classList.contains('sem-nota') });
  }
  // todo app do catálogo que abre por endereço (Online, Ajustando, Finalizado...), com o mini ícone que o DEV escolheu
  const CAT = listaApps();
  // (o "Integris" do catálogo é a área de trabalho: já é o primeiro item da lateral)
  APPS_L = CAT.filter(a => a.url && a.ativo !== false && a.id !== 'integris');
  const [lr] = await Promise.allSettled([meApi('a=lista')]);
  if (lr.status === 'rejected') { selo('erro', lr.reason.message); $('#centro').innerHTML = vazio(SVG.memoria); return; }
  NOTAS = lr.value.notas || []; CFG = lr.value.config || CFG;
  // nota de um app que saiu do catálogo continua aparecendo
  NOTAS.forEach(n => { if (n.grupo === 'app' && !app(n.item)) APPS_L.push(CAT.find(a => a.id === n.item) || { id: n.item, nome: n.item }); });
  carregarSkills().then(desenharLado);
  seguir();
})();
