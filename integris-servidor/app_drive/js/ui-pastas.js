/* Tela Pastas: quais pastas do Mac e dos HDs vão para o Integris, e de qual usuário e perfil.
   Nada entra sozinho: o resto do disco nunca é publicado. */
(function () {
  const { h, icone, suspenso, folha, fmtBytes, iconeDaFonte } = window.UI;
  const A = window.Agente, S = A.S, R = window.Regras;
  const BLOQUEADAS_MAC = ['System', 'Library', 'Applications', 'private', 'usr', 'bin', 'sbin', 'Volumes'];

  function opcoesUsuarios() { return S.usuarios.map(u => ({ valor: u.id, texto: u.nome, icone: 'usuario', detalhe: u.perfis.length + (u.perfis.length > 1 ? ' perfis' : ' perfil') })); }
  function opcoesPerfis(uId) { const u = S.usuarios.find(u => u.id === uId); return u.perfis.map(p => ({ valor: p.id, texto: p.nome })); }
  /* Perfis que têm subpasta nesta pasta do usuário (só esses podem ser marcados). */
  function perfisComSubpasta(fonteId, caminho, uId) {
    const u = S.usuarios.find(x => x.id === uId);
    const raiz = A.no(A.fonte(fonteId).raiz, caminho);
    const r = R.separarPorPerfil(raiz && raiz.filhos, u.perfis);
    return r.perfis.map(x => u.perfis.find(p => p.nome === x.perfil).id);
  }
  function textoSelecao(uId, ids) {
    if (!ids.length) return 'Nenhum perfil';
    if (ids.length === 1) return A.nomePerfil(uId, ids[0]);
    return ids.length + ' perfis';
  }
  function menuPerfis(botao, fonteId, caminho, uId, marcados, aoMudar) {
    const u = S.usuarios.find(x => x.id === uId);
    const tem = new Set(perfisComSubpasta(fonteId, caminho, uId));
    window.UI.abrirMenuMulti(botao, u.perfis.map(p => ({ valor: p.id, texto: p.nome, desativado: !tem.has(p.id), detalhe: tem.has(p.id) ? '' : 'sem pasta aqui', dica: tem.has(p.id) ? '' : 'Não existe subpasta ' + R.nomePastaDoPerfil(p, '') + ' neste local' })), marcados, aoMudar);
  }

  /* Cartão de um local: fechado mostra o essencial; clicando, expande com o resto. */
  const abertos = new Set();
  function linhaVinculo(v) {
    const f = A.fonte(v.fonte);
    const editavel = f.maquina === S.acesso;
    const somenteLeitura = 'Gerenciado no app do ' + A.maquina(f.maquina).nome;
    const r = A.resumo(v);
    const pp = A.perfisDaPasta(v);
    const u = S.usuarios.find(x => x.id === v.usuario);
    const nomeP = (id) => u.perfis.find(p => p.id === id).nome;
    const estado = !editavel ? window.UI.cabo(f.conectado && !v.desligado ? 'ok' : 'off', (f.conectado && !v.desligado ? 'Conectado' : 'Desconectado') + ' · ' + somenteLeitura) : v.desligado ? window.UI.cabo('off', 'Desconectado do Integris · clique para conectar', () => A.acoes.alternarLocal(v.id))
      : !f.conectado ? window.UI.cabo('off', f.nome + ' não está ligado ao Mac · catálogo e prévias seguem online · clique para desconectar do Integris', () => confirmarDesconectar(v))
      : v.estado === 'indexando' ? window.UI.cabo('indexando', 'Conectado · indexando · clique para desconectar', () => confirmarDesconectar(v))
      : window.UI.cabo('ok', 'Conectado · clique para desconectar', () => confirmarDesconectar(v));
    const abrir = h('button', { class: 'btn icone fantasma', title: (f.tipo === 'gapi' ? 'Abrir no navegador: ' : 'Abrir no Finder: ') + A.raizAbsoluta(v), 'aria-label': 'Abrir local', disabled: !f.conectado || !editavel,
      onclick: () => { if (window.Nativo) { window.Nativo.revelar(A.raizAbsoluta(v)); return; } window.App.aviso((f.tipo === 'gapi' ? 'Abrindo no navegador: ' : 'Abrindo no Finder: ') + A.raizAbsoluta(v)); } }, icone(f.tipo === 'gapi' ? 'globo' : 'pasta'));
    const remover = h('button', { class: 'btn icone fantasma', title: 'Remover do Integris (apaga só a configuração; nada é apagado do disco)', 'aria-label': 'Remover do Integris', disabled: !editavel, onclick: () => confirmarRemover(v) }, icone('x'));
    const papel = (f.tipo === 'gapi' ? 'API do Google' : f.tipo === 'gdrive' ? 'Drive para computador · ' + f.modo : f.papel + (f.formato ? ' · ' + f.formato : '')) + (f.capacidade ? ' · ' + fmtBytes(f.capacidade) : '');

    // perfis: os que entram e os que ficam de fora
    let dentro, fora = [];
    if (v.perfil !== '*') dentro = [h('span', { class: 'origem', title: 'A própria pasta é o perfil ' + A.nomePerfil(v.usuario, v.perfil) }, icone('pasta'), A.nomePerfil(v.usuario, v.perfil))];
    else {
      const alternar = (id) => { if (!editavel) { window.App.aviso(somenteLeitura); return; } const st = new Set(v.perfis || []); st.has(id) ? st.delete(id) : st.add(id); A.acoes.definirPerfis(v.id, [...st]); };
      dentro = pp.perfis.map(id => h('button', { class: 'origem', title: 'Perfil ' + nomeP(id) + ' · clique para deixar de fora', onclick: () => alternar(id) }, icone('pasta'), nomeP(id)));
      fora = [...pp.fora.map(id => h('button', { class: 'origem off', title: 'Perfil fora da seleção: não é lido · clique para incluir', onclick: () => alternar(id) }, icone('x'), nomeP(id))),
        ...pp.semPerfil.map(n => h('span', { class: 'origem off', title: 'Nenhum perfil com esse nome: esta pasta não é lida' }, icone('x'), n)),
        ...pp.soltos.map(n => h('span', { class: 'origem off', title: 'Arquivo solto fora de um perfil: não é lido' }, icone('x'), n))];
    }
    const rodape = [r.itens + ' itens', r.previas + ' prévias (' + fmtBytes(r.bytesPrevias) + ')'];
    if (r.previasGoogle) rodape.push(r.previasGoogle + ' do Google');
    if (f.tipo === 'gdrive' && r.nuvem) rodape.push(r.nuvem + ' só na nuvem');
    if (r.ocultos) rodape.push(r.ocultos + ' ocultos ficam no Mac');
    if (r.arquivados) rodape.push(r.arquivados + ' #Arquivados bloqueados');

    // resumo que aparece com o cartão fechado
    const integris = A.ocupaIntegris(v);
    const pI = f.capacidade ? Math.min(1, integris / f.capacidade) : 0, pU = f.capacidade ? Math.min(1, f.usado / f.capacidade) : 0;
    const nPerfis = v.perfil === '*' ? pp.perfis.length : 1;
    const barrinha = !f.capacidade ? h('span', { class: 'vazio-barra' }) : h('div', { class: 'barra-uso mini', title: fmtBytes(integris) + ' do Integris · ' + fmtBytes(f.usado) + ' ocupado de ' + fmtBytes(f.capacidade) }, h('i', { class: 'integris', style: { width: (pI * 100).toFixed(2) + '%' } }), h('i', { class: 'outros', style: { width: (Math.max(0, pU - pI) * 100).toFixed(2) + '%' } }));
    const resumoFechado = h('div', { class: 'lc-resumo' },
      h('span', { class: 'num' }, h('b', {}, fmtBytes(integris)), ' Integris'),
      h('span', { class: 'num' }, nPerfis + (nPerfis === 1 ? ' perfil' : ' perfis') + (fora.length ? ' · ' + fora.length + ' fora' : '')));
    const aberto = abertos.has(v.id);
    const card = h('article', { class: 'local-card' + (v.desligado ? ' desligada' : '') + (aberto ? ' aberto' : '') });
    const alternar = () => {
      const agora = !card.classList.contains('aberto');
      card.classList.toggle('aberto', agora);
      cab.setAttribute('aria-expanded', String(agora));
      agora ? abertos.add(v.id) : abertos.delete(v.id);
    };
    const cab = h('button', { class: 'lc-cabeca', 'aria-expanded': String(aberto), title: aberto ? 'Recolher' : 'Ver detalhes', onclick: alternar },
      h('div', { class: 'ic-caixa ' + (f.conectado && !v.desligado ? 'acento' : '') }, icone(iconeDaFonte(f))),
      h('div', { class: 'lc-titulo' }, h('strong', {}, f.nome, h('span', { class: 'lc-pasta', title: A.raizAbsoluta(v) }, A.nomeVinculo(v))), barrinha),
      resumoFechado,
      icone('baixo', 'lc-seta'));
    card.append(
      h('div', { class: 'lc-topo' }, cab, h('div', { class: 'lc-acoes' }, estado, abrir, remover)),
      h('div', { class: 'lc-detalhe' }, h('div', { class: 'lc-detalhe-in' },
        h('div', { class: 'lc-tipo' }, papel),
        h('div', { class: 'lc-endereco' }, h('code', { class: 'endereco', title: A.raizAbsoluta(v) + (f.uuid ? ' · reconhecido pelo UUID ' + f.uuid : '') }, A.raizAbsoluta(v)),
          f.enderecoAjustado ? h('span', { class: 'etiqueta projeto', title: 'O HD voltou em outro endereço e foi achado pelo UUID' }, 'Endereço ajustado') : null),
        espaco(f, integris),
        h('div', { class: 'lc-perfis' }, h('span', { class: 'lc-rotulo' }, 'Perfis'), h('div', { class: 'locais' }, dentro.length ? dentro : h('em', {}, 'Nenhum marcado'))),
        fora.length ? h('div', { class: 'lc-perfis' }, h('span', { class: 'lc-rotulo' }, 'Fora'), h('div', { class: 'locais' }, fora)) : null,
        h('div', { class: 'lc-rodape' }, rodape.join(' · ')))));
    return card;
  }
  function espaco(f, integris) {
    if (!f.capacidade) return null;
    const pI = Math.min(1, integris / f.capacidade), pU = Math.min(1, f.usado / f.capacidade);
    const livre = f.capacidade - f.usado;
    return h('div', { class: 'lc-espaco' },
      h('div', { class: 'barra-uso' }, h('i', { class: 'integris', style: { width: (pI * 100).toFixed(2) + '%' } }), h('i', { class: 'outros', style: { width: (Math.max(0, pU - pI) * 100).toFixed(2) + '%' } })),
      h('div', { class: 'legenda-uso num' },
        h('span', {}, h('i', { class: 'pt integris' }), h('b', {}, fmtBytes(integris)), ' Integris'),
        h('span', {}, h('i', { class: 'pt outros' }), fmtBytes(f.usado) + ' ocupado'),
        h('span', {}, h('i', { class: 'pt livre' }), fmtBytes(livre) + ' livre')));
  }


  function confirmarDesconectar(v) {
    folha(fechar => h('div', { style: { display: 'grid', gap: '16px' } },
      h('h4', {}, icone('desplugado'), 'Desconectar ' + A.fonte(v.fonte).nome + ' › ' + A.nomeVinculo(v) + '?'),
      h('div', { style: { color: 'var(--texto-2)' } }, 'O app para de ler e de servir esta pasta, e ela some do Integris. A configuração fica guardada: é só clicar na tomada de novo para voltar. Os arquivos continuam no disco.'),
      h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
        h('button', { class: 'btn perigo cheio l150', onclick: () => { fechar(); A.acoes.alternarLocal(v.id); } }, icone('desplugado'), 'Desconectar'))));
  }
  function confirmarRemover(v) {
    folha(fechar => h('div', { style: { display: 'grid', gap: '16px' } },
      h('h4', {}, icone('x'), 'Remover ' + A.fonte(v.fonte).nome + ' › ' + A.nomeVinculo(v) + ' do Integris?'),
      h('div', { style: { color: 'var(--texto-2)' } }, 'Apaga a configuração deste local (perfis marcados), o catálogo e as prévias. Os arquivos continuam no disco. Para usar de novo, escolha a pasta outra vez.'),
      h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
        h('button', { class: 'btn perigo cheio l150', onclick: () => { fechar(); A.acoes.removerVinculo(v.id); } }, 'Remover'))));
  }

  /* Seletor de pasta: navega pelos discos, escolhe a pasta, o usuário e o perfil. */
  function escolher(fonteInicial) {
    if (window.Nativo) return window.Telas.nativo.escolherPasta();
    const daqui = S.fontes.filter(x => x.maquina === S.acesso && !x.removida);
    const st = { fonte: fonteInicial || (daqui.find(x => x.tipo === 'interno') || daqui[0] || {}).id, caminho: '', abertos: new Set(['', 'Users', 'Users/marlon']), usuario: 'marlon', modo: 'usuario', perfil: 'pessoal', perfis: null };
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
            const bloqueio = filho.sistema ? 'Pasta do sistema Integris: só o app mexe' : R.ehArquivado(filho.nome) ? '#Arquivados: bloqueado' : oculto ? 'Oculto: nunca sai do Mac' : sistema ? 'Pasta do sistema' : jaEsta ? 'Já está no Integris' : dentro ? 'Já tem pasta escolhida dentro ou acima' : null;
            const temFilhos = (filho.filhos || []).some(x => x.pasta) && !R.lerPacoteDev(filho.filhos);
            const aberto = st.abertos.has(c);
            linhas.push(h('button', { role: 'treeitem', 'aria-selected': String(st.caminho === c), class: bloqueio ? 'bloqueado' : '', title: bloqueio || c,
              style: { paddingLeft: (6 + nivel * 16) + 'px' },
              onclick: () => { if (temFilhos) { aberto ? st.abertos.delete(c) : st.abertos.add(c); } if (!bloqueio) { st.caminho = c; st.perfis = null; } desenhar(); } },
              temFilhos ? icone('direita', 'seta' + (aberto ? ' aberta' : '')) : h('span'), icone(oculto || filho.sistema ? 'cadeado' : jaEsta ? 'check' : 'pasta'), h('span', { class: 'corta' }, filho.nome),
              bloqueio ? icone(jaEsta ? 'check' : 'cadeado') : h('span')));
            if (temFilhos && aberto && !oculto && !filho.sistema) andar(filho, c, nivel + 1);
          }
        })(f.raiz, '', 0);

        caixa.append(
          h('h4', {}, icone('pasta'), 'Escolher pasta'),
          h('div', { class: 'campo' }, h('label', {}, 'Disco'),
            suspenso(daqui.map(x => ({ valor: x.id, texto: x.nome, icone: iconeDaFonte(x), detalhe: x.removida ? 'removida' : !x.conectado ? 'desligado' : x.tipo === 'gapi' ? 'API do Google' : x.tipo === 'gdrive' ? 'pasta no Mac' : '', desativado: !x.conectado })), st.fonte,
              (val) => { st.fonte = val; st.caminho = ''; st.abertos = new Set(['']); desenhar(); }, { style: { width: '100%' } })),
          h('div', { class: 'arvore', role: 'tree', 'aria-label': 'Pastas do disco' }, linhas.length ? linhas : h('div', { class: 'vazio' }, 'Sem pastas')),
          window.UI.segmento([{ valor: 'usuario', texto: 'Pasta do usuário', dica: 'Cada subpasta com nome de perfil vira o perfil; você escolhe quais' }, { valor: 'perfil', texto: 'Pasta de um perfil', dica: 'A própria pasta é um perfil' }], st.modo, (v) => { st.modo = v; desenhar(); }, 'Tipo de pasta'),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
            h('div', { class: 'campo' }, h('label', {}, 'Usuário'), suspenso(opcoesUsuarios(), st.usuario, (val) => { st.usuario = val; st.perfil = S.usuarios.find(u => u.id === val).perfis[0].id; st.perfis = null; desenhar(); }, { style: { width: '100%', minWidth: 0 } })),
            st.modo === 'perfil'
              ? h('div', { class: 'campo' }, h('label', {}, 'Perfil'), suspenso(opcoesPerfis(st.usuario), st.perfil, (val) => { st.perfil = val; desenhar(); }, { style: { width: '100%', minWidth: 0 } }))
              : h('div', { class: 'campo' }, h('label', {}, 'Perfis'), (() => {
                  const tem = st.caminho ? perfisComSubpasta(st.fonte, st.caminho, st.usuario) : [];
                  if (st.perfis === null || st.perfis.some(p => !tem.includes(p))) st.perfis = (st.perfis || tem).filter(p => tem.includes(p));
                  const b = h('button', { class: 'suspenso', style: { width: '100%', minWidth: 0 }, disabled: !tem.length, title: tem.length ? '' : 'Escolha uma pasta que tenha subpastas com nome de perfil' }, h('span', {}, tem.length ? textoSelecao(st.usuario, st.perfis) : 'Nenhuma subpasta de perfil'), icone('baixo'));
                  b.addEventListener('click', () => menuPerfis(b, st.fonte, st.caminho, st.usuario, st.perfis, (ids) => { st.perfis = ids; b.firstChild.textContent = textoSelecao(st.usuario, ids); }));
                  return b;
                })())),
          h('div', { class: 'mono corta', style: { color: 'var(--texto-3)', fontSize: '12px', minHeight: '18px' }, title: 'Caminho escolhido' }, st.caminho ? (f.tipo === 'interno' ? '/' : f.montagem + '/') + st.caminho : '—'),
          h('div', { class: 'acoes' },
            h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
            h('button', { class: 'btn primario l120', disabled: !st.caminho || (st.modo === 'usuario' && !(st.perfis || []).length), onclick: () => { fechar(); st.modo === 'usuario' ? A.acoes.adicionarVinculo(st.fonte, st.caminho, st.usuario, '*', st.perfis) : A.acoes.adicionarVinculo(st.fonte, st.caminho, st.usuario, st.perfil); } }, icone('disquete'), 'Salvar'))
        );
        caixa.querySelector('.arvore').scrollTop = rolagem;
      };
      desenhar();
      return caixa;
    });
  }

  /* Como o Google Drive está conectado: as duas formas, cada uma age de um jeito. */
  const COMPARACAO = [
    ['Como lista', 'Lê a pasta do Drive no Mac, como um HD', 'Pergunta direto ao Google'],
    ['Prévias', 'Só de arquivos já baixados no Mac. Os que estão só na nuvem ficam sem prévia para não forçar o download', 'Usa as miniaturas que o Google já tem, sem baixar nada'],
    ['Mudanças', 'FSEvents, igual aos HDs', 'Lista de mudanças da API, verificada de tempos em tempos'],
    ['Abrir original', 'O Drive do Mac baixa e o agente envia', 'O agente baixa pela API e envia'],
    ['Enviar ao Drive', 'Copia para a pasta do Drive e o app do Google sobe', 'Sobe direto pela API'],
    ['Alcance', 'Só o que aparece na pasta do Drive no Mac', 'Meu Drive e Compartilhados comigo'],
    ['Precisa', 'App Google Drive instalado no Mac', 'Autorizar a conta uma vez (login do Google)'],
    ['Chave', 'Nenhuma: usa o login do app do Google', 'Token guardado no Keychain do Mac'],
    ['Mac ligado', 'Sim', 'Sim (o agente é quem fala com o Google)'],
    ['Pasta Integris', 'Grava na pasta do Drive no Mac', 'Grava direto pela API (preferida quando as duas estão ligadas)']
  ];
  function comoFunciona() {
    folha(fechar => h('div', { style: { display: 'grid', gap: '14px' } },
      h('h4', {}, icone('nuvem'), 'Google Drive: duas formas de conectar'),
      h('div', { style: { fontSize: '12.5px', color: 'var(--texto-2)' } }, 'Nas duas, a pasta ', h('code', { class: 'endereco', style: { marginLeft: 0 } }, 'Meu Drive/Integris'), ' é do sistema: prévias, cópias temporárias e enviados ficam nela, e só o app mexe.'),
      h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'comparacao' },
        h('thead', {}, h('tr', {}, h('th'), h('th', {}, 'Drive para computador'), h('th', {}, 'Conta Google (API)'))),
        h('tbody', {}, COMPARACAO.map(([a, b, c]) => h('tr', {}, h('th', {}, a), h('td', {}, b), h('td', {}, c)))))),
      h('div', { class: 'acoes' }, h('button', { class: 'btn primario l120', onclick: fechar }, 'Fechar'))), true);
  }
  function linhaSistema(fMac, fApi) {
    const previas = S.vinculos.reduce((s, v) => s + A.resumo(v).bytesPrevias, 0);
    const temp = S.cache.reduce((s, c) => s + (c.bytes || 0), 0);
    const via = fApi.conectado ? 'pela API' : fMac.conectado ? 'pelo Drive no Mac' : null;
    return h('div', { class: 'linha' },
      h('div', { class: 'ic-caixa ' + (via ? 'ok' : 'erro') }, icone('cadeado')),
      h('div', { class: 'principal' }, h('strong', {}, 'Pasta do sistema', h('code', { class: 'endereco' }, 'Meu Drive/Integris')),
        h('span', { title: 'Prévias, cópias temporárias e arquivos online (pasta Enviados) ficam aqui. Não mexa nesta pasta.' }, 'Prévias ' + fmtBytes(previas) + ' · Temporários ' + fmtBytes(temp) + ' · Arquivos Online ' + S.drive.length + (via ? ' · grava ' + via : ''))),
      h('div', { class: 'lado' }, window.UI.cabo(via ? 'ok' : 'off', via ? 'Conectada ' + via + ' · só o app mexe nesta pasta' : 'Sem conexão: conecte o Drive no Mac ou a API'),
        h('button', { class: 'btn icone fantasma', disabled: true, title: 'A pasta do sistema não pode ser removida: o app precisa dela para prévias e temporários', 'aria-label': 'Remover (indisponível)' }, icone('x'))));
  }
  function confirmarRemoverGoogle(f, nome, n) {
    folha(fechar => h('div', { style: { display: 'grid', gap: '16px' } },
      h('h4', {}, icone('x'), 'Remover ' + nome + ' do Integris?'),
      h('div', { style: { color: 'var(--texto-2)' } }, (n ? 'As ' + n + ' pastas escolhidas nesta conexão saem do Integris, com o catálogo e as prévias. ' : '') +
        (f.tipo === 'gapi' ? 'A autorização da conta Google é apagada do Keychain. ' : 'O app para de usar a pasta do Drive no Mac. ') + 'Nada é apagado no Google Drive. Para desconectar só por um tempo, use a tomada.'),
      h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
        h('button', { class: 'btn perigo cheio l150', onclick: () => { fechar(); A.acoes.removerGoogle(f.id); } }, 'Remover'))));
  }
  function blocoGoogle() {
    const linha = (f, nome, sub) => {
      const n = S.vinculos.filter(v => v.fonte === f.id).length;
      if (f.removida) return h('div', { class: 'linha desligada' },
        h('div', { class: 'ic-caixa' }, icone(iconeDaFonte(f))),
        h('div', { class: 'principal' }, h('strong', {}, nome), h('span', {}, 'Removida do Integris')),
        h('div', { class: 'lado' }, h('span', { style: { width: '30px' } }),
          h('button', { class: 'btn icone fantasma', title: f.tipo === 'gapi' ? 'Adicionar de novo: autorizar a conta Google' : 'Adicionar de novo: usar o Drive para computador', 'aria-label': 'Adicionar conexão', onclick: () => A.acoes.readicionarGoogle(f.id) }, icone('mais'))));
      return h('div', { class: 'linha' + (f.conectado ? '' : ' desligada') },
        h('div', { class: 'ic-caixa ' + (f.conectado ? 'acento' : '') }, icone(iconeDaFonte(f))),
        h('div', { class: 'principal' }, h('strong', {}, nome), h('span', { title: f.montagem }, sub + ' · ' + n + (n === 1 ? ' pasta escolhida' : ' pastas escolhidas'))),
        h('div', { class: 'lado' },
          window.UI.cabo(f.conectado ? 'ok' : 'off', f.conectado ? (f.tipo === 'gapi' ? 'Conta autorizada · clique para desconectar' : 'Drive no Mac conectado · clique para desconectar') : 'Desconectado · clique para conectar', () => A.acoes.alternarGoogle(f.id)),
          h('button', { class: 'btn icone fantasma', title: 'Remover do Integris', 'aria-label': 'Remover do Integris', onclick: () => confirmarRemoverGoogle(f, nome, n) }, icone('x'))));
    };
    const fMac = A.fonte('gdrive'), fApi = A.fonte('gapi');
    return h('section', { class: 'secao' },
      h('h3', {}, icone('nuvem'), 'Google Drive', h('span', { style: { flex: 1 } }), h('button', { class: 'btn fantasma', style: { height: '24px', textTransform: 'none', letterSpacing: 0, fontSize: '12px' }, onclick: comoFunciona }, 'Como funciona')),
      h('div', { class: 'lista' },
        linha(fMac, 'Drive para computador', 'Pasta do Drive no Mac · modo ' + fMac.modo + ' · sem prévia do que está só na nuvem'),
        linha(fApi, 'Conta Google (API)', 'Direto na conta · miniaturas do Google · não baixa para ver'),
        linhaSistema(fMac, fApi)));
  }

  window.Telas.locais = {
    intro: 'As pastas que o app coloca no Integris. Em cada local você escolhe a pasta do usuário, e só as subpastas com nome de perfil marcado são lidas; o que está riscado fica de fora.',
    titulo: 'Locais', icone: 'pasta', dica: 'As pastas escolhidas em cada lugar (HDs, Mac, Google Drive) e de qual usuário e perfil elas são', escolher,
    contador: () => S.vinculos.length,
    render(el) {
      const naveg = S.acesso === 'navegador';
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Locais'), h('div', { class: 'espaco' }),
        h('button', { class: 'btn primario l150', disabled: naveg, title: naveg ? 'Pastas são escolhidas no app de cada máquina' : 'Escolher pasta nesta máquina', onclick: () => escolher() }, icone('mais'), 'Escolher pasta')));
      let i = 1;
      // uma seção por máquina; só a máquina em que o app está pode ser editada
      const ordem = [...A.maquinas].sort((a, b) => (a.id === S.acesso ? -1 : b.id === S.acesso ? 1 : 0));
      for (const m of ordem) {
        const dela = S.vinculos.filter(v => A.fonte(v.fonte).maquina === m.id);
        if (!dela.length) continue;
        const esta = m.id === S.acesso;
        el.append(h('section', { class: 'secao', style: { '--i': i++ } },
          h('h3', {}, icone('mac'), m.nome,
            esta ? h('span', { class: 'etiqueta projeto' }, 'Esta máquina') : h('span', { style: { fontWeight: 500, textTransform: 'none', letterSpacing: 0 } }, '· gerenciado no app do ' + m.nome),
            h('span', { style: { fontWeight: 500, textTransform: 'none', letterSpacing: 0 } }, '· ' + (m.online ? 'ligado' : 'desligado') + ' · ' + (m.emCasa ? 'em casa' : 'fora de casa'))),
          h('div', { class: 'grade-locais' }, dela.map(linhaVinculo))));
      }
      if (S.acesso === 'hackintosh') el.append(Object.assign(blocoGoogle(), {}));
    }

  };
})();
