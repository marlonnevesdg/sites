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
    b.title = 'Integris · ' + ({ online: 'online', pausado: 'pausado', panico: 'conexão cortada' }[S.conexao]);
  }

  function montar() {
    const pend = S.fila.filter(t => t.estado !== 'pronto');
    const alterados = S.drive.filter(d => d.estado === 'alterado').length;
    const estado = { online: ['ok', 'Online'], pausado: ['aviso', 'Pausado'], panico: ['erro', 'Pânico'] }[S.conexao];
    const it = (ic, texto, lado, acao, extra) => h(acao ? 'button' : 'div', Object.assign({ class: 'item' + (acao ? ' botao' : ''), onclick: acao ? () => { fechar(); acao(); } : null }, extra || {}), ic, h('span', {}, texto), lado ? h('small', { class: 'num' }, lado) : h('span'));
    return [
      h('div', { class: 'topo' }, icone('integris'), h('strong', {}, 'Integris'), h('span', { class: 'selo ' + estado[0] }, estado[1])),
      h('div', { class: 'bloco' },
        it(icone('mac'), window.Dados.maquina.nome, 'acordado'),
        it(icone('pasta'), 'Pastas no Integris', String(S.vinculos.length), () => window.App.ir('pastas')),
        it(icone('fila'), pend.length ? pend[0].titulo + ' · ' + pend[0].detalhe : 'Fila em dia', pend.length ? String(pend.length) : '', () => window.App.ir('fila')),
        alterados ? it(icone('nuvem'), 'Alterado no Google Drive', String(alterados), () => window.App.ir('drive')) : null,
        it(icone('upload'), 'Enviado hoje', fmtBytes(S.enviadoHoje))),
      h('div', { class: 'bloco' }, S.fontes.map(f => it(h('span', { class: 'ponto-estado ' + (f.conectado ? (f.smart && f.smart.estado === 'atencao' ? 'aviso' : 'ok') : '') }), f.nome, f.conectado ? (f.capacidade ? fmtBytes(f.capacidade - f.usado) + ' livres' : 'conectado') : 'desligado'))),
      h('div', { class: 'bloco' },
        it(icone('casa'), 'Abrir o agente', '', () => window.App.mostrarJanela()),
        S.conexao === 'panico' ? it(icone('ligar'), 'Religar', '', () => A.acoes.religar()) : it(icone(S.conexao === 'pausado' ? 'play' : 'pausa'), S.conexao === 'pausado' ? 'Retomar' : 'Pausar', '', () => A.acoes.pausar()),
        S.conexao !== 'panico' ? it(icone('raio'), 'Pânico', '', () => A.acoes.panico(), { style: { color: 'var(--erro)' } }) : null)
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

  function iniciar() {
    const b = document.getElementById('item-integris');
    b.addEventListener('click', (ev) => { ev.stopPropagation(); pop ? fechar() : abrir(); });
    document.addEventListener('pointerdown', (ev) => { if (pop && !pop.contains(ev.target) && !b.contains(ev.target)) fechar(); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechar(); });
    relogio(); setInterval(relogio, 15000);
    atualizar();
  }

  window.Barra = { iniciar, atualizar, abrir, fechar };
})();
