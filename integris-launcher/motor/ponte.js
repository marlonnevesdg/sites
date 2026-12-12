/* Ponte dos apps com o computador (IntegrisNativo), 09/12/2026.
   Os apps do Integris abertos no Launcher pedem arquivos pelo perfil e por um caminho dentro da pasta do perfil
   (ex.: perfil "pessoal", "Documentos/contrato.pdf"); nunca veem nem passam caminho do computador.
   Regras de sempre do Integris Drive:
   - só os perfis da conta que entrou, e só onde o perfil tem pasta escolhida no Drive
   - oculto, pasta com # (e #Arquivados), ≈ Backup e pastas ignoradas não existem para os apps (nem listar, nem ler, nem gravar)
   - pastas de 11/12/2026: Perfil LOCAL › Perfil - Área LOCAL ("Pessoal - Imagens HD1TB"). Os apps usam o nome curto da área
     ("Imagens/foto.jpg"), igual em todo local; a ponte acha a pasta de verdade e cria as novas no padrão. A pasta antiga
     ("Imagens") continua valendo. O local tem o nome curto do padrão (PC, HD1TB, HD5TB)
   - nada é apagado: "apagar" vai para a « Lixeira do perfil; gravar por cima guarda a versão anterior lá
   - nada entra na « Lixeira a não ser pelo próprio "apagar"
   Um perfil pode ter pasta em mais de um local (HD, HD2, o disco deste computador): cada chamada aceita no fim o id
   do local (o vínculo do Drive); sem ele, vale o primeiro. Os arquivos internos do Player (<nome>.player com as
   informações e miniaturas, _thumb.jpg, .crswap) não aparecem nas listas; a ficha é lida e gravada por lerFicha/gravarFicha. */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const WIN = process.platform === 'win32';
const MAX_LER = 512 * 1024 * 1024;
const MAX_GRAVAR = 1024 * 1024 * 1024;
const MAX_FICHA = 32 * 1024 * 1024;   // ficha .player: informações + prévia + tira de quadros
// abrir com o app padrão: nunca programas ou scripts
const EXECUTAVEIS = /\.(exe|msi|msix|bat|cmd|com|scr|pif|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|cpl|lnk|reg|jar|app|command|sh|bash|zsh|csh|pkg|dmg|scpt|applescript|workflow|url|webloc|inf|dll|sys)$/i;

function erro(msg) { return Object.assign(new Error(msg), { integris: true }); }

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/* opts: { drive, disco, R, shell, net, Pastas (drive/motor/pastas.js) } */
function criarPonte(opts) {
  const { drive, disco, R, shell, net } = opts;
  const Pastas = opts.Pastas || require('../drive/motor/pastas');
  const aspas = (s) => "'" + String(s).replace(/'/g, "''") + "'";

  /* Perfis da conta que entrou, com as pastas neste computador (uma por local; pasta = a primeira). */
  function perfis() {
    if (!drive.integris || !drive.integris.logado) throw erro('Entre com a conta do Integris no Launcher');
    const dados = drive.config.dados;
    const eu = (dados.usuarios || []).find(u => u.titular);
    if (!eu) return [];
    const pastas = drive.pastasDosPerfis().filter(p => p.usuario === eu.id);
    return (eu.perfis || []).map(p => {
      const delas = pastas.filter(x => x.perfil === p.id);
      return { id: String(p.id), nome: String(p.nome), sigla: p.sigla || '', cor: p.cor || '', pastas: delas, pasta: delas[0] || null };
    });
  }

  /* Nome de cada local: o nome curto do padrão, dito pelas pastas (Pessoal HD1TB, Marlon - HD1TB, Integris Drive HD1TB);
     sem ele, o do disco (HD externo "HD 5TB" -> HD5TB; o disco deste computador -> PC). Google Drive é Google Drive.
     Dois locais nunca ficam com o mesmo nome (o repetido ganha número). Guardado por 60 s. */
  let cacheLocais = { em: 0, mapa: null };
  async function nomesDosLocais() {
    if (cacheLocais.mapa && Date.now() - cacheLocais.em < 60000) return cacheLocais.mapa;
    const mapa = new Map();
    const pastas = drive.pastasDosPerfis();
    for (const v of drive.config.dados.vinculos || []) {
      if (v.desligado) continue;
      const vol = disco.raizDoVolume(v.caminho);
      let info = {};
      try { if (fs.existsSync(v.caminho)) info = await disco.infoVolume(vol) || {}; } catch (e) { info = {}; }
      const gdrive = String(v.caminho).includes('/Library/CloudStorage/GoogleDrive') || !!info.google;
      const dito = (pastas.find(x => x.vinculo === v.id && x.local) || {}).local || Pastas.localAcima(v.caminho);
      const nome = gdrive ? 'Google Drive' : dito || R.localDoDisco(info.externo ? (info.nome || path.basename(vol)) : '');
      mapa.set(v.id, { id: v.id, nome, curto: gdrive ? 'GDRIVE' : nome, tipo: gdrive ? 'gdrive' : info.externo ? 'hd' : 'interno' });
    }
    const vezes = {};
    for (const l of mapa.values()) {
      const n = (vezes[l.nome] = (vezes[l.nome] || 0) + 1);
      if (n > 1) { l.nome += ' ' + n; l.curto = l.nome; }
    }
    cacheLocais = { em: Date.now(), mapa };
    return mapa;
  }

  /* Windows: o próprio item ou uma pasta acima dele (até a pasta do perfil) tem o atributo oculto ou sistema? */
  const cacheWin = new Map();
  async function ocultoNoWindows(abs, raiz) {
    if (!WIN || !disco.win) return false;
    const k = abs.toLowerCase();
    const c = cacheWin.get(k);
    if (c && Date.now() - c.em < 15000) return c.oculto;
    const script = '$r=' + aspas(raiz) + ';$p=' + aspas(abs) + ';while($p -and $p.Length -gt $r.Length){ if(Test-Path -LiteralPath $p){ if(([int][IO.File]::GetAttributes($p)) -band 6){ "OCULTA"; break } }; $p=[IO.Path]::GetDirectoryName($p) }';
    const oculto = /OCULTA/.test(await disco.win.ps(script, 20000));
    cacheWin.set(k, { em: Date.now(), oculto });
    return oculto;
  }

  /* perfil + caminho do app (+ local, opcional) -> arquivo no computador, conferido. */
  async function resolver(perfilId, rel, como, local) {
    const p = perfis().find(x => x.id === String(perfilId || ''));
    if (!p) throw erro('Perfil não encontrado');
    if (!p.pasta) throw erro('O perfil ' + p.nome + ' ainda não tem pasta neste computador. Escolha a pasta no Integris Drive.');
    const pastaLocal = local == null || local === '' ? p.pasta : p.pastas.find(x => x.vinculo === String(local));
    if (!pastaLocal) throw erro('Local não encontrado neste perfil');
    const pedido = String(rel == null ? '' : rel);
    if (pedido.length > 1000 || pedido.includes('\0') || pedido.includes('\\') || pedido.startsWith('/') || /^[a-z]+:/i.test(pedido)) throw erro('Caminho inválido');
    const pedidas = pedido.split('/').filter(x => x && x !== '.');
    if (pedidas.includes('..')) throw erro('Fora da pasta do perfil');
    if (pedidas.some(x => R.ehOculto(x) || R.ehArquivado(x) || R.ehIgnorado(x))) throw erro('Esse caminho não entra no Integris');
    if (WIN && pedidas.some(x => /[<>:"|?*\u0000-\u001f]/.test(x) || /[. ]$/.test(x))) throw erro('Nome inválido no Windows');
    const raiz = pastaLocal.abs;
    const partes = pedidas.slice();
    if (partes.length) partes[0] = pastaDaArea(raiz, partes[0], p, pastaLocal.local, como === 'gravar');
    const abs = path.join(raiz, ...partes);
    if (!disco.dentro(abs, raiz)) throw erro('Fora da pasta do perfil');
    // link ou atalho que aponta para fora da pasta do perfil: não segue
    let existe = false;
    try {
      const real = fs.realpathSync.native(abs); existe = true;
      if (!disco.dentro(real, fs.realpathSync.native(raiz))) throw erro('Fora da pasta do perfil');
    } catch (e) { if (e.integris) throw e; }
    if (!existe && partes.length > 1) { // arquivo novo: a pasta onde ele vai ficar também tem de estar dentro
      let pai = path.dirname(abs);
      while (!fs.existsSync(pai) && disco.dentro(pai, raiz)) pai = path.dirname(pai);
      try { if (!disco.dentro(fs.realpathSync.native(pai), fs.realpathSync.native(raiz))) throw erro('Fora da pasta do perfil'); } catch (e) { if (e.integris) throw e; }
    }
    if (await ocultoNoWindows(abs, raiz)) throw erro('Esse caminho não entra no Integris');
    if (como === 'gravar' && partes[0] === R.LIXEIRA) throw erro('Na « Lixeira só entra o que foi apagado');
    return { abs, raiz, partes, pedidas, existe, perfil: p, local: pastaLocal.vinculo };
  }

  /* As pastas do primeiro nível do perfil são as áreas: "Pessoal - Imagens HD1TB" é "Imagens" para os apps.
     Pedido pelo nome curto -> a pasta de verdade. O nome que existe tal qual vale primeiro; pasta nova sai no padrão
     (com o local) quando o perfil está no padrão novo. » Triagem e « Lixeira ficam como são. */
  function visiveisNa(dir) {
    try { return fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && !R.ehOculto(e.name) && !R.ehArquivado(e.name)).map(e => e.name); } catch (e) { return []; }
  }
  function pastaDaArea(raiz, nome, perfil, local, criando) {
    if (R.ehPastaEspecial(nome)) return nome;
    const nomes = visiveisNa(raiz);
    if (nomes.includes(nome)) return nome;
    const alvo = semAcento(nome);
    const achada = nomes.find(n => n !== nome && semAcento(R.areaDaPasta(n, perfil)) === alvo);
    if (achada) return achada;
    return criando && local ? R.nomePastaDaArea(perfil, nome, local) : nome;
  }
  /* Nome que o app vê para cada pasta do primeiro nível (o curto, se não houver outra com esse nome). */
  function nomeParaApp(nome, perfil, irmaos) {
    const curto = R.areaDaPasta(nome, perfil);
    return curto !== nome && !irmaos.includes(curto) ? curto : nome;
  }

  // a ficha do Player de um arquivo: <nome sem extensão>.player, ao lado dele
  const fichaDe = (abs) => path.join(path.dirname(abs), path.parse(abs).name + '.player');
  const paraBuffer = (conteudo) => {
    if (typeof conteudo === 'string') return Buffer.from(conteudo, 'utf8');
    if (conteudo instanceof Uint8Array) return Buffer.from(conteudo.buffer, conteudo.byteOffset, conteudo.byteLength);
    if (conteudo instanceof ArrayBuffer) return Buffer.from(conteudo);
    throw erro('Conteúdo inválido: use texto, ArrayBuffer ou Uint8Array');
  };
  // grava num arquivo oculto ao lado e troca de nome: quem lê nunca pega o arquivo pela metade
  async function gravarTrocando(destino, dados) {
    const tmp = path.join(path.dirname(destino), '.integris-' + process.pid + '-' + Date.now() + '.tmp'); // oculto: o Drive não mostra
    await fs.promises.writeFile(tmp, dados);
    try { fs.renameSync(tmp, destino); } catch (e) { try { fs.unlinkSync(tmp); } catch (x) { /* fica oculto */ } throw e; }
  }
  // » Triagem primeiro e « Lixeira por último, pastas antes dos arquivos, como no Drive
  const peso = (n) => n === R.TRIAGEM ? -1 : n === R.LIXEIRA ? 1 : 0;
  const ordem = (a, b) => peso(a.nome) - peso(b.nome) || (b.pasta - a.pasta) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true });

  const info = (abs, nome) => { const st = fs.statSync(abs); return { nome, pasta: st.isDirectory(), tamanho: st.isDirectory() ? null : st.size, mudado: st.mtime.toISOString() }; };

  const acoes = {
    async perfis() {
      const lista = perfis(), nomes = await nomesDosLocais();
      return lista.map(p => ({ id: p.id, nome: p.nome, cor: p.cor, temPasta: !!p.pasta,
        locais: p.pastas.map(x => Object.assign({}, nomes.get(x.vinculo) || { id: x.vinculo, nome: 'Local', curto: 'Local', tipo: 'interno' })) }));
    },

    async listar(perfil, pasta, local) {
      const r = await resolver(perfil, pasta, null, local);
      if (!r.existe || !fs.statSync(r.abs).isDirectory()) throw erro('Pasta não encontrada');
      const ocultos = WIN && disco.win ? await disco.win.ocultos(r.abs, 0) : null;
      const itens = [];
      for (const e of fs.readdirSync(r.abs, { withFileTypes: true })) {
        if (R.ehOculto(e.name) || R.ehArquivado(e.name) || R.ehIgnorado(e.name) || e.isSymbolicLink()) continue;
        if (e.isFile() && R.ehArquivoInterno(e.name)) continue;
        const abs = path.join(r.abs, e.name);
        if (ocultos && ocultos.has(abs.toLowerCase())) continue;
        try { itens.push(info(abs, e.name)); } catch (x) { /* sem permissão */ }
      }
      if (!r.partes.length) { const nomes = itens.map(i => i.nome); for (const i of itens) if (i.pasta) i.nome = nomeParaApp(i.nome, r.perfil, nomes); }
      return itens.sort(ordem);
    },

    /* A pasta inteira de uma vez (até 30 mil itens), com as mesmas regras da lista. Pacote DEV e biblioteca de fontes
       vêm como um item só, como no Drive. Nós: { nome, pasta, filhos } ou { nome, tamanho, mod }; nunca o endereço. */
    async arvore(perfil, pasta, local) {
      const r = await resolver(perfil, pasta, null, local);
      if (!r.existe || !fs.statSync(r.abs).isDirectory()) throw erro('Pasta não encontrada');
      let lido = r.abs;
      if (WIN) { try { lido = fs.realpathSync.native(r.abs); } catch (e) { /* segue */ } }
      const ocultos = WIN && disco.win ? await disco.win.ocultos(lido) : null;
      const a = disco.lerArvore(lido, { ocultos, urlArquivo: () => undefined, urlPrevia: () => undefined });
      let truncado = false;
      const limpar = (n) => {
        if (n.truncado) truncado = true;
        if (!n.pasta) return { nome: n.nome, tamanho: n.tamanho, mod: n.mod };
        const no = { nome: n.nome, pasta: true, mod: n.mod || null, filhos: [] };
        if (n.dev) { no.dev = true; return no; }
        if (n.biblioteca) { no.biblioteca = true; return no; }
        no.filhos = (n.filhos || []).filter(f => !(f.pasta && R.ehIgnorado(f.nome))).map(limpar).sort(ordem);
        return no;
      };
      const raiz = limpar(a);
      if (!r.partes.length) { const nomes = raiz.filhos.map(f => f.nome); for (const f of raiz.filhos) if (f.pasta) f.nome = nomeParaApp(f.nome, r.perfil, nomes); raiz.filhos.sort(ordem); }
      raiz.nome = r.pedidas.length ? r.pedidas[r.pedidas.length - 1] : r.perfil.nome;
      if (truncado) raiz.truncado = true;
      return raiz;
    },

    /* A ficha do Player do arquivo (bytes do <nome>.player ao lado dele) ou null se ainda não tem. */
    async lerFicha(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, null, local);
      if (!r.existe || !fs.statSync(r.abs).isFile() || R.ehArquivoInterno(r.partes[r.partes.length - 1])) throw erro('Arquivo não encontrado');
      const ficha = fichaDe(r.abs);
      let st; try { st = fs.lstatSync(ficha); } catch (e) { return null; }
      if (!st.isFile() || st.size > MAX_FICHA) return null;
      return new Uint8Array(await fs.promises.readFile(ficha));
    },

    /* Grava a ficha do Player do arquivo (o app manda o .player inteiro: "PLAYER 1 <n>\n" + informações + imagens).
       Só para arquivo que existe, fora da « Lixeira; troca a ficha anterior sem guardar cópia (é do próprio app). */
    async gravarFicha(perfil, caminho, bytes, local) {
      const r = await resolver(perfil, caminho, 'gravar', local);
      if (!r.partes.length || !r.existe) throw erro('Arquivo não encontrado');
      if (fs.statSync(r.abs).isDirectory()) throw erro('Pasta não tem ficha');
      if (R.ehArquivoInterno(r.partes[r.partes.length - 1])) throw erro('Esse arquivo não tem ficha');
      const dados = paraBuffer(bytes);
      if (dados.length > MAX_FICHA) throw erro('Ficha grande demais');
      if (!/^PLAYER \d+ \d+\n/.test(dados.subarray(0, 40).toString('latin1'))) throw erro('Ficha inválida: não é um arquivo .player');
      const ficha = fichaDe(r.abs);
      try { if (!fs.lstatSync(ficha).isFile()) throw erro('Já existe uma pasta ou atalho com o nome da ficha'); } catch (e) { if (e.integris) throw e; }
      await gravarTrocando(ficha, dados);
      return { caminho: r.pedidas.slice(0, -1).concat(path.basename(ficha)).join('/'), tamanho: dados.length };
    },

    async info(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, null, local);
      if (!r.existe) return null;
      return info(r.abs, r.pedidas[r.pedidas.length - 1] || r.perfil.nome);
    },

    async ler(perfil, caminho, como, local) {
      const r = await resolver(perfil, caminho, null, local);
      if (!r.existe || !fs.statSync(r.abs).isFile()) throw erro('Arquivo não encontrado');
      if (fs.statSync(r.abs).size > MAX_LER) throw erro('Arquivo grande demais para ler de uma vez; use IntegrisNativo.url()');
      const buf = await fs.promises.readFile(r.abs);
      return como === 'bytes' ? new Uint8Array(buf) : buf.toString('utf8'); // cópia: nunca manda junto outro pedaço de memória
    },

    async gravar(perfil, caminho, conteudo, opcoes, local) {
      opcoes = opcoes || {};
      const r = await resolver(perfil, caminho, 'gravar', local);
      if (!r.partes.length) throw erro('Falta o nome do arquivo');
      const dados = paraBuffer(conteudo);
      if (dados.length > MAX_GRAVAR) throw erro('Arquivo grande demais');
      let anterior = null;
      if (r.existe) {
        if (fs.statSync(r.abs).isDirectory()) throw erro('Já existe uma pasta com esse nome');
        if (!opcoes.substituir) throw erro('Já existe um arquivo com esse nome');
        // gravar por cima: a versão anterior vai para a « Lixeira do perfil, com o caminho
        const l = drive.paraLixeira(r.abs, { jaConferido: true });
        if (!l.ok) throw erro(l.erro || 'Não consegui guardar a versão anterior');
        anterior = path.relative(r.raiz, l.destino).split(path.sep).join('/');
      }
      fs.mkdirSync(path.dirname(r.abs), { recursive: true });
      await gravarTrocando(r.abs, dados);
      return { caminho: r.pedidas.join('/'), tamanho: dados.length, anterior };
    },

    async criarPasta(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, 'gravar', local);
      if (!r.partes.length) throw erro('Falta o nome da pasta');
      if (r.existe && !fs.statSync(r.abs).isDirectory()) throw erro('Já existe um arquivo com esse nome');
      fs.mkdirSync(r.abs, { recursive: true });
      return { caminho: r.pedidas.join('/') };
    },

    async paraLixeira(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, null, local);
      if (!r.existe) throw erro('Não encontrado');
      const l = drive.paraLixeira(r.abs, { jaConferido: true });
      if (!l.ok) throw erro(l.erro || 'Não foi para a Lixeira');
      return { caminho: path.relative(r.raiz, l.destino).split(path.sep).join('/') };
    },

    async abrir(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, null, local);
      if (!r.existe) throw erro('Não encontrado');
      if (EXECUTAVEIS.test(r.abs)) throw erro('Programas e scripts não são abertos pelo Integris');
      const falha = await shell.openPath(r.abs);
      if (falha) throw erro(falha);
      return true;
    },

    async revelar(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, null, local);
      if (!r.existe) throw erro('Não encontrado');
      shell.showItemInFolder(r.abs);
      return true;
    }
  };

  /* caminho de verdade de um arquivo do perfil, já com as regras (só entre o Launcher e o processo de um app; a página nunca vê) */
  async function caminhoDoArquivo(perfil, c, l) {
    const r = await resolver(perfil, c || '', null, l);
    const st = r.existe && fs.statSync(r.abs);
    if (!st || !st.isFile()) throw erro('Não encontrado');
    return r.abs;
  }
  /* o contrário: arquivo do computador (já sem link) -> { perfil, local, caminho } se está na pasta de um perfil da conta;
     null se não está. Oculto, #Arquivados e o que o Integris ignora: erro (não entra nem como arquivo solto). */
  async function arquivoDoComputador(abs) {
    let lista;
    try { lista = perfis(); } catch (e) { return null; }
    for (const p of lista) {
      for (const pasta of p.pastas) {
        let raiz;
        try { raiz = fs.realpathSync.native(pasta.abs); } catch (e) { continue; }
        if (abs === raiz || !disco.dentro(abs, raiz)) continue;
        const partes = path.relative(raiz, abs).split(path.sep).filter(Boolean);
        if (!partes.length || partes.includes('..')) continue;
        if (partes.some(x => R.ehOculto(x) || R.ehArquivado(x) || R.ehIgnorado(x)) || await ocultoNoWindows(abs, raiz)) throw erro('Esse arquivo não entra no Integris');
        if (partes.length > 1) partes[0] = nomeParaApp(partes[0], p, visiveisNa(raiz));
        const caminho = partes.join('/');
        // confere: o caminho do app leva de volta ao mesmo arquivo
        try {
          const r = await resolver(p.id, caminho, null, pasta.vinculo);
          if (r.existe && fs.realpathSync.native(r.abs) === abs) return { perfil: p.id, local: pasta.vinculo, caminho };
        } catch (e) { if (e.integris && /não entra/.test(e.message)) throw e; }
      }
    }
    return null;
  }

  /* integris://apps/_integris/arquivo?perfil=...&c=...[&l=local] (imagem, vídeo, PDF direto do disco, com Range) */
  function servirArquivo(req, u) {
    return servirArquivoDoDisco(req, () => caminhoDoArquivo(u.searchParams.get('perfil'), u.searchParams.get('c') || '', u.searchParams.get('l')), net);
  }

  /* chamada vinda do preload-app: devolve { valor } ou { erro } (o preload transforma em exceção) */
  async function chamar(acao, args) {
    if (!Object.prototype.hasOwnProperty.call(acoes, acao)) return { erro: 'Ação desconhecida' };
    try { return { valor: await acoes[acao](...args) }; }
    catch (e) { return { erro: e.integris ? e.message : (e.code === 'EACCES' || e.code === 'EPERM' ? 'Sem permissão no computador' : (e.code === 'ENOSPC' ? 'Disco cheio' : 'Erro: ' + (e.code || e.message))) }; }
  }

  return { chamar, servirArquivo, caminhoDoArquivo, arquivoDoComputador, acoes, perfis };
}

/* Serve um arquivo do disco para a página do app, com Range (vídeo). acharCaminho() -> caminho (pode ser pedido ao Launcher).
   Um pedaço só ("bytes=ini-fim", "bytes=ini-" ou "bytes=-n"): 206 com Content-Range; fora do arquivo: 416. Sem Range, o arquivo inteiro. */
async function servirArquivoDoDisco(req, acharCaminho, net) {
  try {
    const abs = await acharCaminho();
    const st = fs.statSync(abs);
    if (!st.isFile()) return new Response('Não encontrado', { status: 404 });
    const arquivo = pathToFileURL(abs).toString();
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.get('range') || '').trim());
    if (!m || (m[1] === '' && m[2] === '')) return net.fetch(arquivo);
    const total = st.size;
    const ini = m[1] === '' ? Math.max(0, total - Number(m[2])) : Number(m[1]);
    const fim = m[1] === '' || m[2] === '' ? total - 1 : Math.min(Number(m[2]), total - 1);
    if (ini >= total || fim < ini) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
    const resp = await net.fetch(arquivo, { headers: { Range: 'bytes=' + ini + '-' + fim } });
    const h = new Headers(resp.headers);
    h.set('Content-Range', 'bytes ' + ini + '-' + fim + '/' + total);
    h.set('Content-Length', String(fim - ini + 1));
    h.set('Accept-Ranges', 'bytes');
    return new Response(resp.body, { status: 206, headers: h });
  } catch (e) {
    const integris = e && (e.integris || /Não encontrado|Fora|Esse caminho|Caminho|Local|Perfil|Entre/.test(e.message || ''));
    if (e && /Não encontrado/.test(e.message || '')) return new Response('Não encontrado', { status: 404 });
    return new Response(integris ? e.message : 'Erro', { status: integris ? 403 : 500 });
  }
}

module.exports = { servirArquivoDoDisco, criarPonte, EXECUTAVEIS };
