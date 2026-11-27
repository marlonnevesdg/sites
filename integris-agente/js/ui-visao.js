/* Telas: Visão geral e Discos */
(function () {
  const { h, icone, fmtBytes, fmtHora, fmtRelativo, iconeDaFonte } = window.UI;
  const A = window.Agente, S = A.S;
  window.Telas = window.Telas || {};

  const TRANSPORTES = { polling: 'Long-polling HTTPS', realtime: 'Supabase Realtime', websocket: 'WebSocket externo' };

  function seloConexao() {
    if (S.conexao === 'panico') return h('span', { class: 'selo erro', title: 'Conexão cortada pelo botão de pânico' }, 'Pânico');
    if (S.conexao === 'pausado') return h('span', { class: 'selo aviso' }, 'Pausado');
    return h('span', { class: 'selo ok', title: 'Só conexão de saída · ' + TRANSPORTES[S.transporte] }, 'Online');
  }

  function cartao(rotulo, ic, valor, sub, dica) {
    return h('div', { class: 'cartao', title: dica }, h('div', { class: 'rotulo' }, icone(ic), rotulo), h('div', { class: 'valor num' }, valor), h('div', { class: 'sub corta' }, sub));
  }

  function linhaAtividade(a) {
    const tipo = a.nivel === 'erro' ? 'erro' : a.nivel === 'aviso' ? 'aviso' : '';
    const ic = { check: 'check', x: 'x', download: 'download', hd: 'hd', image: 'imagem', globe: 'globo', zap: 'raio', power: 'ligar', pause: 'pausa', play: 'play', plus: 'mais', users: 'usuarios', database: 'banco' }[a.icone] || 'atividade';
    return h('div', { class: 'linha' }, h('div', { class: 'ic-caixa ' + tipo }, icone(ic)), h('div', { class: 'principal' }, h('strong', {}, a.texto)), h('div', { class: 'lado num', style: { color: 'var(--texto-3)', fontSize: '12px' } }, fmtHora(a.hora)));
  }

  window.Telas.visao = {
    titulo: 'Visão geral', icone: 'casa',
    render(el) {
      const pend = S.fila.filter(t => t.estado !== 'pronto');
      const discos = S.fontes.filter(f => f.tipo !== 'gdrive');
      const conectados = discos.filter(f => f.conectado).length;
      const usuarios = new Set(S.vinculos.map(v => v.usuario)).size;
      const cacheBytes = S.cache.reduce((s, c) => s + (c.bytes || 0), 0);
      el.append(
        h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Visão geral'), seloConexao(), h('div', { class: 'espaco' }),
          S.conexao === 'panico'
            ? h('button', { class: 'btn primario l150', onclick: () => A.acoes.religar() }, icone('ligar'), 'Religar')
            : h('button', { class: 'btn l150', onclick: () => A.acoes.pausar() }, icone(S.conexao === 'pausado' ? 'play' : 'pausa'), S.conexao === 'pausado' ? 'Retomar' : 'Pausar')),
        h('div', { class: 'cartoes', style: { '--i': 1 } },
          cartao('Mac', 'mac', window.Dados.maquina.nome, window.Dados.maquina.so + ' · acordado', 'Repouso desativado enquanto o agente roda'),
          cartao('Pastas no Integris', 'pasta', S.vinculos.length, usuarios + ' usuários · só as escolhidas'),
          cartao('Discos', 'hd', conectados + ' de ' + discos.length, discos.filter(f => !f.conectado).map(f => f.nome).join(', ') + (conectados < discos.length ? ' desconectado' : 'todos conectados')),
          cartao('Fila', 'fila', pend.length, pend.length ? pend[0].titulo + ' · ' + pend[0].detalhe : 'Tudo em dia'),
          cartao('Enviado hoje', 'upload', fmtBytes(S.enviadoHoje), 'Prévias e originais abertos'),
          cartao('Cache no servidor', 'banco', S.cache.length, fmtBytes(cacheBytes) + ' · apaga em ' + S.cacheDias + ' dias sem uso')
        ),
        S.alertas.length ? h('section', { class: 'secao', style: { '--i': 2 } }, h('h3', {}, 'Alertas'),
          h('div', { class: 'lista' }, S.alertas.slice(0, 3).map(a => h('div', { class: 'linha' },
            h('div', { class: 'ic-caixa ' + (a.nivel === 'alto' ? 'erro' : a.nivel === 'medio' ? 'aviso' : '') }, icone('alerta')),
            h('div', { class: 'principal' }, h('strong', {}, a.texto)), h('div', { class: 'lado num', style: { color: 'var(--texto-3)', fontSize: '12px' } }, fmtRelativo(a.hora)))))) : null,
        h('section', { class: 'secao', style: { '--i': 3 } }, h('h3', {}, 'Atividade'), h('div', { class: 'lista' }, S.atividade.slice(0, 8).map(linhaAtividade)))
      );
    }
  };

  function barraUso(f) {
    const p = f.capacidade ? f.usado / f.capacidade : 0;
    return h('div', { style: { display: 'grid', gap: '4px', width: '150px' }, title: fmtBytes(f.usado) + ' de ' + fmtBytes(f.capacidade) },
      h('div', { class: 'barra-prog' + (p > .85 ? ' aviso' : ''), style: { width: '150px' } }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } })),
      h('span', { class: 'num', style: { fontSize: '11.5px', color: 'var(--texto-3)' } }, fmtBytes(f.usado) + ' de ' + fmtBytes(f.capacidade)));
  }

  window.Telas.discos = {
    titulo: 'Discos', icone: 'hd',
    contador: () => S.fontes.filter(f => f.tipo !== 'gdrive' && !f.conectado).length || '',
    render(el) {
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Discos'), h('div', { class: 'espaco' }),
        h('button', { class: 'btn l150', onclick: () => window.Telas.pastas.escolher() }, icone('mais'), 'Escolher pasta')));
      el.append(h('div', { class: 'lista', style: { '--i': 1 } }, S.fontes.map(f => {
        const pastas = S.vinculos.filter(v => v.fonte === f.id).length;
        const smart = f.smart ? (f.smart.estado === 'ok'
          ? h('span', { class: 'selo ok', title: 'SMART sem falhas · ' + f.smart.horas.toLocaleString('pt-BR') + ' h ligado' }, 'SMART ok')
          : h('span', { class: 'selo aviso', title: f.smart.realocados + ' setores realocados · faça backup' }, 'SMART atenção')) : h('span', { class: 'selo sem-ponto', title: 'Arquivos só na nuvem são catalogados pelos metadados' }, f.modo === 'streaming' ? 'Streaming' : 'Espelho');
        const detalhe = f.tipo === 'gdrive' ? 'Google Drive para computador · ' + f.conta
          : f.formato + (f.uuid ? ' · UUID ' + f.uuid.slice(0, 8) + '…' + f.uuid.slice(-4) : '') + (f.smart ? ' · ' + f.smart.temperatura + ' °C' : '');
        return h('div', { class: 'linha', style: { gridTemplateColumns: '28px minmax(0,1fr) auto' } },
          h('div', { class: 'ic-caixa ' + (f.conectado ? 'acento' : '') }, icone(iconeDaFonte(f))),
          h('div', { class: 'principal' }, h('strong', {}, f.nome), h('span', { title: f.uuid || f.montagem }, detalhe + ' · ' + pastas + (pastas === 1 ? ' pasta escolhida' : ' pastas escolhidas'))),
          h('div', { class: 'lado' }, f.capacidade ? barraUso(f) : null, smart,
            f.conectado ? h('span', { class: 'selo ok' }, 'Conectado') : h('span', { class: 'selo', title: 'Visto ' + fmtRelativo(f.vistoEm) }, 'Desligado')));
      })));
    }
  };

  window.Telas.util = { seloConexao, TRANSPORTES };
})();
