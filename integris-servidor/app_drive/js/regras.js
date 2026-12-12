/* Regras fixas do agente: o que é oculto, ignorado, projeto, pacote DEV,
   qual prévia gerar e se um pedido vindo do Integris pode ser atendido.
   Funções puras: as mesmas regras vão para o app nativo (Swift). */
(function (raiz) {
  const LIXO_MAC = ['.DS_Store', '.Spotlight-V100', '.Trashes', '.fseventsd', '.TemporaryItems', '.DocumentRevisions-V100'];
  const LIXO_WIN = ['thumbs.db', 'desktop.ini'];
  const IGNORADOS = ['node_modules', 'vendor', 'build', 'dist'];
  const MARCAS_DEV = ['package.json', '.git', 'composer.json'];
  const EXT = {
    imagem: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif', 'tif', 'tiff', 'raw', 'cr2', 'nef', 'arw', 'dng'],
    video: ['mp4', 'mov', 'mkv', 'avi', 'm4v', 'webm'],
    audio: ['mp3', 'wav', 'aac', 'm4a', 'flac', 'aif', 'aiff'],
    pdf: ['pdf'],
    ai: ['ai', 'eps'],
    psd: ['psd', 'psb'],
    documento: ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'txt', 'md', 'pages', 'key', 'numbers'],
    fonte: ['ttf', 'otf', 'woff', 'woff2'],
    codigo: ['js', 'ts', 'php', 'css', 'html', 'json', 'py', 'swift', 'sh'],
    pacote: ['zip', 'rar', '7z', 'dmg', 'tar', 'gz', 'zst']
  };

  function extensao(nome) {
    const i = nome.lastIndexOf('.');
    return i > 0 ? nome.slice(i + 1).toLowerCase() : '';
  }

  function tipoDoArquivo(nome) {
    const e = extensao(nome);
    for (const t in EXT) if (EXT[t].includes(e)) return t;
    return 'outro';
  }

  /* Oculto é bloqueio fixo pela internet: começa com ponto, AppleDouble (._),
     flag de oculto do macOS, lixo do macOS e do Windows. */
  function ehOculto(nome, flags) {
    if (!nome) return false;
    if (nome.startsWith('.')) return true;
    if (LIXO_MAC.includes(nome)) return true;
    if (LIXO_WIN.includes(nome.toLowerCase())) return true;
    if (flags && flags.oculto) return true;
    return false;
  }

  /* Fora do Integris, bloqueio total (não lê, não cataloga, não envia, não registra):
     - pasta ou arquivo que começa com # (pasta ignorada pelo usuário: #Particular, #Backups antigos)
     - #Arquivados em qualquer lugar do nome
     - a ≈ Backup (só o backup do DEV grava nela, pelo Integris Drive; para o resto do Integris ela não existe)
     O nome ficou ehArquivado porque todo o código já usa essa função como "não existe para o Integris". */
  const BACKUP = '≈ Backup';
  function ehArquivado(nome) {
    const n = String(nome || '');
    return n.startsWith('#') || /#arquivados/i.test(n) || n === BACKUP;
  }

  /* ---------- nomes das pastas (11/12/2026) ----------
     Integris Drive LOCAL › Conta - LOCAL › Perfil LOCAL › Perfil - Área LOCAL
     LOCAL é o nome curto do disco, em maiúsculas (PC, HD1TB, HD5TB). O perfil pode ter um nome resumido (sigla: CNR),
     que vai no lugar do nome inteiro. A pasta antiga, só com o nome do perfil (sem local), continua valendo. */
  const RE_LOCAL = /^[A-Z0-9]{2,12}$/;
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  function localDoNome(nome) {
    const m = /^(.+?) ([^ ]+)$/.exec(String(nome || '').trim());
    return m && RE_LOCAL.test(m[2]) && /[A-Z]/.test(m[2]) ? m[2] : '';
  }
  function pastaDoDrive(nome) {
    const m = /^Integris Drive ([^ ]+)$/.exec(String(nome || '').trim());
    return m && RE_LOCAL.test(m[1]) ? m[1] : '';
  }
  function pastaDaConta(nome) {
    const m = /^(.+) - ([^ ]+)$/.exec(String(nome || '').trim());
    return m && RE_LOCAL.test(m[2]) && /[A-Z]/.test(m[2]) ? { nome: m[1].trim(), local: m[2] } : null;
  }
  /* Os nomes que o perfil usa nas pastas: o nome resumido (se tiver) e o nome inteiro. */
  function nomesDoPerfil(perfil) {
    const p = typeof perfil === 'string' ? { nome: perfil } : (perfil || {});
    return [p.sigla, p.nome].filter(Boolean).map(String);
  }
  /* A pasta é deste perfil? Devolve o local ('' na pasta antiga, sem local) ou null. */
  function ehPastaDoPerfil(nomePasta, perfil) {
    const alvo = nomesDoPerfil(perfil).map(semAcento);
    if (!alvo.length || !nomePasta) return null;
    if (alvo.includes(semAcento(nomePasta))) return '';
    const local = localDoNome(nomePasta);
    if (local && alvo.includes(semAcento(String(nomePasta).trim().slice(0, -local.length)))) return local;
    return null;
  }
  /* Nome curto da área dentro da pasta do perfil: "Pessoal - Áudios HD1TB" -> "Áudios". Outras pastas ficam como estão. */
  function areaDaPasta(nomePasta, perfil) {
    const n = String(nomePasta || '');
    for (const prefixo of nomesDoPerfil(perfil)) {
      if (semAcento(n.slice(0, prefixo.length + 3)) !== semAcento(prefixo + ' - ')) continue;
      let resto = n.slice(prefixo.length + 3).trim();
      const local = localDoNome(resto);
      if (local) resto = resto.slice(0, -local.length).trim();
      if (resto) return resto;
    }
    return n;
  }
  const curtoDoPerfil = (perfil) => nomesDoPerfil(perfil)[0] || '';
  function nomePastaDoPerfil(perfil, local) { return curtoDoPerfil(perfil) + (local ? ' ' + local : ''); }
  /* Pasta nova de uma área: com o local no nome quando o perfil já está no padrão novo; sem local, a pasta antiga. */
  function nomePastaDaArea(perfil, area, local) { return local ? curtoDoPerfil(perfil) + ' - ' + area + ' ' + local : area; }
  /* Local pelo nome do disco quando a pasta ainda não diz: "HD 5TB" -> "HD5TB"; o disco deste computador -> "PC". */
  function localDoDisco(nomeDisco) {
    const s = String(nomeDisco || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    return s.length >= 2 ? s : 'PC';
  }

  function ehIgnorado(nome) {
    return IGNORADOS.includes(nome);
  }

  /* Arquivo interno de um app, guardado ao lado do arquivo dele: a ficha do Player (<nome>.player, com as
     informações e as miniaturas), a prévia antiga (_thumb.jpg) e a gravação pela metade do navegador (.crswap).
     Não aparece nas listas nem no Drive; não é oculto, então a ponte do Launcher ainda lê e grava a ficha. */
  function ehArquivoInterno(nome) {
    return /\.player$|_thumb\.jpg$|\.crswap$/i.test(nome || '');
  }

  /* Pasta cujo nome começa com data 2025.04.23 ou 2025-04-23 é projeto. */
  const RE_PROJETO = /^(\d{4})[.-](\d{2})[.-](\d{2})\b\s*(.*)$/;
  function lerProjeto(nome) {
    const m = RE_PROJETO.exec(nome || '');
    if (!m) return null;
    const ano = +m[1], mes = +m[2], dia = +m[3];
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
    return { data: `${m[1]}-${m[2]}-${m[3]}`, titulo: m[4].trim() || nome };
  }

  /* Pacote DEV: tem package.json, .git, composer.json, style.css de tema WP
     (com "Theme Name") ou index.html junto de pasta de assets. */
  function lerPacoteDev(filhos) {
    if (!Array.isArray(filhos)) return null;
    const nomes = filhos.map(f => f.nome);
    const marca = MARCAS_DEV.find(m => nomes.includes(m));
    const temaWp = filhos.find(f => f.nome === 'style.css' && /Theme Name:/i.test(f.conteudo || ''));
    if (temaWp) return { tipo: 'wordpress', abrir: false, marca: 'style.css' };
    if (nomes.includes('composer.json') || nomes.some(n => extensao(n) === 'php')) return { tipo: 'php', abrir: false, marca: marca || '.php' };
    const temIndex = nomes.includes('index.html');
    const temAssets = filhos.some(f => f.pasta && ['assets', 'css', 'js', 'img', 'images'].includes(f.nome));
    if (marca) return { tipo: marca === 'package.json' ? 'node' : 'git', abrir: temIndex && !nomes.includes('composer.json'), marca };
    if (temIndex && temAssets) return { tipo: 'estatico', abrir: true, marca: 'index.html' };
    return null;
  }

  /* Biblioteca de fontes: sugerir quando 80% ou mais dos arquivos são fontes. */
  function sugerirBibliotecaFontes(filhos) {
    const arqs = (filhos || []).filter(f => !f.pasta);
    if (arqs.length < 20) return false;
    const fontes = arqs.filter(f => tipoDoArquivo(f.nome) === 'fonte').length;
    return fontes / arqs.length >= 0.8;
  }

  function previaPara(nome) {
    const t = tipoDoArquivo(nome);
    return {
      imagem: 'webp', video: 'webp-animado', pdf: 'carrossel', ai: 'carrossel', psd: 'pranchetas',
      documento: 'primeira-pagina', audio: 'forma-de-onda', codigo: 'nenhuma', fonte: 'nenhuma'
    }[t] || 'icone';
  }

  /* Normaliza o caminho pedido e garante que ele fica dentro da pasta escolhida.
     Recusa "..", caminho absoluto, barra invertida, byte nulo e link simbólico que sai da pasta. */
  function resolverCaminho(raizPasta, pedido, links) {
    if (typeof pedido !== 'string' || pedido.includes('\0')) return { ok: false, motivo: 'caminho-invalido' };
    if (pedido.startsWith('/') || pedido.includes('\\') || /^[a-z]+:/i.test(pedido)) return { ok: false, motivo: 'fora-da-pasta' };
    const partes = [];
    for (const p of pedido.split('/')) {
      if (p === '' || p === '.') continue;
      if (p === '..') return { ok: false, motivo: 'fora-da-pasta' };
      partes.push(p);
    }
    const final = raizPasta.replace(/\/+$/, '') + '/' + partes.join('/');
    if (links) {
      for (let i = 1; i <= partes.length; i++) {
        const parcial = partes.slice(0, i).join('/');
        const alvo = links[parcial];
        if (alvo && !alvo.startsWith(raizPasta.replace(/\/+$/, '') + '/')) return { ok: false, motivo: 'link-para-fora' };
      }
    }
    return { ok: true, caminho: final, partes };
  }

  /* Decide se um pedido vindo do Integris é atendido.
     pedido: { caminho, origem: 'internet'|'lan', acao: 'abrir'|'baixar'|'apagar'|'mover'|'gravar', quantidade }
     ctx: { panico, driveConectado, raiz, links, limiteDownload } */
  function avaliarPedido(pedido, ctx) {
    if (ctx.panico) return { ok: false, motivo: 'panico' };
    const r = resolverCaminho(ctx.raiz, pedido.caminho, ctx.links);
    if (!r.ok) return r;
    if (r.partes.some(ehArquivado)) return { ok: false, motivo: 'arquivado', registrar: false };
    // Oculto nunca é mostrado nem entregue: nem pela internet, nem na rede de casa, nem no Mac, nem com senha.
    if (r.partes.some(p => ehOculto(p))) return { ok: false, motivo: 'oculto', registrar: false };
    if (r.partes.some(ehIgnorado)) return { ok: false, motivo: 'ignorado' };
    if (pedido.acao === 'mover') return { ok: false, motivo: 'mover-proibido' };
    if ((pedido.quantidade || 1) > (ctx.limiteDownload || 20)) return { ok: false, motivo: 'limite' };
    if (!ctx.driveConectado) return { ok: false, motivo: 'drive-offline' };
    const tipo = tipoDoArquivo(r.partes[r.partes.length - 1] || '');
    let entrega = 'cache';
    if (pedido.acao === 'apagar') entrega = 'lixeira';
    else if (pedido.acao === 'gravar') entrega = 'nova-versao';
    else if (tipo === 'video' && pedido.acao !== 'baixar') entrega = 'streaming';
    if (pedido.origem === 'lan' && entrega === 'cache') entrega = 'direto';
    return { ok: true, entrega, caminho: r.caminho, registrar: true };
  }

  /* Pasta do usuário: só lê subpastas com o nome de um perfil (sem diferenciar acento e maiúscula).
     Pasta ou arquivo solto, com nome que não é de perfil, fica de fora: não é lido, catalogado nem enviado. */
  const normalizar = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  /* escolhidos (opcional): só esses perfis entram; os outros reconhecidos ficam "fora", sem leitura. */
  /* perfis: nomes ou { nome, sigla }. A subpasta é do perfil pelo nome antigo ("Pessoal") ou pelo novo,
     com o local e o nome resumido ("Pessoal HD1TB", "CNR HD1TB"). x.perfil é sempre o nome inteiro do perfil. */
  function separarPorPerfil(filhos, perfisLista, escolhidos) {
    const lista = (perfisLista || []).map(p => typeof p === 'string' ? { nome: p } : p);
    const dentro = escolhidos ? new Set(escolhidos.map(normalizar)) : null;
    const perfis = [], fora = [], soltos = [];
    for (const f of filhos || []) {
      if (ehOculto(f.nome, f.flags) || ehArquivado(f.nome)) continue;
      let perfil = null, local = '';
      if (f.pasta) for (const p of lista) { const l = ehPastaDoPerfil(f.nome, p); if (l !== null) { perfil = p.nome; local = l; break; } }
      if (perfil && (!dentro || dentro.has(normalizar(perfil)))) perfis.push({ pasta: f.nome, perfil, local });
      else if (perfil) fora.push({ pasta: f.nome, perfil, local });
      else soltos.push({ nome: f.nome, pasta: !!f.pasta });
    }
    return { perfis, fora, soltos };
  }

  /* Pasta Integris na raiz do Google Drive: é do sistema (prévias, temporários, enviados). Só o app mexe. */
  function ehPastaDoSistema(caminhoNoDrive) {
    return /^(Meu Drive\/)?Integris(\/|$)/i.test((caminhoNoDrive || '').replace(/^\/+/, ''));
  }

  /* O HD é reconhecido pelo UUID do volume, nunca pelo endereço (que muda: "HD 5TB 1", outra letra no Windows).
     volumes: [{ uuid, montagem, nome }]. Devolve onde o mesmo HD está agora, ou null. */
  function acharVolume(volumes, uuid) {
    const v = (volumes || []).find(x => x.uuid && uuid && x.uuid.toUpperCase() === uuid.toUpperCase());
    return v ? v.montagem : null;
  }

  /* As duas pastas especiais de cada perfil (09/12/2026): a » Triagem fica em primeiro (por onde as coisas
     entram) e a « Lixeira em último (por onde saem). O próprio app cria as duas. */
  const TRIAGEM = '» Triagem';
  const LIXEIRA = '« Lixeira';
  function ehPastaEspecial(nome) { return nome === TRIAGEM || nome === LIXEIRA; }

  /* Caminho na Lixeira: a « Lixeira do perfil, levando junto o caminho de onde o arquivo saiu.
     raizPerfil = a pasta do perfil dentro do local ('' quando o local já é a pasta do perfil).
     Ex.: caminhoLixeira('Pessoal/Documentos/contrato.pdf', 'Pessoal') -> 'Pessoal/« Lixeira/Documentos/contrato.pdf' */
  function caminhoLixeira(caminho, raizPerfil) {
    const raiz = String(raizPerfil || '').replace(/\/+$/, '');
    const rel = raiz && caminho.startsWith(raiz + '/') ? caminho.slice(raiz.length + 1) : caminho;
    return (raiz ? raiz + '/' : '') + LIXEIRA + '/' + rel;
  }

  /* Nome da versão anterior guardada ao gravar por cima. */
  function nomeVersaoAnterior(nome, quando) {
    const d = quando.toISOString().slice(0, 16).replace('T', ' ').replace(':', 'h');
    const e = extensao(nome);
    const base = e ? nome.slice(0, -(e.length + 1)) : nome;
    return `${base} (versão ${d})${e ? '.' + e : ''}`;
  }

  function formatarBytes(b) {
    if (b == null) return '—';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; }
    return (i === 0 ? b : b.toFixed(b < 10 ? 1 : 0)).toString().replace('.', ',') + ' ' + u[i];
  }

  const Regras = { ehPastaDoSistema, acharVolume, separarPorPerfil, extensao, tipoDoArquivo, ehOculto, ehArquivado, ehIgnorado, ehArquivoInterno, lerProjeto, lerPacoteDev, sugerirBibliotecaFontes, previaPara, resolverCaminho, avaliarPedido, caminhoLixeira, nomeVersaoAnterior, formatarBytes, TRIAGEM, LIXEIRA, BACKUP, ehPastaEspecial,
    localDoNome, pastaDoDrive, pastaDaConta, ehPastaDoPerfil, areaDaPasta, nomePastaDoPerfil, nomePastaDaArea, localDoDisco, nomesDoPerfil };
  if (typeof module !== 'undefined' && module.exports) module.exports = Regras;
  else raiz.Regras = Regras;
})(typeof window !== 'undefined' ? window : globalThis);
