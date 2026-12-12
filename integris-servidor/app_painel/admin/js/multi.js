/* Painéis (12/12/2026): um Admin, vários painéis (TV, PC e celular).
   O painel principal é a TV de hoje: canais, telas e o "Onde aparece" dele continuam nos mesmos campos de sempre
   (D.canais, D.paineis, x.canais e x.foraDoInicio) e ele continua publicando pelo dados.php. Os painéis novos ficam em
   D.multi.paineis, cada um com os seus canais, as suas telas e o seu "onde" ({ id do item: [canais] }); o nome e o tipo do
   principal ficam em D.multi.principal. x.foraDoPrincipal (novo, opcional) tira o item do principal.
   Nada do que já estava cadastrado muda de lugar: sem D.multi, o Admin fica como era (um painel só). */
'use strict';

// ícones Streamline Flex Solid (conjunto gratuito, CC BY 4.0) que o app da TV não tem
Object.assign(ICONES, {
  pc: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M.63 2.119A1.776 1.776 0 0 1 2.441.604C3.91.656 5.432.698 7 .698s3.088-.022 4.538-.082a1.786 1.786 0 0 1 1.836 1.519l.036.237c.14.93.297 1.96.297 3.017c0 1.058-.156 2.087-.298 3.018l-.037.247a1.78 1.78 0 0 1-1.82 1.516a125 125 0 0 0-3.302-.082v2.025h1.125a.75.75 0 1 1 0 1.5h-4.75a.75.75 0 0 1 0-1.5H5.75V10.09c-.883.015-1.749.042-2.609.069H3.14l-.713.022A1.77 1.77 0 0 1 .631 8.67l-.04-.262C.45 7.476.294 6.448.294 5.39S.45 3.303.591 2.372l.038-.252Zm1.76-.016a.276.276 0 0 0-.277.239l-.036.238c-.144.95-.283 1.87-.283 2.81c0 .938.139 1.858.282 2.807l.038.25a.27.27 0 0 0 .268.235l.704-.021h.003C4.351 8.62 5.65 8.58 7 8.58c1.594 0 3.12.035 4.608.09a.28.28 0 0 0 .28-.24l.036-.232c.144-.95.283-1.87.283-2.81s-.14-1.86-.283-2.81l-.034-.221a.286.286 0 0 0-.29-.243c-1.477.061-3.019.083-4.6.083c-1.594 0-3.135-.043-4.61-.095Z" clip-rule="evenodd"/></svg>',
  apple: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M8.723.47a.75.75 0 0 1 1.06 1.06L8.552 2.764A.75.75 0 1 1 7.49 1.703zm-.239 3.643c.98-.308 2.338-.416 3.405.663c.335.339.58.725.754 1.139a.5.5 0 0 1-.509.69a3 3 0 0 0-.234-.01c-.518 0-.852.142-1.055.343c-.203.2-.345.524-.345 1.03c0 .505.142.83.345 1.03s.537.343 1.055.343q.108 0 .206-.008a.5.5 0 0 1 .52.644c-.32 1.045-.812 1.982-1.278 2.524c-.796.927-2.244 1.405-3.624.563a1.14 1.14 0 0 0-1.147 0c-1.38.842-2.829.364-3.624-.563c-.597-.695-1.251-2.056-1.514-3.49c-.262-1.427-.161-3.088.973-4.235c1.067-1.08 2.425-.97 3.404-.663q.38.12.712.316c.361.212.883.212 1.245 0q.331-.195.711-.316" clip-rule="evenodd"/></svg>',
  baixar: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M7 9.247c-1.419 0-3.747-4.233-4.894-6.503c-.329-.651.15-1.4.88-1.4h8.029c.73 0 1.208.749.879 1.4C10.747 5.014 8.419 9.247 7 9.247m-6 1.91a.75.75 0 1 0 0 1.5h12a.75.75 0 0 0 0-1.5z" clip-rule="evenodd"/></svg>',
  desconectar: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M2.5.351a40.5 40.5 0 0 1 5.74 0c1.136.081 2.072.874 2.264 1.932a2.25 2.25 0 0 0-2.108 2.28H4.754a2.25 2.25 0 0 0 0 4.5h3.642a2.25 2.25 0 0 0 2.145 2.281l-.004.085c-.06 1.2-1.06 2.132-2.296 2.22a40.5 40.5 0 0 1-5.742 0C1.263 13.561.263 12.63.203 11.43a91 91 0 0 1 0-8.859C.263 1.372 1.263.439 2.5.351m7.356 5.462L9.661 4.7a1 1 0 0 1 1.432-1.067c1.107.553 2.178 1.624 2.731 2.731a1 1 0 0 1 0 .895c-.553 1.107-1.624 2.178-2.731 2.731A1 1 0 0 1 9.66 8.924l.195-1.111H4.754a1 1 0 1 1 0-2z" clip-rule="evenodd"/></svg>',
  transmitir: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M2.012 2.932a40.4 40.4 0 0 1 9.964.002c.1.012.173.086.188.174C12.376 4.35 12.5 5.66 12.5 7c0 1.33-.137 2.622-.342 3.88a.22.22 0 0 1-.196.184a44 44 0 0 1-4.013.298a.75.75 0 0 0 .039 1.5a46 46 0 0 0 4.149-.308a1.72 1.72 0 0 0 1.502-1.433C13.853 9.808 14 8.432 14 7a25 25 0 0 0-.357-4.144a1.71 1.71 0 0 0-1.487-1.41a42 42 0 0 0-10.33-.002A1.7 1.7 0 0 0 .355 2.837A23 23 0 0 0 .08 4.989a.75.75 0 1 0 1.495.121c.056-.689.142-1.363.256-2.013a.205.205 0 0 1 .18-.165M0 7.8a.75.75 0 0 1 .75-.75a5.075 5.075 0 0 1 5.075 5.075a.75.75 0 0 1-1.5 0A3.575 3.575 0 0 0 .75 8.55A.75.75 0 0 1 0 7.8m0 2.825a.75.75 0 0 1 .75-.75A2.25 2.25 0 0 1 3 12.125a.75.75 0 0 1-1.5 0a.75.75 0 0 0-.75-.75a.75.75 0 0 1-.75-.75" clip-rule="evenodd"/></svg>',
  iphone: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M9.114 1.787q.3.018.602.042c.57.045 1.041.516 1.094 1.131c.115 1.33.229 2.67.229 4.04s-.114 2.71-.229 4.04c-.053.615-.524 1.086-1.094 1.13c-1.85.146-3.582.146-5.432 0c-.57-.044-1.041-.515-1.094-1.13c-.115-1.33-.23-2.67-.23-4.04s.115-2.71.23-4.04c.053-.615.524-1.086 1.094-1.131q.303-.024.601-.042c.038.424.074.844.104 1.233c.038.477.402.87.88.908c.768.061 1.494.061 2.262 0c.478-.038.842-.43.88-.908c.03-.389.066-.81.103-1.233m.72-1.453a35.4 35.4 0 0 0-5.668 0C2.82.439 1.807 1.532 1.696 2.832C1.581 4.152 1.46 5.556 1.46 7s.12 2.848.234 4.168c.112 1.3 1.124 2.393 2.471 2.498c1.929.152 3.74.152 5.668 0c1.347-.105 2.359-1.198 2.47-2.498c.114-1.32.235-2.724.235-4.168s-.12-2.848-.234-4.168c-.111-1.3-1.124-2.393-2.47-2.498" clip-rule="evenodd"/></svg>',
});

const MULTI = (() => {
  const CHAVE = 'paineis-admin-atual';   // painel aberto no Admin: preferência deste navegador, fora do rascunho
  const TIPOS = { tv: ['TV', 'tv'], pc: ['PC', 'pc'], celular: ['Celular', 'celular'] };
  const PRINCIPAL = { id: 'principal', nome: 'Painel TV', tipo: 'tv' };
  const INICIO = () => ({ id: 'inicio', n: 'Início', icone: 'casa', programas: Object.keys(PROGRAMAS) });
  let atual = (() => { try { return localStorage.getItem(CHAVE) || 'principal'; } catch { return 'principal'; } })();

  /* ---------- os painéis ---------- */
  // D.multi só nasce quando o Marlon mexe em painéis (ver a lista, criar, renomear): ler o resto não muda o rascunho
  function multi(){
    if (!D.multi || typeof D.multi !== 'object' || Array.isArray(D.multi)) D.multi = { principal: { ...PRINCIPAL }, paineis: [] };
    if (!D.multi.principal || typeof D.multi.principal !== 'object') D.multi.principal = { ...PRINCIPAL };
    D.multi.principal.id = 'principal';
    if (!Array.isArray(D.multi.paineis)) D.multi.paineis = [];
    return D.multi;
  }
  // painel novo sempre com Início, canais, telas e "onde" (o que aparece nele)
  function norm(p){
    if (!Array.isArray(p.canais)) p.canais = [];
    if (!p.canais.some(c => c.id === 'inicio')) p.canais.unshift(INICIO());
    if (!p.onde || typeof p.onde !== 'object' || Array.isArray(p.onde)) p.onde = {};
    if (!p.telas || typeof p.telas !== 'object' || Array.isArray(p.telas)) p.telas = {};
    return p;
  }
  const novos = () => Array.isArray(D.multi?.paineis) ? D.multi.paineis.filter(p => p && p.id && p.id !== 'principal').map(norm) : [];
  function painel(id){
    if (id === 'principal') return D.multi?.principal && typeof D.multi.principal === 'object' ? { ...PRINCIPAL, ...D.multi.principal, id: 'principal' } : { ...PRINCIPAL };
    return novos().find(p => p.id === id) || null;
  }
  // lista da seção Painéis: objetos de verdade (o editor grava neles); o principal primeiro
  const lista = () => { const m = multi(); return [m.principal, ...novos()]; };
  const ativos = () => [painel('principal'), ...novos().filter(p => !p.arquivado)];
  const varios = () => novos().some(p => !p.arquivado);
  const atualId = () => atual !== 'principal' && painel(atual) && !painel(atual).arquivado ? atual : 'principal';
  const ehPrincipal = (id = atualId()) => id === 'principal';
  function escolher(id){ atual = painel(id) ? id : 'principal'; try { localStorage.setItem(CHAVE, atual); } catch {} }
  const tipoNome = t => TIPOS[t]?.[0] || 'TV';
  const tipoIcone = t => ICONES[TIPOS[t]?.[1]] || ICONES.tv;

  function novoPainel(){
    const id = 'pn-' + Date.now().toString(36);
    const p = norm({ id, nome: 'Novo painel', tipo: 'celular', criadoEm: agoraISO(), canais: [INICIO()], onde: {}, telas: {} });
    multi().paineis.push(p);
    return p;
  }

  // canais e telas do painel aberto no Admin (o principal continua em D.canais e D.paineis)
  const canais = (id = atualId()) => ehPrincipal(id) ? D.canais : (painel(id)?.canais || []);
  const telas = (id = atualId()) => { if (ehPrincipal(id)){ if (!D.paineis || typeof D.paineis !== 'object') D.paineis = {}; return D.paineis; } return painel(id).telas; };
  function porTelas(v, id = atualId()){ if (ehPrincipal(id)) D.paineis = v; else painel(id).telas = v; }

  /* ---------- onde o item aparece ---------- */
  // null = fora do painel; senão { canais: [os canais, sem o Início], inicio: aparece no Início }
  function onde(x, id = atualId()){
    if (ehPrincipal(id)) return x.foraDoPrincipal ? null : { canais: x.canais || [], inicio: !(x.foraDoInicio && (x.canais || []).length) };
    const l = painel(id)?.onde?.[x.id];
    if (!Array.isArray(l) || !l.length) return null;
    const cs = l.filter(c => c !== 'inicio');
    return { canais: cs, inicio: l.includes('inicio') || !cs.length };
  }
  function porPainel(x, id, dentro){
    if (ehPrincipal(id)){ if (dentro) delete x.foraDoPrincipal; else x.foraDoPrincipal = true; return; }
    const p = painel(id);
    if (dentro){ if (!p.onde[x.id]?.length) p.onde[x.id] = ['inicio']; }
    else delete p.onde[x.id];
  }
  // canal de um painel novo: o Início só sai se o item estiver em outro canal (como no principal)
  function porCanal(x, id, canal){
    const p = painel(id), l = new Set(p.onde[x.id]?.length ? p.onde[x.id] : ['inicio']);
    const outros = () => [...l].some(c => c !== 'inicio');
    if (canal === 'inicio'){ if (!outros()) return false; l.has('inicio') ? l.delete('inicio') : l.add('inicio'); }
    else { l.has(canal) ? l.delete(canal) : l.add(canal); if (!outros()) l.add('inicio'); }
    p.onde[x.id] = p.canais.map(c => c.id).filter(c => l.has(c));
    return true;
  }
  // item criado com um painel novo aberto: já entra nele (e continua no principal, como sempre)
  function aoCriar(x){ if (!ehPrincipal() && 'canais' in x) painel(atualId()).onde[x.id] = ['inicio']; }
  function aoApagar(x){ novos().forEach(p => { delete p.onde[x.id]; }); }
  // canal apagado num painel novo: sai das telas e do "onde" dos itens daquele painel
  function aoApagarCanal(canal, id = atualId()){
    const p = painel(id);
    delete p.telas[canal];
    for (const k in p.onde){ const l = p.onde[k].filter(c => c !== canal); p.onde[k] = l.some(c => c !== 'inicio') ? l : ['inicio']; }
  }

  // "Onde aparece" em dois níveis: em que painéis e, em cada um, em que canais
  function ondeHtml(x, chip){
    const ps = ativos();
    const linha = p => {
      const o = onde(x, p.id);
      if (!o) return '';
      const cs = canais(p.id).filter(c => c.id !== 'inicio' && !c.arquivado);
      const chips = ehPrincipal(p.id)
        ? chip(o.inicio || !o.canais.length, `data-k="foraDoInicio" data-inicio title="${o.canais.length ? 'Clique para tirar ou pôr no Início' : 'Escolha outro canal para poder tirar do Início'}"`, `${ICONES.casa}Início`, o.canais.length ? '' : ' travado')
          + cs.map(c => chip(o.canais.includes(c.id), `data-k="canais" data-multi="${c.id}"`, `${ICONES[c.icone] || ''}${esc(c.n)}`)).join('')
        : chip(o.inicio, `data-onde-canal="inicio" data-onde-de="${p.id}" title="${o.canais.length ? 'Clique para tirar ou pôr no Início' : 'Escolha outro canal para poder tirar do Início'}"`, `${ICONES.casa}Início`, o.canais.length ? '' : ' travado')
          + cs.map(c => chip(o.canais.includes(c.id), `data-onde-canal="${c.id}" data-onde-de="${p.id}"`, `${ICONES[c.icone] || ''}${esc(c.n)}`)).join('');
      return `<div class="onde-linha"><small>${tipoIcone(p.tipo)}${esc(p.nome)}</small><div class="chips">${chips}</div></div>`;
    };
    return `<div class="onde"><div class="chips onde-paineis">${ps.map(p => chip(!!onde(x, p.id), `data-onde-painel="${p.id}"`, `${tipoIcone(p.tipo)}${esc(p.nome)}`)).join('')}</div>${ps.map(linha).join('')}</div>`;
  }
  // clique num chip do "Onde aparece" de dois níveis; false = não mudou (o Início travado)
  function clicarOnde(x, b){
    if (b.dataset.ondePainel){ const id = b.dataset.ondePainel; porPainel(x, id, !onde(x, id)); return true; }
    return porCanal(x, b.dataset.ondeDe, b.dataset.ondeCanal);
  }

  /* ---------- publicar um painel novo ---------- */
  // o que vai para o painel: os itens que estão nele, com os canais dele; o tempo e os wallpapers ativos valem em todos
  function vista(id){
    const p = painel(id), v = { ...D, canais: p.canais, paineis: p.telas };
    for (const s of SECOES_LISTA){
      const S = SECOES[s];
      if (!S.campos.some(c => c[1] === 'canais')) continue;
      if (s === 'tempo'){ v.tempo = (D.tempo || []).map(x => ({ ...x, canais: [] })); continue; }
      v[S.lista] = (D[S.lista] || []).flatMap(x => {
        const o = onde(x, id);
        if (!o) return [];
        const y = { ...x, canais: o.canais };
        delete y.foraDoPrincipal;
        if (!o.inicio && o.canais.length) y.foraDoInicio = true; else delete y.foraDoInicio;
        return [y];
      });
    }
    if (Array.isArray(D.fundos)) v.fundos = D.fundos.map(f => ({ ...f, canais: [] }));
    const contas = (v.produtos || []).map(x => `rg-${x.id}-`);
    v.registro = (D.registro || []).filter(r => contas.some(c => (r.id || '').startsWith(c)));
    return v;
  }
  // assinatura do que o painel mostraria agora: igual à da última publicação = nada a publicar
  function assinatura(id){
    const db = GERAR.db(vista(id)); delete db.salvoEm;
    const t = JSON.stringify(db); let h = 5381;
    for (let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + t.length.toString(36);
  }
  function pendente(id){
    if (ehPrincipal(id)) return !D.publicadoEm || (D.salvoEm || '') > D.publicadoEm;
    const p = painel(id);
    return !p.publicadoEm || p.publicadoAssinatura !== assinatura(id);
  }
  const publicadoEm = id => ehPrincipal(id) ? D.publicadoEm || '' : painel(id)?.publicadoEm || '';
  async function publicar(id){
    const p = painel(id);
    await SALVAR.gravarAgora(D);   // o servidor lê os painéis do rascunho: o painel tem que estar lá
    await ONLINE.api('paineis.php?a=publicar&p=' + encodeURIComponent(id), GERAR.db(vista(id)));
    p.publicadoEm = agoraISO(); p.publicadoAssinatura = assinatura(id);
    await SALVAR.gravarAgora(D);   // sem mexer no salvoEm: o principal não fica "com alterações" por causa disto
  }

  /* ---------- editor do painel (seção Painéis) ---------- */
  function acoesHtml(p){
    const n = SECOES_LISTA.reduce((s, k) => s + (D[SECOES[k].lista] || []).filter(x => !x.arquivado && 'canais' in x && onde(x, p.id)).length, 0);
    const vazio = !ehPrincipal(p.id) && !Object.keys(p.onde || {}).length;
    const aberto = p.id === atualId();
    return `<div class="painel-acoes">
      <div class="situacao ${aberto ? 'ok' : ''}"><i></i><span>${aberto ? 'Aberto no Admin: Canais, Telas e o filtro das listas são deste painel' : 'Clique no painel na lista para abrir no Admin'}</span></div>
      <small class="mp-dica">${n} ${n === 1 ? 'item aparece' : 'itens aparecem'} neste painel · ${canais(p.id).filter(c => !c.arquivado).length} canais</small>
      <div class="arq-botoes">
        <button type="button" class="btn" data-painel-acao="canais">${ICONES.tv}Canais</button>
        <button type="button" class="btn" data-painel-acao="telas">${ICONES.telas || ICONES.tv}Telas</button>
        <button type="button" class="btn" data-painel-acao="publicar">${ICONES.publicar}Publicar e aparelhos</button>
      </div>
      ${vazio ? `<button type="button" class="btn" data-painel-acao="copiar">${ICONES.restaurar}Começar igual ao ${esc(painel('principal').nome)} (canais, telas e o que aparece)</button>` : ''}
    </div>`;
  }
  // começar um painel novo igual ao principal (só com o painel ainda vazio, e só quando o Marlon pede)
  function copiarDoPrincipal(p){
    p.canais = JSON.parse(JSON.stringify(D.canais.filter(c => !c.arquivado)));
    norm(p);
    p.telas = JSON.parse(JSON.stringify(D.paineis || {}));
    p.onde = {};
    for (const s of SECOES_LISTA){
      const S = SECOES[s];
      if (!S.campos.some(c => c[1] === 'canais') || s === 'tempo') continue;
      for (const x of D[S.lista] || []){
        const o = onde(x, 'principal');
        if (!o || x.arquivado) continue;
        p.onde[x.id] = p.canais.map(c => c.id).filter(c => (c === 'inicio' && o.inicio) || o.canais.includes(c));
        if (!p.onde[x.id].length) p.onde[x.id] = ['inicio'];
      }
    }
  }

  return { lista, ativos, varios, painel, atualId, ehPrincipal, escolher, tipoNome, tipoIcone, novoPainel, canais, telas, porTelas,
    onde, ondeHtml, clicarOnde, aoCriar, aoApagar, aoApagarCanal, vista, pendente, publicadoEm, publicar, acoesHtml, copiarDoPrincipal, TIPOS };
})();

// seção Painéis: a lista dos painéis (o principal primeiro); clicar abre no Admin e no editor à direita
SECOES.paineis = {
  n: 'Painéis', icone: 'tv', listaDe: () => MULTI.lista(), sub: 'TV, PC e celular: cada painel com os seus canais, telas e aparelhos',
  titulo: x => x.nome || 'Painel', mini: x => MULTI.tipoIcone(x.tipo),
  meta: x => [MULTI.tipoNome(x.tipo), x.id === 'principal' && 'Principal', x.id === MULTI.atualId() && 'Aberto no Admin'].filter(Boolean).join(' · '),
  campos: [['nome', 'texto', 'Nome'], ['tipo', 'opcoes', 'Tipo', [['tv', 'TV'], ['pc', 'PC'], ['celular', 'Celular']]], ['id', 'painel', '']],
  novo: () => MULTI.novoPainel(),
  fixo: x => x.id === 'principal',
};
// página Publicar: o painel, os aparelhos e como conectar (admin/js/publicar.js)
SECOES.publicar = { n: 'Publicar', icone: 'publicar', sub: 'Mande cada painel para os aparelhos: TV, celular, iPhone e PC', campos: [] };
LIMITES.paineis = { nome: 30 };
ORDEM_SECOES.unshift('paineis');
ORDEM_SECOES.push('publicar');

// lista de uma seção: a do rascunho; Painéis e os canais de um painel novo vêm do MULTI
function listaDe(s){
  const S = SECOES[s];
  if (S.listaDe) return S.listaDe();
  if (s === 'canais') return MULTI.canais();
  return D[S.lista];
}
const ehLista = s => !!(SECOES[s]?.lista || SECOES[s]?.listaDe);

// botões do editor do painel
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-painel-acao]');
  if (!b) return;
  const p = EDITOR.atual(), a = b.dataset.painelAcao;
  if (!p) return;
  if (a === 'copiar'){ MULTI.copiarDoPrincipal(p); SALVAR.salvar(D); EDITOR.abrir('paineis', p, true); return; }
  MULTI.escolher(p.id);
  irPara(a);
});
