/* Peças de interface: criar elementos, ícones, menu suspenso próprio (sem <select>), folhas e formatação. */
(function () {
  const ICONES = {
    pasta: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>',
    pastaMais: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M12 10v6"/><path d="M9 13h6"/>',
    hd: '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
    nuvem: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    mac: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    imagem: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
    video: '<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/>',
    audio: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    arquivo: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/>',
    documento: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
    fonte: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/>',
    codigo: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>',
    raio: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    fila: '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
    relogio: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    banco: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    ajustes: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    usuarios: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    usuario: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    olho: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    cadeado: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    lixeira: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    pausa: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    wifi: '<path d="M5 13a10 10 0 0 1 14 0"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 20 0"/><line x1="12" x2="12.01" y1="20" y2="20"/>',
    baixo: '<path d="m6 9 6 6 6-6"/>',
    direita: '<path d="m9 18 6-6-6-6"/>',
    mais: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    alerta: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    disquete: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    atividade: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    frasco: '<path d="M9 3h6"/><path d="M10 3v6L4 19a2 2 0 0 0 1.7 3h12.6a2 2 0 0 0 1.7-3L14 9V3"/>',
    pacote: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    calendario: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    globo: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    casa: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    girar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    ligar: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
    camadas: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    grade: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    separar: '<rect width="8" height="18" x="3" y="3" rx="1"/><rect width="8" height="18" x="13" y="3" rx="1"/>',
    juntar: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/>',
    editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    temperatura: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    plugado: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    desplugado: '<path d="m19 5 3-3"/><path d="m2 22 3-3"/><path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/><path d="M7.5 13.5 10 11"/><path d="M10.5 16.5 13 14"/><path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z"/>',
    'grade-p': '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="9.5" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="9.5" rx="1"/><rect width="5" height="5" x="9.5" y="9.5" rx="1"/><rect width="5" height="5" x="16" y="9.5" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><rect width="5" height="5" x="9.5" y="16" rx="1"/><rect width="5" height="5" x="16" y="16" rx="1"/>',
    'grade-g': '<rect width="18" height="18" x="3" y="3" rx="2.5"/>',
    lista: '<line x1="9" x2="21" y1="6" y2="6"/><line x1="9" x2="21" y1="12" y2="12"/><line x1="9" x2="21" y1="18" y2="18"/><rect width="3" height="3" x="3" y="4.5" rx=".6"/><rect width="3" height="3" x="3" y="10.5" rx=".6"/><rect width="3" height="3" x="3" y="16.5" rx=".6"/>',
    colunas: '<rect width="18" height="16" x="3" y="4" rx="2"/><line x1="9" x2="9" y1="4" y2="20"/><line x1="15" x2="15" y1="4" y2="20"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    conta: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    pino: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    gdrive: '<path d="M8.2 3h7.6l7 12h-7.6z" fill="#FFBA00" stroke="none"/><path d="M8.2 3 1.2 15l3.8 6.5 7-12z" fill="#00AC47" stroke="none"/><path d="M5 21.5h14l3.8-6.5H8.8z" fill="#2684FC" stroke="none"/>',
    'gdrive-pc': '<g transform="translate(0 -1) scale(.82)"><path d="M8.2 3h7.6l7 12h-7.6z" fill="#FFBA00" stroke="none"/><path d="M8.2 3 1.2 15l3.8 6.5 7-12z" fill="#00AC47" stroke="none"/><path d="M5 21.5h14l3.8-6.5H8.8z" fill="#2684FC" stroke="none"/></g><rect x="12.6" y="12.8" width="10.4" height="7.4" rx="1.4" style="fill:var(--superficie)" stroke="currentColor" stroke-width="1.6"/><path d="M16 23h3.6" stroke="currentColor" stroke-width="1.6"/>',
    integris: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M8.5 9.5 12 7l3.5 2.5"/><path d="M8.5 14.5 12 17l3.5-2.5"/>'
  };

  function icone(nome, classe) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', 'ic' + (classe ? ' ' + classe : ''));
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONES[nome] || ICONES.arquivo;
    return s;
  }

  /* h('div', {class:'x', onclick}, filhos...) */
  function h(tag, props, ...filhos) {
    const e = document.createElement(tag);
    if (props && props['aria-label'] && !props.title) props = Object.assign({}, props, { title: props['aria-label'] });
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') { for (const p in v) { if (v[p] == null) continue; p.startsWith('--') ? e.style.setProperty(p, v[p]) : (e.style[p] = v[p]); } }
      else if (k === 'html') e.innerHTML = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const f of filhos.flat(Infinity)) {
      if (f == null || f === false) continue;
      e.append(f.nodeType ? f : document.createTextNode(String(f)));
    }
    return e;
  }

  /* Menu suspenso próprio. opcoes: [{valor, texto, icone, detalhe, desativado} | 'sep' | {titulo}] */
  let menuAberto = null;
  function fecharMenu() { if (menuAberto) { menuAberto.remove(); menuAberto = null; } }
  document.addEventListener('pointerdown', (ev) => { if (menuAberto && !menuAberto.contains(ev.target)) fecharMenu(); }, true);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fecharMenu(); });

  function abrirMenu(ancora, opcoes, aoEscolher, atual) {
    fecharMenu();
    const m = h('div', { class: 'menu-suspenso', role: 'menu' });
    for (const o of opcoes) {
      if (o === 'sep') { m.append(h('div', { class: 'sep' })); continue; }
      if (o.titulo) { m.append(h('div', { class: 'titulo-menu' }, o.titulo)); continue; }
      m.append(h('button', { role: 'menuitemradio', 'aria-checked': String(o.valor === atual), disabled: o.desativado, title: o.dica,
        onclick: () => { fecharMenu(); aoEscolher(o.valor, o); } },
        o.valor === atual ? icone('check') : (o.icone ? icone(o.icone) : h('span')), h('span', { class: 'corta' }, o.texto), o.detalhe ? h('small', {}, o.detalhe) : h('span')));
    }
    document.body.append(m);
    const r = ancora.getBoundingClientRect();
    const larg = Math.max(r.width, 200);
    m.style.minWidth = larg + 'px';
    let x = Math.min(r.left, window.innerWidth - larg - 8);
    let y = r.bottom + 4;
    const alt = m.offsetHeight;
    if (y + alt > window.innerHeight - 8) y = Math.max(8, r.top - alt - 4);
    m.style.left = Math.max(8, x) + 'px';
    m.style.top = y + 'px';
    menuAberto = m;
    const primeiro = m.querySelector('button[aria-checked="true"]') || m.querySelector('button');
    if (primeiro) primeiro.focus({ preventScroll: true });
  }

  /* Menu de várias escolhas: fica aberto enquanto marca e desmarca. opcoes: [{valor, texto, detalhe, desativado}] */
  function abrirMenuMulti(ancora, opcoes, marcados, aoMudar) {
    fecharMenu();
    const sel = new Set(marcados);
    const m = h('div', { class: 'menu-suspenso', role: 'menu' });
    const desenhar = () => {
      const ativos = opcoes.filter(o => !o.desativado);
      m.replaceChildren(
        h('div', { style: { display: 'flex', gap: '4px', padding: '2px 4px 6px' } },
          h('button', { class: 'btn fantasma', style: { height: '24px', fontSize: '12px', width: 'auto', display: 'inline-flex' }, onclick: () => { ativos.forEach(o => sel.add(o.valor)); desenhar(); aoMudar([...sel]); } }, 'Marcar todos'),
          h('button', { class: 'btn fantasma', style: { height: '24px', fontSize: '12px', width: 'auto', display: 'inline-flex' }, onclick: () => { sel.clear(); desenhar(); aoMudar([]); } }, 'Nenhum')),
        h('div', { class: 'sep' }),
        ...opcoes.map(o => h('button', { role: 'menuitemcheckbox', 'aria-checked': String(sel.has(o.valor)), disabled: o.desativado, title: o.dica,
          onclick: () => { sel.has(o.valor) ? sel.delete(o.valor) : sel.add(o.valor); desenhar(); aoMudar([...sel]); } },
          h('span', { class: 'caixa-marcar' + (sel.has(o.valor) ? ' marcada' : '') }, sel.has(o.valor) ? icone('check') : null), h('span', { class: 'corta' }, o.texto), o.detalhe ? h('small', {}, o.detalhe) : h('span'))));
    };
    desenhar();
    document.body.append(m);
    const r = ancora.getBoundingClientRect();
    m.style.minWidth = Math.max(r.width, 240) + 'px';
    let y = r.bottom + 4;
    if (y + m.offsetHeight > window.innerHeight - 8) y = Math.max(8, r.top - m.offsetHeight - 4);
    m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 240) - 8)) + 'px';
    m.style.top = y + 'px';
    menuAberto = m;
  }

  function suspenso(opcoes, atual, aoEscolher, props) {
    const o = opcoes.find(x => x.valor === atual);
    const b = h('button', Object.assign({ class: 'suspenso', 'aria-haspopup': 'menu' }, props || {}), h('span', {}, o ? o.texto : '—'), icone('baixo'));
    b.addEventListener('click', () => abrirMenu(b, opcoes, aoEscolher, atual));
    return b;
  }

  function interruptor(ligado, aoMudar, rotulo) {
    return h('button', { class: 'interruptor', role: 'switch', 'aria-checked': String(!!ligado), 'aria-label': rotulo, title: rotulo, onclick: () => aoMudar(!ligado) });
  }

  function segmento(opcoes, atual, aoEscolher, rotulo) {
    return h('div', { class: 'segmento', role: 'group', 'aria-label': rotulo },
      opcoes.map(o => h('button', { 'aria-pressed': String(o.valor === atual), title: o.dica, onclick: () => aoEscolher(o.valor) }, o.icone ? icone(o.icone) : null, o.texto)));
  }

  /* Folha modal. conteudo: elemento ou função (fechar) => elemento */
  function folha(montar, larga) {
    const veu = h('div', { class: 'veu' });
    const f = h('div', { class: 'folha' + (larga ? ' larga' : ''), role: 'dialog', 'aria-modal': 'true' });
    const fechar = () => { veu.remove(); document.removeEventListener('keydown', esc); };
    const esc = (ev) => { if (ev.key === 'Escape') fechar(); };
    document.addEventListener('keydown', esc);
    veu.addEventListener('pointerdown', (ev) => { if (ev.target === veu) fechar(); });
    f.append(montar(fechar));
    veu.append(f);
    document.body.append(veu);
    const foco = f.querySelector('input, .opcao, .btn.primario');
    if (foco) setTimeout(() => foco.focus(), 30);
    return fechar;
  }

  const fmtBytes = (b) => window.Regras.formatarBytes(b);
  function fmtHora(d) { return new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function fmtData(d) {
    const x = new Date(d);
    return x.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '');
  }
  function fmtRelativo(d) {
    const s = Math.round((Date.now() - new Date(d)) / 1000);
    if (s < 50) return 'agora';
    if (s < 3600) return 'há ' + Math.round(s / 60) + ' min';
    if (s < 86400) return 'há ' + Math.round(s / 3600) + ' h';
    return 'há ' + Math.round(s / 86400) + ' d';
  }
  function fmtSegundos(s) {
    if (s < 1) return 'menos de 1 s';
    if (s < 60) return Math.round(s) + ' s';
    if (s < 3600) return Math.round(s / 60) + ' min';
    return (s / 3600).toFixed(1).replace('.', ',') + ' h';
  }

  function iconeDoTipo(nome, classe) {
    if (classe === 'dev') return 'codigo';
    if (classe === 'fontes') return 'fonte';
    if (classe === 'oculto') return 'cadeado';
    if (classe === 'pasta' || classe === 'projeto') return 'pasta';
    const t = window.Regras.tipoDoArquivo(nome);
    return { imagem: 'imagem', video: 'video', audio: 'audio', pdf: 'documento', documento: 'documento', ai: 'camadas', psd: 'camadas', fonte: 'fonte', codigo: 'codigo', pacote: 'pacote' }[t] || 'arquivo';
  }
  /* Cabo conectado (verde), indexando (azul) ou desconectado (cinza). Só ícone; o nome aparece ao passar o mouse. */
  function cabo(estado, dica, aoClicar) {
    const ic = estado === 'off' ? 'desplugado' : 'plugado';
    const props = { class: 'cabo ' + estado, title: dica, 'aria-label': dica };
    return aoClicar ? h('button', Object.assign(props, { onclick: aoClicar }), icone(ic)) : h('span', Object.assign(props, { role: 'img' }), icone(ic));
  }
  function iconeDaFonte(f) { return f.tipo === 'gapi' ? 'gdrive' : f.tipo === 'gdrive' ? 'gdrive-pc' : f.tipo === 'interno' ? 'mac' : 'hd'; }

  window.UI = { cabo, abrirMenuMulti, h, icone, abrirMenu, fecharMenu, suspenso, interruptor, segmento, folha, fmtBytes, fmtHora, fmtData, fmtRelativo, fmtSegundos, iconeDoTipo, iconeDaFonte };
})();
