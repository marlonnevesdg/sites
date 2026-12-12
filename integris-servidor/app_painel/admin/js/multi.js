/* Painéis (12/12/2026): um Admin, vários painéis (TV, PC e celular).
   O painel principal é a TV de hoje: canais, telas e o "Onde aparece" dele continuam nos mesmos campos de sempre
   (D.canais, D.paineis, x.canais e x.foraDoInicio) e ele continua publicando pelo dados.php. Os painéis novos ficam em
   D.multi.paineis, cada um com os seus canais, as suas telas e o seu "onde" ({ id do item: [canais] }); o nome e o tipo do
   principal ficam em D.multi.principal. x.foraDoPrincipal (novo, opcional) tira o item do principal.
   Nada do que já estava cadastrado muda de lugar: sem D.multi, o Admin fica como era (um painel só). */
'use strict';

// ícones Streamline Flex Solid que o app da TV não tem: o do painel (desktop-display-live-tv) e o do Admin (tv-media-box), os mesmos
// da página de entrada (app_painel/index.html); os outros do conjunto gratuito (CC BY 4.0)
Object.assign(ICONES, {
  painelTv: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M5.50 23.54C4.20 23.26 4.13 21.45 5.39 21.06C5.52 21.02 6.10 20.96 7.08 20.87C8.03 20.79 7.97 20.83 8.10 20.12C8.14 19.88 8.20 19.54 8.24 19.36C8.37 18.64 8.39 18.65 7.31 18.59C6.97 18.57 6.56 18.54 6.41 18.53C6.26 18.51 5.99 18.49 5.80 18.47C4.24 18.35 3.36 18.04 2.50 17.31C1.49 16.45 0.97 15.44 0.76 13.94C0.73 13.69 0.68 13.37 0.66 13.23C0.64 13.08 0.61 12.82 0.60 12.64C0.59 12.46 0.56 12.23 0.55 12.14C0.39 10.99 0.41 8.61 0.58 6.82C0.77 4.76 0.97 3.90 1.39 3.23C1.46 3.11 1.55 2.96 1.59 2.89C2.13 1.94 3.49 1.05 4.73 0.84C5.23 0.75 6.59 0.63 7.48 0.59C7.65 0.58 7.91 0.56 8.06 0.55C10.10 0.37 14.74 0.42 17.46 0.65C17.64 0.66 17.93 0.69 18.10 0.70C19.81 0.83 20.56 1.10 21.52 1.89C22.50 2.72 23.04 3.79 23.25 5.33C23.28 5.54 23.32 5.83 23.34 5.98C23.36 6.12 23.39 6.38 23.40 6.56C23.41 6.74 23.44 6.97 23.45 7.06C23.71 8.98 23.49 13.23 23.04 14.94C22.72 16.13 21.76 17.31 20.62 17.89C20.39 18.01 20.24 18.07 19.81 18.23C19.55 18.32 18.85 18.42 18.03 18.49C17.76 18.51 17.43 18.54 17.29 18.55C17.15 18.56 16.80 18.59 16.51 18.60C15.59 18.65 15.63 18.58 15.85 19.84C16.03 20.81 16.02 20.80 16.62 20.85C18.13 20.98 18.33 21.00 18.52 21.04C19.71 21.30 19.91 22.89 18.82 23.42C18.47 23.60 18.53 23.60 16.45 23.43C15.95 23.38 15.39 23.34 15.21 23.33C13.78 23.22 9.60 23.23 8.44 23.35C8.13 23.38 5.75 23.58 5.70 23.57C5.68 23.57 5.59 23.56 5.50 23.54ZM13.97 16.15C14.27 16.14 14.79 16.11 15.12 16.10C15.72 16.08 15.88 16.07 17.00 15.99C18.10 15.91 18.52 15.87 18.73 15.84C19.78 15.66 20.48 14.93 20.66 13.84C20.72 13.50 20.84 12.42 20.89 11.91C20.91 11.67 20.94 11.30 20.95 11.11C21.04 10.17 20.99 8.21 20.85 6.86C20.65 4.88 20.55 4.55 19.98 3.97C19.51 3.51 19.14 3.37 18.19 3.29C17.91 3.27 17.57 3.24 17.44 3.22C14.99 2.98 10.98 2.94 8.04 3.13C7.82 3.14 7.45 3.16 7.21 3.18C6.98 3.19 6.68 3.21 6.54 3.23C6.40 3.24 6.07 3.27 5.81 3.29C4.76 3.37 4.23 3.62 3.75 4.28C3.44 4.70 3.27 5.45 3.15 6.89C3.14 7.07 3.12 7.24 3.11 7.28C3.02 7.76 2.98 10.19 3.04 11.08C3.09 11.70 3.20 12.84 3.23 13.00C3.24 13.08 3.27 13.30 3.29 13.50C3.40 14.55 3.80 15.21 4.55 15.60C4.95 15.81 5.15 15.84 6.18 15.92C6.37 15.94 6.65 15.96 6.79 15.98C7.14 16.01 8.67 16.10 9.59 16.14C10.52 16.18 13.22 16.18 13.97 16.15ZM10.41 14.05C9.97 13.97 9.52 13.63 9.30 13.23C8.80 12.28 8.75 7.19 9.24 6.09C9.64 5.17 10.51 4.89 11.59 5.31C13.44 6.04 14.88 7.09 15.85 8.45C16.61 9.51 16.42 10.28 15.04 11.66C14.16 12.54 13.30 13.13 12.11 13.66C11.26 14.03 10.85 14.13 10.41 14.05Z"/></svg>',
  adminTv: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M4.41 23.95C4.38 23.92 4.30 23.85 4.22 23.80C3.51 23.31 3.39 22.46 3.96 21.85C4.30 21.49 4.47 21.45 6.00 21.33C6.55 21.28 6.59 21.27 6.68 21.22C6.80 21.13 6.84 21.04 6.94 20.46C7.09 19.52 7.25 19.63 5.49 19.50C4.49 19.43 4.27 19.41 3.91 19.34C2.04 18.98 0.62 17.47 0.33 15.53C0.28 15.18 0.15 14.19 0.14 13.99C0.13 13.88 0.09 13.68 0.06 13.55C-0.02 13.22 -0.04 9.62 0.05 9.30C0.07 9.20 0.12 8.92 0.15 8.69C0.32 7.29 0.40 6.85 0.54 6.43C1.05 4.92 2.34 3.77 3.84 3.49C5.04 3.26 5.87 4.44 5.21 5.44C5.03 5.71 4.84 5.83 4.31 6.01C3.33 6.33 2.92 6.89 2.81 8.05C2.80 8.14 2.78 8.34 2.76 8.49C2.55 10.09 2.53 11.91 2.69 13.65C2.86 15.45 2.97 15.85 3.42 16.30C3.83 16.70 4.14 16.82 5.02 16.89C5.28 16.91 5.61 16.94 5.76 16.95C6.03 16.98 6.91 17.03 7.81 17.08C10.05 17.19 14.52 17.07 16.32 16.85C17.11 16.75 17.72 16.25 17.94 15.52C18.06 15.17 18.19 14.04 18.28 12.85C18.29 12.65 18.32 12.41 18.34 12.31C18.68 10.76 20.85 11.01 20.85 12.60C20.85 13.18 20.63 15.21 20.51 15.81C20.22 17.18 19.38 18.31 18.17 18.94C17.45 19.31 16.82 19.42 14.70 19.55C13.73 19.61 13.77 19.52 14.04 20.89C14.08 21.10 14.13 21.19 14.24 21.24C14.32 21.27 14.41 21.28 15.31 21.36C16.46 21.46 16.66 21.52 16.97 21.87C17.50 22.45 17.38 23.29 16.70 23.80C16.61 23.87 16.52 23.94 16.52 23.96C16.49 24.02 15.07 24.00 14.81 23.94C13.49 23.63 7.03 23.65 5.98 23.96C5.76 24.03 4.47 24.02 4.41 23.95ZM13.30 9.49C12.88 9.47 12.45 9.45 12.34 9.44C12.23 9.43 11.88 9.41 11.58 9.40C11.05 9.38 10.80 9.36 9.93 9.30C8.45 9.19 7.60 8.38 7.29 6.79C6.99 5.21 6.98 4.40 7.27 2.85C7.59 1.09 8.47 0.30 10.19 0.21C11.12 0.17 12.30 0.08 12.52 0.04C12.80 -0.02 18.31 -0.02 18.58 0.04C18.77 0.08 19.26 0.12 20.56 0.20C21.87 0.28 22.33 0.43 22.88 0.97C23.40 1.48 23.56 1.81 23.78 2.84C23.84 3.15 23.92 3.46 23.94 3.53C24.02 3.71 24.02 5.74 23.95 5.95C23.92 6.02 23.85 6.34 23.79 6.65C23.57 7.75 23.28 8.30 22.65 8.77C22.04 9.23 21.77 9.28 19.23 9.41C18.83 9.43 18.29 9.46 18.03 9.48C17.26 9.52 14.19 9.53 13.30 9.49ZM20.15 6.01C21.55 5.72 21.49 3.72 20.08 3.50C19.86 3.47 17.92 3.47 17.69 3.50C16.28 3.70 16.20 5.71 17.58 6.01C17.81 6.06 19.92 6.06 20.15 6.01Z"/></svg>',
  pc: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M.63 2.119A1.776 1.776 0 0 1 2.441.604C3.91.656 5.432.698 7 .698s3.088-.022 4.538-.082a1.786 1.786 0 0 1 1.836 1.519l.036.237c.14.93.297 1.96.297 3.017c0 1.058-.156 2.087-.298 3.018l-.037.247a1.78 1.78 0 0 1-1.82 1.516a125 125 0 0 0-3.302-.082v2.025h1.125a.75.75 0 1 1 0 1.5h-4.75a.75.75 0 0 1 0-1.5H5.75V10.09c-.883.015-1.749.042-2.609.069H3.14l-.713.022A1.77 1.77 0 0 1 .631 8.67l-.04-.262C.45 7.476.294 6.448.294 5.39S.45 3.303.591 2.372l.038-.252Zm1.76-.016a.276.276 0 0 0-.277.239l-.036.238c-.144.95-.283 1.87-.283 2.81c0 .938.139 1.858.282 2.807l.038.25a.27.27 0 0 0 .268.235l.704-.021h.003C4.351 8.62 5.65 8.58 7 8.58c1.594 0 3.12.035 4.608.09a.28.28 0 0 0 .28-.24l.036-.232c.144-.95.283-1.87.283-2.81s-.14-1.86-.283-2.81l-.034-.221a.286.286 0 0 0-.29-.243c-1.477.061-3.019.083-4.6.083c-1.594 0-3.135-.043-4.61-.095Z" clip-rule="evenodd"/></svg>',
  apple: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M8.723.47a.75.75 0 0 1 1.06 1.06L8.552 2.764A.75.75 0 1 1 7.49 1.703zm-.239 3.643c.98-.308 2.338-.416 3.405.663c.335.339.58.725.754 1.139a.5.5 0 0 1-.509.69a3 3 0 0 0-.234-.01c-.518 0-.852.142-1.055.343c-.203.2-.345.524-.345 1.03c0 .505.142.83.345 1.03s.537.343 1.055.343q.108 0 .206-.008a.5.5 0 0 1 .52.644c-.32 1.045-.812 1.982-1.278 2.524c-.796.927-2.244 1.405-3.624.563a1.14 1.14 0 0 0-1.147 0c-1.38.842-2.829.364-3.624-.563c-.597-.695-1.251-2.056-1.514-3.49c-.262-1.427-.161-3.088.973-4.235c1.067-1.08 2.425-.97 3.404-.663q.38.12.712.316c.361.212.883.212 1.245 0q.331-.195.711-.316" clip-rule="evenodd"/></svg>',
  baixar: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M7 9.247c-1.419 0-3.747-4.233-4.894-6.503c-.329-.651.15-1.4.88-1.4h8.029c.73 0 1.208.749.879 1.4C10.747 5.014 8.419 9.247 7 9.247m-6 1.91a.75.75 0 1 0 0 1.5h12a.75.75 0 0 0 0-1.5z" clip-rule="evenodd"/></svg>',
  desconectar: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M2.5.351a40.5 40.5 0 0 1 5.74 0c1.136.081 2.072.874 2.264 1.932a2.25 2.25 0 0 0-2.108 2.28H4.754a2.25 2.25 0 0 0 0 4.5h3.642a2.25 2.25 0 0 0 2.145 2.281l-.004.085c-.06 1.2-1.06 2.132-2.296 2.22a40.5 40.5 0 0 1-5.742 0C1.263 13.561.263 12.63.203 11.43a91 91 0 0 1 0-8.859C.263 1.372 1.263.439 2.5.351m7.356 5.462L9.661 4.7a1 1 0 0 1 1.432-1.067c1.107.553 2.178 1.624 2.731 2.731a1 1 0 0 1 0 .895c-.553 1.107-1.624 2.178-2.731 2.731A1 1 0 0 1 9.66 8.924l.195-1.111H4.754a1 1 0 1 1 0-2z" clip-rule="evenodd"/></svg>',
  transmitir: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M2.012 2.932a40.4 40.4 0 0 1 9.964.002c.1.012.173.086.188.174C12.376 4.35 12.5 5.66 12.5 7c0 1.33-.137 2.622-.342 3.88a.22.22 0 0 1-.196.184a44 44 0 0 1-4.013.298a.75.75 0 0 0 .039 1.5a46 46 0 0 0 4.149-.308a1.72 1.72 0 0 0 1.502-1.433C13.853 9.808 14 8.432 14 7a25 25 0 0 0-.357-4.144a1.71 1.71 0 0 0-1.487-1.41a42 42 0 0 0-10.33-.002A1.7 1.7 0 0 0 .355 2.837A23 23 0 0 0 .08 4.989a.75.75 0 1 0 1.495.121c.056-.689.142-1.363.256-2.013a.205.205 0 0 1 .18-.165M0 7.8a.75.75 0 0 1 .75-.75a5.075 5.075 0 0 1 5.075 5.075a.75.75 0 0 1-1.5 0A3.575 3.575 0 0 0 .75 8.55A.75.75 0 0 1 0 7.8m0 2.825a.75.75 0 0 1 .75-.75A2.25 2.25 0 0 1 3 12.125a.75.75 0 0 1-1.5 0a.75.75 0 0 0-.75-.75a.75.75 0 0 1-.75-.75" clip-rule="evenodd"/></svg>',
  iphone: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M9.114 1.787q.3.018.602.042c.57.045 1.041.516 1.094 1.131c.115 1.33.229 2.67.229 4.04s-.114 2.71-.229 4.04c-.053.615-.524 1.086-1.094 1.13c-1.85.146-3.582.146-5.432 0c-.57-.044-1.041-.515-1.094-1.13c-.115-1.33-.23-2.67-.23-4.04s.115-2.71.23-4.04c.053-.615.524-1.086 1.094-1.131q.303-.024.601-.042c.038.424.074.844.104 1.233c.038.477.402.87.88.908c.768.061 1.494.061 2.262 0c.478-.038.842-.43.88-.908c.03-.389.066-.81.103-1.233m.72-1.453a35.4 35.4 0 0 0-5.668 0C2.82.439 1.807 1.532 1.696 2.832C1.581 4.152 1.46 5.556 1.46 7s.12 2.848.234 4.168c.112 1.3 1.124 2.393 2.471 2.498c1.929.152 3.74.152 5.668 0c1.347-.105 2.359-1.198 2.47-2.498c.114-1.32.235-2.724.235-4.168s-.12-2.848-.234-4.168c-.111-1.3-1.124-2.393-2.47-2.498" clip-rule="evenodd"/></svg>',
});

const MULTI = (() => {
  const CHAVE = 'paineis-admin-atual';   // painel aberto no Admin: preferência deste navegador, fora do rascunho
  const TIPOS = { tv: ['TV', 'painelTv'], pc: ['PC', 'pc'], celular: ['Celular', 'celular'] };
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
  const tipoIcone = t => ICONES[TIPOS[t]?.[1]] || ICONES.painelTv;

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
  n: 'Painéis', icone: 'adminTv', listaDe: () => MULTI.lista(), sub: 'TV, PC e celular: cada painel com os seus canais, telas e aparelhos',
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
