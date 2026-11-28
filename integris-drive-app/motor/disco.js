/* Leitura das pastas reais com as regras do Integris (mesmo regras.js da prévia, com os testes).
   - ocultos, #Arquivados e pastas ignoradas nunca entram (nem são lidos por dentro)
   - pacote DEV vira um item só (não lê o que tem dentro)
   - HD reconhecido pelo UUID do volume (diskutil), não pelo endereço */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const R = require('../ui/js/regras.js');

const LIMITE_ITENS = 30000; // proteção: não varre mais que isso por local

function sh(cmd, args) {
  return new Promise((res) => execFile(cmd, args, { maxBuffer: 20 * 1024 * 1024 }, (err, out) => res(err ? '' : String(out))));
}

/* Volume de um caminho: /Volumes/HD 5TB/... -> /Volumes/HD 5TB ; o resto -> / */
function raizDoVolume(p) {
  const m = /^\/Volumes\/[^/]+/.exec(p);
  return m ? m[0] : '/';
}

/* Informações do volume pelo diskutil (só no macOS). */
async function infoVolume(montagem) {
  const txt = await sh('diskutil', ['info', montagem]);
  const pega = (rotulo) => { const m = new RegExp('^\\s*' + rotulo + ':\\s*(.+)$', 'mi').exec(txt); return m ? m[1].trim() : ''; };
  const df = await sh('df', ['-k', montagem]);
  const linha = df.trim().split('\n')[1] || '';
  const col = linha.split(/\s+/);
  return {
    montagem,
    nome: montagem === '/' ? (pega('Volume Name') || 'Este Mac') : path.basename(montagem),
    uuid: pega('Volume UUID') || pega('Disk / Partition UUID') || '',
    formato: pega('File System Personality') || pega('Type \\(Bundle\\)') || '',
    externo: montagem.startsWith('/Volumes/'),
    capacidade: col[1] ? Number(col[1]) * 1024 : 0,
    usado: col[2] ? Number(col[2]) * 1024 : 0
  };
}

/* Acha onde está agora o volume com esse UUID (o endereço pode mudar: "HD 5TB 1"). */
async function acharVolumePorUuid(uuid) {
  if (!uuid) return null;
  let nomes = [];
  try { nomes = fs.readdirSync('/Volumes'); } catch (e) { return null; }
  const volumes = [];
  for (const n of nomes) {
    const info = await infoVolume('/Volumes/' + n);
    volumes.push({ uuid: info.uuid, montagem: info.montagem, nome: info.nome });
  }
  return R.acharVolume(volumes, uuid);
}

/* Lê uma pasta e devolve a árvore no formato que a interface usa.
   urlArquivo/urlPrevia transformam o caminho absoluto no endereço servido pelo app. */
function lerArvore(raizAbs, opts) {
  let contador = 0;
  function no(abs, nome, st) {
    return { nome, abs, tamanho: st.size, mod: st.mtime.toISOString() };
  }
  function lerPasta(abs, nome, profundidade) {
    const pasta = { nome, abs, pasta: true, filhos: [], mod: null };
    let entradas = [];
    try { entradas = fs.readdirSync(abs, { withFileTypes: true }); } catch (e) { pasta.erro = e.code; return pasta; }
    try { pasta.mod = fs.statSync(abs).mtime.toISOString(); } catch (e) { /* sem data */ }
    // pacote DEV: não entra (só guarda os nomes do primeiro nível para reconhecer)
    const nomes = entradas.map(e => ({ nome: e.name, pasta: e.isDirectory() }));
    for (const e of entradas) {
      if (contador > LIMITE_ITENS) { pasta.truncado = true; break; }
      const filhoAbs = path.join(abs, e.name);
      // ocultos e #Arquivados: nem o nome sai daqui (não são lidos, não vão para a interface)
      if (R.ehArquivado(e.name) || R.ehOculto(e.name)) continue;
      if (e.isSymbolicLink()) continue; // link simbólico pode apontar para fora: não segue
      contador++;
      if (e.isDirectory()) {
        if (R.ehIgnorado(e.name)) { pasta.filhos.push({ nome: e.name, abs: filhoAbs, pasta: true, filhos: [] }); continue; }
        let filhos1 = [];
        try { filhos1 = fs.readdirSync(filhoAbs, { withFileTypes: true }).filter(x => !R.ehOculto(x.name) && !R.ehArquivado(x.name)).map(x => ({ nome: x.name, pasta: x.isDirectory(), conteudo: x.name === 'style.css' ? lerInicio(path.join(filhoAbs, x.name)) : '' })); } catch (err) { /* sem acesso */ }
        if (R.lerPacoteDev(filhos1)) {
          // DEV: item único, sem ler por dentro (só o primeiro nível para a capa e as regras)
          const capa = filhos1.find(x => /^capa\.(jpe?g|png|webp)$/i.test(x.nome));
          pasta.filhos.push({ nome: e.name, abs: filhoAbs, pasta: true, dev: true,
            filhos: filhos1.map(x => ({ nome: x.nome, pasta: x.pasta, conteudo: x.conteudo, abs: path.join(filhoAbs, x.nome), previa: capa && x === capa ? opts.urlPrevia(path.join(filhoAbs, x.nome)) : undefined })) });
          continue;
        }
        if (R.sugerirBibliotecaFontes(filhos1)) {
          pasta.filhos.push({ nome: e.name, abs: filhoAbs, pasta: true, biblioteca: true, familias: filhos1.filter(x => R.tipoDoArquivo(x.nome) === 'fonte').length, filhos: [] });
          continue;
        }
        pasta.filhos.push(lerPasta(filhoAbs, e.name, profundidade + 1));
      } else if (e.isFile()) {
        let st;
        try { st = fs.statSync(filhoAbs); } catch (err) { continue; }
        const n = no(filhoAbs, e.name, st);
        const t = R.tipoDoArquivo(e.name);
        if (['imagem', 'video', 'audio', 'pdf', 'psd', 'ai', 'documento'].includes(t)) n.previa = opts.urlPrevia(filhoAbs);
        if (['imagem', 'video', 'audio', 'pdf'].includes(t)) n.midia = opts.urlArquivo(filhoAbs);
        if (t === 'psd' || t === 'ai') n.prancheta = opts.urlPrevia(filhoAbs, 1400);
        pasta.filhos.push(n);
      }
    }
    if (R.lerProjeto(nome)) {
      const img = pasta.filhos.find(f => !f.pasta && R.tipoDoArquivo(f.nome) === 'imagem');
      if (img) pasta.capa = img.previa;
      pasta.cliente = path.basename(path.dirname(abs));
    }
    return pasta;
  }
  const arvore = lerPasta(raizAbs, path.basename(raizAbs), 0);
  arvore.contados = contador;
  return arvore;
}

function lerInicio(p) {
  try { const fd = fs.openSync(p, 'r'); const b = Buffer.alloc(600); const n = fs.readSync(fd, b, 0, 600, 0); fs.closeSync(fd); return b.slice(0, n).toString('utf8'); } catch (e) { return ''; }
}

/* O caminho pedido está dentro de algum local escolhido e passa nas regras? (proteção do servidor de arquivos) */
function caminhoPermitido(abs, locais) {
  const real = (() => { try { return fs.realpathSync(abs); } catch (e) { return null; } })();
  if (!real) return false;
  for (const raiz of locais) {
    let raizReal; try { raizReal = fs.realpathSync(raiz); } catch (e) { continue; }
    if (real === raizReal || real.startsWith(raizReal + path.sep)) {
      const rel = path.relative(raizReal, real).split(path.sep).join('/');
      const partes = rel.split('/').filter(Boolean);
      if (partes.some(p => R.ehOculto(p) || R.ehArquivado(p) || R.ehIgnorado(p))) return false;
      return true;
    }
  }
  return false;
}

module.exports = { raizDoVolume, infoVolume, acharVolumePorUuid, lerArvore, caminhoPermitido, sh };
