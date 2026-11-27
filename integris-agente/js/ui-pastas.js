/* Tela Pastas: quais pastas do Mac e dos HDs vão para o Integris, e de qual usuário e perfil.
   Nada entra sozinho: o resto do disco nunca é publicado. */
(function () {
  const { h, icone, suspenso, folha, fmtBytes, iconeDaFonte } = window.UI;
  const A = window.Agente, S = A.S, R = window.Regras;
  const BLOQUEADAS_MAC = ['System', 'Library', 'Applications', 'private', 'usr', 'bin', 'sbin', 'Volumes'];

  function opcoesUsuarios() { return S.usuarios.map(u => ({ valor: u.id, texto: u.nome, icone: 'usuario', detalhe: u.perfis.length + (u.perfis.length > 1 ? ' perfis' : ' perfil') })); }
  function opcoesPerfis(uId) {
    const u = S.usuarios.find(u => u.id === uId);
    return [{ valor: '*', texto: 'Todos os perfis', detalhe: 'subpastas', dica: 'Pasta do usuário: cada subpasta com o nome de um perfil vira aquele perfil' }, 'sep', ...u.perfis.map(p => ({ valor: p.id, texto: p.nome }))];
  }
  const textoPerfil = (v) => v.perfil === '*' ? 'Todos os perfis' : A.nomePerfil(v.usuario, v.perfil);
  function local(v) { const f = A.fonte(v.fonte); return f.nome + (v.caminho ? ' › ' + v.caminho.split('/').slice(-2).join(' › ') : ''); }

  function linhaVinculo(v) {
    const f = A.fonte(v.fonte);
    const r = A.resumo(v);
    const pp = A.perfisDaPasta(v);
    const estado = !f.conectado ? h('span', { class: 'selo', title: 'Catálogo e prévias seguem online' }, 'Desligado')
      : v.estado === 'indexando' ? h('span', { class: 'selo acento' }, 'Indexando') : h('span', { class: 'selo ok' }, 'Online');
    const perfil = h('button', { class: 'suspenso', style: { minWidth: '160px', width: '160px' }, 'aria-haspopup': 'menu', title: 'Perfil desta pasta' }, h('span', {}, textoPerfil(v)), icone('baixo'));
    perfil.addEventListener('click', () => window.UI.abrirMenu(perfil, opcoesPerfis(v.usuario), (val) => A.acoes.mudarPerfil(v.id, v.usuario, val), v.perfil));
    const linha = h('div', { class: 'linha' },
      h('div', { class: 'ic-caixa ' + (f.conectado ? 'acento' : '') }, icone(iconeDaFonte(f))),
      h('div', { class: 'principal' }, h('strong', { title: A.raizAbsoluta(v) }, local(v)),
        h('span', { title: r.ocultos + ' ocultos e ' + r.ignorados + ' pastas ignoradas ficam só no Mac' },
          r.itens + ' itens · ' + r.previas + ' prévias (' + fmtBytes(r.bytesPrevias) + ')' + (r.ocultos ? ' · ' + r.ocultos + ' ocultos ficam no Mac' : '') + (r.arquivados ? ' · ' + r.arquivados + ' #Arquivados bloqueados' : ''))),
      h('div', { class: 'lado' }, estado, perfil,
        h('button', { class: 'btn icone fantasma', title: 'Tirar do Integris (nada é apagado do disco)', 'aria-label': 'Tirar do Integris', onclick: () => confirmarTirar(v) }, icone('x'))));
    if (v.perfil !== '*') return linha;
    const u = S.usuarios.find(x => x.id === v.usuario);
    return h('div', { style: { borderTop: '1px solid var(--linha)' } }, Object.assign(linha, { style: 'border-top:0' }),
      h('div', { class: 'locais', style: { padding: '0 14px 12px 52px' } },
        pp.perfis.map(id => h('span', { class: 'origem', title: 'Subpasta ' + u.perfis.find(p => p.id === id).nome + ' → perfil ' + u.perfis.find(p => p.id === id).nome }, icone('pasta'), u.perfis.find(p => p.id === id).nome)),
        pp.semPerfil.map(n => h('span', { class: 'origem off', title: 'Não existe perfil com esse nome: esta subpasta não sobe' }, icone('x'), n))));
  }

  function confirmarTirar(v) {
    folha(fechar => h('div', { style: { display: 'grid', gap: '16px' } },
      h('h4', {}, icone('pasta'), 'Tirar ' + A.nomeVinculo(v) + ' do Integris?'),
      h('div', { style: { color: 'var(--texto-2)' } }, 'O catálogo e as prévias saem do servidor. Os arquivos continuam no disco.'),
      h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
        h('button', { class: 'btn perigo cheio l120', onclick: () => { fechar(); A.acoes.removerVinculo(v.id); } }, 'Tirar'))));
  }

  /* Seletor de pasta: navega pelos discos, escolhe a pasta, o usuário e o perfil. */
  function escolher(fonteInicial) {
    const st = { fonte: fonteInicial || 'hack', caminho: '', abertos: new Set(['', 'Users', 'Users/marlon']), usuario: 'marlon', perfil: '*' };
    folha(fechar => {
      const caixa = h('div', { style: { display: 'grid', gap: '14px' } });
      const desenhar = () => {
        const rolagem = caixa.querySelector('.arvore') ? caixa.querySelector('.arvore').scrollTop : 0;
        caixa.replaceChildren();
        const f = A.fonte(st.fonte);
        const ligados = S.vinculos.filter(v => v.fonte === st.fonte).map(v => v.caminho);
        const linhas = [];
        (function andar(n, cam, nivel) {
          for (const filho of (n.filhos || []).filter(x => x.pasta)) {
            const c = (cam ? cam + '/' : '') + filho.nome;
            const oculto = R.ehOculto(filho.nome) || R.ehArquivado(filho.nome);
            const sistema = st.fonte === 'hack' && nivel === 0 && BLOQUEADAS_MAC.includes(filho.nome);
            const jaEsta = ligados.includes(c);
            const dentro = ligados.some(l => l && (c.startsWith(l + '/') || l.startsWith(c + '/')));
            const bloqueio = R.ehArquivado(filho.nome) ? '#Arquivados: bloqueado' : oculto ? 'Oculto: nunca sai do Mac' : sistema ? 'Pasta do sistema' : jaEsta ? 'Já está no Integris' : dentro ? 'Já tem pasta escolhida dentro ou acima' : null;
            const temFilhos = (filho.filhos || []).some(x => x.pasta) && !R.lerPacoteDev(filho.filhos);
            const aberto = st.abertos.has(c);
            linhas.push(h('button', { role: 'treeitem', 'aria-selected': String(st.caminho === c), class: bloqueio ? 'bloqueado' : '', title: bloqueio || c,
              style: { paddingLeft: (6 + nivel * 16) + 'px' },
              onclick: () => { if (temFilhos) { aberto ? st.abertos.delete(c) : st.abertos.add(c); } if (!bloqueio) st.caminho = c; desenhar(); } },
              temFilhos ? icone('direita', 'seta' + (aberto ? ' aberta' : '')) : h('span'), icone(oculto ? 'cadeado' : jaEsta ? 'check' : 'pasta'), h('span', { class: 'corta' }, filho.nome),
              bloqueio ? icone(jaEsta ? 'check' : 'cadeado') : h('span')));
            if (temFilhos && aberto && !oculto) andar(filho, c, nivel + 1);
          }
        })(f.raiz, '', 0);

        caixa.append(
          h('h4', {}, icone('pasta'), 'Escolher pasta'),
          h('div', { class: 'campo' }, h('label', {}, 'Disco'),
            suspenso(S.fontes.map(x => ({ valor: x.id, texto: x.nome, icone: iconeDaFonte(x), detalhe: x.conectado ? '' : 'desligado', desativado: !x.conectado })), st.fonte,
              (val) => { st.fonte = val; st.caminho = ''; st.abertos = new Set(['']); desenhar(); }, { style: { width: '100%' } })),
          h('div', { class: 'arvore', role: 'tree', 'aria-label': 'Pastas do disco' }, linhas.length ? linhas : h('div', { class: 'vazio' }, 'Sem pastas')),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
            h('div', { class: 'campo' }, h('label', {}, 'Usuário'), suspenso(opcoesUsuarios(), st.usuario, (val) => { st.usuario = val; st.perfil = '*'; desenhar(); }, { style: { width: '100%', minWidth: 0 } })),
            h('div', { class: 'campo' }, h('label', {}, 'Perfil'), suspenso(opcoesPerfis(st.usuario), st.perfil, (val) => { st.perfil = val; desenhar(); }, { style: { width: '100%', minWidth: 0 } }))),
          h('div', { class: 'mono corta', style: { color: 'var(--texto-3)', fontSize: '12px', minHeight: '18px' }, title: 'Caminho escolhido' }, st.caminho ? (f.tipo === 'interno' ? '/' : f.montagem + '/') + st.caminho : '—'),
          h('div', { class: 'acoes' },
            h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
            h('button', { class: 'btn primario l120', disabled: !st.caminho, onclick: () => { fechar(); A.acoes.adicionarVinculo(st.fonte, st.caminho, st.usuario, st.perfil); } }, icone('disquete'), 'Salvar'))
        );
        caixa.querySelector('.arvore').scrollTop = rolagem;
      };
      desenhar();
      return caixa;
    });
  }

  window.Telas.locais = {
    titulo: 'Locais', icone: 'pasta', dica: 'As pastas escolhidas em cada lugar (HDs, Mac, Google Drive) e de qual usuário e perfil elas são', escolher,
    contador: () => S.vinculos.length,
    render(el) {
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Locais'), h('div', { class: 'espaco' }),
        h('button', { class: 'btn primario l150', onclick: () => escolher() }, icone('mais'), 'Escolher pasta')));
      let i = 1;
      for (const u of S.usuarios) {
        const dele = S.vinculos.filter(v => v.usuario === u.id);
        if (!dele.length) continue;
        const comPasta = new Set(dele.flatMap(v => A.perfisDaPasta(v).perfis));
        el.append(h('section', { class: 'secao', style: { '--i': i++ } },
          h('h3', {}, icone('usuario'), u.nome, h('span', { style: { fontWeight: 500, textTransform: 'none', letterSpacing: 0 }, title: u.perfis.filter(p => !comPasta.has(p.id)).map(p => p.nome).join(', ') ? 'Sem pasta: ' + u.perfis.filter(p => !comPasta.has(p.id)).map(p => p.nome).join(', ') : '' },
            '· ' + dele.length + (dele.length > 1 ? ' pastas · ' : ' pasta · ') + comPasta.size + ' de ' + u.perfis.length + (u.perfis.length > 1 ? ' perfis' : ' perfil'))),
          h('div', { class: 'lista' }, dele.map(linhaVinculo))));
      }
    }
  };
})();
