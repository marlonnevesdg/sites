/* Motor simulado do agente: estado, fila de indexação, pedidos do Integris,
   cache, alertas e pânico. Tudo em memória; as regras vêm de regras.js. */
(function () {
  const R = window.Regras, D = window.Dados;
  const ouvintes = [];
  let uid = 0;
  const novoId = (p) => (p || 'x') + (++uid);
  const agora = () => new Date();

  const S = {
    conexao: 'online',          // online | pausado | panico
    transporte: 'polling',      // a decidir: polling | realtime | websocket
    lan: false,                 // o aparelho do Explorer está na mesma rede do Mac
    manterAcordado: true,
    iniciarComMac: true,
    cacheDias: 7,
    limiteDownload: 20,
    tema: 'sistema',
    acesso: D.real ? 'este' : 'hackintosh',       // de onde se está vendo (simulador): id de uma máquina com o app, ou 'navegador'
    usuarios: D.usuarios,
    fontes: D.fontesDeArquivos,
    vinculos: D.vinculos.map(v => Object.assign({ estado: 'pronto' }, v)),
    aparelhos: D.aparelhos.slice(),
    fila: [],
    pedidos: [],
    cache: [],
    drive: [],                  // arquivos e projetos enviados ao Google Drive, ligados ao original
    alertas: [],
    atividade: [],
    recusadosSemRegistro: 0,
    enviadoHoje: 0,
    inicio: agora()
  };

  function on(fn) { ouvintes.push(fn); }
  function emit(tipo, dado) { ouvintes.forEach(fn => { try { fn(tipo, dado); } catch (e) { console.error(e); } }); }

  /* ---------- árvore ---------- */
  const fonte = (id) => S.fontes.find(f => f.id === id);
  /* Vínculo: pasta escolhida. perfil '*' = pasta do usuário: cada subpasta com o nome de um dos perfis
     escolhidos (v.perfis) vira aquele perfil (vínculo virtual "v1:pessoal"). O resto não é lido. */
  const virtuais = new Map();
  const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function subpastaDoPerfil(v, perfilId) {
    const raiz = no(fonte(v.fonte).raiz, v.caminho);
    const u = S.usuarios.find(x => x.id === v.usuario);
    const p = u && u.perfis.find(x => x.id === perfilId);
    if (!raiz || !p) return null;
    // pasta antiga ("Pessoal") ou nova, com local e sigla ("Pessoal HD1TB", "CNR HD1TB"); com as duas, vale a nova
    let f = null;
    for (const x of raiz.filhos || []) {
      if (!x.pasta || R.ehArquivado(x.nome) || R.ehOculto(x.nome)) continue;
      const l = R.ehPastaDoPerfil(x.nome, p);
      if (l !== null && (!f || (l && !f.l))) f = { nome: x.nome, l };
    }
    return f ? f.nome : null;
  }
  function virtualDe(v, perfilId, mesmoDesligado) {
    if (v.desligado && !mesmoDesligado) return null;
    if (v.perfil !== '*' || !(v.perfis || []).includes(perfilId)) return null;
    const sub = subpastaDoPerfil(v, perfilId);
    if (!sub) return null;
    const k = v.id + ':' + perfilId;
    let vv = virtuais.get(k);
    if (!vv) { vv = { id: k, pai: v.id, perfil: perfilId }; virtuais.set(k, vv); }
    Object.assign(vv, { fonte: v.fonte, usuario: v.usuario, estado: v.estado, caminho: (v.caminho ? v.caminho + '/' : '') + sub });
    return vv;
  }
  function vinculo(id) {
    const real = S.vinculos.find(v => v.id === id);
    if (real) return real;
    const [pai, perfil] = String(id).split(':');
    const v = S.vinculos.find(x => x.id === pai);
    return v && perfil ? virtualDe(v, perfil) || undefined : undefined;
  }
  /* Quais perfis uma pasta escolhida alimenta, e quais subpastas ficam de fora por não terem perfil. */
  function perfisDaPasta(v) {
    if (v.perfil !== '*') return { perfis: [v.perfil], fora: [], semPerfil: [], soltos: [] };
    const raiz = no(fonte(v.fonte).raiz, v.caminho);
    const u = S.usuarios.find(x => x.id === v.usuario);
    const idDe = (nome) => u.perfis.find(p => p.nome === nome).id;
    const r = R.separarPorPerfil(raiz && raiz.filhos, u.perfis, (v.perfis || []).map(id => nomePerfil(v.usuario, id)));
    return {
      perfis: r.perfis.map(x => idDe(x.perfil)),
      fora: r.fora.map(x => idDe(x.perfil)),
      semPerfil: r.soltos.filter(x => x.pasta).map(x => x.nome),
      soltos: r.soltos.filter(x => !x.pasta).map(x => x.nome)
    };
  }
  function no(raiz, caminho) {
    let atual = raiz;
    for (const p of (caminho || '').split('/').filter(Boolean)) {
      atual = (atual.filhos || []).find(f => f.nome === p);
      if (!atual) return null;
    }
    return atual;
  }
  const noDoVinculo = (v, rel) => no(no(fonte(v.fonte).raiz, v.caminho), rel || '');
  function raizAbsoluta(v) {
    const f = fonte(v.fonte);
    if (f.base) return (f.base + '/' + v.caminho).replace(/\/\/+/g, '/');
    if (f.windows) return f.montagem + '\\' + v.caminho.split('/').filter(Boolean).join('\\');
    const base = f.tipo === 'interno' ? '' : f.montagem;
    return (base + '/' + v.caminho).replace(/\/+$/, '').replace(/\/\/+/g, '/') || '/';
  }
  function nomeUsuario(uId) { const u = S.usuarios.find(u => u.id === uId); return u ? u.nome : uId; }
  function nomePerfil(uId, pId) {
    const u = S.usuarios.find(u => u.id === uId);
    const p = u && u.perfis.find(p => p.id === pId);
    return p ? p.nome : pId;
  }
  function nomeVinculo(v) { return v.caminho ? v.caminho.split('/').pop() : fonte(v.fonte).nome; }

  /* Classifica um nó: oculto, ignorado, projeto, dev, fontes, pasta, arquivo. */
  function classe(n) {
    if (n.sistema) return 'sistema';
    if (R.ehArquivado(n.nome)) return 'arquivado';
    if (R.ehOculto(n.nome, n.flags)) return 'oculto';
    if (n.pasta && R.ehIgnorado(n.nome)) return 'ignorado';
    if (n.pasta && n.biblioteca) return 'fontes';
    if (n.pasta && R.lerPacoteDev(n.filhos)) return 'dev';
    if (n.pasta && R.lerProjeto(n.nome)) return 'projeto';
    return n.pasta ? 'pasta' : 'arquivo';
  }

  /* O que o agente manda ao servidor para uma pasta escolhida. */
  function resumo(v) {
    if (v.perfil === '*') {
      const total = { itens: 0, pastas: 0, previas: 0, bytesPrevias: 0, ocultos: 0, arquivados: 0, ignorados: 0, devs: 0, projetos: 0, fontes: 0, nuvem: 0, bytes: 0 };
      perfisDaPasta(v).perfis.forEach(p => { const vv = virtualDe(v, p, true); if (!vv) return; const r = resumo(vv); for (const k in total) total[k] += r[k] || 0; });
      const raiz = noDoVinculo(v);
      (raiz.filhos || []).forEach(f => { if (R.ehArquivado(f.nome)) total.arquivados++; else if (R.ehOculto(f.nome)) total.ocultos++; });
      return total;
    }
    const r = { itens: 0, pastas: 0, previas: 0, bytesPrevias: 0, ocultos: 0, arquivados: 0, ignorados: 0, devs: 0, projetos: 0, fontes: 0, nuvem: 0, bytes: 0 };
    const raiz = noDoVinculo(v);
    if (!raiz) return r;
    const pelaApi = fonte(v.fonte).tipo === 'gapi';
    r.previasGoogle = 0;
    (function andar(n) {
      for (const f of n.filhos || []) {
        const c = classe(f);
        if (c === 'arquivado') { r.arquivados++; continue; }
        if (c === 'sistema') continue;
        if (c === 'oculto') { r.ocultos++; continue; }
        if (c === 'ignorado') { r.ignorados++; continue; }
        r.itens++;
        if (c === 'dev') { r.devs++; continue; }
        if (c === 'fontes') { r.fontes += f.familias || 0; continue; }
        if (c === 'projeto') r.projetos++;
        if (f.pasta) { r.pastas++; andar(f); continue; }
        r.bytes += f.tamanho || 0;
        if (f.nuvem) {
          r.nuvem++;
          if (pelaApi && f.previaGoogle) { r.previas++; r.previasGoogle++; r.bytesPrevias += 8e3; }
          continue;
        }
        const tp = R.previaPara(f.nome);
        if (tp !== 'nenhuma' && tp !== 'icone') { r.previas++; r.bytesPrevias += tp === 'webp-animado' ? 30e3 : tp === 'carrossel' ? 60e3 : 8e3; }
      }
    })(raiz);
    return r;
  }

  /* ---------- visão do Integris: pastas do mesmo perfil juntas ---------- */
  function vinculosDoPerfil(u, p) {
    const out = [];
    for (const v of S.vinculos) {
      if (v.usuario !== u || v.desligado) continue;
      if (v.perfil === p) out.push(v);
      else if (v.perfil === '*') { const vv = virtualDe(v, p); if (vv) out.push(vv); }
    }
    return out;
  }

  /* Junta, pelo caminho relativo, todas as pastas escolhidas de um perfil.
     Pastas com o mesmo nome viram uma só; arquivos mostram de onde vêm. */
  function listarJunto(u, p, rel) {
    const pastas = new Map(), arquivos = [];
    for (const v of vinculosDoPerfil(u, p)) {
      const n = noDoVinculo(v, rel);
      if (!n || !n.pasta) continue;
      for (const f of n.filhos || []) {
        const c = classe(f);
        if (c === 'arquivado' || c === 'sistema') continue;
        if (c === 'oculto') continue; // ocultos nunca aparecem
        if (c === 'ignorado') continue;
        const entrada = { no: f, vinculo: v, classe: c, caminho: (rel ? rel + '/' : '') + f.nome };
        if (f.pasta && c === 'pasta') {
          const k = f.nome.toLowerCase();
          if (!pastas.has(k)) pastas.set(k, { nome: f.nome, pasta: true, classe: 'pasta', origens: [], caminho: entrada.caminho });
          pastas.get(k).origens.push(entrada);
        } else arquivos.push(entrada);
      }
    }
    const hashes = new Map();
    arquivos.forEach(a => { if (!a.no.pasta) hashes.set(a.no.hash, (hashes.get(a.no.hash) || 0) + 1); });
    arquivos.forEach(a => { a.duplicado = !a.no.pasta && hashes.get(a.no.hash) > 1; });
    const ordem = ordemEstrutura;
    return [...[...pastas.values()].sort(ordem), ...arquivos.map(a => Object.assign(a, { nome: a.no.nome })).sort((a, b) => {
      const pa = a.no.pasta ? 0 : 1, pb = b.no.pasta ? 0 : 1;
      return pa - pb || ordem(a, b);
    })];
  }

  /* Pastas da estrutura padrão primeiro, na ordem do Integris; o resto em ordem alfabética. */
  function ordemEstrutura(a, b) {
    const peso = (n) => n === R.TRIAGEM ? -1 : n === R.LIXEIRA ? 1 : 0; // » Triagem sempre em primeiro, « Lixeira em último
    if (peso(a.nome) || peso(b.nome)) return peso(a.nome) - peso(b.nome);
    const ia = D.ESTRUTURA.indexOf(a.nome), ib = D.ESTRUTURA.indexOf(b.nome);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    return a.nome.localeCompare(b.nome, 'pt');
  }

  /* Visão por local: uma pasta escolhida de cada vez. */
  function listarLocal(v, rel) {
    const n = noDoVinculo(v, rel);
    if (!n) return [];
    return (n.filhos || []).map(f => ({ no: f, nome: f.nome, vinculo: v, classe: classe(f), caminho: (rel ? rel + '/' : '') + f.nome, pasta: f.pasta, origens: f.pasta ? [{ vinculo: v, no: f }] : null }))
      .filter(e => e.classe !== 'ignorado' && e.classe !== 'arquivado' && e.classe !== 'sistema' && e.classe !== 'oculto')
      .sort((a, b) => (a.pasta ? 0 : 1) - (b.pasta ? 0 : 1) || ordemEstrutura(a, b));
  }

  /* ---------- registro ---------- */
  function registrar(icone, texto, nivel) {
    S.atividade.unshift({ id: novoId('at'), hora: agora(), icone, texto, nivel: nivel || 'info' });
    S.atividade.length = Math.min(S.atividade.length, 60);
  }
  function alertar(nivel, texto) {
    S.alertas.unshift({ id: novoId('al'), hora: agora(), nivel, texto });
    S.alertas.length = Math.min(S.alertas.length, 30);
  }

  /* ---------- fila ---------- */
  function enfileirar(t) {
    S.fila.push(Object.assign({ id: novoId('f'), feito: 0, estado: 'espera', prioridade: 'baixa', criado: agora() }, t));
  }
  function proximaTarefa() {
    const vivas = S.fila.filter(t => t.estado !== 'pronto');
    return vivas.find(t => t.prioridade === 'alta') || vivas[0];
  }
  function tick() {
    if (S.conexao !== 'online') return;
    const t = proximaTarefa();
    if (!t) return;
    const vT = t.vinculo && (S.vinculos.find(x => x.id === String(t.vinculo).split(':')[0]));
    if (vT && vT.desligado) { const outra = S.fila.find(x => x.estado !== 'pronto' && x !== t && !(S.vinculos.find(y => y.id === String(x.vinculo).split(':')[0]) || {}).desligado); if (!outra) return; t.prioridade = 'baixa'; S.fila.push(S.fila.splice(S.fila.indexOf(t), 1)[0]); return; }
    const fonteT = t.vinculo && fonte(vinculo(t.vinculo)?.fonte || '');
    if (fonteT && !fonteT.conectado) { t.estado = 'espera'; return; }
    t.estado = 'rodando';
    const passo = Math.max(1, Math.round(t.total * (t.prioridade === 'alta' ? 0.22 : 0.12)));
    t.feito = Math.min(t.total, t.feito + passo);
    if (t.feito >= t.total) {
      t.estado = 'pronto';
      t.fim = agora();
      if (t.aoTerminar) t.aoTerminar(t);
      registrar('check', t.titulo + ' · ' + t.detalhe);
      const prontas = S.fila.filter(x => x.estado === 'pronto');
      if (prontas.length > 8) S.fila.splice(S.fila.indexOf(prontas[0]), 1);
      emit('estrutura');
    } else emit('progresso', t);
  }

  function indexarVinculo(v, prioridade) {
    const r = resumo(v);
    const nome = nomeVinculo(v);
    v.estado = 'indexando';
    enfileirar({ vinculo: v.id, titulo: 'Primeiro nível', detalhe: nome, total: Math.max(3, (noDoVinculo(v)?.filhos || []).length), prioridade: prioridade || 'alta' });
    enfileirar({ vinculo: v.id, titulo: 'Metadados e hash', detalhe: nome, total: Math.max(4, r.itens), prioridade: prioridade || 'baixa' });
    enfileirar({ vinculo: v.id, titulo: 'Prévias', detalhe: nome, total: Math.max(2, r.previas), prioridade: prioridade || 'baixa',
      aoTerminar: () => { v.estado = 'pronto'; S.enviadoHoje += r.bytesPrevias; } });
  }

  /* ---------- pedidos do Integris ---------- */
  const MOTIVOS = {
    'arquivado': 'Bloqueado: #Arquivados', 'sem-perfil': 'Fora dos perfis escolhidos: não é lido', 'maquina-desligada': 'Máquina desligada: o original não está disponível agora', 'local-desligado': 'Local desconectado do Integris', 'oculto': 'Oculto: não sai do Mac', 'senha': 'Oculto: senha errada', 'fora-da-pasta': 'Fora da pasta escolhida',
    'link-para-fora': 'Link aponta para fora', 'ignorado': 'Pasta ignorada', 'mover-proibido': 'Mover não é permitido',
    'limite': 'Passou do limite por vez', 'drive-offline': 'HD desconectado', 'panico': 'Agente desligado (pânico)',
    'caminho-invalido': 'Caminho inválido', 'pausado': 'Agente pausado', 'nao-existe': 'Arquivo não existe'
  };
  const ENTREGAS = { cache: 'Cópia temporária', streaming: 'Streaming HLS', direto: 'Direto do Mac', lixeira: 'Lixeira', 'nova-versao': 'Nova versão', nuvem: 'Google Drive (Mac) → cópia', api: 'Google Drive (API) → cópia', download: 'Download', google: 'Google Drive' };

  function tempoDeEnvio(bytes, via) {
    if (via === 'direto') return bytes * 8 / (600 * 1e6);
    if (via === 'nuvem' || via === 'api') return bytes * 8 / (300 * 1e6) + bytes * 8 / (D.maquina.upload * 1e6);
    if (via === 'streaming') return 2.5;
    return bytes * 8 / (D.maquina.upload * 1e6);
  }

  /* p: { vinculo, caminho (relativo à pasta escolhida), acao, origem, aparelho, quantidade } */
  function pedir(p) {
    const v = vinculo(p.vinculo);
    const f = fonte(v.fonte);
    const pedidoTxt = p.caminho;
    let res;
    const forados = v.perfil === '*' && !perfisDaPasta(v).perfis.some(pid => subpastaDoPerfil(v, pid) === p.caminho.split('/').filter(Boolean)[0]);
    const raizV = v.pai ? S.vinculos.find(x => x.id === v.pai) : v;
    const local = f.maquina === S.acesso; // arquivo da própria máquina em que o app está
    if (!local && !maquina(f.maquina).online) res = { ok: false, motivo: 'maquina-desligada' };
    else if (S.conexao === 'pausado' && !local) res = { ok: false, motivo: 'pausado' };
    else if (raizV && raizV.desligado) res = { ok: false, motivo: 'local-desligado' };
    else if (forados && !p.caminho.split('/').some(x => x === '..' || R.ehOculto(x) || R.ehArquivado(x))) res = { ok: false, motivo: 'sem-perfil' };
    else res = R.avaliarPedido({ caminho: p.caminho, origem: p.origem || 'internet', acao: p.acao || 'abrir', quantidade: p.quantidade },
      { panico: S.conexao === 'panico' && !local, driveConectado: f.conectado, raiz: raizAbsoluta(v), links: p.links, limiteDownload: S.limiteDownload });
    const alvo = res.ok ? noDoVinculo(v, p.caminho) : null;
    if (res.ok && !alvo && p.acao !== 'baixar') res = { ok: false, motivo: 'nao-existe' };
    if (res.ok && alvo && alvo.nuvem && res.entrega === 'cache') res.entrega = 'nuvem';
    if (res.ok && alvo && f.tipo === 'gapi' && ['cache', 'nuvem', 'direto', 'download'].includes(res.entrega)) { res.entrega = 'api'; res.baixar = p.acao === 'baixar'; }
    if (res.ok && p.acao === 'baixar' && ['cache', 'direto'].includes(res.entrega)) res.entrega = res.entrega === 'direto' ? 'direto' : 'download';
    if (res.ok && p.acao === 'google') res.entrega = 'google';

    const oculto = p.caminho.split('/').some(x => R.ehOculto(x) || R.ehArquivado(x));
    const item = {
      id: novoId('pd'), hora: agora(), aparelho: p.aparelho || (p.origem === 'lan' ? 'Hackintosh · Integris Drive' : 'Thinkpad · Chrome'),
      acao: p.acao || 'abrir', arquivo: pedidoTxt.split('/').pop() || nomeVinculo(v), caminho: pedidoTxt, vinculo: v.id,
      ok: res.ok, via: res.ok ? ENTREGAS[res.entrega] : null, entrega: res.entrega, motivo: res.ok ? null : MOTIVOS[res.motivo] || res.motivo,
      bytes: alvo ? alvo.tamanho : 0, no: alvo, editar: !!p.editar, comFontes: !!p.comFontes
    };
    if (res.ok && alvo) item.segundos = tempoDeEnvio(alvo.tamanho || 0, res.entrega);

    if (oculto) {
      S.recusadosSemRegistro += res.ok ? 0 : 1;
      if (!res.ok) alertar('alto', 'Pedido de arquivo oculto recusado');
    } else {
      S.pedidos.unshift(item);
      S.pedidos.length = Math.min(S.pedidos.length, 80);
      if (!res.ok && ['fora-da-pasta', 'link-para-fora'].includes(res.motivo)) alertar('alto', 'Tentativa de sair da pasta escolhida');
      if (res.ok && (alvo?.tamanho || 0) > 1e9) alertar('medio', 'Download grande: ' + item.arquivo);
    }

    if (res.ok && alvo) aplicar(item, v, alvo);
    registrar(res.ok ? 'download' : 'x', (res.ok ? item.via : item.motivo) + ' · ' + (oculto ? '•••••' : item.arquivo), res.ok ? 'info' : 'erro');
    emit('estrutura');
    emit('pedido', item);
    return item;
  }

  function aplicar(item, v, alvo) {
    if (item.acao === 'baixar' || item.acao === 'google') {
      if (item.editar) { alvo.emEdicao = { onde: item.acao === 'google' ? 'Google Drive' : 'Download', desde: agora() }; }
      if (item.acao === 'google') { item.segundos = tempoDeEnvio(alvo.tamanho || 0, 'cache'); return; }
    }
    if (item.entrega === 'cache' || item.entrega === 'nuvem' || item.entrega === 'api') {
      const ja = S.cache.find(c => c.no === alvo);
      if (ja) { ja.uso = agora(); item.doCache = true; item.segundos = 0.2; }
      else S.cache.unshift({ id: novoId('c'), no: alvo, nome: alvo.nome, vinculo: v.id, caminho: item.caminho, bytes: alvo.tamanho, uso: agora() });
      if (alvo.nuvem && item.entrega === 'nuvem') { alvo.nuvem = false; }
      S.enviadoHoje += item.doCache ? 0 : alvo.tamanho;
    }
    if (item.entrega === 'streaming') S.enviadoHoje += 40e6;
    if (item.entrega === 'lixeira') {
      // vai para a « Lixeira do perfil, levando o caminho de onde saiu (as pastas do caminho são criadas lá dentro)
      const raizPerfil = v.perfil === '*' ? item.caminho.split('/')[0] : '';
      const pai = noDoVinculo(v, item.caminho.split('/').slice(0, -1).join('/'));
      const destino = R.caminhoLixeira(item.caminho, raizPerfil);
      let lix = noDoVinculo(v, raizPerfil);
      for (const nome of destino.slice(raizPerfil ? raizPerfil.length + 1 : 0).split('/').slice(0, -1)) {
        let f = lix.filhos.find(x => x.nome === nome && x.pasta);
        if (!f) { f = D.P(nome, [], nome === R.LIXEIRA ? { lixeira: true } : {}); lix.filhos.push(f); }
        lix = f;
      }
      pai.filhos.splice(pai.filhos.indexOf(alvo), 1);
      lix.filhos.push(alvo);
      item.destino = destino;
    }
    if (item.entrega === 'nova-versao') {
      const pai = noDoVinculo(v, item.caminho.split('/').slice(0, -1).join('/'));
      const anterior = Object.assign({}, alvo, { id: novoId('a'), nome: R.nomeVersaoAnterior(alvo.nome, agora()) });
      pai.filhos.splice(pai.filhos.indexOf(alvo) + 1, 0, anterior);
      alvo.mod = agora().toISOString();
      alvo.hash = D.hash(alvo.nome + Date.now());
      item.anterior = anterior.nome;
      delete anterior.emEdicao; delete alvo.emEdicao;
      enfileirar({ vinculo: v.id, titulo: 'Prévia nova', detalhe: alvo.nome, total: 3, prioridade: 'alta' });
    }
  }

  /* ---------- Google Drive ligado ao original ---------- */
  /* Tamanho do que conta para o Integris (ocultos, #Arquivados, ignorados e a pasta do sistema ficam fora). */
  function tamanhoDe(n) { return n.tamanhoTotal || (n.pasta ? (n.filhos || []).filter(f => !['oculto', 'arquivado', 'ignorado', 'sistema'].includes(classe(f))).reduce((s, f) => s + tamanhoDe(f), 0) : (n.tamanho || 0)); }
  /* Quanto uma pasta escolhida ocupa no disco (só os perfis escolhidos contam). */
  function ocupaIntegris(v) {
    if (v.perfil === '*') return perfisDaPasta(v).perfis.reduce((s, p) => { const vv = virtualDe(v, p, true); return s + (vv ? tamanhoDe(noDoVinculo(vv)) : 0); }, 0);
    const n = noDoVinculo(v);
    return n ? tamanhoDe(n) : 0;
  }
  const QUEM = ['Ana (cliente)', 'Gráfica Lumen', 'Equipe Liven', 'Pastor Rui'];
  const MUDANCAS = ['Cores ajustadas', 'Texto corrigido na página 2', 'Logo trocado', 'Aprovado com comentário', 'Foto da capa trocada', 'Planilha com valores novos'];

  const drive = {
    enviar(vId, caminho, editar) {
      const v = vinculo(vId);
      const n = noDoVinculo(v, caminho);
      const f = fonte(v.fonte);
      const r = R.avaliarPedido({ caminho, origem: 'internet', acao: 'abrir' }, { panico: S.conexao === 'panico', driveConectado: f.conectado, raiz: raizAbsoluta(v) });
      if (!r.ok || !n) return { ok: false, motivo: MOTIVOS[r.motivo] || 'Arquivo não existe' };
      if (S.conexao === 'pausado') return { ok: false, motivo: MOTIVOS.pausado };
      const ja = S.drive.find(d => d.no === n);
      if (ja) return Object.assign({ ok: true, ja: true }, ja);
      const d = { id: novoId('gd'), ok: true, no: n, vinculo: v.id, caminho, nome: n.nome, pasta: !!n.pasta, bytes: tamanhoDe(n), estado: 'enviando', alteracoes: [], destino: 'Meu Drive › Integris › Enviados › ' + n.nome, criado: agora(), editar: !!editar };
      S.drive.unshift(d);
      if (editar && !n.pasta) n.emEdicao = { onde: 'Google Drive', desde: agora() };
      enfileirar({ vinculo: v.id, titulo: 'Enviando ao Google Drive', detalhe: n.nome, total: Math.max(4, Math.min(14, Math.round(d.bytes / 60e6))), prioridade: 'alta', drive: d.id,
        aoTerminar: () => { d.estado = 'sincronizado'; d.enviado = agora(); S.enviadoHoje += d.bytes; alertar('baixo', 'Envio ao Google Drive concluído: ' + n.nome); emit('aviso', 'No Google Drive: ' + n.nome); } });
      registrar('nuvem', 'Google Drive · enviando ' + n.nome + ' direto do disco');
      emit('estrutura');
      return d;
    },
    alterar(id) {
      const d = id ? S.drive.find(x => x.id === id) : S.drive.find(x => x.estado === 'sincronizado');
      if (!d) return null;
      d.estado = 'alterado';
      d.alteracoes.push({ quem: QUEM[(uid + d.alteracoes.length) % QUEM.length], quando: agora(), resumo: MUDANCAS[(uid * 3 + d.alteracoes.length) % MUDANCAS.length] });
      alertar('medio', 'Alterado no Google Drive: ' + d.nome);
      registrar('nuvem', 'Google Drive · ' + d.nome + ' foi alterado por ' + d.alteracoes[d.alteracoes.length - 1].quem, 'aviso');
      emit('estrutura');
      emit('aviso', 'Alterado no Drive: ' + d.nome);
      return d;
    },
    aplicar(id) {
      const d = S.drive.find(x => x.id === id);
      const v = vinculo(d.vinculo);
      if (!fonte(v.fonte).conectado) { emit('aviso', 'Conecte o ' + fonte(v.fonte).nome + ' para aplicar'); return; }
      d.estado = 'aplicando';
      enfileirar({ vinculo: v.id, titulo: 'Aplicando no PC', detalhe: d.nome, total: 5, prioridade: 'alta', drive: d.id,
        aoTerminar: () => {
          const pai = noDoVinculo(v, d.caminho.split('/').slice(0, -1).join('/'));
          if (!d.pasta && pai) {
            const anterior = Object.assign({}, d.no, { id: novoId('a'), nome: R.nomeVersaoAnterior(d.no.nome, agora()) });
            delete anterior.emEdicao;
            pai.filhos.splice(pai.filhos.indexOf(d.no) + 1, 0, anterior);
            d.anterior = anterior.nome;
          } else d.anterior = 'arquivos alterados guardados com data';
          d.no.mod = agora().toISOString();
          d.no.hash = D.hash(d.nome + Date.now());
          delete d.no.emEdicao;
          d.aplicadas = (d.aplicadas || 0) + d.alteracoes.length;
          d.alteracoes = [];
          d.estado = 'sincronizado';
          d.aplicadoEm = agora();
          registrar('check', 'Alterações do Drive aplicadas no disco · ' + d.nome);
        } });
      registrar('download', 'Google Drive → disco · ' + d.nome);
      emit('estrutura');
    },
    manterPc(id) {
      const d = S.drive.find(x => x.id === id);
      d.estado = 'enviando';
      enfileirar({ vinculo: d.vinculo, titulo: 'Reenviando versão do PC', detalhe: d.nome, total: 4, prioridade: 'alta', drive: d.id, aoTerminar: () => { d.estado = 'sincronizado'; d.alteracoes = []; } });
      emit('estrutura');
    },
    desligar(id) {
      const d = S.drive.find(x => x.id === id);
      S.drive.splice(S.drive.indexOf(d), 1);
      if (d.no.emEdicao && d.no.emEdicao.onde === 'Google Drive') delete d.no.emEdicao;
      registrar('x', 'Ligação com o Drive desfeita · ' + d.nome + ' (a cópia fica no Drive)');
      emit('estrutura');
    }
  };

  /* ---------- ações do simulador e do app ---------- */
  const acoes = {
    adicionarVinculo(fonteId, caminho, usuario, perfil, perfis) {
      const v = { id: novoId('v'), fonte: fonteId, caminho, usuario, perfil, perfis: perfis || [], estado: 'indexando' };
      S.vinculos.push(v);
      indexarVinculo(v, 'alta');
      registrar('plus', 'Pasta escolhida · ' + nomeVinculo(v) + ' → ' + nomeUsuario(usuario) + ' · ' + (perfil === '*' ? v.perfis.length + ' perfis' : nomePerfil(usuario, perfil)));
      emit('estrutura');
      return v;
    },
    removerVinculo(id) {
      const v = vinculo(id);
      S.vinculos.splice(S.vinculos.indexOf(v), 1);
      const dele = (x) => x === id || String(x).startsWith(id + ':');
      S.fila = S.fila.filter(t => !dele(t.vinculo));
      S.cache = S.cache.filter(c => !dele(c.vinculo));
      S.drive = S.drive.filter(d => !dele(d.vinculo));
      registrar('x', 'Local removido do Integris · ' + nomeVinculo(v));
      emit('estrutura');
    },
    /* Excluir de vez: só no próprio Mac. */
    excluir(vId, caminho) {
      const v = vinculo(vId);
      const partes = caminho.split('/');
      const pai = noDoVinculo(v, partes.slice(0, -1).join('/'));
      const i = pai ? pai.filhos.findIndex(f => f.nome === partes[partes.length - 1]) : -1;
      if (i >= 0) pai.filhos.splice(i, 1);
      registrar('x', 'Apagado de vez no Mac · ' + partes[partes.length - 1], 'aviso');
      emit('estrutura');
    },
    /* Usuários da conta. tutela: a pessoa libera acesso aos perfis dela para o titular. */
    adicionarUsuario(nome, tutela) {
      const id = D.idPerfil(nome) + '-' + (++uid);
      S.usuarios.push({ id, nome, tutela: !!tutela, perfis: [{ id: 'pessoal', nome: 'Pessoal' }] });
      registrar('plus', 'Usuário adicionado · ' + nome + (tutela ? ' (sob sua tutela)' : ''));
      emit('estrutura');
    },
    definirTutela(id, valor) { const u = S.usuarios.find(x => x.id === id); u.tutela = valor; registrar('usuarios', u.nome + (valor ? ' agora está sob sua tutela' : ' saiu da sua tutela')); emit('estrutura'); },
    adicionarPerfil(uId, nome) { const u = S.usuarios.find(x => x.id === uId); u.perfis.push({ id: D.idPerfil(nome), nome }); registrar('plus', 'Perfil ' + nome + ' criado para ' + u.nome); emit('estrutura'); },
    tirarPerfil(uId, pId) { const u = S.usuarios.find(x => x.id === uId); if (u.perfis.length <= 1) return; u.perfis = u.perfis.filter(p => p.id !== pId); emit('estrutura'); },
    /* Enviar um arquivo de Downloads para uma pasta de perfil (copia; o original fica em Downloads). */
    enviarDownload(nomeArquivo, vId, rel) {
      const dl = window.Telas.downloads.pasta();
      const arq = dl.filhos.find(f => f.nome === nomeArquivo);
      const v = vinculo(vId);
      const destino = noDoVinculo(v, rel);
      if (!arq || !destino) return false;
      destino.filhos.unshift(Object.assign({}, arq, { id: novoId('a'), novo: true, mod: agora().toISOString() }));
      arq.enviadoPara = nomeUsuario(v.usuario) + ' · ' + nomePerfil(v.usuario, v.perfil) + (rel ? ' › ' + rel.split('/').join(' › ') : '') + ' (' + fonte(v.fonte).nome + ')';
      enfileirar({ vinculo: v.id, titulo: 'Prévia', detalhe: arq.nome, total: 3, prioridade: 'alta' });
      registrar('upload', 'Downloads → ' + arq.enviadoPara + ' · ' + arq.nome);
      emit('estrutura');
      return true;
    },
    alternarLocal(id) {
      const v = S.vinculos.find(x => x.id === id);
      v.desligado = !v.desligado;
      registrar(v.desligado ? 'x' : 'plus', (v.desligado ? 'Local desconectado do Integris · ' : 'Local conectado de novo · ') + fonte(v.fonte).nome + ' › ' + nomeVinculo(v), v.desligado ? 'aviso' : 'info');
      if (!v.desligado) enfileirar({ vinculo: v.id, titulo: 'Comparar mudanças', detalhe: nomeVinculo(v), total: 4, prioridade: 'alta' });
      emit('estrutura');
    },
    mudarPerfil(id, usuario, perfil) {
      const v = vinculo(id);
      v.usuario = usuario; v.perfil = perfil;
      registrar('users', nomeVinculo(v) + ' → ' + nomeUsuario(usuario) + ' · ' + nomePerfil(usuario, perfil));
      emit('estrutura');
    },
    definirPerfis(id, perfis) {
      const v = vinculo(id);
      const antes = new Set(v.perfis || []);
      v.perfis = perfis.slice();
      const entrou = perfis.filter(p => !antes.has(p)), saiu = [...antes].filter(p => !perfis.includes(p));
      entrou.forEach(p => { const vv = virtualDe(v, p); if (vv) enfileirar({ vinculo: vv.id, titulo: 'Primeiro nível', detalhe: nomePerfil(v.usuario, p), total: 4, prioridade: 'alta' }); });
      saiu.forEach(p => { const k = v.id + ':' + p; S.fila = S.fila.filter(t => t.vinculo !== k); S.cache = S.cache.filter(c => c.vinculo !== k); });
      if (entrou.length) registrar('plus', (fonte(v.fonte).nome + ' › ' + nomeVinculo(v)) + ' · entrou ' + entrou.map(p => nomePerfil(v.usuario, p)).join(', '));
      if (saiu.length) registrar('x', (fonte(v.fonte).nome + ' › ' + nomeVinculo(v)) + ' · saiu ' + saiu.map(p => nomePerfil(v.usuario, p)).join(', ') + ' (não é mais lido)');
      emit('estrutura');
    },
    removerGoogle(id) {
      const f = fonte(id);
      S.vinculos.filter(v => v.fonte === id).map(v => v.id).forEach(vid => {
        const dele = (x) => x === vid || String(x).startsWith(vid + ':');
        S.fila = S.fila.filter(t => !dele(t.vinculo)); S.cache = S.cache.filter(c => !dele(c.vinculo)); S.drive = S.drive.filter(d => !dele(d.vinculo));
        S.vinculos.splice(S.vinculos.findIndex(v => v.id === vid), 1);
      });
      f.removida = true; f.conectado = false;
      registrar('x', (f.tipo === 'gapi' ? 'Conta Google (API) removida do Integris · autorização apagada' : 'Drive para computador removido do Integris'), 'aviso');
      emit('estrutura');
    },
    readicionarGoogle(id) {
      const f = fonte(id);
      f.removida = false; f.conectado = true;
      registrar('plus', f.tipo === 'gapi' ? 'Conta Google autorizada de novo · escolha as pastas em Escolher pasta' : 'Drive para computador adicionado de novo · escolha as pastas em Escolher pasta');
      emit('estrutura');
    },
    alternarGoogle(id) {
      const f = fonte(id);
      if (f.removida) return acoes.readicionarGoogle(id);
      f.conectado = !f.conectado;
      if (f.tipo === 'gapi') registrar('nuvem', f.conectado ? 'Conta Google autorizada · token no Keychain' : 'Autorização da conta Google removida', f.conectado ? 'info' : 'aviso');
      else registrar('nuvem', f.conectado ? 'Drive para computador encontrado no Mac' : 'Drive para computador fechado no Mac', f.conectado ? 'info' : 'aviso');
      if (f.conectado) S.vinculos.filter(v => v.fonte === id).forEach(v => enfileirar({ vinculo: v.id, titulo: f.tipo === 'gapi' ? 'Mudanças pela API' : 'Comparar mudanças', detalhe: nomeVinculo(v), total: 4, prioridade: 'alta' }));
      emit('estrutura');
    },
    /* O HD voltou em outro endereço: o agente acha pelo UUID e ajusta. */
    hdEmOutroEndereco(id) {
      const f = fonte(id);
      const base = f.montagemOriginal || f.montagem;
      f.montagemOriginal = base;
      const novo = f.montagem === base ? base + ' 1' : base;
      const achado = R.acharVolume([{ uuid: '99999999-0000-0000-0000-000000000000', montagem: base, nome: f.nome }, { uuid: f.uuid, montagem: novo, nome: f.nome }], f.uuid);
      f.montagem = achado;
      f.conectado = true;
      f.enderecoAjustado = agora();
      registrar('hd', f.nome + ' (UUID ' + f.uuid.slice(0, 8) + '…) encontrado em ' + achado + ' · endereço ajustado');
      alertar('baixo', f.nome + ' mudou de endereço: ' + achado + ' (mesmo UUID)');
      S.vinculos.filter(v => v.fonte === id).forEach(v => enfileirar({ vinculo: v.id, titulo: 'Comparar mudanças', detalhe: nomeVinculo(v), total: 4, prioridade: 'alta' }));
      emit('estrutura');
      emit('aviso', f.nome + ' encontrado em ' + achado);
    },
    hdComMesmoNome() {
      const nomes = S.fontes.filter(f => f.tipo === 'hd').map(f => f.nome);
      registrar('hd', 'Apareceu um HD chamado "' + nomes[0] + '" com outro UUID · ignorado (não é o mesmo disco)', 'aviso');
      alertar('medio', 'HD desconhecido com o nome "' + nomes[0] + '" · ignorado');
      emit('estrutura');
      emit('aviso', 'HD com o mesmo nome, mas outro UUID: ignorado');
    },
    alternarHd(id) {
      const f = fonte(id);
      f.conectado = !f.conectado;
      if (f.conectado) {
        registrar('hd', f.nome + ' conectado · comparando mudanças');
        S.vinculos.filter(v => v.fonte === id).forEach(v => enfileirar({ vinculo: v.id, titulo: 'Comparar mudanças', detalhe: nomeVinculo(v), total: 6, prioridade: 'alta' }));
        if (f.smart && f.smart.estado === 'atencao') alertar('medio', 'SMART: ' + f.nome + ' com ' + f.smart.realocados + ' setores realocados');
      } else {
        f.vistoEm = agora().toISOString();
        registrar('hd', f.nome + ' desconectado · catálogo segue online', 'aviso');
      }
      emit('estrutura');
    },
    novoArquivo() {
      const v = vinculo('v1:pessoal');
      const pasta = noDoVinculo(v, 'Imagens/Inspirações') || noDoVinculo(v);
      const ids = [1050, 1062, 211, 237, 177, 249, 103];
      const id = ids[uid % ids.length];
      const n = (pasta.filhos.filter(x => /^Nova foto/.test(x.nome)).length + 1);
      const arq = D.A(`Nova foto ${String(n).padStart(2, '0')}.jpg`, 5.4e6, { midia: `midia/foto-${id}.jpg`, previa: `midia/previas/foto-${id}.webp`, dims: '6000 × 4000', novo: true });
      arq.mod = agora().toISOString();
      pasta.filhos.unshift(arq);
      registrar('image', 'FSEvents · arquivo novo · ' + arq.nome);
      enfileirar({ vinculo: v.id, titulo: 'Prévia', detalhe: arq.nome, total: 3, prioridade: 'alta' });
      emit('estrutura');
      return arq;
    },
    /* Muitas fotos novas de uma vez: entram em lotes de baixa prioridade. */
    lote(n) {
      const v = vinculo('v2:cameralife');
      const lotes = Math.ceil(n / 500);
      for (let i = 0; i < lotes; i++) enfileirar({ vinculo: v.id, titulo: 'Prévias · lote ' + (i + 1) + ' de ' + lotes, detalhe: 'CameraLife › Imagens › Estoque · ' + Math.min(500, n - i * 500) + ' fotos', total: 25, prioridade: 'baixa' });
      registrar('image', n.toLocaleString('pt-BR') + ' fotos novas no HD 1TB · ' + lotes + ' lotes na fila');
      emit('estrutura');
      emit('aviso', n.toLocaleString('pt-BR') + ' fotos novas: entram em lotes, devagar, sem travar o Mac');
    },
    explorerAbriuPasta(vId, rel) {
      const v = vinculo(vId);
      enfileirar({ vinculo: v.id, titulo: 'Pasta aberta no Explorer', detalhe: (rel || nomeVinculo(v)), total: 5, prioridade: 'alta' });
      registrar('globe', 'Explorer abriu ' + (rel || nomeVinculo(v)) + ' · passa na frente');
      emit('estrutura');
    },
    panico() {
      S.conexao = 'panico';
      S.fila.forEach(t => { if (t.estado === 'rodando') t.estado = 'espera'; });
      alertar('alto', 'Botão de pânico acionado · conexão cortada');
      registrar('zap', 'Pânico · conexão cortada até religar neste Mac', 'erro');
      emit('estrutura');
    },
    religar() {
      S.conexao = 'online';
      registrar('power', 'Agente religado neste Mac');
      emit('estrutura');
    },
    pausar() {
      if (S.conexao === 'panico') return;
      S.conexao = S.conexao === 'pausado' ? 'online' : 'pausado';
      registrar(S.conexao === 'pausado' ? 'pause' : 'play', S.conexao === 'pausado' ? 'Agente pausado' : 'Agente retomado');
      emit('estrutura');
    },
    desconectarAparelho(id) {
      const a = S.aparelhos.find(a => a.id === id);
      S.aparelhos.splice(S.aparelhos.indexOf(a), 1);
      alertar('medio', 'Aparelho desconectado: ' + a.nome);
      emit('estrutura');
    },
    limparCache(id) {
      S.cache = id ? S.cache.filter(c => c.id !== id) : [];
      registrar('database', id ? 'Cópia temporária apagada' : 'Cópias temporárias apagadas');
      emit('estrutura');
    },
    envelhecerCache(dias) {
      S.cache.forEach(c => { c.uso = new Date(c.uso.getTime() - dias * 864e5); });
      const antes = S.cache.length;
      S.cache = S.cache.filter(c => diasRestantes(c) > 0);
      if (antes !== S.cache.length) registrar('database', (antes - S.cache.length) + ' cópia(s) temporária(s) apagada(s) por validade');
      emit('estrutura');
    },
    /* Mede o upload da internet de casa (envia um bloco de teste ao servidor e cronometra). */
    medirUpload() {
      if (S.medindo) return;
      S.medindo = true;
      emit('estrutura');
      setTimeout(() => {
        D.maquina.upload = Math.round(26 + Math.random() * 10);
        D.maquina.uploadMedidoEm = agora();
        S.medindo = false;
        registrar('upload', 'Upload de casa medido: ' + D.maquina.upload + ' Mb/s');
        emit('estrutura');
      }, 2200);
    },
    definir(chave, valor) {
      S[chave] = valor;
      emit('estrutura');
    }
  };

  function diasRestantes(c) {
    return Math.max(0, S.cacheDias - Math.floor((agora() - c.uso) / 864e5));
  }

  /* Estado inicial: as pastas já escolhidas estão catalogadas, com algum trabalho na fila. */
  (function inicio() {
    if (D.real) { registrar('power', 'Integris Drive iniciado'); S.vinculos.forEach(v => { v.estado = 'pronto'; }); return; }
    registrar('power', 'Agente iniciado pelo launchd');
    D.maquina.uploadMedidoEm = new Date(Date.now() - 2 * 36e5);
    setInterval(() => acoes.medirUpload(), 6 * 36e5); // mede de novo a cada 6 horas
    registrar('hd', 'HD 5TB montado · UUID A3F2C1D8…D904');
    registrar('hd', 'HD 1TB montado · UUID 5B1D90E4…6D21');
    alertar('medio', 'SMART: HD 1TB com 12 setores realocados');
    alertar('baixo', 'Login novo · Thinkpad · Chrome');
    S.vinculos.forEach(v => { v.estado = 'pronto'; });
    const pessoal = vinculo('v1:pessoal'), studio = vinculo('v1:lifestudio'), design = vinculo('v1:design'), camera = vinculo('v2:cameralife');
    enfileirar({ vinculo: pessoal.id, titulo: 'Prévias', detalhe: 'Pessoal › Vídeos', total: 12, feito: 7, prioridade: 'baixa' });
    enfileirar({ vinculo: camera.id, titulo: 'Metadados e hash', detalhe: 'CameraLife › Imagens › Estoque', total: 20, feito: 2, prioridade: 'baixa' });
    enfileirar({ vinculo: design.id, titulo: 'Prévias', detalhe: 'Design › Mockups', total: 8, prioridade: 'baixa' });
    const liven = vinculo('v4');
    S.pedidos.push({ id: novoId('pd'), hora: new Date(Date.now() - 36e5), aparelho: 'DELL16 · Edge', acao: 'abrir', arquivo: 'Apresentação comercial.pptx', caminho: 'Documentos/Apresentação comercial.pptx', vinculo: liven.id, ok: true, via: 'Cópia temporária', entrega: 'cache', bytes: 18e6 });
    const ppt = noDoVinculo(liven, 'Documentos/Apresentação comercial.pptx');
    S.cache.push({ id: novoId('c'), no: ppt, nome: ppt.nome, vinculo: liven.id, caminho: 'Documentos/Apresentação comercial.pptx', bytes: ppt.tamanho, uso: new Date(Date.now() - 2 * 864e5) });
    // projeto que já foi para o Drive e voltou com ajustes de terceiros
    const cam = 'Projetos/2025.04.23 Casamento Ana';
    const proj = noDoVinculo(studio, cam);
    S.drive.push({ id: novoId('gd'), ok: true, no: proj, vinculo: studio.id, caminho: cam, nome: proj.nome, pasta: true, bytes: tamanhoDe(proj), estado: 'alterado', destino: 'Meu Drive › Integris › Enviados › ' + proj.nome,
      criado: new Date(Date.now() - 3 * 864e5), enviado: new Date(Date.now() - 3 * 864e5),
      alteracoes: [{ quem: 'Ana (cliente)', quando: new Date(Date.now() - 5 * 36e5), resumo: 'Convite.ai · cores ajustadas' }, { quem: 'Gráfica Lumen', quando: new Date(Date.now() - 2 * 36e5), resumo: 'Álbum.pdf · aprovado com comentário' }] });
    const pp = noDoVinculo(design, 'Mockups/Cartão de visita.ai');
    S.drive.push({ id: novoId('gd'), ok: true, no: pp, vinculo: design.id, caminho: 'Mockups/Cartão de visita.ai', nome: pp.nome, pasta: false, bytes: pp.tamanho, estado: 'sincronizado', destino: 'Meu Drive › Integris › Enviados › ' + pp.nome,
      criado: new Date(Date.now() - 864e5), enviado: new Date(Date.now() - 864e5), alteracoes: [] });
  })();

  setInterval(tick, 650);

  /* De onde se está vendo: no próprio Mac, de outro aparelho na rede de casa, ou pela internet. */
  const maquina = (id) => D.maquinas.find(m => m.id === id) || {};
  function acessoAtual() {
    if (S.acesso === 'navegador') return { app: false, origem: 'internet', aparelho: 'Navegador · Chrome', titulo: 'Integris', onde: 'navegador · life-dev.online' };
    const m = maquina(S.acesso);
    return { app: true, maquina: m, origem: 'lan', aparelho: m.nome + ' · Integris Drive', titulo: 'Integris Drive', onde: m.nome };
  }
  /* Como um arquivo chega a quem está vendo: do próprio disco, de outra máquina pela rede de casa, ou pelo servidor. */
  function rota(f) {
    if (S.acesso === 'navegador') return { origem: 'internet', tipo: 'servidor', texto: 'Pelo servidor' };
    if (f.maquina === S.acesso) return { origem: 'lan', tipo: 'local', texto: 'Direto do disco desta máquina' };
    const de = maquina(f.maquina), aqui = maquina(S.acesso);
    if (de.emCasa && aqui.emCasa) return { origem: 'lan', tipo: 'rede', texto: 'Direto do ' + de.nome + ' pela rede de casa' };
    return { origem: 'internet', tipo: 'servidor', texto: 'Do ' + de.nome + ' pelo servidor' };
  }
  acoes.alternarMaquina = (id) => {
    const m = maquina(id);
    m.online = !m.online;
    S.fontes.filter(f => f.maquina === id && f.tipo !== 'hd').forEach(f => { f.conectado = m.online; });
    registrar(m.online ? 'ligar' : 'x', m.nome + (m.online ? ' ligado · Integris Drive conectado' : ' desligado · catálogo e prévias seguem online'), m.online ? 'info' : 'aviso');
    emit('estrutura');
  };

  window.Agente = { rota, maquina, acessoAtual, ocupaIntegris, perfisDaPasta, maquinas: D.maquinas, drive, tamanhoDe, S, on, vinculosDoPerfil, listarJunto, listarLocal, emit, acoes, pedir, fonte, vinculo, no, noDoVinculo, classe, resumo, raizAbsoluta, nomeUsuario, nomePerfil, nomeVinculo, diasRestantes, MOTIVOS, ENTREGAS, tempoDeEnvio };
})();
