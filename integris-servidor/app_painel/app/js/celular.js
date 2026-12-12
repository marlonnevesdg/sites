/* Painéis no celular (Painel Mobile, 12/12/2026): o mesmo painel da TV, de pé e no toque. Só na página tela/celular.html.
   Usa as peças da TV: os canais (montarCanais), os módulos (MODULOS, moduloHtml), o fundo (FUNDO) e os ajustes (AJ).
   Os módulos são desenhados na medida da TV (células de 230 px, numa grade de 2 colunas, ou 4 no tablet) e o zoom reduz
   para a largura do celular; tocar num módulo abre ele maior, numa folha que sobe de baixo. Abas dos canais embaixo.
   Por enquanto só mostra (o que marcar pelo celular fica para depois, com o Marlon). */
'use strict';

const CELULAR = (() => {
  const CEL = 230, VAO = 24;
  const largura = n => CEL * n + VAO * (n - 1);
  const colunas = () => innerWidth >= 700 ? 4 : 2;

  // módulos do canal no celular: as páginas em ordem (de cima para baixo, da esquerda para a direita), sem os vazios
  function modulosDoCanal(p){
    const vistos = new Set(), out = [];
    p.paginas.forEach((pg, ip) => [...pg].sort((a, b) => (a.r - b.r) || (a.c - b.c)).forEach(m => {
      if (!MODULOS[m.tipo]) return;
      const prog = PROGRAMA_DO_MODULO[m.tipo];
      if (prog && ((p.id !== 'inicio' && !(p.programas || []).includes(prog)) || programaVazio(prog, p.id))) return;
      if (MODULOS[m.tipo].vazio?.(m)) return;
      const chave = m.tipo + ':' + (m.idx || 0) + ':' + (m.fonte || '');
      if (['agora', 'relogio', 'datas', 'tempo', 'previsao'].includes(m.tipo) && vistos.has(m.tipo)) return;   // o relógio e o tempo uma vez só
      if (vistos.has(chave)) return;
      vistos.add(chave); vistos.add(m.tipo);
      const w = m.w === 1 && m.h === 1 ? 1 : 2;
      const h = Math.max(1, Math.min(2, m.h, MODULOS[m.tipo]?.altura?.({ ...m, w }) || m.h));
      out.push({ ...m, id: m.id + '-p' + ip, c: 'auto', r: 'auto', w, h });
    }));
    return out;
  }

  function topo(p){
    return `<div class="cel-titulo"><b>${esc(p.n || 'Painel')}</b><small><span data-data>${dataLonga()}</span> · <span data-hora>${horaAgora()}</span></small></div>
      <button type="button" class="cel-btn vidro-leve" data-cel="ajustes" title="Ajustes">${ICONES.ajustes}</button>`;
  }

  function render(){
    const p = painelAtual();
    $('#celular .cel-topo').innerHTML = topo(p);
    const n = colunas(), g = $('#grade');
    const mods = modulosDoCanal(p);
    g.style.gridTemplateColumns = `repeat(${n}, var(--celula))`;
    g.style.width = largura(n) + 'px';
    g.innerHTML = mods.length ? mods.map((m, i) => moduloHtml(p, m, i)).join('') : '';
    $('#celular .cel-vazio').hidden = mods.length > 0;
    escalar();
    $('#celular .cel-abas').innerHTML = CANAIS.map(c => `<button type="button" class="cel-aba${c.id === p.id ? ' on' : ''}" data-canal="${c.id}">${ICONES[c.icone] || ICONES.casa}<span>${esc(c.n)}</span></button>`).join('');
    aplicarFundo();
    requestAnimationFrame(tocarConteudos);
  }

  // a grade fica na medida da TV; o zoom deixa ela na largura do celular
  function escalar(){
    const g = $('#grade'), caixa = $('#celular .cel-rolagem');
    if (!g || !caixa) return;
    const livre = caixa.clientWidth - 28;
    const z = Math.max(.3, Math.min(1.4, livre / largura(colunas())));
    g.style.zoom = z;
  }

  function trocarCanal(id){
    if (id === painelAtual().id) return;
    painelId = id; pagina = 0; pref.gravar('painel', id);
    render();
    $('#celular .cel-rolagem').scrollTop = 0;
    FUNDO.proximo();
  }

  // tocar num módulo: ele maior (largura toda e mais alto), numa folha que sobe de baixo
  function abrirModulo(id){
    const p = painelAtual(), m = modulosDoCanal(p).find(x => x.id === id);
    if (!m) return;
    const n = colunas(), grande = { ...m, id: m.id + '-grande', w: n, h: Math.min(3, Math.max(2, m.h + 1)) };
    const c = el(`<div class="cm-modal"><div class="cm-folha vidro"><div class="cm-alca"></div>
      <button type="button" class="cm-fechar" data-cel="fechar" title="Fechar">${ICONES.fechar}</button>
      <div class="cm-grade" style="grid-template-columns:repeat(${n}, var(--celula));width:${largura(n)}px">${moduloHtml(p, grande, 0)}</div></div></div>`);
    document.body.append(c);
    const folha = $('.cm-folha', c), gr = $('.cm-grade', c);
    gr.style.zoom = Math.max(.3, (folha.clientWidth - 28) / largura(n));
    c.addEventListener('click', ev => { if (ev.target === c || ev.target.closest('[data-cel="fechar"]')) fechar(c); });
    $$('video', c).forEach(v => { v.muted = false; v.controls = true; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); });
  }
  function fechar(c){ $$('video', c).forEach(v => v.pause()); c.remove(); tocarConteudos(); }

  function abrirAjustes(){
    const chip = (k, v, n) => `<button type="button" class="cm-chip${String(AJ[k]) === String(v) ? ' on' : ''}" data-aj="${k}" data-v="${v}">${n}</button>`;
    const nativo = typeof ONLINE !== 'undefined' && ONLINE.nativo;
    const c = el(`<div class="cm-modal"><div class="cm-folha vidro"><div class="cm-alca"></div>
      <button type="button" class="cm-fechar" data-cel="fechar" title="Fechar">${ICONES.fechar}</button>
      <div class="cm-ajustes">
        <h2>Ajustes</h2>
        <div class="cm-linha"><span>Módulos</span><div class="cm-chips">${chip('tema', 'escuro', 'Escuro')}${chip('tema', 'claro', 'Claro')}${chip('tema', 'auto', 'Pela hora')}</div></div>
        <div class="cm-linha"><span>Este aparelho</span><div class="cm-chips">
          <button type="button" class="cm-chip" data-aj="atualizar">Atualizar agora</button>
          ${nativo ? '<button type="button" class="cm-chip" data-aj="aparelho">Ajustes do app</button>' : ''}
          <button type="button" class="cm-chip perigo" data-aj="sair">Desconectar</button></div></div>
        <p class="cm-info">${esc((DB.painel && DB.painel.nome) || '')}${DB.publicadoEm ? ' · publicado em ' + new Date(DB.publicadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''}</p>
      </div></div></div>`);
    document.body.append(c);
    c.addEventListener('click', ev => {
      if (ev.target === c || ev.target.closest('[data-cel="fechar"]')) return fechar(c);
      const b = ev.target.closest('[data-aj]'); if (!b) return;
      const k = b.dataset.aj;
      if (k === 'sair'){ if (confirm('Desconectar este aparelho do painel? Os dados guardados aqui são apagados.')) ONLINE.sair(); return; }
      if (k === 'aparelho') return ONLINE.ajustesNativos();
      if (k === 'atualizar'){ if (window.PaineisNativo) window.PaineisNativo.sincronizar(); else location.reload(); return; }
      AJ[k] = b.dataset.v; gravarAjustes(); aplicarFundo();
      $$(`[data-aj="${k}"]`, c).forEach(x => x.classList.toggle('on', x === b));
    });
  }

  function iniciar(){
    document.documentElement.classList.add('modo-celular');
    AJ.descanso = 0;   // no celular não tem descanso de tela (só nesta página; não grava)
    document.body.insertAdjacentHTML('beforeend', `<div id="celular">
      <header class="cel-topo"></header>
      <div class="cel-rolagem"><main id="grade" class="cel-grade"></main><p class="cel-vazio" hidden>Nada neste canal agora.</p></div>
      <nav class="cel-abas vidro-leve"></nav></div>`);
    render();
    $('#celular').addEventListener('click', ev => {
      const aba = ev.target.closest('[data-canal]'); if (aba) return trocarCanal(aba.dataset.canal);
      if (ev.target.closest('[data-cel="ajustes"]')) return abrirAjustes();
      const mod = ev.target.closest('[data-mod]'); if (mod) return abrirModulo(mod.dataset.mod);
    });
    addEventListener('resize', () => { clearTimeout(iniciar._r); iniciar._r = setTimeout(render, 150); });
    // Voltar do Android fecha a folha aberta
    const antes = window.PaineisVoltar;
    window.PaineisVoltar = () => { const c = $$('.cm-modal').pop(); if (c){ fechar(c); return true; } return antes ? antes() : false; };
  }

  return { iniciar, render };
})();
