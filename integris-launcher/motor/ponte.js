/* Ponte dos apps com o computador (IntegrisNativo), 09/12/2026.
   Os apps do Integris abertos no Launcher pedem arquivos pelo perfil e por um caminho dentro da pasta do perfil
   (ex.: perfil "pessoal", "Documentos/contrato.pdf"); nunca veem nem passam caminho do computador.
   Regras de sempre do Integris Drive:
   - só os perfis da conta que entrou, e só onde o perfil tem pasta escolhida no Drive
   - oculto, #Arquivados e pastas ignoradas não existem para os apps (nem listar, nem ler, nem gravar)
   - nada é apagado: "apagar" vai para a « Lixeira do perfil; gravar por cima guarda a versão anterior lá
   - nada entra na « Lixeira a não ser pelo próprio "apagar" */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const WIN = process.platform === 'win32';
const MAX_LER = 512 * 1024 * 1024;
const MAX_GRAVAR = 1024 * 1024 * 1024;
// abrir com o app padrão: nunca programas ou scripts
const EXECUTAVEIS = /\.(exe|msi|msix|bat|cmd|com|scr|pif|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|cpl|lnk|reg|jar|app|command|sh|bash|zsh|csh|pkg|dmg|scpt|applescript|workflow|url|webloc|inf|dll|sys)$/i;

function erro(msg) { return Object.assign(new Error(msg), { integris: true }); }

/* opts: { drive, disco, R, shell, net } */
function criarPonte(opts) {
  const { drive, disco, R, shell, net } = opts;
  const aspas = (s) => "'" + String(s).replace(/'/g, "''") + "'";

  /* Perfis da conta que entrou, com a pasta neste computador (se tiver). */
  function perfis() {
    if (!drive.integris || !drive.integris.logado) throw erro('Entre com a conta do Integris no Launcher');
    const dados = drive.config.dados;
    const eu = (dados.usuarios || []).find(u => u.titular);
    if (!eu) return [];
    const pastas = drive.pastasDosPerfis().filter(p => p.usuario === eu.id);
    return (eu.perfis || []).map(p => ({ id: String(p.id), nome: String(p.nome), cor: p.cor || '', pasta: pastas.find(x => x.perfil === p.id) || null }));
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

  /* perfil + caminho do app -> arquivo no computador, conferido. */
  async function resolver(perfilId, rel, como) {
    const p = perfis().find(x => x.id === String(perfilId || ''));
    if (!p) throw erro('Perfil não encontrado');
    if (!p.pasta) throw erro('O perfil ' + p.nome + ' ainda não tem pasta neste computador. Escolha a pasta no Integris Drive.');
    const pedido = String(rel == null ? '' : rel);
    if (pedido.length > 1000 || pedido.includes('\0') || pedido.includes('\\') || pedido.startsWith('/') || /^[a-z]+:/i.test(pedido)) throw erro('Caminho inválido');
    const partes = pedido.split('/').filter(x => x && x !== '.');
    if (partes.includes('..')) throw erro('Fora da pasta do perfil');
    if (partes.some(x => R.ehOculto(x) || R.ehArquivado(x) || R.ehIgnorado(x))) throw erro('Esse caminho não entra no Integris');
    if (WIN && partes.some(x => /[<>:"|?*\u0000-\u001f]/.test(x) || /[. ]$/.test(x))) throw erro('Nome inválido no Windows');
    const raiz = p.pasta.abs;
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
    return { abs, raiz, partes, existe, perfil: p };
  }

  const info = (abs, nome) => { const st = fs.statSync(abs); return { nome, pasta: st.isDirectory(), tamanho: st.isDirectory() ? null : st.size, mudado: st.mtime.toISOString() }; };

  const acoes = {
    perfis: () => perfis().map(p => ({ id: p.id, nome: p.nome, cor: p.cor, temPasta: !!p.pasta })),

    async listar(perfil, pasta) {
      const r = await resolver(perfil, pasta);
      if (!r.existe || !fs.statSync(r.abs).isDirectory()) throw erro('Pasta não encontrada');
      const ocultos = WIN && disco.win ? await disco.win.ocultos(r.abs, 0) : null;
      const itens = [];
      for (const e of fs.readdirSync(r.abs, { withFileTypes: true })) {
        if (R.ehOculto(e.name) || R.ehArquivado(e.name) || R.ehIgnorado(e.name) || e.isSymbolicLink()) continue;
        const abs = path.join(r.abs, e.name);
        if (ocultos && ocultos.has(abs.toLowerCase())) continue;
        try { itens.push(info(abs, e.name)); } catch (x) { /* sem permissão */ }
      }
      // » Triagem primeiro e « Lixeira por último, como no Drive
      const peso = (n) => n === R.TRIAGEM ? -1 : n === R.LIXEIRA ? 1 : 0;
      return itens.sort((a, b) => peso(a.nome) - peso(b.nome) || (b.pasta - a.pasta) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
    },

    async info(perfil, caminho) {
      const r = await resolver(perfil, caminho);
      if (!r.existe) return null;
      return info(r.abs, r.partes[r.partes.length - 1] || r.perfil.nome);
    },

    async ler(perfil, caminho, como) {
      const r = await resolver(perfil, caminho);
      if (!r.existe || !fs.statSync(r.abs).isFile()) throw erro('Arquivo não encontrado');
      if (fs.statSync(r.abs).size > MAX_LER) throw erro('Arquivo grande demais para ler de uma vez; use IntegrisNativo.url()');
      const buf = await fs.promises.readFile(r.abs);
      return como === 'bytes' ? new Uint8Array(buf) : buf.toString('utf8'); // cópia: nunca manda junto outro pedaço de memória
    },

    async gravar(perfil, caminho, conteudo, opcoes) {
      opcoes = opcoes || {};
      const r = await resolver(perfil, caminho, 'gravar');
      if (!r.partes.length) throw erro('Falta o nome do arquivo');
      let dados;
      if (typeof conteudo === 'string') dados = Buffer.from(conteudo, 'utf8');
      else if (conteudo instanceof Uint8Array) dados = Buffer.from(conteudo.buffer, conteudo.byteOffset, conteudo.byteLength);
      else if (conteudo instanceof ArrayBuffer) dados = Buffer.from(conteudo);
      else throw erro('Conteúdo inválido: use texto, ArrayBuffer ou Uint8Array');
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
      const tmp = path.join(path.dirname(r.abs), '.integris-' + process.pid + '-' + Date.now() + '.tmp'); // oculto: o Drive não mostra
      await fs.promises.writeFile(tmp, dados);
      fs.renameSync(tmp, r.abs);
      return { caminho: r.partes.join('/'), tamanho: dados.length, anterior };
    },

    async criarPasta(perfil, caminho) {
      const r = await resolver(perfil, caminho, 'gravar');
      if (!r.partes.length) throw erro('Falta o nome da pasta');
      if (r.existe && !fs.statSync(r.abs).isDirectory()) throw erro('Já existe um arquivo com esse nome');
      fs.mkdirSync(r.abs, { recursive: true });
      return { caminho: r.partes.join('/') };
    },

    async paraLixeira(perfil, caminho) {
      const r = await resolver(perfil, caminho);
      if (!r.existe) throw erro('Não encontrado');
      const l = drive.paraLixeira(r.abs, { jaConferido: true });
      if (!l.ok) throw erro(l.erro || 'Não foi para a Lixeira');
      return { caminho: path.relative(r.raiz, l.destino).split(path.sep).join('/') };
    },

    async abrir(perfil, caminho) {
      const r = await resolver(perfil, caminho);
      if (!r.existe) throw erro('Não encontrado');
      if (EXECUTAVEIS.test(r.abs)) throw erro('Programas e scripts não são abertos pelo Integris');
      const falha = await shell.openPath(r.abs);
      if (falha) throw erro(falha);
      return true;
    },

    async revelar(perfil, caminho) {
      const r = await resolver(perfil, caminho);
      if (!r.existe) throw erro('Não encontrado');
      shell.showItemInFolder(r.abs);
      return true;
    }
  };

  /* integris://apps/_integris/arquivo?perfil=...&c=... (imagem, vídeo, PDF direto do disco, com Range) */
  async function servirArquivo(req, u) {
    try {
      const r = await resolver(u.searchParams.get('perfil'), u.searchParams.get('c') || '');
      if (!r.existe || !fs.statSync(r.abs).isFile()) return new Response('Não encontrado', { status: 404 });
      const h = {}; const range = req.headers.get('range'); if (range) h.Range = range;
      return net.fetch(pathToFileURL(r.abs).toString(), { headers: h });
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
