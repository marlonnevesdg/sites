/* Explorer dentro do Integris Launcher: os perfis do Integris entram no Início, e cada perfil pode ser visto
   de dois jeitos (o mesmo controle do Integris Drive):
   - Unificado: as pastas de todos os locais do perfil (PC ou Mac, HDs, Google Drive) juntas, como uma pasta só;
   - Por origem: cada local é uma pasta no começo, com o que está nele.
   Só roda no Launcher (window.IntegrisNativo com a árvore). No navegador, nada daqui muda o Explorer.
   - Os arquivos vêm pela ponte do Launcher, que só aceita caminhos dentro do perfil: o endereço no computador
     nunca chega aqui. Imagens e vídeos tocam direto do disco (integris://apps/_integris/arquivo?...), sem cópia.
   - Pelo Explorer, os arquivos do Integris só são lidos: nada é gravado, renomeado ou apagado neles.
     A « Lixeira do perfil não aparece.
   - Miniaturas no jeito do Player: no "<nome>.player" ao lado de cada arquivo (a ficha, com a prévia em JPEG),
     que outros apps e outros computadores também leem. A prévia do Player (vídeos) vale e nunca é trocada.
     Uma cópia rápida (WebP), o índice, as tags, os cortes e o jeito de abrir cada pasta ficam no armazenamento
     do app (explorer/lojas/<perfil>), que é o mesmo para todos os apps do Launcher.
   - Não existe pasta "Explorer" dentro dos perfis: o que é do Explorer (Início, aparência, preferências) fica
     em explorer/ no armazenamento do app.
   Carrega depois do lifedev.js e antes do app.js. As funções do app.js entram no lugar quando o app abre
   (bootWeb), porque o app.js, ao carregar, refaz as funções dele. */
'use strict';

(() => {
  const N = window.IntegrisNativo;
  if (!N || !N.launcher || typeof N.arvore !== 'function') return;

  const LIXEIRA = '« Lixeira';
  const FALSO = Symbol('integris:arquivo');
  const NO = Symbol('integris:no');
  const IG = {
    perfis: [],          // como a ponte entrega: [{ id, nome, cor, temPasta, locais: [{ id, nome, curto, tipo }] }]
    raizes: [],          // uma pasta do Início por perfil com pasta neste computador
    arvores: new Map(),  // perfil -> { em, p: Promise<[{ local, arvore }]> }
    TTL: 60000,          // a árvore de cada local é lida de novo depois de 1 minuto (ou no Atualizar)
    fichas: new Map(),   // chave da miniatura -> Promise<endereço | null> (leitura do .player)
    fila: [], rodando: 0,
    avisos: new Set(),
  };
  window.IntegrisExplorer = IG;   // para conferir no console

  const def = (o, k, v) => Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: false });
  const ehIG = r => !!(r && r.integris);
  const igAberta = () => !!(G.root && ehIG(G.raiz));
  const daVez = e => igAberta() && nsOf(e) === G.ns;
  const somenteLeitura = () => new DOMException('Pelo Explorer, os arquivos do Integris só são lidos (nada é gravado, renomeado ou apagado neles).', 'NotAllowedError');
  const msData = s => { const n = typeof s === 'number' ? s : Date.parse(s || ''); return isFinite(n) ? n : 0; };
  const avisarUmaVez = (k, msg, ms) => { if (IG.avisos.has(k)) return; IG.avisos.add(k); toast(msg, { ms: ms || 6000 }); };

  /* Ícones dos locais (os mesmos do Integris Drive) */
  Object.assign(ICONS, {
    igHd: '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
    igPc: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    igGdrive: '<path d="M8.2 3h7.6l7 12h-7.6z" fill="#FFBA00" stroke="none"/><path d="M8.2 3 1.2 15l3.8 6.5 7-12z" fill="#00AC47" stroke="none"/><path d="M5 21.5h14l3.8-6.5H8.8z" fill="#2684FC" stroke="none"/>',
  });
  const icLocal = l => ico(l && l.tipo === 'gdrive' ? 'igGdrive' : l && l.tipo === 'hd' ? 'igHd' : 'igPc');

  /* ---------- Arquivo lido pela ponte ----------
     O Explorer pede File aos arquivos; aqui ele recebe um "arquivo" que lê do disco só o que for pedido.
     URL.createObjectURL dele dá o endereço do próprio arquivo (o vídeo toca direto do disco, com avanço). */
  const TIPOS = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
    avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', heic: 'image/heic', tif: 'image/tiff', tiff: 'image/tiff',
    mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', ogv: 'video/ogg',
    mp3: 'audio/mpeg', wav: 'audio/wav', pdf: 'application/pdf', psd: 'image/vnd.adobe.photoshop', txt: 'text/plain',
    md: 'text/markdown', csv: 'text/csv', zip: 'application/zip',
  };

  async function lerFaixa(url, ini, fim, total){
    if (fim <= ini) return new ArrayBuffer(0);
    const inteiro = ini === 0 && fim >= total;
    const r = await fetch(url, inteiro ? undefined : { headers: { Range: `bytes=${ini}-${fim - 1}` } });
    if (!r.ok) throw new Error(r.status === 404 ? 'arquivo não encontrado' : 'arquivo não abriu (' + r.status + ')');
    const buf = await r.arrayBuffer();
    // o Launcher responde 200 já com o pedaço pedido; só corta aqui se veio o arquivo inteiro
    if (inteiro || r.status === 206 || buf.byteLength === fim - ini) return buf;
    return buf.slice(ini, fim);
  }

  function arquivoFalso(base, ini = 0, fim = base.size){
    const total = base.size, parcial = ini > 0 || fim < total;
    const f = {
      name: base.name, size: Math.max(0, fim - ini), type: base.type || '', lastModified: base.lastModified,
      arrayBuffer: () => lerFaixa(base.url, ini, fim, total),
      async bytes(){ return new Uint8Array(await f.arrayBuffer()); },
      async text(){ return new TextDecoder().decode(await f.arrayBuffer()); },
      async blob(){ return new Blob([await f.arrayBuffer()], { type: f.type }); },
      slice(a, b, tipo){
        const n = fim - ini;
        const pos = (v, d) => v == null ? d : v < 0 ? Math.max(n + v, 0) : Math.min(v, n);
        const s = pos(a, 0), t = Math.max(pos(b, n), s);
        return arquivoFalso(Object.assign({}, base, { type: tipo || '' }), ini + s, ini + t);
      },
      stream(){
        let leitor = null;
        return new ReadableStream({
          async pull(ctl){
            if (!leitor){
              if (parcial){ ctl.enqueue(new Uint8Array(await f.arrayBuffer())); ctl.close(); return; }
              const r = await fetch(base.url);
              if (!r.ok || !r.body) throw new Error('arquivo não abriu (' + r.status + ')');
              leitor = r.body.getReader();
            }
            const { done, value } = await leitor.read();
            if (done) ctl.close(); else ctl.enqueue(value);
          },
          cancel(m){ if (leitor) leitor.cancel(m).catch(() => {}); },
        });
      },
    };
    def(f, FALSO, { url: base.url, parcial });
    return f;
  }

  // Endereço do próprio arquivo no lugar de uma cópia na memória (e o "devolver" desses endereços não faz nada)
  const criarUrl = URL.createObjectURL.bind(URL), revogarUrl = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = function(x){
    if (x && x[FALSO]){
      if (x[FALSO].parcial) throw new TypeError('pedaço de arquivo do Integris não tem endereço');
      return x[FALSO].url;
    }
    return criarUrl(x);
  };
  URL.revokeObjectURL = function(u){ if (typeof u === 'string' && u.startsWith('integris:')) return; return revogarUrl(u); };
  const criarBitmap = window.createImageBitmap.bind(window);
  window.createImageBitmap = async function(fonte, ...resto){
    if (fonte && fonte[FALSO]) fonte = await fonte.blob();
    return criarBitmap(fonte, ...resto);
  };

  /* ---------- Pastas de mentira sobre a árvore do perfil ----------
     O resto do Explorer lê como se fosse uma pasta do navegador (values, getDirectoryHandle, getFileHandle…). */
  class IGEntrada {
    constructor(r, no){ def(this, '_r', r); def(this, NO, no); this.name = no.nome; }
    async queryPermission(){ return 'granted'; }
    async requestPermission(){ return 'granted'; }
    async isSameEntry(o){ return !!(o && o[NO] && o[NO] === this[NO]); }
  }
  class IGArquivo extends IGEntrada {
    constructor(r, no){ super(r, no); this.kind = 'file'; }
    async getFile(){
      const no = this[NO], s = no.src[0];
      return arquivoFalso({ url: N.url(this._r.ig.id, s.rel, s.local.id), name: no.nome, size: s.tamanho || 0, lastModified: s.mod, type: TIPOS[extOf(no.nome)] || '' });
    }
    async createWritable(){ throw somenteLeitura(); }
    async createSyncAccessHandle(){ throw somenteLeitura(); }
    async move(){ throw somenteLeitura(); }
    async remove(){ throw somenteLeitura(); }
  }
  class IGPasta extends IGEntrada {
    constructor(r, no){ super(r, no); this.kind = 'directory'; }
    async _no(){ return this[NO]; }
    _filho(f){ return f.pasta ? new IGPasta(this._r, f) : new IGArquivo(this._r, f); }
    async *values(){ const no = await this._no(); for (const f of [...no.filhos.values()]) yield this._filho(f); }
    async *entries(){ for await (const h of this.values()) yield [h.name, h]; }
    async *keys(){ for await (const h of this.values()) yield h.name; }
    [Symbol.asyncIterator](){ return this.entries(); }
    async _pegar(nome, op, pasta){
      const f = (await this._no()).filhos.get(String(nome).toLowerCase());
      if (!f){
        if (op && op.create) throw somenteLeitura();
        throw new DOMException(`“${nome}” não está nesta pasta`, 'NotFoundError');
      }
      if (f.pasta !== pasta) throw new DOMException(`“${nome}” ${pasta ? 'não é uma pasta' : 'é uma pasta'}`, 'TypeMismatchError');
      return this._filho(f);
    }
    getDirectoryHandle(nome, op){ return this._pegar(nome, op, true); }
    getFileHandle(nome, op){ return this._pegar(nome, op, false); }
    async removeEntry(){ throw somenteLeitura(); }
    async resolve(){ return null; }
  }
  // A pasta do perfil: a árvore vem da ponte (todos os locais) e muda com o jeito de ver
  class IGRaiz extends IGPasta {
    constructor(r){ super(r, { nome: r.nome, pasta: true, filhos: new Map(), locais: new Set() }); }
    async _no(){ const no = await arvoreDaRaiz(this._r); def(this, NO, no); this.name = this._r.nome; return no; }
    async isSameEntry(o){ return o instanceof IGRaiz && o._r === this._r; }
  }

  /* ---------- Árvore do perfil ---------- */
  const novaPasta = nome => ({ nome, pasta: true, filhos: new Map(), locais: new Set() });

  // Nome do local como pasta (Por origem). O Explorer pula pastas que começam com . ou _ e as chamadas "Explorer".
  function nomeDoLocal(l, usados){
    let n = String((l && l.nome) || 'Local').replace(/[\\/:*?"<>|]+/g, '-').replace(/^[\s._~$]+/, '').trim() || 'Local';
    if (n === 'Explorer' || n === SYS_DIR_ANTIGA || n === LIXEIRA) n += ' (local)';
    let k = n, i = 2;
    while (usados.has(k.toLowerCase())) k = n + ' ' + i++;
    usados.add(k.toLowerCase());
    return k;
  }
  function nomesDosLocais(locais){
    if (locais._nomes) return locais._nomes;
    const usados = new Set(), m = new Map();
    for (const l of locais) m.set(l.id, nomeDoLocal(l, usados));
    def(locais, '_nomes', m);
    return m;
  }

  // lista = [{ local, arvore }] (uma árvore por local). Unificado: tudo junto, sem diferenciar maiúscula (o primeiro
  // nome visto fica); Por origem: uma pasta por local. Cada arquivo sabe de onde vem (src: o mais novo primeiro).
  function montar(lista, modo, locais){
    const raiz = novaPasta('');
    const origens = new Map();   // caminho no Explorer -> src
    const nomes = nomesDosLocais(locais);
    let truncado = false;
    for (const { local, arvore } of lista){
      if (!arvore) continue;
      if (arvore.truncado) truncado = true;
      let base = raiz, pre = '';
      if (modo === 'origem'){
        pre = nomes.get(local.id) || nomeDoLocal(local, new Set());
        base = novaPasta(pre);
        base.local = local;
        raiz.filhos.set(pre.toLowerCase(), base);
      }
      raiz.locais.add(local.id);
      base.locais.add(local.id);
      const andar = (no, dst, rel, cam) => {
        for (const f of no.filhos || []){
          if (!rel && f.nome === LIXEIRA) continue;   // a « Lixeira não entra
          const k = f.nome.toLowerCase();
          const r = rel ? rel + '/' + f.nome : f.nome;
          let o = dst.filhos.get(k);
          if (f.pasta){
            if (o && !o.pasta) continue;   // já há um arquivo com esse nome em outro local: fica o primeiro
            if (!o){ o = novaPasta(f.nome); dst.filhos.set(k, o); }
            o.locais.add(local.id);
            andar(f, o, r, cam ? cam + '/' + o.nome : o.nome);
          } else {
            if (o && o.pasta) continue;
            if (!o){ o = { nome: f.nome, pasta: false, src: [] }; dst.filhos.set(k, o); origens.set(cam ? cam + '/' + o.nome : o.nome, o.src); }
            o.src.push({ local, rel: r, tamanho: f.tamanho || 0, mod: msData(f.mod) });
          }
        }
      };
      andar(arvore, base, '', pre);
    }
    // o mesmo arquivo em mais de um local: vale o mais novo (é o que abre e o que ganha a ficha)
    for (const src of origens.values()) if (src.length > 1) src.sort((a, b) => b.mod - a.mod);
    return { raiz, origens, truncado };
  }

  function arvoresDoPerfil(p, forcar){
    const c = IG.arvores.get(p.id);
    if (c && !forcar && Date.now() - c.em < IG.TTL) return c.p;
    const prom = Promise.all((p.locais || []).map(async local => {
      try { return { local, arvore: await N.arvore(p.id, local.id, '') }; }
      catch (err){ console.warn('Integris: local não lido', local.nome, err); return { local, arvore: null, erro: (err && err.message) || String(err) }; }
    }));
    IG.arvores.set(p.id, { em: Date.now(), p: prom });
    return prom;
  }

  async function arvoreDaRaiz(r){
    const lista = await arvoresDoPerfil(r.ig);
    const c = r._cache;
    if (c && c.lista === lista && c.modo === r.modo) return c.raiz;
    const m = montar(lista, r.modo, r.ig.locais);
    def(r, '_cache', { lista, modo: r.modo, raiz: m.raiz, origens: m.origens });
    if (m.truncado) avisarUmaVez('grande:' + r.id, `“${r.nome}” é muito grande: o Explorer mostra os primeiros 30 mil itens de cada local.`, 8000);
    const fora = lista.filter(x => !x.arvore).map(x => x.local.nome);
    if (fora.length && lista.some(x => x.arvore)) avisarUmaVez('fora:' + r.id + ':' + fora.join('|'), `${fora.join(', ')} não ${fora.length === 1 ? 'está' : 'estão'} disponível agora: o resto do perfil aparece normalmente.`, 7000);
    setTimeout(() => { if (G.raiz === r) { barraDaVista(); selosNaTela(); } }, 0);
    return m.raiz;
  }

  // Locais em que a pasta existe (na árvore Unificada já montada)
  function locaisDoCaminho(r, caminho){
    const c = r._cache;
    if (!c) return [];
    let no = c.raiz;
    for (const p of caminho ? caminho.split('/') : []){ no = no.filhos.get(p.toLowerCase()); if (!no || !no.pasta) return []; }
    return [...no.locais];
  }
  // Por origem: o local da pasta aberta agora (o primeiro pedaço do caminho)
  function localDoCaminho(r){
    if (r.modo !== 'origem' || !G.current) return null;
    const topo = G.current.split('/')[0].toLowerCase();
    for (const [id, nome] of nomesDosLocais(r.ig.locais)) if (nome.toLowerCase() === topo) return id;
    return null;
  }
  function srcDe(e){
    const h = e.handle;
    if (h && h[NO] && h[NO].src) return h[NO].src;
    const c = G.raiz && G.raiz._cache;
    return (c && c.origens.get(e.path)) || null;
  }

  /* ---------- Os perfis como pastas do Início ----------
     Entram na frente das pastas, mas não são gravados no inicio.json (vêm da ponte toda vez que o app abre). */
  (() => {
    const fixar = v => {
      const a = IG.raizes.concat((Array.isArray(v) ? v : []).filter(r => r && !r.integris));
      def(a, 'toJSON', function(){ return this.filter(r => r && !r.integris); });
      return a;
    };
    let lista = fixar(INI.raizes);
    Object.defineProperty(INI, 'raizes', { get: () => lista, set: v => { lista = fixar(v); }, enumerable: true, configurable: true });
  })();

  async function carregarPerfis(){
    let lista = [];
    try { lista = await N.perfis(); } catch (err){ console.warn('Integris: perfis não lidos', err); }
    IG.perfis = Array.isArray(lista) ? lista.filter(p => p && p.id) : [];
    const velhas = new Map(IG.raizes.map(r => [r.id, r]));
    IG.raizes = IG.perfis.filter(p => p.temPasta && Array.isArray(p.locais) && p.locais.length).map(p => {
      const id = 'ig-' + String(p.id).replace(/[^\w-]/g, '_');
      let r = velhas.get(id);
      if (!r){ r = { id, nome: '', caminho: '', icone: 'pessoa' }; def(r, 'integris', true); }
      r.nome = p.nome || 'Perfil';
      def(r, 'ig', p);
      r.modo = p.locais.length > 1 ? pref.get('ig:modo:' + id, 'junto') : 'junto';
      if (!(INI.handles.get(id) instanceof IGRaiz)) INI.handles.set(id, new IGRaiz(r));
      LD.estado.set(id, 'ok');
      return r;
    });
    INI.raizes = INI.raizes;   // perfis na frente das outras pastas
  }

  const inicioLoadLD = inicioLoad;
  inicioLoad = async function(){
    await carregarPerfis();   // antes: o endereço (#perfil/pasta) e a última pasta usada já acham o perfil
    await inicioLoadLD();
  };

  // Cartão do perfil: os ícones dos locais embaixo do nome, sem o "tirar do Início"
  const tilePastaLD = tilePasta;
  tilePasta = function(r, temporaria){
    const it = tilePastaLD(r, temporaria);
    if (!ehIG(r)) return it;
    it.classList.add('ig-tile');
    it.title = `${r.nome} · perfil do Integris (${r.ig.locais.map(l => l.nome).join(', ')})`;
    const acts = it.querySelector('.ini-acts');
    if (acts) acts.remove();
    const locs = el('span', 'ig-locs');
    for (const l of r.ig.locais){ const s = el('span', 'ig-loc'); s.innerHTML = icLocal(l); s.title = l.nome; locs.appendChild(s); }
    const lb = it.querySelector('.flabel');
    if (lb) lb.appendChild(locs);
    return it;
  };

  function tileSemPasta(p){
    const it = el('div', 'fitem pj-item ig-tile ig-sem-pasta');
    it.title = `${p.nome}: este perfil ainda não tem pasta neste computador (ligue uma pasta pelo Integris Drive)`;
    it.appendChild(pjIcone([], null, 'pessoa'));
    const lb = el('div', 'flabel');
    lb.append(el('span', 'fname', p.nome || 'Perfil'), el('span', 'pj-pill', 'Sem pasta aqui'));
    it.appendChild(lb);
    return it;
  }

  // Início: os perfis numa parte só deles, em cima
  const renderInicioLD = renderInicio;
  renderInicio = function(){
    renderInicioLD();
    const home = $('#home');
    const tiles = $$('#home .ini-pasta').filter(t => (t.dataset.id || '').startsWith('ig-'));
    const sem = IG.perfis.filter(p => !p.temPasta);
    if (!tiles.length && !sem.length) return;
    const sec = el('div', 'ini-sec ig-sec');
    sec.appendChild(el('h2', null, 'Perfis do Integris'));
    const grid = el('div', 'ini-pastas ig-perfis');
    tiles.forEach(t => grid.appendChild(t));
    sem.forEach(p => grid.appendChild(tileSemPasta(p)));
    const antes = home.querySelector(':scope > .ini-sec');
    home.insertBefore(sec, antes);
    home.insertBefore(grid, antes);
  };

  /* ---------- Onde o Explorer guarda o que é dele ---------- */
  // A loja de cada perfil fica no armazenamento do app (uma para cada jeito de ver: os caminhos são outros)
  const lojaDeExplorer = lojaDe;
  lojaDe = function(ns, criar){
    ns = ns == null ? G.ns : ns;
    const r = raizDoNs(ns);
    if (!ehIG(r)) return lojaDeExplorer(ns, criar);
    if (SYS.lojas.has(ns)) return SYS.lojas.get(ns);
    const nome = r.id + (r.modo === 'origem' ? '~origem' : '');
    const p = (async () => {
      try { return await (await SYS.dir.getDirectoryHandle('lojas', { create: true })).getDirectoryHandle(nome, { create: true }); }
      catch (err){ console.warn('Integris: loja não abriu', err); return null; }
    })();
    SYS.lojas.set(ns, p);
    return p;
  };

  // Nada é gravado nas pastas do Integris; "arquivo" do Integris vira bytes antes de ser gravado em outro lugar
  const writeFileExplorer = writeFile;
  writeFile = async function(dir, name, data){
    if (dir instanceof IGEntrada) throw somenteLeitura();
    if (data && data[FALSO]) data = await data.blob();
    return writeFileExplorer(dir, name, data);
  };

  // Caminho mostrado: perfil, local e pasta (o endereço no computador fica protegido)
  const absPathExplorer = absPath;
  absPath = function(e){
    if (!igAberta() || nsOf(e) !== G.ns) return absPathExplorer(e);
    const partes = [G.rootName];
    if (G.raiz.modo === 'junto'){
      const s = srcDe(e);
      if (s && s[0]) partes.push(nomesDosLocais(G.raiz.ig.locais).get(s[0].local.id) || s[0].local.nome);
    }
    return partes.concat(e.path.split('/')).join('\\');
  };
  const descobrirCaminhoExplorer = descobrirCaminho;
  descobrirCaminho = async function(r, h){ return ehIG(r) ? '' : descobrirCaminhoExplorer(r, h); };
  const caminhoDaRaizExplorer = caminhoDaRaiz;
  caminhoDaRaiz = async function(){
    if (!igAberta()) return caminhoDaRaizExplorer();
    toast('No Integris, o endereço no computador fica protegido. O Explorer mostra perfil, local e pasta (em Informações).', { ms: 6000 });
    return null;
  };

  // Atualizar: lê a árvore do perfil de novo (sem esperar o minuto)
  const releituraExplorer = releituraDaPasta;
  releituraDaPasta = async function(completa){
    if (completa && igAberta()) IG.arvores.delete(G.raiz.ig.id);
    return releituraExplorer(completa);
  };

  /* ---------- Abrir, baixar e exportar arquivos do Integris ---------- */
  // PDF no leitor do navegador direto do disco (o .ai salvo compatível com PDF precisa do tipo certo: vai em bytes)
  const cachedUrlExplorer = cachedUrl;
  cachedUrl = function(key, make){
    if (igAberta() && typeof key === 'string' && key.endsWith('#pdf')){
      const e = G.byPath.get(key.slice(0, -4));
      if (e) return cachedUrlExplorer(key, async () => {
        const f = await (await garantirHandle(e)).getFile();
        return e.ext === 'pdf' ? f : new Blob([await f.arrayBuffer()], { type: 'application/pdf' });
      });
    }
    return cachedUrlExplorer(key, make);
  };

  // Baixar com prefixo (player): direto do disco, sem passar o vídeo inteiro pela memória
  const downloadWithPrefixExplorer = downloadWithPrefix;
  downloadWithPrefix = async function(prefix){
    if (!igAberta()) return downloadWithPrefixExplorer(prefix);
    const e = G.view[P.i];
    if (!e) return;
    pv().pause();
    try { downloadBlob(await (await garantirHandle(e)).getFile(), prefix + e.name); toast('Baixando ' + prefix + e.name); }
    catch (err){ toast('Não baixou: ' + (err.message || err), { err: true, ms: 6000 }); }
  };

  // Exportar originais: cada arquivo vira bytes na hora de ser copiado (um de cada vez; o ZIP fica na memória mesmo)
  const openExportExplorer = openExport;
  openExport = function(list){
    if (!igAberta()) return openExportExplorer(list);
    const reais = (list || []).filter(e => e && e.handle).map(e => {
      const h = e.handle;
      const getFile = async () => { const b = await (await h.getFile()).blob(); return new File([b], e.name, { type: b.type, lastModified: e.mtime || Date.now() }); };
      return Object.create(e, { handle: { value: { kind: 'file', name: h.name, getFile } } });
    });
    return openExportExplorer(reais);
  };

  /* ---------- Miniaturas no .player (o jeito do Player) ----------
     Formato: "PLAYER 1 <bytes do JSON>\n" + { v, id, ficha, midia: { thumb: [início, bytes], tira: [início, bytes, quadros] } }
     + "\n" + as imagens JPEG, uma atrás da outra. O Explorer marca a dele em ficha.explorer (tamanho e data do
     arquivo de quando foi feita); id, a tira e os outros campos da ficha ficam como estavam. */
  function lerBytesDaFicha(u8){
    if (!(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
    const cab = new TextDecoder('latin1').decode(u8.subarray(0, 64));
    const m = /^PLAYER (\d+) (\d+)\n/.exec(cab);
    if (!m) return null;
    const ini = m[0].length, n = Number(m[2]);
    if (ini + n > u8.length) return null;
    let json = null;
    try { json = JSON.parse(new TextDecoder().decode(u8.subarray(ini, ini + n))); } catch { return null; }
    if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
    return { u8, json, base: ini + n + 1 };
  }
  function parteDaFicha(lido, parte){
    const p = lido && lido.json.midia && lido.json.midia[parte];
    if (!Array.isArray(p)) return null;
    const [a, t] = p;
    if (!(t > 0) || !(a >= 0) || lido.base + a + t > lido.u8.length) return null;
    return new Blob([lido.u8.subarray(lido.base + a, lido.base + a + t)], { type: 'image/jpeg' });
  }
  async function montarFicha(json, partes){
    const midia = {}, bufs = [];
    let pos = 0;
    for (const k of ['thumb', 'tira']){
      const b = partes[k];
      if (!b || !b.size) continue;
      const buf = await b.arrayBuffer();
      midia[k] = k === 'tira' ? [pos, buf.byteLength, partes.tiraQ || 5] : [pos, buf.byteLength];
      bufs.push(buf);
      pos += buf.byteLength;
    }
    const bytes = new TextEncoder().encode(JSON.stringify(Object.assign({}, json, { midia })));
    return new Uint8Array(await new Blob([`PLAYER 1 ${bytes.length}\n`, bytes, '\n', ...bufs]).arrayBuffer());
  }
  async function paraJpeg(blob){
    const bmp = await createImageBitmap(blob);
    try {
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0);
      return await c.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
    } finally { bmp.close(); }
  }
  const fichaEDeOutro = (ficha, nome) => !!(ficha && ficha.nome) && String(ficha.nome).toLowerCase() !== String(nome).toLowerCase();

  // Miniatura que já está no .player ao lado do arquivo (feita pelo Explorer aqui ou em outro computador, ou a prévia
  // do vídeo feita pelo Player): entra na cópia rápida e não é gerada de novo
  function miniaturaDaFicha(e){
    if (e.size == null || cropOf(e) || e.ct || e.mudou) return Promise.resolve(null);
    const k = thumbKey(e);
    if (IG.fichas.has(k)) return IG.fichas.get(k);
    const p = (async () => {
      await esperarPlayer();
      const h = await garantirHandle(e).catch(() => null);
      const no = h && h[NO], s = no && no.src && no.src[0];
      if (!s) return null;
      let lido = null;
      try { const u8 = await N.lerFicha(h._r.ig.id, s.rel, s.local.id); lido = u8 && lerBytesDaFicha(u8); } catch { return null; }
      if (!lido) return null;
      const ficha = lido.json.ficha || {};
      if (fichaEDeOutro(ficha, e.name)) return null;
      const ex = ficha.explorer;
      const vale = ex ? ex.tam === e.size && Math.abs((ex.mod || 0) - (e.mtime || 0)) < 2000 : e.kind === 'video';
      const jpg = vale && parteDaFicha(lido, 'thumb');
      if (!jpg || thumbKey(e) !== k) return null;
      if (ex){ if (ex.w && ex.h){ e.w = ex.w; e.h = ex.h; } if (ex.dur) e.dur = ex.dur; if (ex.pages) e.pages = ex.pages; }
      await thumbWrite(e, jpg).catch(() => {});
      saveIndex();
      marcarSujo(tloc(e));
      return usarMiniatura(e, k, jpg);
    })().catch(() => null);
    IG.fichas.set(k, p);
    p.then(u => { if (!u) setTimeout(() => { if (IG.fichas.get(k) === p) IG.fichas.delete(k); }, 15000); });
    return p;
  }
  const recoverThumbExplorer = recoverThumb;
  recoverThumb = async function(e){
    const u = await recoverThumbExplorer(e);
    if (u || !daVez(e) || !canPreview(e)) return u;
    return miniaturaDaFicha(e);
  };

  // Gerar: a imagem vai em bytes para os trabalhadores (eles não leem pela ponte); vídeo e PSD/PDF na tela principal.
  // Depois, a miniatura vai para o .player do arquivo (em segundo plano, duas de cada vez).
  const gerarMiniaturaExplorer = gerarMiniatura;
  gerarMiniatura = async function(e){
    if (!daVez(e)) return gerarMiniaturaExplorer(e);
    let rec = null;
    if (e.kind === 'image' && e.ext !== 'svg' && trabIniciar()){
      try {
        const l = tloc(e);
        const fonte = await (await (await garantirHandle(e)).getFile()).blob();
        const r = await trabGerar({ fonte, crop: cropOf(e), dim: e.w && e.h ? [e.w, e.h] : null, pasta: await sysSub('thumb', l.dir, true, l.ns), nome: l.name + '.webp' });
        rec = { blob: r.blob, w: r.w, h: r.h, gravada: true };
      } catch (err){ if (!err.semTrabalhador) console.warn('Trabalhador não conseguiu; tentando na tela principal:', e.path, err.message); }
    }
    if (!rec){
      const vez = TH.tela.then(async () => { await esperarPlayer(); return makeThumb(e); });
      TH.tela = vez.catch(() => {});
      rec = await vez;
    }
    if (!cropOf(e)) filaFicha(e, rec);
    return rec;
  };

  function filaFicha(e, rec){
    if (!rec || !rec.blob || !e.handle || !e.handle[NO]) return;
    IG.fila.push({ e, rec, h: e.handle });
    bombearFichas();
  }
  function bombearFichas(){
    while (IG.rodando < 2 && IG.fila.length){
      const j = IG.fila.shift();
      IG.rodando++;
      gravarFicha(j).catch(err => console.warn('Integris: .player não gravado:', j.e.path, (err && err.message) || err))
        .finally(() => { IG.rodando--; bombearFichas(); });
    }
  }
  async function gravarFicha({ e, rec, h }){
    await esperarPlayer();
    const no = h[NO], s = no.src && no.src[0];
    if (!s) return;
    const p = h._r.ig;
    const u8 = await N.lerFicha(p.id, s.rel, s.local.id);
    const lido = u8 ? lerBytesDaFicha(u8) : null;
    if (u8 && !lido) return;                                    // há um .player que o Explorer não entende: não mexe
    const json = lido ? lido.json : { v: 1, id: null, ficha: {} };
    if (!json.ficha || typeof json.ficha !== 'object' || Array.isArray(json.ficha)) json.ficha = {};
    const ficha = json.ficha;
    if (fichaEDeOutro(ficha, no.nome)) return;                  // é de outro arquivo com o mesmo nome (ex.: a.jpg e a.mp4)
    const antiga = lido && parteDaFicha(lido, 'thumb');
    if (antiga && !ficha.explorer) return;                      // a prévia escolhida no Player fica
    if (antiga && ficha.explorer.tam === s.tamanho && ficha.explorer.mod === s.mod) return;   // já está em dia
    const thumb = await paraJpeg(rec.blob);
    if (!ficha.nome) ficha.nome = no.nome;
    ficha.explorer = Object.assign({ tam: s.tamanho, mod: s.mod, w: rec.w || null, h: rec.h || null }, rec.dur ? { dur: rec.dur } : {}, rec.pages ? { pages: rec.pages } : {}, { em: new Date().toISOString() });
    const tira = lido ? parteDaFicha(lido, 'tira') : null;
    const tiraQ = tira && Array.isArray(lido.json.midia.tira) ? lido.json.midia.tira[2] : 0;
    const { midia, ...resto } = json;
    if (resto.v == null) resto.v = 1;
    if (!('id' in resto)) resto.id = null;
    await N.gravarFicha(p.id, s.rel, await montarFicha(resto, { thumb, tira, tiraQ }), s.local.id);
  }

  /* ---------- Selo do local nos cartões (Unificado) ---------- */
  function seloOrigem(e){
    const src = srcDe(e);
    if (!src || !src.length) return null;
    const vistos = new Set(), ls = [];
    for (const s of src) if (!vistos.has(s.local.id)){ vistos.add(s.local.id); ls.push(s.local); }
    const b = el('span', 'ig-origem');
    b.innerHTML = ls.slice(0, 3).map(icLocal).join('') + (ls.length > 3 ? `<b>+${ls.length - 3}</b>` : '');
    b.title = (ls.length > 1 ? 'Nos locais: ' : 'Local: ') + ls.map(l => l.nome).join(', ');
    return b;
  }
  const comSelos = () => igAberta() && G.raiz.modo === 'junto' && G.raiz.ig.locais.length > 1;
  const makeCardExplorer = makeCard;
  makeCard = function(e, i){
    const card = makeCardExplorer(e, i);
    if (comSelos()){ const b = seloOrigem(e); if (b) card.appendChild(b); }
    return card;
  };
  const selosNaTela = debounce(() => {
    if (!comSelos()) return;
    for (const card of $$('#masonry .card')){
      if (card.querySelector('.ig-origem')) continue;
      const e = G.byPath.get(card.dataset.path);
      const b = e && seloOrigem(e);
      if (b) card.appendChild(b);
    }
  }, 150);

  /* ---------- Unificado | Por origem (o controle do Integris Drive) ---------- */
  function desenhoVista(tipo){
    return `<svg class="vt-ic ${tipo}" viewBox="0 0 30 20" aria-hidden="true"><rect class="c1" x="1" y="6" width="8" height="10" rx="2"/><rect class="c2" x="11" y="6" width="8" height="10" rx="2"/><rect class="c3" x="21" y="6" width="8" height="10" rx="2"/>` +
      (tipo === 'origem' ? '<circle class="p1" cx="5" cy="2.6" r="1.8"/><circle class="p2" cx="15" cy="2.6" r="1.8"/><circle class="p3" cx="25" cy="2.6" r="1.8"/>' : '') + '</svg>';
  }

  function criarBarra(r){
    const wrap = el('div', 'ig-vista vista-caixa');
    wrap.id = 'igVista';
    wrap.dataset.raiz = r.id;
    const tg = el('div', 'vista-toggle');
    tg.setAttribute('role', 'radiogroup');
    tg.setAttribute('aria-label', 'Como mostrar as pastas do perfil');
    tg.appendChild(el('span', 'vt-destaque'));
    for (const [valor, texto, tipo, dica] of [
      ['junto', 'Unificado', 'unificado', 'As pastas de todos os locais do perfil como uma só'],
      ['origem', 'Por origem', 'origem', 'Cada local (PC, HD, Google Drive) como uma pasta, com o que está nele'],
    ]){
      const b = el('button');
      b.type = 'button'; b.dataset.modo = valor; b.title = dica;
      b.setAttribute('role', 'radio');
      b.innerHTML = desenhoVista(tipo) + `<span>${texto}</span>`;
      b.onclick = () => {
        if (G.raiz.modo !== valor) trocarModo(valor, null);
        else if (valor === 'origem' && G.current) goFolder('');   // já em Por origem: volta para todos os locais
      };
      tg.appendChild(b);
    }
    const chips = el('div', 'chips-locais');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Locais deste perfil');
    const locais = r.ig.locais;
    locais.forEach((l, i) => {
      const c = el('button', 'loc');
      c.type = 'button'; c.dataset.v = l.id; c.style.zIndex = String(locais.length - i);
      c.innerHTML = icLocal(l) + '<span class="rot"></span>';
      c.querySelector('.rot').textContent = l.curto || l.nome;
      c.onclick = () => clicarLocal(l);
      chips.appendChild(c);
    });
    chips.appendChild(el('span', 'chips-legenda', locais.length + ' locais'));
    wrap.append(tg, el('span', 'vista-divisor'), chips);
    return wrap;
  }

  function marcarBarra(bar, modo, sel){
    bar.dataset.modo = modo;
    bar.querySelector('.vista-toggle').dataset.modo = modo;
    bar.querySelectorAll('.vista-toggle button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.modo === modo)));
    bar.querySelectorAll('.chips-locais .loc').forEach(c => c.classList.toggle('sel', !!sel && c.dataset.v === sel));
    bar.classList.toggle('com-sel', !!sel);
  }

  function barraDaVista(){
    const r = G.raiz;
    const lk = $('#btnLinkPasta');
    if (lk) lk.hidden = igAberta();   // o endereço no computador fica protegido
    let bar = $('#igVista');
    if (G.home || !igAberta() || r.ig.locais.length < 2){ if (bar) bar.hidden = true; return; }
    if (!bar || bar.dataset.raiz !== r.id){
      if (bar) bar.remove();
      bar = criarBarra(r);
      $('#galeria').prepend(bar);
    }
    bar.hidden = false;
    const lista = r._cache && r._cache.lista;
    const nomes = nomesDosLocais(r.ig.locais);
    for (const c of bar.querySelectorAll('.chips-locais .loc')){
      const l = r.ig.locais.find(x => x.id === c.dataset.v);
      const x = lista && lista.find(y => y.local.id === c.dataset.v);
      const off = !!(x && !x.arvore);
      c.classList.toggle('off', off);
      const sel = r.modo === 'origem' && localDoCaminho(r) === c.dataset.v;
      c.title = `${l.nome}${off ? ' · indisponível agora' : ''} · ${r.modo === 'origem' ? (sel ? 'clique para ver todos os locais' : 'abrir “' + nomes.get(l.id) + '”') : 'ver Por origem, neste local'}`;
    }
    marcarBarra(bar, r.modo, localDoCaminho(r));
  }

  function clicarLocal(l){
    const r = G.raiz;
    if (!ehIG(r)) return;
    if (r.modo !== 'origem'){ trocarModo('origem', l); return; }
    const nome = nomesDosLocais(r.ig.locais).get(l.id);
    if (localDoCaminho(r) === l.id) goFolder('');
    else if (G.folders.has(nome)) goFolder(nome);
    else toast(`${l.nome} não está disponível agora.`, { ms: 4000 });
  }

  // Anima o controle e os selos (como no Drive) e reabre o perfil do outro jeito, na pasta equivalente
  async function trocarModo(modo, local){
    const r = G.raiz;
    if (!ehIG(r) || IG.trocando || r.modo === modo) return;
    IG.trocando = true;
    try {
      const bar = $('#igVista');
      if (bar) marcarBarra(bar, modo, local ? local.id : null);
      const atual = G.current, nomes = nomesDosLocais(r.ig.locais);
      let destino = '';
      if (modo === 'junto') destino = atual.split('/').slice(1).join('/');   // sai o local do começo
      else {
        const ls = locaisDoCaminho(r, atual);
        const alvo = local ? local.id : ls.length === 1 ? ls[0] : null;
        if (alvo) destino = nomes.get(alvo) + (atual && ls.includes(alvo) ? '/' + atual : '');
      }
      await wait(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 460);
      if (G.raiz !== r) return;
      r.modo = modo;
      pref.set('ig:modo:' + r.id, modo);
      pref.set('cur:' + r.nome, destino);
      const sc = $('#scroller');
      sc.style.transformOrigin = '50% 0';
      sc.classList.remove('abrindo', 'voltando'); void sc.offsetWidth; sc.classList.add(modo === 'origem' ? 'abrindo' : 'voltando');
      setTimeout(() => sc.classList.remove('abrindo', 'voltando'), 500);
      await trocarRaiz(r, INI.handles.get(r.id));
      if (G.raiz === r && destino && G.current !== destino && G.folders.has(destino)) goFolder(destino);
    } finally { IG.trocando = false; }
  }

  /* ---------- Abertura (Launcher) ---------- */
  // O que é do Explorer fica em explorer/ no armazenamento do app (na primeira vez, traz o que já estava solto lá)
  async function casaDoExplorer(){
    const raiz = await navigator.storage.getDirectory();
    try { return await raiz.getDirectoryHandle('explorer'); }
    catch {}
    const casa = await raiz.getDirectoryHandle('explorer', { create: true });
    for (const n of ['inicio.json', 'aparencia.json', 'preferencias.json', 'dados.json', 'links-lifedev.json']){
      try { await writeFileExplorer(casa, n, await (await raiz.getFileHandle(n)).getFile()); } catch {}
    }
    return casa;
  }

  // Funções do app.js (carrega depois deste arquivo e refaz as dele): entram no lugar aqui, quando o app abre
  function depoisDoApp(){
    if (depoisDoApp.feito) return;
    depoisDoApp.feito = true;
    const refreshExplorer = refresh;
    refresh = function(opts){ refreshExplorer(opts); barraDaVista(); };
  }

  bootWeb = async function(){
    depoisDoApp();
    const msg = t => { $('#startMsg').innerHTML = t; };
    if (!location.hash.slice(1)) ldEnderecoInicio();
    if (!(navigator.storage && navigator.storage.getDirectory)){ msg('<b>Não consegui abrir o armazenamento do app.</b> Atualize o Integris Launcher.'); return; }
    const sessao = await ldSessao().catch(() => null);
    if (window.supabase && !sessao){ location.href = '../login.html'; return; }
    let casa;
    try { casa = await casaDoExplorer(); }
    catch (err){ msg('Não consegui abrir o armazenamento do app: ' + err.message); return; }
    if (navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (!(await readJson(casa, 'aparencia.json'))) await writeFile(casa, 'aparencia.json', JSON.stringify(AP_LIFEDEV, null, 2)).catch(console.warn);
    if (location.hash === '#inicio') G.home = true;
    openRoot(casa);
  };
})();
