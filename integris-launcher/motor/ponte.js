/* Ponte dos apps com o computador (IntegrisNativo), 09/12/2026.
   Os apps do Integris abertos no Launcher pedem arquivos pelo perfil e por um caminho dentro da pasta do perfil
   (ex.: perfil "pessoal", "Documentos/contrato.pdf"); nunca veem nem passam caminho do computador.
   Regras de sempre do Integris Drive:
   - só os perfis da conta que entrou, e só onde o perfil tem pasta escolhida no Drive
   - oculto, #Arquivados e pastas ignoradas não existem para os apps (nem listar, nem ler, nem gravar)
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

/* opts: { drive, disco, R, shell, net } */
function criarPonte(opts) {
  const { drive, disco, R, shell, net } = opts;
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
      return { id: String(p.id), nome: String(p.nome), cor: p.cor || '', pastas: delas, pasta: delas[0] || null };
    });
  }

  /* Nome de cada local como no Drive: HD externo pelo nome do volume, Google Drive, ou o disco deste computador pelo
     nome da máquina. Dois locais nunca ficam com o mesmo nome (o repetido ganha número). Guardado por 60 s. */
  let cacheLocais = { em: 0, mapa: null };
  async function nomesDosLocais() {
    if (cacheLocais.mapa && Date.now() - cacheLocais.em < 60000) return cacheLocais.mapa;
    const AQUI = WIN ? 'PC' : 'Mac';
    const mapa = new Map();
    for (const v of drive.config.dados.vinculos || []) {
      if (v.desligado) continue;
      const vol = disco.raizDoVolume(v.caminho);
      let info = {};
      try { if (fs.existsSync(v.caminho)) info = await disco.infoVolume(vol) || {}; } catch (e) { info = {}; }
      const gdrive = String(v.caminho).includes('/Library/CloudStorage/GoogleDrive') || !!info.google;
      const nome = gdrive ? 'Google Drive' : info.externo ? (info.nome || path.basename(vol)) : (drive.nomeMaquina || 'Este ' + AQUI);
      mapa.set(v.id, { id: v.id, nome, curto: gdrive ? 'PC' : info.externo ? nome.replace(/^HD\s*/i, '').slice(0, 6) || nome.slice(0, 6) : AQUI,
        tipo: gdrive ? 'gdrive' : info.externo ? 'hd' : 'interno' });
    }
    const vezes = {};
    for (const l of mapa.values()) {
      const n = (vezes[l.nome] = (vezes[l.nome] || 0) + 1);
      if (n > 1) { l.nome += ' ' + n; l.curto = l.curto.slice(0, 4) + ' ' + n; }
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
    const partes = pedido.split('/').filter(x => x && x !== '.');
    if (partes.includes('..')) throw erro('Fora da pasta do perfil');
    if (partes.some(x => R.ehOculto(x) || R.ehArquivado(x) || R.ehIgnorado(x))) throw erro('Esse caminho não entra no Integris');
    if (WIN && partes.some(x => /[<>:"|?*\u0000-\u001f]/.test(x) || /[. ]$/.test(x))) throw erro('Nome inválido no Windows');
    const raiz = pastaLocal.abs;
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
    return { abs, raiz, partes, existe, perfil: p, local: pastaLocal.vinculo };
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
      raiz.nome = r.partes.length ? r.partes[r.partes.length - 1] : r.perfil.nome;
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
      return { caminho: r.partes.slice(0, -1).concat(path.basename(ficha)).join('/'), tamanho: dados.length };
    },

    async info(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, null, local);
      if (!r.existe) return null;
      return info(r.abs, r.partes[r.partes.length - 1] || r.perfil.nome);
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
      return { caminho: r.partes.join('/'), tamanho: dados.length, anterior };
    },

    async criarPasta(perfil, caminho, local) {
      const r = await resolver(perfil, caminho, 'gravar', local);
      if (!r.partes.length) throw erro('Falta o nome da pasta');
      if (r.existe && !fs.statSync(r.abs).isDirectory()) throw erro('Já existe um arquivo com esse nome');
      fs.mkdirSync(r.abs, { recursive: true });
      return { caminho: r.partes.join('/') };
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

  /* integris://apps/_integris/arquivo?perfil=...&c=...[&l=local] (imagem, vídeo, PDF direto do disco, com Range) */
  async function servirArquivo(req, u) {
    try {
      const r = await resolver(u.searchParams.get('perfil'), u.searchParams.get('c') || '', null, u.searchParams.get('l'));
      const st = r.existe && fs.statSync(r.abs);
      if (!st || !st.isFile()) return new Response('Não encontrado', { status: 404 });
      const arquivo = pathToFileURL(r.abs).toString();
      // um pedaço só ("bytes=ini-fim", "bytes=ini-" ou "bytes=-n"): 206 com Content-Range; fora do arquivo: 416.
      // Sem Range (ou com um pedido que não seja assim), o arquivo inteiro.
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
      return new Response(e.integris ? e.message : 'Erro', { status: e.integris ? 403 : 500 });
    }
  }

  /* chamada vinda do preload-app: devolve { valor } ou { erro } (o preload transforma em exceção) */
  async function chamar(acao, args) {
    if (!Object.prototype.hasOwnProperty.call(acoes, acao)) return { erro: 'Ação desconhecida' };
    try { return { valor: await acoes[acao](...args) }; }
    catch (e) { return { erro: e.integris ? e.message : (e.code === 'EACCES' || e.code === 'EPERM' ? 'Sem permissão no computador' : (e.code === 'ENOSPC' ? 'Disco cheio' : 'Erro: ' + (e.code || e.message))) }; }
  }

  return { chamar, servirArquivo, acoes, perfis };
}

module.exports = { criarPonte, EXECUTAVEIS };
