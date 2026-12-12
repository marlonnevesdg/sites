/* Telas: Downloads (com "Enviar para") e Conta (usuários, perfis e tutela). */
(function () {
  const { h, icone, folha, fmtBytes, fmtData, interruptor } = window.UI;
  const A = window.Agente, S = A.S, R = window.Regras;
  const CATEGORIA = { imagem: 'Imagens', video: 'Vídeos', audio: 'Áudios', pdf: 'Documentos', documento: 'Documentos', psd: 'Design', ai: 'Design', codigo: 'Desenvolvedor', pacote: 'Desenvolvedor' };

  /* Downloads da máquina em que o app está. */
  const DL = { hackintosh: ['hack', 'Users/marlon/Downloads'], thinkpad: ['tp', 'Users/Marlon/Downloads'] };
  const pastaDownloads = () => { if (window.Dados.real) return window.Dados.downloads; const d = DL[S.acesso]; return (d && A.no(A.fonte(d[0]).raiz, d[1])) || { filhos: [] }; };
  const enderecoDownloads = () => { if (window.Dados.real) return window.Dados.enderecoDownloads; const d = DL[S.acesso]; if (!d) return '—'; const f = A.fonte(d[0]); return f.windows ? f.montagem + '\\' + d[1].replace(/\//g, '\\') : '/' + d[1]; };

  /* Destinos sugeridos para um arquivo num perfil: a pasta da categoria e as subpastas dela, e os projetos. */
  function destinos(uId, pId, nomeArquivo) {
    const cat = CATEGORIA[R.tipoDoArquivo(nomeArquivo)] || 'Documentos';
    const vs = A.vinculosDoPerfil(uId, pId);
    const lista = [];
    const ja = new Set();
    const add = (rel, rotulo, sugerido) => {
      if (ja.has(rel)) return;
      const v = vs.find(x => A.noDoVinculo(x, rel)) ;
      if (!v) return;
      ja.add(rel);
      lista.push({ v, rel, rotulo, sugerido });
    };
    add(cat, cat, true);
    A.listarJunto(uId, pId, cat).filter(e => e.pasta && e.classe === 'pasta').forEach(e => add(e.caminho, cat + ' › ' + e.nome, true));
    A.listarJunto(uId, pId, 'Projetos').filter(e => e.no && e.no.pasta && e.classe === 'projeto').forEach(e => add(e.caminho, 'Projetos › ' + e.nome, false));
    return { lista, cat };
  }

  function enviarPara(arq) {
    const st = { usuario: 'marlon', perfil: null };
    folha(fechar => {
      const caixa = h('div', { style: { display: 'grid', gap: '14px' } });
      const desenhar = () => {
        const u = S.usuarios.find(x => x.id === st.usuario);
        const comPasta = u.perfis.filter(p => A.vinculosDoPerfil(u.id, p.id).length);
        const temDestino = new Set(comPasta.filter(p => destinos(u.id, p.id, arq.nome).lista.some(x => x.sugerido)).map(p => p.id));
        if (!st.perfil || !comPasta.some(p => p.id === st.perfil)) st.perfil = (comPasta.find(p => temDestino.has(p.id)) || comPasta[0] || {}).id;
        const d = st.perfil ? destinos(u.id, st.perfil, arq.nome) : { lista: [], cat: '' };
        caixa.replaceChildren(
          h('h4', {}, icone('upload'), 'Enviar ' + arq.nome + ' para'),
          h('div', { class: 'enviar-grade' },
            h('div', { class: 'enviar-col' }, h('span', { class: 'lc-rotulo' }, 'Usuário'),
              S.usuarios.filter(x => x.titular || x.tutela).map(x => h('button', { class: 'col-item' + (x.id === st.usuario ? ' ativo' : ''), onclick: () => { st.usuario = x.id; st.perfil = null; desenhar(); } }, icone('usuario'), h('span', { class: 'corta' }, x.nome)))),
            h('div', { class: 'enviar-col' }, h('span', { class: 'lc-rotulo' }, 'Perfil'),
              comPasta.length ? comPasta.map(p => h('button', { class: 'col-item' + (p.id === st.perfil ? ' ativo' : '') + (temDestino.has(p.id) ? '' : ' sem-destino'), onclick: () => { st.perfil = p.id; desenhar(); } }, icone('pasta'), h('span', { class: 'corta' }, p.nome))) : h('div', { class: 'col-vazia' }, 'Sem pastas')),
            h('div', { class: 'enviar-col larga' }, h('span', { class: 'lc-rotulo' }, 'Pasta'),
              d.lista.length ? d.lista.map(x => h('button', { class: 'col-item' + (x.sugerido ? ' sugerido' : ''), title: A.raizAbsoluta(x.v) + '/' + x.rel, onclick: () => {
                fechar(); A.acoes.enviarDownload(arq.nome, x.v.id, x.rel); window.App.aviso('Enviado para ' + A.nomePerfil(x.v.usuario, x.v.perfil) + ' › ' + x.rotulo);
              } }, icone(x.rel.startsWith('Projetos') ? 'calendario' : 'pasta'), h('span', { class: 'corta' }, x.rotulo), h('span', { class: 'origem compacta' }, A.fonte(x.v.fonte).curto || ''))) : h('div', { class: 'col-vazia' }, 'Este perfil não tem a pasta ' + d.cat))),
          h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar')));
      };
      desenhar();
      return caixa;
    }, true);
  }

  window.Telas.downloads = {
    pasta: pastaDownloads,
    titulo: 'Downloads', icone: 'download',
    dica: 'A pasta Downloads do Mac: veja os arquivos e envie cada um para a pasta certa de um perfil',
    intro: 'Arquivos da pasta Downloads desta máquina. Use Enviar para colocar cada um na pasta certa de um usuário e perfil; o app sugere a pasta pelo tipo do arquivo (imagem vai para Imagens, vídeo para Vídeos) e mostra os projetos.',
    contador: () => (pastaDownloads().filhos || []).filter(f => !f.pasta && !R.ehOculto(f.nome) && !f.enviadoPara).length || '',
    render(el) {
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Downloads'), h('div', { class: 'espaco' }),
        h('code', { class: 'endereco', title: 'Pasta Downloads desta máquina' }, enderecoDownloads())));
      const arquivos = (pastaDownloads().filhos || []).filter(f => !f.pasta && !R.ehOculto(f.nome));
      el.append(h('div', { class: 'lista', style: { '--i': 1 } }, arquivos.length ? arquivos.map(f => h('div', { class: 'linha' },
        f.previa ? h('img', { class: 'dl-mini', src: f.previa, alt: '' }) : h('div', { class: 'ic-caixa' }, icone(window.UI.iconeDoTipo(f.nome))),
        h('div', { class: 'principal' }, h('strong', {}, f.nome), h('span', {}, fmtBytes(f.tamanho) + ' · ' + fmtData(f.mod) + (f.enviadoPara ? ' · enviado para ' + f.enviadoPara : ''))),
        h('div', { class: 'lado' }, f.enviadoPara ? h('span', { class: 'selo ok', style: { minWidth: '90px' } }, 'Enviado') : null,
          h('button', { class: 'btn l150', onclick: () => enviarPara(f) }, icone('upload'), 'Enviar para'))))
        : h('div', { class: 'vazio' }, 'Downloads vazio')));
    }
  };

  /* ---------- Conta ---------- */
  function pedirTexto(titulo, rotulo, aoSalvar, extra) {
    folha(fechar => {
      const inp = h('input', { type: 'text', id: 'campo-texto', autocomplete: 'off' });
      const st = { tutela: true };
      const tut = extra ? h('div', { class: 'ajuste', style: { padding: 0, borderTop: 0 } }, h('div', { class: 'nome' }, h('strong', {}, 'Sob minha tutela'), h('span', {}, 'A pessoa libera acesso aos perfis dela para você')),
        (() => { const b = interruptor(true, () => { st.tutela = !st.tutela; b.setAttribute('aria-checked', String(st.tutela)); }, 'Sob minha tutela'); return b; })()) : null;
      return h('form', { style: { display: 'grid', gap: '14px' }, onsubmit: (ev) => { ev.preventDefault(); if (!inp.value.trim()) return; fechar(); aoSalvar(inp.value.trim(), st.tutela); } },
        h('h4', {}, icone('conta'), titulo), h('div', { class: 'campo' }, h('label', { for: 'campo-texto' }, rotulo), inp), tut,
        h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn l120', onclick: fechar }, 'Cancelar'), h('button', { type: 'submit', class: 'btn primario l120' }, icone('disquete'), 'Salvar')));
    });
  }

  window.Telas.conta = {
    titulo: 'Conta', icone: 'conta',
    dica: 'Sua conta, os usuários, os perfis de cada um e quem está sob sua tutela',
    intro: 'Cada usuário vê só os próprios perfis. Quem está sob sua tutela libera acesso aos perfis dele para você (por exemplo, um filho); quem não está, tem perfis só dele.',
    render(el) {
      const eu = S.usuarios.find(u => u.titular);
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Conta'), h('div', { class: 'espaco' }),
        h('button', { class: 'btn primario l170', onclick: () => pedirTexto('Adicionar usuário', 'Nome', (nome, tutela) => A.acoes.adicionarUsuario(nome, tutela), true) }, icone('mais'), 'Adicionar usuário')));
      el.append(h('section', { class: 'secao', style: { '--i': 1 } }, h('h3', {}, 'Minha conta'), h('div', { class: 'lista' },
        h('div', { class: 'linha' }, h('div', { class: 'ic-caixa acento' }, icone('conta')),
          h('div', { class: 'principal' }, h('strong', {}, eu.nome), h('span', {}, 'Titular · life-dev.online · entra com passkey · ' + eu.perfis.length + ' perfis')),
          h('div', { class: 'lado' }, h('button', { class: 'btn l120', onclick: () => pedirTexto('Editar nome', 'Nome', (nome) => { eu.nome = nome; A.emit('estrutura'); }) }, icone('editar'), 'Editar'))))));
      el.append(h('section', { class: 'secao', style: { '--i': 2 } }, h('h3', {}, 'Usuários'), h('div', { class: 'grade-locais' }, S.usuarios.map(u => h('article', { class: 'local-card aberto conta-card' },
        h('div', { class: 'lc-topo' },
          h('div', { class: 'lc-cabeca', style: { cursor: 'default' } }, h('div', { class: 'ic-caixa ' + (u.titular ? 'acento' : '') }, icone('usuario')),
            h('div', { class: 'lc-titulo' }, h('strong', {}, u.nome), h('span', {}, u.titular ? 'Titular da conta' : u.tutela ? 'Sob sua tutela · você vê os perfis' : 'Independente · só a pessoa vê os perfis')), h('span'), h('span')),
          h('div', { class: 'lc-acoes' }, u.titular ? null : h('div', { class: 'tutela', title: 'Sob minha tutela' }, h('span', {}, 'Tutela'), interruptor(!!u.tutela, (v) => A.acoes.definirTutela(u.id, v), 'Sob minha tutela')))),
        h('div', { class: 'lc-detalhe' }, h('div', { class: 'lc-detalhe-in' },
          h('div', { class: 'lc-perfis' }, h('span', { class: 'lc-rotulo' }, 'Perfis'), h('div', { class: 'locais' },
            u.perfis.map(p => h('span', { class: 'origem' }, icone('pasta'), p.nome, u.perfis.length > 1 ? h('button', { class: 'tirar-perfil', title: 'Tirar o perfil ' + p.nome, 'aria-label': 'Tirar ' + p.nome, onclick: () => A.acoes.tirarPerfil(u.id, p.id) }, icone('x')) : null)),
            h('button', { class: 'origem', title: 'Criar perfil para ' + u.nome, onclick: () => pedirTexto('Novo perfil de ' + u.nome, 'Nome do perfil', (nome) => A.acoes.adicionarPerfil(u.id, nome)) }, icone('mais'), 'Perfil'))))))))));
    }
  };
})();
