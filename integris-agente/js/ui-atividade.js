/* Telas: Fila, Pedidos e Cache */
(function () {
  const { h, icone, suspenso, fmtBytes, fmtHora, fmtRelativo } = window.UI;
  const A = window.Agente, S = A.S;

  function seloTarefa(t) {
    const f = t.vinculo && A.vinculo(t.vinculo) && A.fonte(A.vinculo(t.vinculo).fonte);
    if (t.estado === 'pronto') return h('span', { class: 'selo ok' }, 'Pronto');
    if (f && !f.conectado) return h('span', { class: 'selo', title: 'Volta quando o disco for conectado' }, 'Esperando HD');
    if (S.conexao !== 'online') return h('span', { class: 'selo aviso' }, 'Parado');
    if (t.estado === 'rodando') return h('span', { class: 'selo acento' }, 'Rodando');
    return h('span', { class: 'selo' }, 'Na fila');
  }

  /* Tarefas em colunas fixas: tarefa | progresso | contagem | status. A barra fica sempre no mesmo lugar. */
  window.Telas.fila = {
    intro: 'O que o app está fazendo agora no Mac: ler pastas novas, gerar as miniaturas e enviar arquivos. Roda devagar de propósito para não travar o computador, e a pasta que você abre no Integris passa na frente.',
    titulo: 'Tarefas', icone: 'fila', dica: 'O que o agente está fazendo no Mac: listar pastas, gerar prévias, enviar ao Drive',
    contador: () => S.fila.filter(t => t.estado !== 'pronto').length || '',
    render(el) {
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Tarefas'), h('div', { class: 'espaco' }),
        h('span', { class: 'selo sem-ponto', title: 'Roda em baixa prioridade para não travar o Mac. A pasta aberta no Explorer passa na frente.' }, 'Baixa prioridade')));
      const vivas = S.fila.filter(t => t.estado !== 'pronto').sort((a, b) => (a.prioridade === 'alta' ? 0 : 1) - (b.prioridade === 'alta' ? 0 : 1));
      const prontas = S.fila.filter(t => t.estado === 'pronto').reverse();
      const cab = () => h('div', { class: 'linha cab-tabela' }, h('span'), h('span', {}, 'Tarefa'), h('span', {}, 'Progresso'), h('span', { class: 'num-col' }, ''), h('span', {}, 'Status'));
      const linha = (t) => h('div', { class: 'linha', 'data-tarefa': t.id },
        h('div', { class: 'ic-caixa ' + (t.estado === 'pronto' ? 'ok' : t.prioridade === 'alta' ? 'acento' : '') }, icone(t.estado === 'pronto' ? 'check' : /Prévia/.test(t.titulo) ? 'imagem' : /Drive/.test(t.titulo) ? 'nuvem' : /Pasta aberta/.test(t.titulo) ? 'globo' : 'fila')),
        h('div', { class: 'principal' }, h('strong', {}, t.titulo), h('span', {}, t.detalhe + (t.prioridade === 'alta' && t.estado !== 'pronto' ? ' · na frente' : ''))),
        h('div', { class: 'barra-prog' + (t.estado === 'pronto' ? ' ok' : '') }, h('i', { style: { width: (t.feito / t.total * 100) + '%' } })),
        h('span', { class: 'num num-col', 'data-cont': '' }, t.feito + '/' + t.total),
        h('div', { class: 'status-col' }, seloTarefa(t)));
      el.append(h('section', { class: 'secao', style: { '--i': 1 } }, h('h3', {}, 'Agora'),
        h('div', { class: 'lista tabela-tarefas' }, vivas.length ? [cab(), ...vivas.map(linha)] : h('div', { class: 'vazio' }, 'Tudo em dia'))));
      if (prontas.length) el.append(h('section', { class: 'secao', style: { '--i': 2 } }, h('h3', {}, 'Concluídas'), h('div', { class: 'lista tabela-tarefas' }, [cab(), ...prontas.map(linha)])));
    },
    progresso(t) {
      const l = document.querySelector('[data-tarefa="' + t.id + '"]');
      if (!l) return false;
      l.querySelector('.barra-prog > i').style.width = (t.feito / t.total * 100) + '%';
      l.querySelector('[data-cont]').textContent = t.feito + '/' + t.total;
      const s = l.querySelector('.status-col');
      if (s && t.estado === 'rodando' && !s.querySelector('.acento')) s.replaceChildren(seloTarefa(t));
      return true;
    }
  };

  window.Telas.pedidos = {
    intro: 'Registro de tudo o que foi aberto, baixado ou salvo pelo Integris: qual arquivo, de qual aparelho e a que horas. Também mostra o que o app recusou, como pedidos fora dos perfis. Arquivos ocultos e #Arquivados nunca aparecem aqui.',
    titulo: 'Histórico', icone: 'relogio', dica: 'O que foi aberto, baixado ou salvo pelo Integris, de qual aparelho, e o que foi recusado',
    render(el) {
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Histórico'), h('div', { class: 'espaco' }),
        S.recusadosSemRegistro ? h('span', { class: 'selo erro num', title: 'Pedidos de arquivos ocultos: recusados e nunca registrados no histórico' }, S.recusadosSemRegistro + ' ocultos recusados') : null));
      el.append(h('div', { class: 'lista', style: { '--i': 1 } }, S.pedidos.length ? S.pedidos.map(p => h('div', { class: 'linha' },
        h('div', { class: 'ic-caixa ' + (p.ok ? 'ok' : 'erro') }, icone(p.ok ? ({ apagar: 'lixeira', gravar: 'disquete', baixar: 'download', google: 'nuvem' }[p.acao] || 'olho') : 'x')),
        h('div', { class: 'principal' }, h('strong', { title: p.caminho }, p.arquivo), h('span', {}, p.aparelho + ' · ' + fmtHora(p.hora) + (p.destino ? ' · ' + p.destino : '') + (p.anterior ? ' · anterior guardada' : ''))),
        h('div', { class: 'lado' }, p.bytes ? h('span', { class: 'num', style: { fontSize: '12px', color: 'var(--texto-3)', minWidth: '64px', textAlign: 'right' } }, fmtBytes(p.bytes)) : null,
          p.ok ? h('span', { class: 'selo ok', style: { minWidth: '120px' } }, p.via) : h('span', { class: 'selo erro', style: { minWidth: '120px' }, title: p.motivo }, h('span', { class: 'corta', style: { maxWidth: '150px' } }, p.motivo)))))
        : h('div', { class: 'vazio' }, 'Nenhum pedido')));
    }
  };

  window.Telas.cache = {
    intro: 'Quando você abre um arquivo de fora de casa, o app copia o original para uma pasta do sistema no seu Google Drive, para você conseguir ver. A cópia fica lá alguns dias para abrir rápido de novo e depois é apagada sozinha. O original continua no disco.',
    titulo: 'Cópias temporárias', icone: 'banco', dica: 'Originais abertos de fora ficam uma cópia em Meu Drive/Integris/Temporários para abrir rápido de novo; somem sozinhas depois de alguns dias sem uso',
    contador: () => S.cache.length || '',
    render(el) {
      const total = S.cache.reduce((s, c) => s + (c.bytes || 0), 0);
      const fApi = A.fonte('gapi'), fMac = A.fonte('gdrive');
      const via = fApi.conectado ? 'Google Drive (API)' : fMac.conectado ? 'Google Drive (no Mac)' : null;
      const PASTA = 'Meu Drive/Integris/Temporários';
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Cópias temporárias'), h('div', { class: 'espaco' }),
        suspenso([3, 7, 14, 30].map(d => ({ valor: d, texto: 'Apagar após ' + d + ' dias sem uso' })), S.cacheDias, (v) => A.acoes.definir('cacheDias', v), { title: 'Depois desse prazo sem ninguém abrir, a cópia é apagada sozinha', style: { minWidth: '230px' } }),
        h('button', { class: 'btn l120', disabled: !S.cache.length, onclick: () => A.acoes.limparCache() }, icone('lixeira'), 'Esvaziar')));
      // onde ficam
      el.append(h('div', { class: 'lista', style: { '--i': 1 } }, h('div', { class: 'linha' },
        h('div', { class: 'ic-caixa acento' }, icone('gdrive')),
        h('div', { class: 'principal' }, h('strong', {}, 'Onde ficam', h('code', { class: 'endereco' }, PASTA)),
          h('span', {}, 'Pasta do sistema no seu Google Drive · só o app mexe · ' + (via ? 'grava pelo ' + via : 'sem conexão com o Google Drive'))),
        h('div', { class: 'lado' },
          h('div', { class: 'resumo-num' }, h('b', { class: 'num' }, String(S.cache.length)), h('span', {}, S.cache.length === 1 ? 'cópia' : 'cópias')),
          h('div', { class: 'resumo-num' }, h('b', { class: 'num' }, fmtBytes(total)), h('span', {}, 'ocupado')),
          h('button', { class: 'btn icone fantasma', disabled: !via, title: 'Abrir no Google Drive: ' + PASTA, 'aria-label': 'Abrir a pasta', onclick: () => window.App.aviso('Abrindo no navegador: drive.google.com › ' + PASTA) }, icone('globo'))))));
      el.append(h('div', { class: 'lista', style: { '--i': 2 } }, S.cache.length ? S.cache.map(c => {
        const d = A.diasRestantes(c);
        const v = A.vinculo(c.vinculo);
        const f = v && A.fonte(v.fonte);
        const original = v ? A.raizAbsoluta(v) + '/' + (c.caminho || c.nome) : c.nome;
        return h('div', { class: 'linha' }, h('div', { class: 'ic-caixa' }, icone(window.UI.iconeDoTipo(c.nome))),
          h('div', { class: 'principal' }, h('strong', { title: PASTA + '/' + c.nome }, c.nome),
            h('span', { title: 'Original: ' + original }, 'Usada ' + fmtRelativo(c.uso) + ' · original em ' + (f ? f.nome + (f.tipo === 'gapi' ? ' (API)' : f.tipo === 'gdrive' ? ' (no Mac)' : '') + ' › ' + A.nomePerfil(v.usuario, v.perfil) + ' › ' + (c.caminho || c.nome) : '?'))),
          h('div', { class: 'lado' }, h('span', { class: 'num', style: { fontSize: '12px', color: 'var(--texto-3)', minWidth: '64px', textAlign: 'right' } }, fmtBytes(c.bytes)),
            h('span', { class: 'selo num ' + (d <= 1 ? 'aviso' : ''), style: { minWidth: '112px' }, title: 'Tempo até ser apagada se ninguém abrir' }, 'apaga em ' + d + (d === 1 ? ' dia' : ' dias')),
            h('button', { class: 'btn icone fantasma', title: 'Apagar esta cópia agora (o original continua no disco)', 'aria-label': 'Apagar esta cópia', onclick: () => A.acoes.limparCache(c.id) }, icone('x'))));
      }) : h('div', { class: 'vazio' }, 'Nenhuma cópia temporária')));
    }
  };
})();
