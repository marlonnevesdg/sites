/* Só no app instalado (Electron): liga a interface ao Mac de verdade.
   Salva usuários e pastas escolhidas, move para a Lixeira, exclui, copia de Downloads e escolhe pastas pelo Finder. */
(function () {
  if (!window.Nativo) return;
  const { h, icone, folha, suspenso } = window.UI;
  const A = window.Agente, S = A.S, R = window.Regras, N = window.Nativo;

  window.Simulador = { render() {}, rodarTestes() {} };
  // miniatura que o Quick Look não conseguiu gerar: some em vez de mostrar imagem quebrada
  document.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);

  /* ---------- salvar a configuração no Mac ---------- */
  let salvarTimer = null;
  function salvar(recarregar) {
    clearTimeout(salvarTimer);
    salvarTimer = setTimeout(async () => {
      await N.salvar({
        usuarios: S.usuarios.map(u => ({ id: u.id, nome: u.nome, titular: !!u.titular, tutela: !!u.tutela, perfis: u.perfis.map(p => ({ id: p.id, nome: p.nome })) })),
        vinculos: S.vinculos.map(v => ({ id: v.id, usuario: v.usuario, perfil: v.perfil, perfis: v.perfis || [], desligado: !!v.desligado })),
        ajustes: { abrirComMac: S.iniciarComMac, manterAcordado: S.manterAcordado, limiteDownload: S.limiteDownload, tema: S.tema }
      });
      if (recarregar) recarregarTudo();
    }, 250);
  }
  function recarregarTudo() {
    try { sessionStorage.setItem('integris:tela', (location.hash || '#perfil').slice(1)); } catch (e) { /* nada */ }
    location.reload();
  }
  const embrulhar = (nome, depois) => {
    const orig = A.acoes[nome];
    if (!orig) return;
    A.acoes[nome] = function () { const r = orig.apply(this, arguments); depois.apply(this, [r].concat([].slice.call(arguments))); return r; };
  };
  ['alternarLocal', 'definirPerfis', 'adicionarUsuario', 'definirTutela', 'adicionarPerfil', 'tirarPerfil'].forEach(n => embrulhar(n, () => salvar(false)));
  embrulhar('removerVinculo', () => salvar(true));
  embrulhar('definir', (r, chave) => { if (['iniciarComMac', 'manterAcordado', 'limiteDownload', 'tema'].includes(chave)) salvar(false); });

  // ajustes salvos
  const aj = window.Dados.ajustes || {};
  if (aj.abrirComMac != null) S.iniciarComMac = aj.abrirComMac;
  if (aj.manterAcordado != null) S.manterAcordado = aj.manterAcordado;
  if (aj.limiteDownload) S.limiteDownload = aj.limiteDownload;
  if (aj.tema) S.tema = aj.tema;

  /* ---------- ações nos arquivos de verdade ---------- */
  const pedirOrig = A.pedir;
  A.pedir = function (p) {
    const v = A.vinculo(p.vinculo);
    const alvo = v && A.noDoVinculo(v, p.caminho);
    const abs = alvo && alvo.abs;
    const r = pedirOrig.apply(this, arguments);
    if (r.ok && p.acao === 'apagar' && abs) {
      N.moverParaLixeira(abs).then(x => { if (!x || !x.ok) window.App.aviso('O Mac recusou mover ' + alvo.nome); });
    }
    return r;
  };
  const excluirOrig = A.acoes.excluir;
  A.acoes.excluir = function (vId, caminho) {
    const v = A.vinculo(vId);
    const alvo = v && A.noDoVinculo(v, caminho);
    if (alvo && alvo.abs) N.excluir(alvo.abs); // vai para a Lixeira do macOS (dá para recuperar de lá)
    return excluirOrig.apply(this, arguments);
  };
  const enviarOrig = A.acoes.enviarDownload;
  A.acoes.enviarDownload = function (nomeArquivo, vId, rel) {
    const arq = (window.Dados.downloads.filhos || []).find(f => f.nome === nomeArquivo);
    const v = A.vinculo(vId);
    if (arq && v) N.copiar(arq.abs, A.raizAbsoluta(v) + (rel ? '/' + rel : '')).then(x => { if (!x || !x.ok) window.App.aviso('Não deu para copiar ' + nomeArquivo); });
    return enviarOrig.apply(this, arguments);
  };

  /* ---------- escolher pasta pelo Finder ---------- */
  function escolherPasta(para) {
    N.escolherPasta().then(r => {
      if (!r) return;
      if (r.erro) { window.App.aviso(r.erro); return; }
      const st = { usuario: (S.usuarios.find(u => u.titular) || S.usuarios[0]).id, modo: null, perfil: null, perfis: null };
      const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
      if (para) { // veio de um perfil sem pasta: já deixa esse perfil escolhido
        const u = S.usuarios.find(x => x.id === para.usuario), p = u && u.perfis.find(x => x.id === para.perfil);
        if (p) {
          const comSub = u.perfis.filter(x => r.subpastas.some(s => R.ehPastaDoPerfil(s, x) !== null));
          st.usuario = u.id; st.perfil = p.id;
          if (comSub.some(x => x.id === p.id)) { st.modo = 'usuario'; st.perfis = comSub.map(x => x.id); } else st.modo = 'perfil';
        }
      }
      folha(fechar => {
        const caixa = h('div', { style: { display: 'grid', gap: '14px' } });
        const desenhar = () => {
          const u = S.usuarios.find(x => x.id === st.usuario);
          const comSub = u.perfis.filter(p => r.subpastas.some(s => R.ehPastaDoPerfil(s, p) !== null));
          if (st.modo === null) st.modo = comSub.length ? 'usuario' : 'perfil';
          if (st.perfis === null) st.perfis = comSub.map(p => p.id);
          if (!st.perfil) st.perfil = (u.perfis.find(p => R.ehPastaDoPerfil(r.nome, p) !== null) || u.perfis[0]).id;
          const soltas = r.subpastas.filter(s => !comSub.some(p => R.ehPastaDoPerfil(s, p) !== null));
          caixa.replaceChildren(
            h('h4', {}, icone('pasta'), 'Escolher pasta'),
            h('div', { class: 'mono corta', style: { color: 'var(--texto-2)', fontSize: '12.5px' }, title: r.caminho }, r.caminho),
            window.UI.segmento([{ valor: 'usuario', texto: 'Pasta do usuário', dica: 'Cada subpasta com nome de perfil vira o perfil; você escolhe quais' }, { valor: 'perfil', texto: 'Pasta de um perfil', dica: 'A própria pasta é um perfil' }], st.modo, (v) => { st.modo = v; desenhar(); }, 'Tipo de pasta'),
            h('div', { class: 'campo' }, h('label', {}, 'Usuário'), suspenso(S.usuarios.map(x => ({ valor: x.id, texto: x.nome })), st.usuario, (val) => { st.usuario = val; st.perfis = null; st.perfil = null; desenhar(); }, { style: { width: '100%' } })),
            st.modo === 'perfil'
              ? h('div', { class: 'campo' }, h('label', {}, 'Perfil'), suspenso(u.perfis.map(p => ({ valor: p.id, texto: p.nome })), st.perfil, (val) => { st.perfil = val; desenhar(); }, { style: { width: '100%' } }))
              : h('div', { class: 'campo' }, h('label', {}, 'Perfis'),
                  comSub.length ? h('div', { class: 'chips-perfis' }, comSub.map(p => h('button', { class: 'origem' + (st.perfis.includes(p.id) ? ' ativo' : ' fora'), 'aria-pressed': String(st.perfis.includes(p.id)),
                    onclick: () => { st.perfis = st.perfis.includes(p.id) ? st.perfis.filter(x => x !== p.id) : st.perfis.concat(p.id); desenhar(); } }, icone(st.perfis.includes(p.id) ? 'check' : 'pasta'), p.nome)))
                    : h('div', { class: 'col-vazia' }, 'Nenhuma subpasta com nome de perfil de ' + u.nome),
                  soltas.length ? h('div', { style: { color: 'var(--texto-3)', fontSize: '12px' } }, h('s', {}, soltas.join(' · ')), ' · não são lidas') : null),
            h('div', { class: 'acoes' },
              h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
              h('button', { class: 'btn primario l120', disabled: st.modo === 'usuario' && !st.perfis.length, onclick: async () => {
                fechar();
                await N.adicionarLocal({ caminho: r.caminho, usuario: st.usuario, perfil: st.modo === 'usuario' ? '*' : st.perfil, perfis: st.modo === 'usuario' ? st.perfis : [] });
                await N.salvar({ usuarios: S.usuarios });
                recarregarTudo();
              } }, icone('disquete'), 'Salvar')));
        };
        desenhar();
        return caixa;
      });
    });
  }

  /* ---------- perfil sem pasta: criar a pasta num local já escolhido, ou escolher outra pasta ---------- */
  function menuSemPasta(ancora, u, p, ponto) {
    const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const locais = S.vinculos.filter(v => v.usuario === u.id && v.perfil === '*');
    const opcoes = locais.map(v => {
      const f = A.fonte(v.fonte);
      const raiz = f && A.no(f.raiz, v.caminho);
      const existe = raiz && (raiz.filhos || []).some(x => x.pasta && R.ehPastaDoPerfil(x.nome, p) !== null);
      return { valor: v.id, texto: A.nomeVinculo(v), icone: existe ? 'pasta' : 'mais', desativado: !!v.desligado,
        detalhe: v.desligado ? 'desligado' : (f ? f.nome + ' · ' : '') + (existe ? 'usar a pasta' : 'criar pasta'),
        dica: A.raizAbsoluta(v) + (f && f.windows ? '\\' : '/') + p.nome };
    });
    const tudo = locaisParaCriar(u, p).filter(o => S.vinculos.find(v => 'tudo:' + v.id === o.valor).perfil === '*');
    const lista = (opcoes.length ? [{ titulo: 'Pasta ' + p.nome + ' em' }].concat(opcoes, ['sep']) : [])
      .concat(tudo.length ? [{ titulo: 'Com todas as pastas em' }].concat(tudo, ['sep']) : [])
      .concat([{ valor: '#outra', texto: 'Escolher outra pasta…', icone: 'pasta', dica: 'Uma pasta que já é deste perfil, ou a pasta onde ficam os perfis' }]);
    const alvo = ponto ? { getBoundingClientRect: () => ({ left: ponto.x, right: ponto.x, top: ponto.y, bottom: ponto.y, width: 0, height: 0 }) } : ancora;
    window.UI.abrirMenu(alvo, lista, async (valor) => {
      if (valor === '#outra') return escolherPasta({ usuario: u.id, perfil: p.id });
      if (valor.startsWith('tudo:')) return criarTudo(valor.slice(5), p);
      const r = await N.criarPastaPerfil(valor, p.id);
      if (!r || r.erro) { window.App.aviso((r && r.erro) || 'Não deu para criar a pasta'); return; }
      recarregarTudo();
    });
  }
  /* ---------- botão "Criar pastas": a pasta do perfil e todas as subpastas da Organização Exemplo, num local ---------- */
  function locaisParaCriar(u, p) {
    return S.vinculos.filter(v => v.usuario === u.id && (v.perfil === '*' || v.perfil === p.id)).map(v => {
      const f = A.fonte(v.fonte);
      const raiz = f && A.no(f.raiz, v.caminho);
      const existe = v.perfil === p.id || (raiz && (raiz.filhos || []).some(x => x.pasta && R.ehPastaDoPerfil(x.nome, p) !== null));
      return { valor: 'tudo:' + v.id, texto: A.nomeVinculo(v), icone: 'pastaMais', desativado: !!v.desligado,
        detalhe: v.desligado ? 'desligado' : (f ? f.nome + ' · ' : '') + (existe ? 'completar as pastas' : 'criar a pasta e as subpastas'),
        dica: 'Cria a » Triagem, a « Lixeira e todas as áreas de ' + p.nome + ' (Anotações, Áudios, Imagens, Videos…), já com o nome do perfil e do local. Não mexe no que já existe.' };
    });
  }
  async function criarTudo(vinculoId, p) {
    const r = await N.criarEstrutura(vinculoId, p.id);
    if (!r || r.erro) { window.App.aviso((r && r.erro) || 'Não deu para criar as pastas'); return; }
    const n = r.criadas || 0;
    window.App.aviso((n ? n + (n > 1 ? ' pastas criadas' : ' pasta criada') : 'As pastas de ' + p.nome + ' já estavam todas criadas') +
      (r.erros && r.erros.length ? '. ' + r.erros.length + ' não deu: ' + r.erros[0] : ''));
    recarregarTudo();
  }
  function criarPastas(ancora, u, p) {
    const opcoes = locaisParaCriar(u, p);
    const lista = opcoes.length ? [{ titulo: 'Criar as pastas de ' + p.nome + ' em' }].concat(opcoes)
      : [{ valor: '#outra', texto: 'Escolher a pasta da conta…', icone: 'pasta', dica: 'Escolha primeiro onde ficam os perfis (a pasta Conta - LOCAL)' }];
    window.UI.abrirMenu(ancora, lista, (valor) => {
      if (valor === '#outra') return escolherPasta({ usuario: u.id, perfil: p.id });
      return criarTudo(valor.slice(5), p);
    });
  }
  window.Telas.nativo = { escolherPasta, menuSemPasta, criarPastas };

  /* ---------- conta do Integris (o mesmo login do life-dev.online, como uma conta Google) ---------- */
  function entrarConta() {
    if (document.querySelector('.entrar-integris')) return;
    const email = h('input', { type: 'email', id: 'conta-email', autocomplete: 'username', placeholder: 'seu@email.com', value: (window.Dados.conta && window.Dados.conta.email) || '' });
    const senha = h('input', { type: 'password', id: 'conta-senha', autocomplete: 'current-password', placeholder: '••••••••' });
    const erro = h('div', { class: 'erro', role: 'alert' });
    const botao = h('button', { type: 'submit', class: 'principal' }, 'Entrar');
    const tela = h('div', { class: 'entrar-integris' });
    const fechar = () => tela.remove();
    tela.append(h('form', { class: 'form-conta', onsubmit: async (ev) => {
        ev.preventDefault(); erro.textContent = ''; botao.disabled = true; botao.textContent = 'Entrando…';
        const r = await N.entrar(email.value, senha.value).catch(e => ({ erro: e.message }));
        botao.disabled = false; botao.textContent = 'Entrar';
        if (!r || r.erro) { erro.textContent = (r && r.erro) || 'Não deu para entrar'; return; }
        fechar(); recarregarTudo();
      } },
      h('div', { class: 'marca' }, h('img', { src: 'img/integris.png', alt: '' }), h('b', {}, 'Integris'), h('span', {}, 'Integris Drive')),
      h('label', { for: 'conta-email' }, 'Email'), email,
      h('label', { for: 'conta-senha' }, 'Senha'), senha,
      botao,
      h('div', { class: 'outras' },
        h('button', { type: 'button', title: 'Abre o login do Integris no navegador', onclick: () => N.abrirIntegris && N.abrirIntegris('/login.html') }, 'Esqueci a senha'),
        h('button', { type: 'button', onclick: () => { try { sessionStorage.setItem('integris:semConta', '1'); } catch (e) { /* nada */ } fechar(); } }, 'Agora não')),
      erro));
    document.body.append(tela);
    setTimeout(() => (email.value ? senha : email).focus(), 50);
  }
  window.Telas.nativo.entrarConta = entrarConta;

  // tela Conta: a conta do Integris no lugar do titular; os perfis vêm do app Perfis do Integris
  const contaRender = window.Telas.conta.render;
  window.Telas.conta.render = function (el) {
    contaRender.call(this, el);
    const c = window.Dados.conta || {};
    const eu = S.usuarios.find(u => u.titular);
    const linha = el.querySelector('.secao .lista .linha');
    if (!linha || !eu) return;
    const sub = linha.querySelector('.principal span'), lado = linha.querySelector('.lado');
    if (c.logado) {
      if (sub) sub.textContent = c.email + ' · conta do Integris · ' + eu.perfis.length + ' perfis' + (c.erro ? ' · sem conexão agora' : '');
      if (lado) lado.replaceChildren(
        h('button', { class: 'btn icone fantasma', title: 'Atualizar os perfis do Integris', 'aria-label': 'Atualizar os perfis', onclick: () => N.sincronizarConta().then(recarregarTudo) }, icone('girar')),
        h('button', { class: 'btn l120', title: 'Sair da conta do Integris neste computador', onclick: () => N.sairConta().then(recarregarTudo) }, icone('sair'), 'Sair'));
      // no cartão do titular, criar ou tirar perfil é no app Perfis do Integris
      const cartao = el.querySelector('.conta-card');
      if (cartao) cartao.querySelectorAll('.tirar-perfil, .locais > button.origem').forEach(b => b.remove());
    } else {
      if (sub) sub.textContent = 'Sem conta do Integris · perfis só neste computador';
      if (lado) lado.replaceChildren(h('button', { class: 'btn primario l120', onclick: entrarConta }, icone('conta'), 'Entrar'));
    }
  };

  // perfis mudaram no Integris (sincronizou ao abrir): recarrega a interface
  if (N.aoConta) N.aoConta((c) => { if (c && c.mudou && !document.querySelector('.visor, .folha')) recarregarTudo(); });
  // sem conta: pede o login ao abrir (uma vez por sessão, se a pessoa disser "Agora não")
  setTimeout(() => {
    let pulou = false; try { pulou = !!sessionStorage.getItem('integris:semConta'); } catch (e) { /* nada */ }
    if (!(window.Dados.conta && window.Dados.conta.logado) && !pulou) entrarConta();
  }, 600);

  /* ---------- menus do macOS e mudanças nas pastas ---------- */
  N.aoIr((tela) => {
    if (tela === 'escolher') { window.App.ir('locais'); escolherPasta(); return; }
    if (tela === 'entrar') { window.App.ir('conta'); entrarConta(); return; }
    if (window.Telas[tela]) window.App.ir(tela);
  });
  let mudou = false;
  N.aoMudar((nome) => { mudou = true; if (!document.hasFocus()) return; window.App.aviso('Mudou: ' + nome + ' · atualiza quando voltar para a janela'); });
  window.addEventListener('focus', () => { if (mudou && !document.querySelector('.visor, .folha')) recarregarTudo(); });

  // Windows: os botões minimizar/maximizar/fechar pegam a cor do texto do tema (claro ou escuro)
  if (N.windows && N.corBarra) {
    let ultima = '';
    const pintar = () => { const c = getComputedStyle(document.body).color; if (c !== ultima) { ultima = c; const m = c.match(/\d+/g); if (m) N.corBarra('#' + m.slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('')); } };
    new MutationObserver(pintar).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-tema', 'style'] });
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', pintar); } catch (e) { /* nada */ }
    setTimeout(pintar, 300);
  }

  // volta para a tela em que estava depois de recarregar
  try { const t = sessionStorage.getItem('integris:tela'); if (t) { sessionStorage.removeItem('integris:tela'); location.hash = '#' + t; } } catch (e) { /* nada */ }
})();
