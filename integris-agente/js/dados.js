/* Dados fictícios da demonstração: usuários e perfis, a máquina,
   os HDs e o Google Drive, com fotos e vídeos baixados da internet (pasta midia/). */
(function () {
  const MB = 1e6, GB = 1e9, TB = 1e12;
  let seq = 0;
  const dia = (d, h) => new Date(Date.UTC(2026, 10, 27 - d, h || 14, (seq * 7) % 60)).toISOString();

  function A(nome, tamanho, extra) {
    seq++;
    return Object.assign({ id: 'a' + seq, nome, tamanho, mod: dia(seq % 40, 9 + (seq % 9)), hash: hash(nome + seq) }, extra || {});
  }
  function P(nome, filhos, extra) {
    seq++;
    return Object.assign({ id: 'p' + seq, nome, pasta: true, filhos: filhos || [], mod: dia(seq % 60) }, extra || {});
  }
  function hash(s) {
    let h1 = 0x811c9dc5, h2 = 0x1234567;
    for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619); h2 = Math.imul(h2 + s.charCodeAt(i), 2654435761); }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
  }
  const foto = (nome, id, tam, extra) => A(nome, tam || 6.2 * MB, Object.assign({ midia: `midia/foto-${id}.jpg`, previa: `midia/previas/foto-${id}.webp`, dims: '6000 × 4000' }, extra));
  const video = (nome, arq, tam, extra) => A(nome, tam, Object.assign({ midia: `midia/${arq}.mp4`, previa: `midia/previas/${arq}.webp`, duracao: '0:08' }, extra));
  const fontes = (n) => Array.from({ length: n }, (_, i) => A(`Fonte ${String(i + 1).padStart(4, '0')}.otf`, 80e3));

  const usuarios = [
    { id: 'marlon', nome: 'Marlon', perfis: [
      { id: 'pessoal', nome: 'Pessoal' }, { id: 'trabalho', nome: 'Trabalho' }, { id: 'liven', nome: 'Liven' },
      { id: 'lifestudio', nome: 'LifeStudio' }, { id: 'design', nome: 'Design' }, { id: 'integris', nome: 'Integris' }
    ] },
    { id: 'esposa', nome: 'Esposa', perfis: [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'trabalho', nome: 'Trabalho' }] },
    { id: 'filho', nome: 'Filho', perfis: [{ id: 'pessoal', nome: 'Pessoal' }] }
  ];

  const siteIgreja = P('2026-03-10 Site Igreja', [
    A('package.json', 2e3), A('index.html', 14e3), P('css', [A('style.css', 22e3)]), P('js', [A('app.js', 40e3)]),
    P('node_modules', Array.from({ length: 6 }, (_, i) => P('pacote-' + i))), P('.git', [A('config', 1e3)]), A('.env', 400), P('dist', [A('index.html', 9e3)])
  ]);

  const acervo = P('Acervo', [
    A('.DS_Store', 6e3), P('.Spotlight-V100'), P('.Trashes'), P('.fseventsd'),
    P('Marlon', [
      P('Imagens', [
        P('Inspirações', [foto('Fiorde ao amanhecer.jpg', 1015), foto('Montanhas.jpg', 1018), A('._Fiorde ao amanhecer.jpg', 4e3), foto('Estrada na serra.jpg', 1036)]),
        P('Estoque', [foto('Pug de cobertor.jpg', 1025, 4.1 * MB), foto('Filhote.jpg', 237, 3.8 * MB), foto('Café na mesa.jpg', 1062, 5.0 * MB)]),
        P('Lembranças', [foto('Inverno 2024.jpg', 1043, 9.4 * MB), foto('Lago.jpg', 1050), foto('Ponte.jpg', 1084), A('Thumbs.db', 18e3)]),
        P('Conteúdos', [])
      ]),
      P('Vídeos', [
        P('Lembranças', [video('Flor no jardim.mp4', 'video-flor', 842 * MB), video('Viagem 2025.mp4', 'video-viagem', 1.9 * GB, { duracao: '0:10' })]),
        P('Tutoriais', [])
      ]),
      P('Projetos', [
        P('2025.04.23 Casamento Ana', [foto('Capa.jpg', 1080, 7.1 * MB), A('Convite.ai', 38 * MB, { previa: 'midia/previas/foto-1050.webp', prancheta: 'midia/foto-1050.jpg' }), A('Álbum.pdf', 120 * MB), A('Cartaz.psd', 640 * MB, { previa: 'midia/previas/foto-211.webp', prancheta: 'midia/foto-211.jpg', dims: '3 pranchetas' })], { capa: 'midia/previas/foto-1080.webp', cliente: 'Projetos' }),
        siteIgreja
      ]),
      P('Design', [
        P('Fontes', fontes(42), { biblioteca: true, familias: 2318 }),
        P('Mockups', [A('Cartaz Show.psd', 1.2 * GB, { previa: 'midia/previas/foto-1018.webp', prancheta: 'midia/foto-1018.jpg', dims: '5 pranchetas' }), A('Cartão de visita.ai', 22 * MB, { previa: 'midia/previas/foto-1069.webp', prancheta: 'midia/foto-1069.jpg' })])
      ]),
      P('Desenvolvedor', [
        P('tema-liven', [A('style.css', 9e3, { conteudo: '/* Theme Name: Liven Energia */' }), A('functions.php', 31e3), A('screenshot.png', 210e3), A('.htaccess', 300)]),
        P('landing-estatica', [A('index.html', 8e3), P('assets', [A('logo.svg', 4e3)]), A('capa.jpg', 300e3, { previa: 'midia/previas/foto-1036.webp' })])
      ]),
      P('Áudios', [A('Rugido.mp3', 39868, { midia: 'midia/audio-t-rex.mp3', previa: 'midia/previas/audio-t-rex.png', duracao: '0:03' })]),
      P('#Arquivados', [A('Contrato antigo.pdf', 900e3), P('Extratos 2018', [A('extrato-01.pdf', 300e3)])]),
      P('Documentos', [A('Contrato aluguel.docx', 220e3), P('#Arquivados', [A('IR 2015.pdf', 1.4 * MB)]), A('.senhas.txt', 2e3), A('RG.pdf', 1.1 * MB, { flags: { oculto: true } })])
    ]),
    P('LifeStudio', [P('Imagens', [P('Estoque', [foto('Escritório.jpg', 1069), foto('Mesa de luz.jpg', 1074)])])]),
    P('Esposa', [P('Imagens', [P('Lembranças', [foto('Praia.jpg', 211), foto('Jardim.jpg', 177)])])]),
    P('Backup antigo', [A('Fotos 2019.zip', 48 * GB)]),
    P('Séries', [video('Episódio 01.mkv', 'video-viagem', 1.4 * GB)])
  ]);

  const macintosh = P('Macintosh HD', [
    P('Applications', [P('Photoshop.app'), P('Google Drive.app')]),
    P('System'), P('Library'),
    P('Users', [P('marlon', [
      P('Desktop', [A('captura.png', 900e3)]),
      P('Documents', [P('#Marlon', [P('#Vibercode')]), A('Imposto 2026.pdf', 2.4 * MB)]),
      P('Downloads', [A('instalador.dmg', 600 * MB)]),
      A('.zshrc', 1e3), P('.ssh', [A('id_ed25519', 400)]),
      P('Integris', [
        P('Filho', [P('Imagens', [P('Desenhos', [foto('Céu.jpg', 103), foto('Dia de sol.jpg', 177)])])]),
        P('Marlon Trabalho', [P('Projetos', [P('2026-11-20 Proposta Liven', [A('Proposta.docx', 1.8 * MB), foto('Referência.jpg', 1069)], { capa: 'midia/previas/foto-1069.webp', cliente: 'Projetos' })])])
      ])
    ])])
  ]);

  const hd1 = P('HD 1TB', [
    A('.DS_Store', 6e3),
    P('Fotos Marlon', [
      P('Imagens', [
        P('Lembranças', [foto('Natal 2023.jpg', 1062, 8.8 * MB), foto('Ponte.jpg', 1084), foto('Cachorro no parque.jpg', 237, 6.6 * MB)]),
        P('Inspirações', [foto('Nevoeiro.jpg', 1080, 7.3 * MB)])
      ]),
      P('Vídeos', [P('Lembranças', [video('Aniversário.mp4', 'video-viagem', 2.4 * GB, { duracao: '0:10' })])])
    ]),
    P('Jogos', [A('save.dat', 2e6)])
  ]);
  // "Ponte.jpg" existe nos dois HDs com o mesmo conteúdo: o agente marca como duplicado pelo hash.
  (function () {
    const a = acervo.filhos[4].filhos[0].filhos[2].filhos.find(f => f.nome === 'Ponte.jpg');
    const b = hd1.filhos[1].filhos[0].filhos[0].filhos.find(f => f.nome === 'Ponte.jpg');
    if (a && b) b.hash = a.hash;
  })();

  const projetosHd = P('Projetos 2TB', [
    P('2024.11.02 Ensaio Clara', [foto('Clara 01.jpg', 249, 24 * MB), foto('Clara 02.jpg', 1018, 24 * MB)], { capa: 'midia/previas/foto-249.webp', cliente: 'LifeStudio' })
  ]);

  const gdrive = P('Meu Drive', [
    P('Liven', [
      A('Relatório Q3.pdf', 4.2 * MB, { nuvem: true }),
      A('Apresentação comercial.pptx', 18 * MB),
      foto('Usina solar.jpg', 1074, 3.2 * MB),
      foto('Evento Liven.jpg', 1084, 5.6 * MB, { nuvem: true })
    ]),
    P('Backups', [A('painel-2026-11.zip', 340 * MB, { nuvem: true })])
  ]);

  const fontesDeArquivos = [
    { id: 'mac', nome: 'Macintosh HD', tipo: 'interno', formato: 'APFS', capacidade: 1 * TB, usado: 0.61 * TB, conectado: true, montagem: '/',
      smart: { estado: 'ok', temperatura: 33, horas: 9120, realocados: 0 }, raiz: macintosh },
    { id: 'acervo', nome: 'Acervo', tipo: 'hd', uuid: 'A3F2C1D8-4B7E-4E21-9C0A-7F3E5B21D904', formato: 'HFS+', capacidade: 5 * TB, usado: 3.41 * TB, conectado: true, montagem: '/Volumes/Acervo',
      smart: { estado: 'ok', temperatura: 37, horas: 18420, realocados: 0 }, raiz: acervo },
    { id: 'hd1', nome: 'HD 1TB', tipo: 'hd', uuid: '5B1D90E4-7C2A-4A63-8F15-C08E3A7B6D21', formato: 'HFS+', capacidade: 1 * TB, usado: 0.74 * TB, conectado: true, montagem: '/Volumes/HD 1TB',
      smart: { estado: 'ok', temperatura: 35, horas: 22050, realocados: 0 }, raiz: hd1 },
    { id: 'projetos', nome: 'Projetos 2TB', tipo: 'hd', uuid: '0C9E77A2-15D3-4F8B-B6E1-2A40D9C3E187', formato: 'HFS+', capacidade: 2 * TB, usado: 1.62 * TB, conectado: false, montagem: '/Volumes/Projetos 2TB',
      smart: { estado: 'atencao', temperatura: 44, horas: 31207, realocados: 12 }, raiz: projetosHd, vistoEm: dia(3, 22) },
    { id: 'gdrive', nome: 'Google Drive', tipo: 'gdrive', conta: 'conta pessoal', modo: 'streaming', conectado: true, montagem: '~/Library/CloudStorage/GoogleDrive-…/Meu Drive', raiz: gdrive }
  ];

  const vinculos = [
    { id: 'v1', fonte: 'acervo', caminho: 'Marlon', usuario: 'marlon', perfil: 'pessoal' },
    { id: 'v7', fonte: 'hd1', caminho: 'Fotos Marlon', usuario: 'marlon', perfil: 'pessoal' },
    { id: 'v2', fonte: 'acervo', caminho: 'LifeStudio', usuario: 'marlon', perfil: 'lifestudio' },
    { id: 'v3', fonte: 'acervo', caminho: 'Esposa', usuario: 'esposa', perfil: 'pessoal' },
    { id: 'v4', fonte: 'projetos', caminho: '', usuario: 'marlon', perfil: 'lifestudio' },
    { id: 'v5', fonte: 'gdrive', caminho: 'Liven', usuario: 'marlon', perfil: 'liven' },
    { id: 'v6', fonte: 'mac', caminho: 'Users/marlon/Integris/Filho', usuario: 'filho', perfil: 'pessoal' }
  ];

  const aparelhos = [
    { id: 'ap1', nome: 'Este Mac', detalhe: 'Agente · macOS 15.1', atual: true, visto: 'agora' },
    { id: 'ap2', nome: 'Chrome · Notebook', detalhe: 'Passkey · Windows Hello', visto: 'há 12 min' },
    { id: 'ap3', nome: 'Edge · PC Liven', detalhe: 'Passkey', visto: 'ontem' },
    { id: 'ap4', nome: 'Safari · iPad', detalhe: 'Passkey · Face ID', visto: 'há 9 dias' }
  ];

  window.Dados = { usuarios, fontesDeArquivos, vinculos, aparelhos, maquina: { nome: 'Hackintosh', so: 'macOS 15.1 Sequoia', ipLocal: '192.168.0.20', upload: 30 }, hash, A, P, MB, GB };
})();
