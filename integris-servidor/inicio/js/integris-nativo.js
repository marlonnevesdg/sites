/* IntegrisLocal: as pastas dos perfis no computador, para os apps do Integris (09/12/2026).
   Funciona quando o app está aberto no Integris Launcher (que traz window.IntegrisNativo); no navegador,
   IntegrisLocal.disponivel é false e cada ação avisa que precisa do Launcher.
   Sempre pelo perfil e por um caminho dentro da pasta do perfil, nunca um caminho do computador:
     if (IntegrisLocal.disponivel) {
       const perfis = await IntegrisLocal.perfis();                 // [{ id, nome, cor, temPasta }]
       const itens = await IntegrisLocal.listar('pessoal', 'Documentos');
       await IntegrisLocal.gravar('pessoal', '» Triagem/nota.txt', 'texto');   // texto, Blob, ArrayBuffer ou Uint8Array
       img.src = IntegrisLocal.url('pessoal', 'Imagens/foto.jpg');
     }
   Regras do Drive: oculto e #Arquivados não existem; apagar (paraLixeira) e gravar por cima ({ substituir: true })
   levam o anterior para a « Lixeira do perfil; nada é gravado direto na « Lixeira; programas não são abertos. */
(function () {
  const N = window.IntegrisNativo || null;
  const AVISO = 'Para usar as pastas do computador, abra este app no Integris Launcher (life-dev.online/baixar).';
  const precisa = (fn) => (...args) => N ? fn(...args) : Promise.reject(new Error(AVISO));
  const bytes = async (c) => (typeof Blob !== 'undefined' && c instanceof Blob) ? new Uint8Array(await c.arrayBuffer()) : c;
  window.IntegrisLocal = Object.freeze({
    disponivel: !!N,
    plataforma: N ? N.plataforma : 'web',
    baixar: '/baixar/',
    aviso: AVISO,
    perfis: precisa(() => N.perfis()),
    listar: precisa((perfil, pasta) => N.listar(perfil, pasta || '')),
    info: precisa((perfil, caminho) => N.info(perfil, caminho)),
    lerTexto: precisa((perfil, caminho) => N.lerTexto(perfil, caminho)),
    lerBytes: precisa((perfil, caminho) => N.lerBytes(perfil, caminho)),
    url: (perfil, caminho) => N ? N.url(perfil, caminho) : '',
    gravar: precisa(async (perfil, caminho, conteudo, opcoes) => N.gravar(perfil, caminho, await bytes(conteudo), opcoes || {})),
    criarPasta: precisa((perfil, caminho) => N.criarPasta(perfil, caminho)),
    paraLixeira: precisa((perfil, caminho) => N.paraLixeira(perfil, caminho)),
    abrir: precisa((perfil, caminho) => N.abrir(perfil, caminho)),
    revelar: precisa((perfil, caminho) => N.revelar(perfil, caminho))
  });
})();
