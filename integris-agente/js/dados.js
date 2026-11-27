/* Dados fictícios da demonstração: usuários e perfis, máquinas, discos e Google Drive,
   com fotos e vídeos baixados da internet (pasta midia/).
   Em cada local existe uma pasta do usuário; dentro dela, uma subpasta por perfil;
   dentro do perfil, as categorias (Fotos, Vídeos, Documentos, Projetos, Design, Desenvolvedor...). */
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
  const video = (nome, arq, tam, extra) => A(nome, tam, Object.assign({ midia: `midia/${arq}.mp4`, previa: `midia/previas/${arq}.webp`, duracao: arq === 'video-flor' ? '0:08' : '0:10' }, extra));
  const fontes = (n) => Array.from({ length: n }, (_, i) => A(`Fonte ${String(i + 1).padStart(4, '0')}.otf`, 80e3));
  const arte = (nome, tam, id, extra) => A(nome, tam, Object.assign({ previa: `midia/previas/foto-${id}.webp`, prancheta: `midia/foto-${id}.jpg` }, extra));

  const PERFIS_MARLON = ['Ativação Integral', 'ProLife', 'Crescer na Real', 'Inteligência Analógica', 'LifeStudio', 'LifePrint', 'Pessoal', 'CameraLife',
    'Projeto Levitas', 'Herdade', 'Marcos', 'Trabalho', 'Liven', 'Design', 'Integris'];
  const idPerfil = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const usuarios = [
    { id: 'marlon', nome: 'Marlon', titular: true, perfis: PERFIS_MARLON.map(n => ({ id: idPerfil(n), nome: n })) },
    { id: 'debora', nome: 'Débora', tutela: false, perfis: [{ id: 'pessoal', nome: 'Pessoal' }] },
    { id: 'matteo', nome: 'Matteo', tutela: true, perfis: [{ id: 'pessoal', nome: 'Pessoal' }] }
  ];

  /* ---------- HD 5TB (externo principal) ---------- */
  const siteLevitas = P('2026-03-10 Site Levitas', [
    A('package.json', 2e3), A('index.html', 14e3), P('css', [A('style.css', 22e3)]), P('js', [A('app.js', 40e3)]),
    P('node_modules', Array.from({ length: 6 }, (_, i) => P('pacote-' + i))), P('.git', [A('config', 1e3)]), A('.env', 400), P('dist', [A('index.html', 9e3)])
  ]);
  const hd5 = P('HD 5TB', [
    A('.DS_Store', 6e3), P('.Spotlight-V100'), P('.Trashes'), P('.fseventsd'),
    P('Marlon', [
      P('Pessoal', [
        P('Imagens', [
          P('Lembranças', [foto('Inverno 2024.jpg', 1043, 9.4 * MB), foto('Lago.jpg', 1050), foto('Ponte.jpg', 1084), A('Thumbs.db', 18e3)]),
          P('Inspirações', [foto('Fiorde ao amanhecer.jpg', 1015), foto('Montanhas.jpg', 1018), A('._Fiorde ao amanhecer.jpg', 4e3)]),
          P('Estoque', []),
          P('Conteúdos', [foto('Post café.jpg', 1062, 2.1 * MB)])
        ]),
        P('Vídeos', [P('Lembranças', [video('Flor no jardim.mp4', 'video-flor', 842 * MB), video('Viagem 2025.mp4', 'video-viagem', 1.9 * GB)]), P('Tutoriais', [])]),
        P('Diário', [A('2026-11-26.md', 4e3)]),
        P('Documentos', [A('Contrato aluguel.docx', 220e3), A('.senhas.txt', 2e3), A('RG.pdf', 1.1 * MB, { flags: { oculto: true } }), P('#Arquivados', [A('IR 2015.pdf', 1.4 * MB)])]),
        P('Áudios', [A('Rugido.mp3', 39868, { midia: 'midia/audio-t-rex.mp3', previa: 'midia/previas/audio-t-rex.png', duracao: '0:03' })])
      ]),
      P('LifeStudio', [
        P('Imagens', [P('Estoque', [foto('Pug de cobertor.jpg', 1025, 4.1 * MB), foto('Filhote.jpg', 237, 3.8 * MB), foto('Café na mesa.jpg', 1062, 5.0 * MB)])]),
        P('Projetos', [P('2025.04.23 Casamento Ana', [foto('Capa.jpg', 1080, 7.1 * MB), arte('Convite.ai', 38 * MB, 1050), A('Álbum.pdf', 120 * MB), arte('Cartaz.psd', 640 * MB, 211, { dims: '3 pranchetas' })], { capa: 'midia/previas/foto-1080.webp', cliente: 'LifeStudio' })])
      ]),
      P('Design', [
        P('Fontes', fontes(42), { biblioteca: true, familias: 2318 }),
        P('Mockups', [arte('Cartaz Show.psd', 1.2 * GB, 1018, { dims: '5 pranchetas' }), arte('Cartão de visita.ai', 22 * MB, 1069)])
      ]),
      P('Projeto Levitas', [
        P('Projetos', [siteLevitas]),
        P('Vídeos', [P('Conteúdos', [video('Ensaio louvor.mp4', 'video-flor', 1.1 * GB)])])
      ]),
      P('Liven', [
        P('Projetos', [P('2026-08-14 Usina Solar Norte', [foto('Painéis.jpg', 1074, 6.8 * MB), A('Memorial descritivo.pdf', 8 * MB)], { capa: 'midia/previas/foto-1074.webp', cliente: 'Liven' })]),
        P('Documentos', [A('Relatório Q3.pdf', 4.2 * MB)]),
        P('Desenvolvedor', [P('tema-liven', [A('style.css', 9e3, { conteudo: '/* Theme Name: Liven Energia */' }), A('functions.php', 31e3), A('screenshot.png', 210e3), A('.htaccess', 300)])])
      ]),
      P('Integris', [P('Desenvolvedor', [P('landing-estatica', [A('index.html', 8e3), P('assets', [A('logo.svg', 4e3)]), A('capa.jpg', 300e3, { previa: 'midia/previas/foto-1036.webp' })])])]),
      P('CameraLife', [P('Imagens', [P('Conteúdos', [foto('Clara 01.jpg', 249, 24 * MB), foto('Estrada na serra.jpg', 1036, 24 * MB)])])]),
      P('Herdade', [P('Imagens', [P('Lembranças', [foto('Lago da herdade.jpg', 1050, 7.7 * MB)])])]),
      P('Desenhos antigos', [A('rascunho.jpg', 2e6)]),
      A('anotações soltas.txt', 3e3),
      P('#Arquivados', [A('Contrato antigo.pdf', 900e3), P('Extratos 2018', [A('extrato-01.pdf', 300e3)])])
    ]),
    P('Débora', [P('Pessoal', [P('Imagens', [P('Lembranças', [foto('Praia.jpg', 211), foto('Jardim.jpg', 177)])]), P('Documentos', [A('Receitas.docx', 400e3)])])]),
    P('Matteo', [P('Pessoal', [P('Imagens', [P('Lembranças', [foto('Céu.jpg', 103), foto('Dia de sol.jpg', 177)])])])]),
    P('Backup antigo', [A('Fotos 2019.zip', 48 * GB)]),
    P('Séries', [video('Episódio 01.mkv', 'video-viagem', 1.4 * GB)])
  ]);

  /* ---------- HD 1TB (externo secundário) ---------- */
  const hd1 = P('HD 1TB', [
    A('.DS_Store', 6e3),
    P('Marlon', [
      P('Pessoal', [
        P('Imagens', [
          P('Lembranças', [foto('Natal 2023.jpg', 1062, 8.8 * MB), foto('Ponte.jpg', 1084), foto('Cachorro no parque.jpg', 237, 6.6 * MB)]),
          P('Inspirações', [foto('Nevoeiro.jpg', 1080, 7.3 * MB)])
        ]),
        P('Vídeos', [P('Lembranças', [video('Aniversário.mp4', 'video-viagem', 2.4 * GB)])])
      ]),
      P('CameraLife', [P('Imagens', [P('Estoque', [foto('DSC_0412.jpg', 1074, 24 * MB), foto('DSC_0413.jpg', 1069, 24 * MB)])])]),
      P('Ativação Integral', [P('Vídeos', [P('Tutoriais', [video('Aula 01.mp4', 'video-viagem', 3.1 * GB)])]), P('Documentos', [A('Apostila.pdf', 12 * MB)])])
    ]),
    P('Jogos', [A('save.dat', 2e6)])
  ]);
  // "Ponte.jpg" existe nos dois HDs com o mesmo conteúdo: o agente marca como duplicado pelo hash.
  (function () {
    const ache = (raiz, cam) => cam.split('/').reduce((n, p) => n && n.filhos.find(f => f.nome === p), raiz);
    const a = ache(hd5, 'Marlon/Pessoal/Imagens/Lembranças/Ponte.jpg');
    const b = ache(hd1, 'Marlon/Pessoal/Imagens/Lembranças/Ponte.jpg');
    if (a && b) b.hash = a.hash;
  })();

  /* ---------- Hackintosh (disco do sistema) ---------- */
  const hackintosh = P('Hackintosh', [
    P('Applications', [P('Photoshop.app'), P('Google Drive.app')]),
    P('System'), P('Library'),
    P('Users', [P('marlon', [
      P('Desktop', [A('captura.png', 900e3)]),
      P('Documents', [P('#Marlon', [P('#Vibercode')]), A('Imposto 2026.pdf', 2.4 * MB)]),
      P('Downloads', [A('instalador.dmg', 600 * MB), foto('IMG_4821.jpg', 1015, 3.4 * MB), foto('WhatsApp Image 2026-11-26.jpg', 1062, 1.1 * MB), video('video_tiktok_8812.mp4', 'video-flor', 18 * MB), A('Boleto novembro.pdf', 220e3), A('Orçamento Liven.xlsx', 90e3), A('mockup-cartaz.psd', 120 * MB, { previa: 'midia/previas/foto-211.webp', prancheta: 'midia/foto-211.jpg' }), A('Rugido editado.mp3', 39868, { midia: 'midia/audio-t-rex.mp3', previa: 'midia/previas/audio-t-rex.png' })]),
      A('.zshrc', 1e3), P('.ssh', [A('id_ed25519', 400)]),
      P('Integris', [P('Marlon', [
        P('Pessoal', [P('Imagens', [P('Conteúdos', [foto('Print receita.jpg', 1025, 1.2 * MB)])]), P('Documentos', [A('Lista de compras.txt', 2e3)])]),
        P('Trabalho', [P('Documentos', [A('Horas novembro.xlsx', 90e3), A('Apresentação.pptx', 14 * MB)])]),
        P('Liven', [P('Projetos', [P('2026-11-10 Proposta Mercado Livre', [A('Proposta.docx', 1.2 * MB), A('Simulação.xlsx', 600e3), foto('Referência obra.jpg', 1036, 4.2 * MB)], { capa: 'midia/previas/foto-1036.webp', cliente: 'Liven' })])]),
        P('Crescer na Real', [P('Documentos', [A('Roteiro episódio 12.docx', 120e3)]), P('Vídeos', [P('Conteúdos', [video('Corte episódio 12.mp4', 'video-flor', 380 * MB)])])]),
        P('Inteligência Analógica', [P('Projetos', [P('2026-11-20 Ebook', [A('Ebook.docx', 1.8 * MB), foto('Referência.jpg', 1069)], { capa: 'midia/previas/foto-1069.webp', cliente: 'Inteligência Analógica' })])])
      ])])
    ])])
  ]);

  /* ---------- Google Drive pelo app "Drive para computador" (pasta no Mac) ----------
     nuvem: true = arquivo só na nuvem (modo streaming). Ler o conteúdo forçaria o download. */
  const pastaSistema = () => P('Integris', [P('Prévias'), P('Temporários'), P('Enviados')], { sistema: true });
  const gdrive = P('Meu Drive', [
    pastaSistema(),
    P('Liven', [
      P('Projetos', [P('2026-10-02 Evento Clientes', [foto('Evento Liven.jpg', 1084, 5.6 * MB, { nuvem: true }), A('Roteiro do evento.docx', 400e3)], { capa: 'midia/previas/foto-1084.webp', cliente: 'Liven' })]),
      P('Documentos', [A('Relatório Q3.pdf', 4.2 * MB, { nuvem: true }), A('Apresentação comercial.pptx', 18 * MB)]),
      P('Imagens', [P('Estoque', [foto('Usina solar.jpg', 1074, 3.2 * MB)])])
    ]),
    P('Pessoal Marlon', [P('Imagens', [P('Lembranças', [foto('Churrasco.jpg', 1084, 3.1 * MB, { nuvem: true }), foto('Pôr do sol.jpg', 1015, 2.8 * MB)])])]),
    P('Backups', [A('painel-2026-11.zip', 340 * MB, { nuvem: true })])
  ]);

  /* ---------- Google Drive pela API (conta Google autorizada) ----------
     Tudo está "na nuvem", mas o Google já tem miniatura pronta (previaGoogle). */
  const gapi = P('Meu Drive', [
    pastaSistema(),
    P('ProLife', [
      A('Planejamento 2027.xlsx', 220e3, { nuvem: true }),
      A('Contrato.pdf', 900e3, { nuvem: true }),
      foto('Evento ProLife.jpg', 1043, 4.4 * MB, { nuvem: true, previaGoogle: true }),
      foto('Palco.jpg', 1080, 3.9 * MB, { nuvem: true, previaGoogle: true })
    ]),
    P('Fotos da família', [P('Imagens', [P('Lembranças', [foto('Aniversário vó.jpg', 1043, 4.0 * MB, { nuvem: true, previaGoogle: true })])])]),
    P('Compartilhados comigo', [A('Briefing cliente.docx', 300e3, { nuvem: true })])
  ]);

  /* ---------- Thinkpad, PC Branco e DELL16: cada um com o próprio Integris Drive ---------- */
  const thinkpad = P('C:', [P('Windows'), A('desktop.ini', 1e3), P('Users', [P('Marlon', [
    P('Desktop', [A('atalho.lnk', 1e3)]),
    P('Downloads', [foto('Screenshot 2026-11-27.png', 1025, 600e3), A('Nota fiscal.pdf', 180e3)]),
    P('Integris', [P('Marlon', [
      P('Trabalho', [P('Documentos', [A('Relatório semanal.docx', 300e3), A('Metas 2027.xlsx', 120e3)])]),
      P('Pessoal', [P('Imagens', [P('Lembranças', [foto('Viagem notebook.jpg', 1036, 4.8 * MB)]), P('Conteúdos', [foto('Print story.jpg', 1080, 1.4 * MB)])])])
    ])])
  ])])]);
  const pcbranco = P('C:', [P('Windows'), P('Integris', [P('Marlon', [
    P('Design', [P('Mockups', [A('Cartaz Natal.psd', 900 * MB, { previa: 'midia/previas/foto-1062.webp', prancheta: 'midia/foto-1062.jpg', dims: '2 pranchetas' })])]),
    P('LifeStudio', [P('Imagens', [P('Estoque', [foto('Estúdio luz.jpg', 1074, 9.1 * MB)])])])
  ])])]);
  const dell16 = P('D:', [P('Liven', [
    P('Projetos', [P('2026-11-25 Leilão Energia', [A('Proposta leilão.pdf', 3.2 * MB), A('Cálculo.xlsx', 400e3)], { cliente: 'Liven' })]),
    P('Documentos', [A('Contrato cliente.pdf', 1.4 * MB)])
  ])]);

  /* Cada máquina roda o Integris Drive (app). emCasa: na mesma rede do Hackintosh. */
  const maquinas = [
    { id: 'hackintosh', nome: 'Hackintosh', detalhe: 'Mac de casa · macOS 15.1', agente: true, emCasa: true, online: true },
    { id: 'thinkpad', nome: 'Thinkpad', detalhe: 'Notebook · Windows', agente: true, emCasa: true, online: true },
    { id: 'pcbranco', nome: 'PC Branco', detalhe: 'Computador de casa · Windows', agente: true, emCasa: true, online: true },
    { id: 'dell16', nome: 'DELL16', detalhe: 'PC do trabalho · Windows', agente: true, emCasa: false, online: true }
  ];

  const fontesDeArquivos = [
    { id: 'hd5', curto: '5TB', maquina: 'hackintosh', nome: 'HD 5TB', papel: 'Externo principal', tipo: 'hd', uuid: 'A3F2C1D8-4B7E-4E21-9C0A-7F3E5B21D904', formato: 'HFS+', capacidade: 5 * TB, usado: 3.41 * TB, conectado: true, montagem: '/Volumes/HD 5TB',
      smart: { estado: 'ok', temperatura: 37, horas: 18420, realocados: 0 }, raiz: hd5 },
    { id: 'hd1', curto: '1TB', maquina: 'hackintosh', nome: 'HD 1TB', papel: 'Externo secundário', tipo: 'hd', uuid: '5B1D90E4-7C2A-4A63-8F15-C08E3A7B6D21', formato: 'HFS+', capacidade: 1 * TB, usado: 0.74 * TB, conectado: true, montagem: '/Volumes/HD 1TB',
      smart: { estado: 'atencao', temperatura: 44, horas: 31207, realocados: 12 }, raiz: hd1 },
    { id: 'hack', curto: 'Mac', maquina: 'hackintosh', nome: 'Hackintosh', papel: 'Disco do sistema', tipo: 'interno', formato: 'APFS', capacidade: 1 * TB, usado: 0.61 * TB, conectado: true, montagem: '/',
      smart: { estado: 'ok', temperatura: 33, horas: 9120, realocados: 0 }, raiz: hackintosh },
    { id: 'gdrive', curto: 'PC', maquina: 'hackintosh', nome: 'Google Drive', papel: 'Drive para computador', tipo: 'gdrive', conta: 'conta pessoal', modo: 'streaming', conectado: true, capacidade: 2 * TB, usado: 0.93 * TB, montagem: '~/Library/CloudStorage/GoogleDrive-…/Meu Drive', raiz: gdrive },
    { id: 'tp', curto: 'TP', maquina: 'thinkpad', nome: 'Thinkpad', papel: 'SSD do notebook', tipo: 'interno', windows: true, formato: 'NTFS', capacidade: 0.5 * TB, usado: 0.31 * TB, conectado: true, montagem: 'C:', raiz: thinkpad },
    { id: 'pcb', curto: 'PCB', maquina: 'pcbranco', nome: 'PC Branco', papel: 'SSD do computador', tipo: 'interno', windows: true, formato: 'NTFS', capacidade: 1 * TB, usado: 0.48 * TB, conectado: true, montagem: 'C:', raiz: pcbranco },
    { id: 'dell', curto: 'DELL', maquina: 'dell16', nome: 'DELL16', papel: 'SSD do PC do trabalho', tipo: 'interno', windows: true, formato: 'NTFS', capacidade: 0.5 * TB, usado: 0.22 * TB, conectado: true, montagem: 'D:', raiz: dell16 },
    { id: 'gapi', curto: 'API', maquina: 'hackintosh', nome: 'Google Drive', papel: 'Conta Google (API)', tipo: 'gapi', conta: 'conta pessoal', conectado: true, capacidade: 2 * TB, usado: 0.93 * TB, montagem: 'drive.google.com/Meu Drive', raiz: gapi }
  ];

  /* perfil '*': pasta do usuário. Cada subpasta com o nome de um dos perfis escolhidos (perfis) vira aquele perfil.
     Herdade existe no HD 5TB mas está fora da seleção: não é lida. */
  const vinculos = [
    { id: 'v1', fonte: 'hd5', caminho: 'Marlon', usuario: 'marlon', perfil: '*', perfis: ['pessoal', 'lifestudio', 'design', 'projeto-levitas', 'liven', 'integris', 'cameralife'] },
    { id: 'v2', fonte: 'hd1', caminho: 'Marlon', usuario: 'marlon', perfil: '*', perfis: ['pessoal', 'cameralife', 'ativacao-integral'] },
    { id: 'v3', fonte: 'hack', caminho: 'Users/marlon/Integris/Marlon', usuario: 'marlon', perfil: '*', perfis: ['pessoal', 'trabalho', 'liven', 'crescer-na-real', 'inteligencia-analogica'] },
    { id: 'v4', fonte: 'gdrive', caminho: 'Liven', usuario: 'marlon', perfil: 'liven' },
    { id: 'v5', fonte: 'gapi', caminho: 'ProLife', usuario: 'marlon', perfil: 'prolife' },
    { id: 'v8', fonte: 'gdrive', caminho: 'Pessoal Marlon', usuario: 'marlon', perfil: 'pessoal' },
    { id: 'v9', fonte: 'gapi', caminho: 'Fotos da família', usuario: 'marlon', perfil: 'pessoal' },
    { id: 'v10', fonte: 'tp', caminho: 'Users/Marlon/Integris/Marlon', usuario: 'marlon', perfil: '*', perfis: ['trabalho', 'pessoal'] },
    { id: 'v11', fonte: 'pcb', caminho: 'Integris/Marlon', usuario: 'marlon', perfil: '*', perfis: ['design', 'lifestudio'] },
    { id: 'v12', fonte: 'dell', caminho: 'Liven', usuario: 'marlon', perfil: 'liven' },
    { id: 'v6', fonte: 'hd5', caminho: 'Débora', usuario: 'debora', perfil: '*', perfis: ['pessoal'] },
    { id: 'v7', fonte: 'hd5', caminho: 'Matteo', usuario: 'matteo', perfil: '*', perfis: ['pessoal'] }
  ];

  /* Aparelhos autorizados: nome da máquina e por onde ela acessa. */
  const aparelhos = [
    { id: 'ap1', nome: 'Hackintosh', acesso: 'Integris Drive (app)', metodo: 'Passkey · Touch ID', visto: 'agora', agente: true },
    { id: 'ap2', nome: 'Thinkpad', acesso: 'Integris Drive (app)', metodo: 'Passkey · Windows Hello', visto: 'há 2 min', agente: true },
    { id: 'ap3', nome: 'PC Branco', acesso: 'Integris Drive (app)', metodo: 'Passkey · Windows Hello', visto: 'há 1 h', agente: true },
    { id: 'ap4', nome: 'DELL16', acesso: 'Integris Drive (app)', metodo: 'Passkey', visto: 'ontem', agente: true },
    { id: 'ap5', nome: 'Navegador · Chrome', acesso: 'life-dev.online (Integris)', metodo: 'Passkey', visto: 'há 3 dias' }
  ];

    /* Tamanho real das pastas de perfil (a demonstração só tem alguns arquivos de exemplo dentro delas). */
  function tamanho(raiz, caminho, bytes) {
    const n = caminho.split('/').reduce((x, p) => x && x.filhos.find(f => f.nome === p), raiz);
    if (n) n.tamanhoTotal = bytes;
  }
  [['Marlon/Pessoal', 820 * GB], ['Marlon/LifeStudio', 610 * GB], ['Marlon/Design', 180 * GB], ['Marlon/Projeto Levitas', 95 * GB], ['Marlon/Liven', 64 * GB],
    ['Marlon/Integris', 3 * GB], ['Marlon/CameraLife', 420 * GB], ['Marlon/Herdade', 38 * GB], ['Débora/Pessoal', 140 * GB], ['Matteo/Pessoal', 22 * GB]].forEach(([c, b]) => tamanho(hd5, c, b));
  [['Marlon/Pessoal', 210 * GB], ['Marlon/CameraLife', 290 * GB], ['Marlon/Ativação Integral', 75 * GB]].forEach(([c, b]) => tamanho(hd1, c, b));
  [['Users/marlon/Integris/Marlon/Trabalho', 9 * GB], ['Users/marlon/Integris/Marlon/Liven', 4 * GB], ['Users/marlon/Integris/Marlon/Crescer na Real', 26 * GB], ['Users/marlon/Integris/Marlon/Inteligência Analógica', 2 * GB]].forEach(([c, b]) => tamanho(hackintosh, c, b));
  tamanho(gdrive, 'Liven', 18 * GB); tamanho(gdrive, 'Pessoal Marlon', 7 * GB); tamanho(gapi, 'Fotos da família', 11 * GB); tamanho(hackintosh, 'Users/marlon/Integris/Marlon/Pessoal', 3 * GB); tamanho(gapi, 'ProLife', 6 * GB); tamanho(gdrive, 'Integris', 41 * GB); tamanho(gapi, 'Integris', 41 * GB);

  /* Estrutura padrão dentro de cada perfil (a ordem é a que o Integris mostra). */
  const ESTRUTURA = ['Imagens', 'Vídeos', 'Projetos', 'Documentos', 'Design', 'Desenvolvedor', 'Áudios', 'Diário', 'Inspirações', 'Estoque', 'Lembranças', 'Conteúdos', 'Tutoriais'];

  window.Dados = { ESTRUTURA, usuarios, maquinas, fontesDeArquivos, vinculos, aparelhos, idPerfil, maquina: { nome: 'Hackintosh', so: 'macOS 15.1 Sequoia', ipLocal: '192.168.0.20', upload: 30 }, hash, A, P, MB, GB };
})();
