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
  function escolherPasta() {
    N.escolherPasta().then(r => {
      if (!r) return;
      if (r.erro) { window.App.aviso(r.erro); return; }
      const st = { usuario: (S.usuarios.find(u => u.titular) || S.usuarios[0]).id, modo: null, perfil: null, perfis: null };
      const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
      folha(fechar => {
        const caixa = h('div', { style: { display: 'grid', gap: '14px' } });
        const desenhar = () => {
          const u = S.usuarios.find(x => x.id === st.usuario);
          const comSub = u.perfis.filter(p => r.subpastas.some(s => norm(s) === norm(p.nome)));
          if (st.modo === null) st.modo = comSub.length ? 'usuario' : 'perfil';
          if (st.perfis === null) st.perfis = comSub.map(p => p.id);
          if (!st.perfil) st.perfil = (u.perfis.find(p => norm(p.nome) === norm(r.nome)) || u.perfis[0]).id;
          const soltas = r.subpastas.filter(s => !comSub.some(p => norm(p.nome) === norm(s)));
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
  window.Telas.nativo = { escolherPasta };

  /* ---------- menus do macOS e mudanças nas pastas ---------- */
  N.aoIr((tela) => {
    if (tela === 'escolher') { window.App.ir('locais'); escolherPasta(); return; }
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
