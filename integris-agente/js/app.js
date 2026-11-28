/* Liga tudo: navegação da janela, redesenho quando o agente muda, tema e notificações. */
(function () {
  const { h, icone } = window.UI;
  const A = window.Agente, S = A.S, T = window.Telas;
  const MENU = [
    { grupo: 'Integris' }, 'perfil', 'locais', 'downloads',
    { grupo: 'Atividade' }, 'fila', 'pedidos', 'drive', 'cache',
    { grupo: 'Esta máquina' }, 'seguranca', 'ajustes', 'conta'
  ];
  let tela = 'perfil';
  let pendente = false;

  function lerHash() { const x = (location.hash || '').slice(1); return T[x] && x !== 'util' ? x : null; }

  function lateral() {
    const nav = document.getElementById('lateral');
    const remoto = S.acesso === 'navegador';
    const SO_MAC = ['seguranca', 'ajustes', 'conta', 'downloads'];
    nav.replaceChildren(...MENU.filter(m => !(window.Dados.real && ['drive', 'cache'].includes(m))).filter(m => !remoto || (m.grupo ? m.grupo !== 'Esta máquina' : !SO_MAC.includes(m))).map(m => {
      if (m.grupo) return h('div', { class: 'grupo' }, m.grupo);
      const t = T[m];
      const c = t.contador ? t.contador() : '';
      const botao = h('button', { 'aria-current': m === tela && !(m === 'perfil' && T.perfil.nav.perfil) ? 'page' : null, onclick: () => ir(m), title: t.dica || t.titulo }, icone(t.icone), h('span', { class: 'corta' }, t.titulo), h('span', { class: 'contador num' }, c === '' ? '' : String(c)));
      if (m !== 'perfil' || T.perfil.nav.exibir !== 'colunas' || tela !== 'perfil') return botao;
      // lista de perfis do usuário escolhido, logo abaixo de Perfis
      const nv = T.perfil.nav;
      const u = S.usuarios.find(x => x.id === nv.usuario);
      return h('div', { class: 'lat-perfis' }, botao, u.perfis.map(p => {
        const tem = A.vinculosDoPerfil(u.id, p.id).length > 0;
        return h('button', { class: 'lat-perfil' + (tem ? '' : ' sem'), 'aria-current': tela === 'perfil' && nv.perfil === p.id ? 'page' : null, disabled: !tem, title: tem ? p.nome : p.nome + ' · sem pasta',
          onclick: () => T.perfil.entrarColunas(u.id, p.id) }, h('span', { class: 'corta' }, p.nome));
      }));
    }), h('div', { class: 'pe' }, h('span', {}, window.Dados.real ? 'Integris Drive ' + (window.Dados.versao || '0.1') : 'Integris Drive 0.1 · prévia'), h('span', { class: 'mono' }, window.Dados.maquina.ipLocal)));
  }

  function render(animar) {
    const el = document.getElementById('conteudo');
    if (S.acesso === 'navegador' && ['seguranca', 'ajustes', 'conta', 'downloads'].includes(tela)) tela = 'perfil';
    // o título da janela diz de onde se está vendo
    const ac = A.acessoAtual();
    const t = document.querySelector('.titulo h1');
    if (t && t.dataset.acesso !== S.acesso) { t.dataset.acesso = S.acesso; t.replaceChildren(h('span', { class: 'corta' }, ac.titulo), ' ', h('small', {}, ac.onde)); }
    const rolagem = el.scrollTop;
    el.classList.toggle('sem-anim', !animar);
    el.replaceChildren();
    // pânico: quem acessa de fora (rede de casa ou internet) não vê nada
    if (S.conexao === 'panico' && S.acesso === 'navegador') {
      el.append(h('div', { class: 'tela-panico' }, icone('desplugado'), h('h2', {}, 'Sem conexão com o Mac'), h('p', {}, 'O Integris Drive foi desligado pelo botão de pânico. Nenhum arquivo, prévia ou lista fica disponível em nenhum aparelho. Só volta religando no próprio Mac.')));
      lateral(); document.getElementById('titulo-selo').replaceChildren(T.util.seloConexao());
      return;
    }
    T[tela].render(el);
    // texto explicativo logo abaixo do título de cada tela
    const intro = typeof T[tela].intro === 'function' ? T[tela].intro() : T[tela].intro;
    const cab = el.querySelector('.cabeca');
    if (intro && cab) cab.after(h('p', { class: 'intro', style: { '--i': 0 } }, intro));
    el.scrollTop = animar ? 0 : rolagem;
    lateral();
    document.getElementById('titulo-selo').replaceChildren(T.util.seloConexao());
  }

  function ir(nome) {
    if (nome === 'perfil' && tela === 'perfil' && T.perfil.nav) T.perfil.nav.perfil = null;
    tela = nome;
    try { history.replaceState(null, '', '#' + nome); } catch (e) { /* sem hash em alguns visualizadores */ }
    mostrarJanela();
    render(true);
  }

  function mostrarJanela() { document.getElementById('janela').classList.remove('fechada'); }

  function tema() {
    const r = document.documentElement;
    if (S.tema === 'sistema') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', S.tema);
  }

  let avisoTimer = null;
  function aviso(texto) {
    let n = document.getElementById('notificacao');
    if (n) n.remove();
    n = h('div', { id: 'notificacao', class: 'notificacao', role: 'status' }, h('div', { class: 'ic-caixa' }, icone('integris')), h('div', {}, h('strong', {}, 'Integris Drive'), h('span', {}, texto)));
    document.body.append(n);
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => { n.classList.add('saindo'); setTimeout(() => n.remove(), 300); }, 4200);
  }

  A.on((tipo, dado) => {
    if (tipo === 'progresso') {
      const t = T[tela];
      if (!(t.progresso && t.progresso(dado))) { /* nada visível para atualizar */ }
      window.Barra.atualizar();
      return;
    }
    if (tipo === 'aviso') { aviso(dado); return; }
    if (tipo === 'estrutura' && !pendente) {
      pendente = true;
      requestAnimationFrame(() => { pendente = false; render(false); window.Barra.atualizar(); window.Simulador.render(); });
    }
  });

  function iniciar() {
    tela = lerHash() || 'perfil';
    window.Barra.iniciar();
    window.Simulador.render();
    if (window.matchMedia('(max-width: 1180px)').matches) { document.getElementById('simulador').classList.add('recolhido'); window.Simulador.render(); }
    document.getElementById('fechar-janela').addEventListener('click', () => { document.getElementById('janela').classList.add('fechada'); aviso('O agente continua na barra de menus'); });
    window.addEventListener('hashchange', () => { const x = lerHash(); if (x && x !== tela) ir(x); });
    tema();
    render(true);
  }

  window.App = { render: (animar) => render(!!animar), ir, mostrarJanela, tema, aviso };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
