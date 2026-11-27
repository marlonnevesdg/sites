/* Tela Google Drive: arquivos e projetos enviados direto do disco para o Drive, ligados ao original.
   Quando alguém altera no Drive, dá para aplicar a alteração no PC (a versão anterior é guardada). */
(function () {
  const { h, icone, fmtBytes, fmtRelativo, iconeDoTipo } = window.UI;
  const A = window.Agente, S = A.S;

  function selo(d) {
    return {
      enviando: h('span', { class: 'selo acento', style: { minWidth: '120px' } }, 'Enviando'),
      sincronizado: h('span', { class: 'selo ok', style: { minWidth: '120px' } }, 'Igual ao PC'),
      alterado: h('span', { class: 'selo aviso', style: { minWidth: '120px' } }, 'Alterado no Drive'),
      aplicando: h('span', { class: 'selo acento', style: { minWidth: '120px' } }, 'Aplicando no PC')
    }[d.estado];
  }

  window.Telas.drive = {
    intro: 'Arquivos e projetos que você mandou para o Google Drive para outras pessoas verem ou ajustarem. Eles ficam em Meu Drive/Integris/Enviados, ligados ao original. Quando alguém muda algo lá, aparece aqui e você decide se aplica a mudança no seu disco.',
    titulo: 'Enviados ao Drive', icone: 'nuvem', dica: 'Arquivos e projetos mandados ao seu Google Drive para outras pessoas verem; quando alguém altera lá, você escolhe aplicar no PC',
    contador: () => S.drive.filter(d => d.estado === 'alterado').length || '',
    render(el) {
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Enviados ao Drive'), h('div', { class: 'espaco' }),
        h('span', { class: 'selo sem-ponto', title: 'O agente manda direto do disco para o seu Drive. O servidor do Integris não guarda nada.' }, 'Direto do disco')));
      if (!S.drive.length) { el.append(h('div', { class: 'lista vazio', style: { '--i': 1 } }, 'Nada enviado ainda')); return; }
      el.append(h('div', { class: 'lista', style: { '--i': 1 } }, S.drive.map(d => {
        const v = A.vinculo(d.vinculo), f = v && A.fonte(v.fonte);
        const tarefa = S.fila.find(t => t.drive === d.id && t.estado !== 'pronto');
        const bloco = h('div', { style: { borderTop: '1px solid var(--linha)' } });
        bloco.append(h('div', { class: 'linha', style: { borderTop: 0 } },
          h('div', { class: 'ic-caixa ' + (d.estado === 'alterado' ? 'aviso' : d.estado === 'sincronizado' ? 'ok' : 'acento') }, icone(d.pasta ? 'pasta' : iconeDoTipo(d.nome))),
          h('div', { class: 'principal' }, h('strong', {}, d.nome),
            h('span', { title: d.destino }, (f ? f.nome + ' → ' : '') + d.destino + ' · ' + fmtBytes(d.bytes) + (d.enviado ? ' · enviado ' + fmtRelativo(d.enviado) : '') + (d.aplicadoEm ? ' · aplicado ' + fmtRelativo(d.aplicadoEm) : ''))),
          h('div', { class: 'lado' },
            tarefa ? h('div', { class: 'barra-prog', 'data-tarefa-drive': tarefa.id }, h('i', { style: { width: (tarefa.feito / tarefa.total * 100) + '%' } })) : null,
            selo(d),
            h('button', { class: 'btn icone fantasma', title: 'Desfazer a ligação (a cópia continua no Drive)', 'aria-label': 'Desfazer ligação', disabled: d.estado === 'enviando' || d.estado === 'aplicando', onclick: () => A.drive.desligar(d.id) }, icone('x')))));
        if (d.estado === 'alterado') {
          bloco.append(h('div', { style: { padding: '0 14px 12px 52px', display: 'grid', gap: '8px' } },
            h('div', { class: 'lista' }, d.alteracoes.map(a => h('div', { class: 'linha', style: { minHeight: '38px', gridTemplateColumns: '20px minmax(0,1fr) auto' } },
              icone('editar'), h('div', { class: 'principal' }, h('strong', { style: { fontWeight: 500 } }, a.resumo)), h('span', { style: { fontSize: '12px', color: 'var(--texto-3)', whiteSpace: 'nowrap' } }, a.quem + ' · ' + fmtRelativo(a.quando))))),
            h('div', { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' } },
              h('button', { class: 'btn l150', title: 'Manda de novo a versão do PC para o Drive', onclick: () => A.drive.manterPc(d.id) }, 'Manter o do PC'),
              h('button', { class: 'btn primario l150', title: 'Grava no disco o que mudou no Drive e guarda a versão anterior', disabled: f && !f.conectado, onclick: () => A.drive.aplicar(d.id) }, icone('download'), 'Aplicar no PC'))));
        }
        return bloco;
      })));
      el.querySelector('.lista').firstChild.style.borderTop = '0';
    },
    progresso(t) {
      const b = document.querySelector('[data-tarefa-drive="' + t.id + '"] > i');
      if (b) b.style.width = (t.feito / t.total * 100) + '%';
      return !!b;
    }
  };
})();
