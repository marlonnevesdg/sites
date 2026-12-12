/* Barra de menus do macOS e o menu do ícone do Integris */
(function () {
  const { h, icone, fmtBytes } = window.UI;
  const A = window.Agente, S = A.S;
  let pop = null;

  function relogio() {
    const el = document.getElementById('relogio');
    const d = new Date();
    el.textContent = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace(/\./g, '') + '  ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function itemBarra() {
    const b = document.getElementById('item-integris');
    b.dataset.estado = S.conexao;
    const ativo = S.conexao === 'online' && S.fila.some(t => t.estado === 'rodando');
    b.querySelector('svg').classList.toggle('giro', ativo);
    b.title = 'Integris Drive · ' + ({ online: 'online', pausado: 'pausado', panico: 'conexão cortada' }[S.conexao]);
  }

  function montar() {
    const pend = S.fila.filter(t => t.estado !== 'pronto');
    const alterados = S.drive.filter(d => d.estado === 'alterado').length;
    const estado = { online: ['ok', 'Conectado'], pausado: ['aviso', 'Pausado'], panico: ['erro', 'Pânico'] }[S.conexao];
    const it = (ic, texto, lado, acao, extra) => h(acao ? 'button' : 'div', Object.assign({ class: 'item' + (acao ? ' botao' : ''), onclick: acao ? () => { fechar(); acao(); } : null }, extra || {}), ic, h('span', {}, texto), lado ? h('small', { class: 'num' }, lado) : h('span'));
    return [
      h('div', { class: 'topo' }, icone('integris'), h('strong', {}, 'Integris Drive'), h('span', { class: 'selo ' + estado[0] }, estado[1])),
      h('div', { class: 'bloco' },
        it(icone('mac'), A.acessoAtual().app ? A.acessoAtual().maquina.nome : 'Navegador', 'acordado'),
        it(icone('pasta'), 'Locais', String(S.vinculos.length), () => window.App.ir('locais')),
        it(icone('fila'), pend.length ? pend[0].titulo + ' · ' + pend[0].detalhe : 'Tarefas em dia', pend.length ? String(pend.length) : '', () => window.App.ir('fila')),
        alterados ? it(icone('nuvem'), 'Alterado no Drive', String(alterados), () => window.App.ir('drive')) : null,
        it(icone('upload'), 'Enviado hoje', fmtBytes(S.enviadoHoje))),
      h('div', { class: 'bloco' },
        it(icone('usuario'), 'Abrir o agente', '', () => window.App.mostrarJanela()),
        S.conexao === 'panico' ? it(icone('ligar'), 'Religar', '', () => A.acoes.religar()) : it(icone(S.conexao === 'pausado' ? 'play' : 'pausa'), S.conexao === 'pausado' ? 'Retomar' : 'Pausar', '', () => A.acoes.pausar()),
        S.conexao !== 'panico' ? it(icone('raio'), 'Pânico', '', () => window.Telas.util.confirmarPanico(), { style: { color: 'var(--erro)' } }) : null)
    ];
  }

  function abrir() {
    fechar();
    pop = h('div', { class: 'popover', role: 'menu' }, montar());
    document.body.append(pop);
    document.getElementById('item-integris').setAttribute('aria-expanded', 'true');
  }
  function fechar() {
    if (pop) { pop.remove(); pop = null; }
    const b = document.getElementById('item-integris');
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  function atualizar() { itemBarra(); if (pop) pop.replaceChildren(...montar().filter(Boolean)); }

  /* Menus da barra do macOS com ações do próprio app. */
  const MENUS = {
    app: () => [{ valor: 'sobre', texto: 'Sobre o Integris Drive', icone: 'integris' }, 'sep', { valor: 'ajustes', texto: 'Ajustes…', icone: 'ajustes', detalhe: '⌘,' }, { valor: 'conta', texto: 'Conta e usuários…', icone: 'conta' }, 'sep',
      S.conexao === 'pausado' ? { valor: 'pausar', texto: 'Retomar o agente', icone: 'play' } : { valor: 'pausar', texto: 'Pausar o agente', icone: 'pausa', desativado: S.conexao === 'panico' },
      { valor: 'panico', texto: 'Pânico…', icone: 'raio', desativado: S.conexao === 'panico' }],
    arquivo: () => [{ valor: 'escolher', texto: 'Escolher pasta…', icone: 'mais', detalhe: '⌘O' }, { valor: 'downloads', texto: 'Downloads', icone: 'download' }, 'sep', { valor: 'fechar', texto: 'Fechar janela', icone: 'x', detalhe: '⌘W' }],
    editar: () => [{ valor: 'locais', texto: 'Locais e perfis das pastas', icone: 'pasta' }, { valor: 'conta', texto: 'Usuários e tutela', icone: 'usuarios' }, { valor: 'cache', texto: 'Apagar cópias temporárias', icone: 'lixeira' }],
    janela: () => ['perfil', 'locais', 'downloads', 'fila', 'pedidos', 'drive', 'cache', 'seguranca', 'ajustes', 'conta'].map(t => ({ valor: 'ir:' + t, texto: window.Telas[t].titulo, icone: window.Telas[t].icone })),
    ajuda: () => [{ valor: 'regras', texto: 'Regras fixas de segurança', icone: 'escudo' }, { valor: 'testes', texto: 'Rodar testes das regras', icone: 'frasco' }]
  };
  function acaoMenu(v) {
    if (v.startsWith('ir:')) return window.App.ir(v.slice(3));
    ({
      sobre: () => window.App.aviso('Integris Drive 0.1 · prévia · Hackintosh'),
      ajustes: () => window.App.ir('ajustes'), conta: () => window.App.ir('conta'), pausar: () => A.acoes.pausar(), panico: () => window.Telas.util.confirmarPanico(),
      escolher: () => { window.App.ir('locais'); window.Telas.locais.escolher(); }, downloads: () => window.App.ir('downloads'),
      fechar: () => document.getElementById('fechar-janela').click(), locais: () => window.App.ir('locais'), cache: () => { A.acoes.limparCache(); window.App.aviso('Cópias temporárias apagadas'); },
      regras: () => window.App.ir('seguranca'), testes: () => window.Simulador.rodarTestes()
    })[v]();
  }

  function iniciar() {
    document.querySelectorAll('.barra-menus .menu[data-menu]').forEach(m => m.addEventListener('click', (ev) => { ev.stopPropagation(); fechar(); window.UI.abrirMenu(m, MENUS[m.dataset.menu](), acaoMenu); }));
    const b = document.getElementById('item-integris');
    b.addEventListener('click', (ev) => { ev.stopPropagation(); pop ? fechar() : abrir(); });
    document.addEventListener('pointerdown', (ev) => { if (pop && !pop.contains(ev.target) && !b.contains(ev.target)) fechar(); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechar(); });
    relogio(); setInterval(relogio, 15000);
    atualizar();
  }

  window.Barra = { iniciar, atualizar, abrir, fechar };
})();
