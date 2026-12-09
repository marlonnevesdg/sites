/* Casos de teste das regras do agente, com arquivos fictícios.
   Rodam no simulador (botão Testes) e no terminal: node test/regras.test.js */
(function (raiz) {
  function casos(R) {
    const ctx = { raiz: '/Volumes/HD 5TB', driveConectado: true, limiteDownload: 20, links: { 'Atalhos/Mac': '/Users/marlon' } };
    const ped = (caminho, extra) => R.avaliarPedido(Object.assign({ caminho, origem: 'internet', acao: 'abrir' }, extra), Object.assign({}, ctx, extra && extra.ctx));
    return [
      ['.env é oculto', () => R.ehOculto('.env') === true],
      ['.DS_Store é oculto', () => R.ehOculto('.DS_Store') === true],
      ['._IMG_2041.jpg (AppleDouble) é oculto', () => R.ehOculto('._IMG_2041.jpg') === true],
      ['Thumbs.db é oculto', () => R.ehOculto('Thumbs.db') === true],
      ['flag de oculto do macOS conta', () => R.ehOculto('Senhas.pdf', { oculto: true }) === true],
      ['IMG_2041.jpg não é oculto', () => R.ehOculto('IMG_2041.jpg') === false],
      ['node_modules é ignorado', () => R.ehIgnorado('node_modules') === true],
      ['2025.04.23 Casamento Ana é projeto', () => (R.lerProjeto('2025.04.23 Casamento Ana') || {}).data === '2025-04-23'],
      ['2026-03-10 Site Igreja é projeto', () => (R.lerProjeto('2026-03-10 Site Igreja') || {}).titulo === 'Site Igreja'],
      ['2025.13.40 não é projeto', () => R.lerProjeto('2025.13.40 Teste') === null],
      ['Fotos 2025 não é projeto', () => R.lerProjeto('Fotos 2025') === null],
      ['package.json + index.html = DEV que abre', () => { const d = R.lerPacoteDev([{ nome: 'package.json' }, { nome: 'index.html' }]); return d && d.abrir === true; }],
      ['tema WordPress = DEV só download', () => { const d = R.lerPacoteDev([{ nome: 'style.css', conteudo: '/* Theme Name: Liven */' }, { nome: 'functions.php' }]); return d && d.tipo === 'wordpress' && d.abrir === false; }],
      ['composer.json = DEV só download', () => { const d = R.lerPacoteDev([{ nome: 'composer.json' }, { nome: 'index.html' }]); return d && d.abrir === false; }],
      ['pasta de fotos não é DEV', () => R.lerPacoteDev([{ nome: 'IMG_1.jpg' }, { nome: 'IMG_2.jpg' }]) === null],
      ['pasta com 95% de fontes vira biblioteca', () => R.sugerirBibliotecaFontes(Array.from({ length: 40 }, (_, i) => ({ nome: i < 38 ? `Fonte${i}.otf` : `leia-me${i}.txt` })))],
      ['prévia de foto é WebP', () => R.previaPara('IMG_2041.JPG') === 'webp'],
      ['prévia de vídeo é WebP animado', () => R.previaPara('Reels.mov') === 'webp-animado'],
      ['código não tem prévia', () => R.previaPara('app.js') === 'nenhuma'],
      ['foto pela internet vai para o cache', () => ped('Imagens/Lembranças/IMG_2041.jpg').entrega === 'cache'],
      ['vídeo pela internet vai em streaming', () => ped('Vídeos/Lembranças/Praia.mp4').entrega === 'streaming'],
      ['na rede local vem direto do PC', () => ped('Imagens/Lembranças/IMG_2041.jpg', { origem: 'lan' }).entrega === 'direto'],
      ['.env pela internet é recusado', () => ped('Desenvolvedor/site/.env').motivo === 'oculto'],
      ['oculto recusado não entra no histórico', () => ped('Documentos/.senhas.txt').registrar === false],
      ['oculto na rede de casa também é recusado', () => ped('Documentos/.senhas.txt', { origem: 'lan' }).motivo === 'oculto'],
      ['oculto nunca abre, nem com senha', () => ped('Documentos/.senhas.txt', { origem: 'lan', senhaOk: true }).ok === false],
      ['../ é recusado (path traversal)', () => ped('Imagens/../../Users/marlon/.ssh/id_rsa').motivo === 'fora-da-pasta'],
      ['caminho absoluto é recusado', () => ped('/etc/passwd').motivo === 'fora-da-pasta'],
      ['link simbólico para fora é recusado', () => ped('Atalhos/Mac/Documents/banco.pdf').motivo === 'link-para-fora'],
      ['dentro de node_modules é recusado', () => ped('Desenvolvedor/site/node_modules/react/index.js').motivo === 'ignorado'],
      ['mover é proibido', () => ped('Imagens/IMG_1.jpg', { acao: 'mover' }).motivo === 'mover-proibido'],
      ['apagar vai para a Lixeira', () => ped('Imagens/IMG_1.jpg', { acao: 'apagar' }).entrega === 'lixeira'],
      ['« Lixeira do perfil guarda o caminho de onde saiu', () => R.caminhoLixeira('Imagens/Estoque/IMG_1.jpg') === '« Lixeira/Imagens/Estoque/IMG_1.jpg'],
      ['« Lixeira numa pasta de usuário fica dentro do perfil', () => R.caminhoLixeira('Pessoal/Documentos/contrato.pdf', 'Pessoal') === 'Pessoal/« Lixeira/Documentos/contrato.pdf'],
      ['» Triagem e « Lixeira são as pastas especiais', () => R.ehPastaEspecial('» Triagem') && R.ehPastaEspecial('« Lixeira') && !R.ehPastaEspecial('Lixeira')],
      ['salvar grava nova versão', () => ped('Design/Cartaz.psd', { acao: 'gravar' }).entrega === 'nova-versao'],
      ['versão anterior ganha data no nome', () => R.nomeVersaoAnterior('Cartaz.psd', new Date('2026-11-27T14:05:00Z')) === 'Cartaz (versão 2026-11-27 14h05).psd'],
      ['baixar 40 de uma vez passa do limite', () => ped('Imagens/Estoque', { acao: 'baixar', quantidade: 40 }).motivo === 'limite'],
      ['HD desligado avisa offline', () => ped('Imagens/IMG_1.jpg', { ctx: { driveConectado: false } }).motivo === 'drive-offline'],
      ['#Arquivados é bloqueado', () => R.ehArquivado('#Arquivados') && R.ehArquivado('2019 #Arquivados')],
      ['dentro de #Arquivados pela internet é recusado', () => ped('#Arquivados/Contrato antigo.pdf').motivo === 'arquivado'],
      ['#Arquivados na rede de casa continua recusado', () => ped('Documentos/#Arquivados/extrato.pdf', { origem: 'lan', senhaOk: true }).motivo === 'arquivado'],
      ['pedido em #Arquivados não entra no histórico', () => ped('#Arquivados/foto.jpg').registrar === false],
      ['subpasta com nome de perfil vira o perfil', () => R.separarPorPerfil([{ nome: 'Pessoal', pasta: true }, { nome: 'Liven', pasta: true }], ['Pessoal', 'Liven', 'ProLife']).perfis.length === 2],
      ['perfil reconhecido sem acento e maiúscula', () => R.separarPorPerfil([{ nome: 'ativacao integral', pasta: true }], ['Ativação Integral']).perfis[0].perfil === 'Ativação Integral'],
      ['pasta solta sem perfil não é lida', () => { const r = R.separarPorPerfil([{ nome: 'Desenhos antigos', pasta: true }], ['Pessoal']); return r.perfis.length === 0 && r.soltos[0].nome === 'Desenhos antigos'; }],
      ['arquivo solto na pasta do usuário não é lido', () => R.separarPorPerfil([{ nome: 'anotações.txt' }], ['Pessoal']).soltos[0].pasta === false],
      ['perfil fora da seleção não é lido', () => { const r = R.separarPorPerfil([{ nome: 'Pessoal', pasta: true }, { nome: 'Herdade', pasta: true }], ['Pessoal', 'Herdade'], ['Pessoal']); return r.perfis.length === 1 && r.fora[0].perfil === 'Herdade'; }],
      ['oculto e #Arquivados nem aparecem como soltos', () => R.separarPorPerfil([{ nome: '.DS_Store' }, { nome: '#Arquivados', pasta: true }], ['Pessoal']).soltos.length === 0],
      ['pasta Integris do Drive é do sistema', () => R.ehPastaDoSistema('Meu Drive/Integris/Prévias') && R.ehPastaDoSistema('Integris')],
      ['pasta Integris dentro de outra pasta não é do sistema', () => !R.ehPastaDoSistema('Meu Drive/Liven/Integris')],
      ['HD encontrado pelo UUID em outro endereço', () => R.acharVolume([{ uuid: 'A3F2C1D8-4B7E', montagem: '/Volumes/HD 5TB 1', nome: 'HD 5TB' }], 'a3f2c1d8-4b7e') === '/Volumes/HD 5TB 1'],
      ['outro HD com o mesmo nome não é confundido', () => R.acharVolume([{ uuid: '99999999-0000', montagem: '/Volumes/HD 5TB', nome: 'HD 5TB' }], 'A3F2C1D8-4B7E') === null],
      ['pânico recusa tudo', () => ped('Imagens/IMG_1.jpg', { ctx: { panico: true } }).motivo === 'panico']
    ];
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = casos;
  else raiz.CasosDeTeste = casos;
})(typeof window !== 'undefined' ? window : globalThis);
