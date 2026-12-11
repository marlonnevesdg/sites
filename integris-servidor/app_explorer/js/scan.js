/* Leitura das pastas e observação de arquivos novos */
'use strict';

// Percorre a pasta raiz e todas as subpastas.
// Ignora a pasta do Explorer e a antiga "Galeria v1" (em qualquer nível)
// e o que começa com "." ou "_". As notas .md não entram na galeria, mas são guardadas para os projetos.
// Regras das pastas (11/12/2026): o que começa com # (pasta ignorada), #Arquivados e a ≈ Backup não existem para o Integris.
function nomeIgnorado(name){
  return name.startsWith('.') || name.startsWith('_') || name.startsWith('~$') || name.startsWith('#') || /#arquivados/i.test(name) || name === '≈ Backup';
}
async function scanTree(root){
  const files = [], dirs = [], notes = [], erros = [];
  const app = appLocation().app;
  // no máximo 6 pastas sendo lidas ao mesmo tempo: o disco fica livre para as miniaturas da tela
  const vez = { livres: 6, fila: [] };
  const pegar = () => vez.livres > 0 ? (vez.livres--, Promise.resolve()) : new Promise(r => vez.fila.push(r));
  const soltar = () => { const r = vez.fila.shift(); if (r) r(); else vez.livres++; };
  async function walk(dh, rel){
    const subs = [];
    await esperarPlayer();   // vídeo aberto: a leitura das pastas espera
    await pegar();
    // No Google Drive, uma pasta pode falhar (atalho, só online, sem acesso): pula ela e segue com o resto
    try {
      for await (const h of dh.values()){
        const name = h.name;
        if (nomeIgnorado(name)) continue;
        if (h.kind === 'directory' && (name === app || name === SYS_DIR_ANTIGA)) continue;
        const p = rel ? rel + '/' + name : name;
        if (h.kind === 'directory'){ dirs.push(p); subs.push(walk(h, p)); continue; }
        if (SKIP_NAMES.includes(name.toLowerCase())) continue;
        const ext = extOf(name);
        if (ext === 'md'){ notes.push({ path: p, dir: rel, name, handle: h }); continue; }
        const kind = kindOf(ext);
        if (!kind) continue;
        files.push({ path: p, dir: rel, name, ext, kind, handle: h });
      }
    } catch (err){
      if (!rel) throw err;   // a própria pasta raiz não abriu: aí é erro de verdade
      erros.push({ pasta: rel, msg: err.message || String(err) });
      console.warn('Pasta não lida:', rel, err);
    } finally { soltar(); }
    await Promise.all(subs);
  }
  await walk(root, '');
  return { files, dirs, notes, erros };
}

// full = confere tamanho/data de todos; senão só dos arquivos que não conhecemos
// opts.soNomes: só a lista (tamanho e data só dos arquivos da pasta aberta; os outros, quando a pasta for aberta)
// opts.soConhecidos: confere só os que já têm tamanho (os nunca abertos ficam para quando a pasta for aberta)
async function scanRoot(full, conc, opts = {}){
  // pasta e fichas guardadas ANTES de esperar o Drive: se trocar de pasta no meio, nada da pasta nova é mexido
  const token = G.token, root = G.root, prev = G.byPath, ns = G.ns || '';
  const found = await scanTree(root);
  if (token !== G.token) return { files: [], dirs: [], notes: [], token, erros: [], mudados: [] };
  const need = [], files = [], mudados = [];
  for (const n of found.files){
    // Reaproveita a mesma ficha do arquivo (com t = miniatura, a = prévia animada, p = prévia grande, ct = corte).
    // Antes cada releitura criava uma ficha nova, e a miniatura que terminava depois marcava "pronta" na ficha velha:
    // o índice salvo perdia a marca e tudo era gerado de novo na abertura seguinte.
    const o = prev.get(n.path);
    const e = o || n;
    if (o){ o.handle = n.handle; o.dir = n.dir; o.name = n.name; o.ext = n.ext; o.kind = n.kind; }
    e.ns = ns;
    files.push(e);
    if (full || !o || e.size == null) need.push(e);
  }
  let semLer = 0;
  const cur = G.current;
  const fila = opts.soNomes ? need.filter(e => e.dir === cur) : opts.soConhecidos ? need.filter(e => e.size != null) : need;
  await pool(fila, conc || 16, async e => {
    await esperarPlayer();
    try {
      const f = await e.handle.getFile();
      if (e.size != null && (e.size !== f.size || e.mtime !== f.lastModified)){
        // arquivo alterado: a miniatura antiga não vale mais (nem para ser aproveitada)
        e.w = e.h = e.dur = e.pages = e.rw = e.rh = undefined; e.t = e.a = e.p = false; e.mudou = true;
        mudados.push(e);
      }
      e.size = f.size; e.mtime = f.lastModified;
    } catch { semLer++; }   // arquivo que o Drive não entregou (ex.: só online): fica na lista, sem tamanho
  });
  // avisa o que ficou de fora, sem parar a leitura
  if (full && (found.erros.length || semLer) && token === G.token){
    const ex = found.erros.slice(0, 3).map(x => '“' + x.pasta.split('/').pop() + '”').join(', ');
    toast((found.erros.length ? `${found.erros.length} ${found.erros.length === 1 ? 'pasta não pôde' : 'pastas não puderam'} ser lida${found.erros.length === 1 ? '' : 's'} (${ex}${found.erros.length > 3 ? '…' : ''})` : '')
      + (found.erros.length && semLer ? ' · ' : '') + (semLer ? `${semLer} ${semLer === 1 ? 'arquivo não abriu' : 'arquivos não abriram'}` : '')
      + '. O resto foi lido normalmente.', { ms: 8000 });
  }
  return { files, dirs: found.dirs, notes: found.notes, token, erros: found.erros, mudados };
}

// Releitura rápida: só a pasta aberta (os arquivos direto nela e as subpastas de primeiro nível).
// Antes, cada releitura percorria a pasta raiz inteira; com milhares de arquivos isso pesava a cada 20 s.
async function scanPasta(rel){
  const token = G.token, app = appLocation().app;
  let dh = G.root;
  for (const p of rel ? rel.split('/') : []) dh = await dh.getDirectoryHandle(p);
  const files = [], subs = [];
  for await (const h of dh.values()){
    const name = h.name;
    if (nomeIgnorado(name)) continue;
    const p = rel ? rel + '/' + name : name;
    if (h.kind === 'directory'){ if (name !== app && name !== SYS_DIR_ANTIGA) subs.push(p); continue; }
    if (SKIP_NAMES.includes(name.toLowerCase())) continue;
    const ext = extOf(name), kind = kindOf(ext);
    if (ext === 'md' || !kind) continue;
    files.push({ path: p, dir: rel, name, ext, kind, handle: h });
  }
  return { token, rel, files, subs };
}

// completa = confere também os arquivos já conhecidos (botão Atualizar): o que mudou ganha miniatura nova
async function releituraDaPasta(completa){
  const r = await scanPasta(G.current);
  if (r.token !== G.token) return;
  const diretos = new Set(G.dirs.filter(d => paiDe(d) === r.rel));
  // subpasta nova ou apagada: aí sim lê a pasta raiz toda (só o que é novo)
  if (r.subs.length !== diretos.size || r.subs.some(d => !diretos.has(d))){ applyScan(await scanRoot(false), { quiet: true }); return; }
  const ns = G.ns || '', fora = G.files.filter(e => e.dir !== r.rel), aqui = [], novos = [];
  for (const n of r.files){
    const o = G.byPath.get(n.path);
    if (o){ o.handle = n.handle; aqui.push(o); }
    else { n.ns = ns; aqui.push(n); novos.push(n); }
  }
  const mudados = [];
  await pool(completa ? aqui : novos, 8, async e => {
    try {
      const f = await e.handle.getFile();
      if (e.size != null && (e.size !== f.size || e.mtime !== f.lastModified)){
        e.w = e.h = e.dur = e.pages = e.rw = e.rh = undefined; e.t = e.a = e.p = false; e.mudou = true;
        mudados.push(e);
      }
      e.size = f.size; e.mtime = f.lastModified; e.semLer = false;
    } catch {}
  });
  if (r.token !== G.token) return;
  applyScan({ files: fora.concat(aqui), dirs: G.dirs, notes: null, token: r.token, mudados }, { quiet: true });
}

const Watch = { timer: null, obs: null, busy: false, bound: false };

function stopWatch(){
  clearInterval(Watch.timer);
  if (Watch.obs){ try { Watch.obs.disconnect(); } catch {} Watch.obs = null; }
}

function startWatch(){
  stopWatch();
  // Observador nativo do Chrome, quando existe; a checagem periódica fica de reserva
  if ('FileSystemObserver' in window){
    try {
      Watch.obs = new FileSystemObserver(() => quickRescan());
      Watch.obs.observe(G.root, { recursive: true }).catch(() => { Watch.obs = null; });
    } catch { Watch.obs = null; }
  }
  Watch.timer = setInterval(() => { if (!document.hidden) quickRescan(); }, 20000);
  if (!Watch.bound){
    Watch.bound = true;
    document.addEventListener('visibilitychange', () => { if (!document.hidden) quickRescan(); });
    window.addEventListener('focus', () => quickRescan());
  }
}

const quickRescan = debounce(async () => {
  if (!G.ready || Watch.busy || !G.root || G.home) return;
  Watch.busy = true;
  try { await releituraDaPasta(); }
  catch (e) { console.warn('Releitura falhou', e); }
  finally { Watch.busy = false; }
}, 600);
