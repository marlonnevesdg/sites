/* Só no app instalado: em vez dos dados fictícios, lê as pastas reais do Mac (pelo processo principal)
   e monta window.Dados no mesmo formato. Depois carrega o resto da interface, na ordem. */
(function () {
  const SCRIPTS = ['agente', 'ui-base', 'ui-comum', 'ui-pastas', 'ui-integris', 'ui-atividade', 'ui-drive', 'ui-seguranca', 'ui-explorer', 'ui-visor', 'ui-conta', 'ui-menubar', 'nativo', 'app'];
  const idPerfil = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  let seq = 0;
  function hash(s) {
    let h1 = 0x811c9dc5, h2 = 0x1234567;
    for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619); h2 = Math.imul(h2 + s.charCodeAt(i), 2654435761); }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
  }
  const A = (nome, tamanho, extra) => Object.assign({ id: 'a' + (++seq), nome, tamanho, mod: new Date().toISOString(), hash: hash(nome + seq) }, extra || {});
  const P = (nome, filhos, extra) => Object.assign({ id: 'p' + (++seq), nome, pasta: true, filhos: filhos || [], mod: new Date().toISOString() }, extra || {});
  // ids e hash em cada item (a interface usa para marcar e comparar)
  function preparar(n) {
    n.id = n.id || (n.pasta ? 'p' : 'a') + (++seq);
    if (!n.pasta && !n.hash) n.hash = hash(n.abs || n.nome);
    (n.filhos || []).forEach(preparar);
  }
  function carregar(i) {
    if (i >= SCRIPTS.length) return;
    const s = document.createElement('script');
    s.src = 'js/' + SCRIPTS[i] + '.js?v=1ae0fe70f7';
    s.onload = () => carregar(i + 1);
    s.onerror = () => carregar(i + 1);
    document.body.append(s);
  }
  // lê as pastas; se falhar (ex.: arquivo ocupado no Windows), tenta mais duas vezes antes de avisar
  const ler = (tentativa) => window.Nativo.snapshot().catch(e => {
    if (tentativa >= 2) throw e;
    return new Promise(r => setTimeout(r, 700)).then(() => ler(tentativa + 1));
  });
  let falhou = false;
  ler(0).then(snap => {
    snap.fontesDeArquivos.forEach(f => preparar(f.raiz));
    (snap.downloads.filhos || []).forEach(preparar);
    window.Dados = Object.assign(snap, {
      ESTRUTURA: ['Imagens', 'Vídeos', 'Projetos', 'Documentos', 'Design', 'Desenvolvedor', 'Áudios', 'Diário', 'Inspirações', 'Estoque', 'Lembranças', 'Conteúdos', 'Tutoriais'],
      idPerfil, hash, A, P, MB: 1e6, GB: 1e9
    });
    return window.Nativo.versao().then(v => { window.Dados.versao = v; });
  }).catch(e => {
    falhou = true;
    const el = document.getElementById('conteudo') || document.body;
    el.textContent = 'Não consegui ler as pastas: ' + (e && e.message || e);
  }).then(() => { if (!falhou) carregar(0); });
})();
