/* Página de teste que o fumaca-ci.js serve como app_teste/app.js: roda dentro da janela do app no Launcher
   e grava em window.RESULTADO o que a ponte IntegrisNativo fez. */
// arquivo que o computador manda o app abrir: guarda o que chegou e o conteúdo lido pelo endereço
window.ARQUIVOS = [];
if (window.IntegrisNativo && IntegrisNativo.aoAbrirArquivo) {
  IntegrisNativo.aoAbrirArquivo(async (a) => {
    let conteudo;
    try { conteudo = await (await fetch(a.url)).text(); } catch (e) { conteudo = 'ERRO ' + e.message; }
    window.ARQUIVOS.push(Object.assign({}, a, { conteudo }));
  });
}
(async () => {
  const r = {};
  const N = window.IntegrisNativo;
  const tenta = async (f) => { try { return { ok: await f() }; } catch (e) { return { erro: e.message }; } };
  r.temPonte = !!N && N.launcher === true;
  r.semNode = typeof require === 'undefined' && typeof process === 'undefined';
  r.semDrive = typeof window.Nativo === 'undefined' && typeof window.Launcher === 'undefined';
  const sb = localStorage.getItem('sb-liwbuoosxtzjuogphkwn-auth-token');
  r.sessao = sb ? JSON.parse(sb).access_token : null;
  // a renovação do login vai para o Launcher: dois pedidos juntos viram uma renovação só
  r.rtAntes = sb ? JSON.parse(sb).refresh_token : null;
  const renova = () => fetch('__SUPABASE__/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: 'x' }, body: JSON.stringify({ refresh_token: r.rtAntes }) }).then(x => x.json()).catch(e => ({ erro: e.message }));
  const [ra, rb] = await Promise.all([renova(), renova()]);
  r.renovou = { a: ra.access_token, b: rb.access_token, erro: ra.erro || ra.error_description || null };
  r.comum = typeof COMUM_OK !== 'undefined' && typeof PAINEL_OK !== 'undefined';
  r.estaticoLocal = (await fetch('/inicio/js/comum.js')).headers.get('x-integris');
  const api = await fetch('/app_teste/api.php?a=eco', { method: 'POST', headers: { 'X-Sessao': r.sessao || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ ola: 'mundo' }) });
  r.api = await api.json();
  r.redirect = await fetch('/app_teste/vai').then(x => x.json()).catch(e => 'falhou: ' + e.message);
  r.arquivoDoDrive = await fetch('integris://arquivo/?p=' + encodeURIComponent('/etc/hosts')).then(x => x.status, () => 'bloqueado');
  const perfis = await N.perfis();
  r.perfis = perfis;
  const p = perfis[0] && perfis[0].id;
  r.lista = (await N.listar(p, '')).map(i => i.nome);
  r.gravou = await tenta(() => N.gravar(p, 'Documentos/nota.txt', 'olá'));
  r.leu = await tenta(() => N.lerTexto(p, 'Documentos/nota.txt'));
  r.gravouDeNovo = await tenta(() => N.gravar(p, 'Documentos/nota.txt', 'x'));
  r.substituiu = await tenta(() => N.gravar(p, 'Documentos/nota.txt', 'nova', { substituir: true }));
  r.leuNova = await tenta(() => N.lerTexto(p, 'Documentos/nota.txt'));
  r.bytes = await tenta(async () => (await N.lerBytes(p, 'Documentos/nota.txt')).length);
  r.url = await fetch(N.url(p, 'Documentos/nota.txt')).then(x => x.text());
  // o endereço termina com o nome do arquivo (o leitor de PDF e o "Salvar como" usam esse nome)
  r.urlNome = new URL(N.url(p, 'Imagens/foto2.png', 'v2')).pathname;
  // pedaço do arquivo: 206 com Content-Range; pedaço fora do arquivo: 416
  const faixa = (rg) => fetch(N.url(p, 'Documentos/nota.txt'), { headers: { Range: rg } }).then(async x => x.status + ' ' + x.headers.get('content-range') + ' ' + await x.text(), e => 'falhou: ' + e.message);
  r.faixa = await faixa('bytes=1-2');
  r.faixaFim = await faixa('bytes=-3');
  r.faixaAberta = await faixa('bytes=2-');
  r.faixaFora = await faixa('bytes=50-60');
  r.binario = await tenta(async () => { await N.gravar(p, 'Documentos/bin.dat', new Uint8Array([1, 2, 3, 250])); return Array.from(await N.lerBytes(p, 'Documentos/bin.dat')); });
  r.oculto = await tenta(() => N.lerTexto(p, '.segredo/senhas.txt'));
  r.arquivado = await tenta(() => N.lerTexto(p, '#Arquivados/antigo.txt'));
  r.fora = await tenta(() => N.lerTexto(p, '../fora.txt'));
  r.absoluto = await tenta(() => N.lerTexto(p, '/etc/hosts'));
  r.urlOculto = await fetch(N.url(p, '.segredo/senhas.txt')).then(x => x.status);
  r.ignorada = await tenta(() => N.lerTexto(p, '#Particular/carta.txt'));
  r.backup = await tenta(() => N.lerTexto(p, '≈ Backup/perfil.json'));
  r.urlBackup = await fetch(N.url(p, '≈ Backup/perfil.json')).then(x => x.status);
  r.criouArea = await tenta(() => N.criarPasta(p, 'Áudios/Vozes'));
  r.pedidoPeloNomeInteiro = await tenta(async () => (await N.lerBytes(p, 'Pessoal - Imagens HD1TB/foto.png')).length);
  r.naLixeira = await tenta(() => N.gravar(p, '« Lixeira/x.txt', 'x'));
  r.apagou = await tenta(() => N.paraLixeira(p, 'Documentos/velho.txt'));
  r.apagarLixeira = await tenta(() => N.paraLixeira(p, '« Lixeira'));
  r.exe = await tenta(async () => { await N.gravar(p, 'Documentos/programa.exe', 'MZ'); return N.abrir(p, 'Documentos/programa.exe'); });
  r.perfilErrado = await tenta(() => N.listar('nao-existe', ''));
  if (N.plataforma === 'windows') r.ocultoWin = await tenta(() => N.lerTexto(p, 'Escondida/x.txt'));

  // locais: o mesmo perfil em dois lugares (HD e HD2); cada chamada pode dizer de qual local é
  r.locais = perfis[0] && perfis[0].locais;
  const [l1, l2] = (r.locais || []).map(x => x.id);
  r.listaL2 = await tenta(async () => (await N.listar(p, '', l2)).map(i => i.nome));
  r.listaImagens = await tenta(async () => (await N.listar(p, 'Imagens', l1)).map(i => i.nome));
  r.arvore = await tenta(() => N.arvore(p, l1));
  r.arvoreL2 = await tenta(() => N.arvore(p, l2));
  r.localErrado = await tenta(() => N.listar(p, '', 'nao-existe'));
  r.urlL2 = await fetch(N.url(p, 'Imagens/foto2.png', l2)).then(async x => x.status + ' ' + (await x.arrayBuffer()).byteLength, e => 'falhou: ' + e.message);
  r.urlSemL2 = await fetch(N.url(p, 'Imagens/foto2.png')).then(x => x.status, e => 'falhou: ' + e.message); // sem o local: vale o primeiro, onde ela não está
  // .player: a ficha com as informações e as miniaturas ao lado do arquivo, no formato do Player
  const txt = (b) => b ? new TextDecoder().decode(b) : b;
  const ficha1 = new TextEncoder().encode('PLAYER 1 2\n{}\n'), ficha2 = new TextEncoder().encode('PLAYER 1 13\n{"ficha":{}}\nJPG');
  r.fichaDoPlayer = await tenta(async () => txt(await N.lerFicha(p, 'Imagens/clipe.mp4', l1)));
  r.semFicha = await tenta(() => N.lerFicha(p, 'Imagens/foto.png', l1));
  r.gravouFicha = await tenta(() => N.gravarFicha(p, 'Imagens/foto.png', ficha1, l1));
  r.gravouFichaDeNovo = await tenta(() => N.gravarFicha(p, 'Imagens/foto.png', ficha2, l1));
  r.leuFicha = await tenta(async () => txt(await N.lerFicha(p, 'Imagens/foto.png', l1)));
  r.fichaInvalida = await tenta(() => N.gravarFicha(p, 'Imagens/foto.png', new TextEncoder().encode('MZ programa'), l1));
  r.fichaSemArquivo = await tenta(() => N.gravarFicha(p, 'Imagens/nao-existe.png', ficha1, l1));
  r.fichaDeFicha = await tenta(() => N.gravarFicha(p, 'Imagens/clipe.player', ficha1, l1));
  r.fichaDePasta = await tenta(() => N.gravarFicha(p, 'Imagens', ficha1, l1));
  r.fichaOculta = await tenta(() => N.gravarFicha(p, '.segredo/senhas.txt', ficha1, l1));
  r.fichaNaLixeira = await tenta(() => N.gravarFicha(p, '« Lixeira/Documentos/velho.txt', ficha1, l1));
  r.fichaL2 = await tenta(() => N.gravarFicha(p, 'Imagens/foto2.png', ficha1, l2));
  r.listaDepoisDaFicha = await tenta(async () => (await N.listar(p, 'Imagens', l1)).map(i => i.nome));
  window.RESULTADO = r;
  // link para a página de outro app instalado (o editor): tem que abrir o app editor, e esta janela fica aqui
  setTimeout(() => { location.href = '/app_teste/editor/?f=1'; }, 2500);
})().catch(e => { window.RESULTADO = { erroPagina: e.message + ' ' + e.stack }; });
