/* Tela do Integris Launcher: entrar, ver os apps, instalar, abrir, atualizar e desinstalar. */
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bytes = (b) => { if (!b) return ''; const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; } return (i ? b.toFixed(b < 10 ? 1 : 0) : b).toString().replace('.', ',') + ' ' + u[i]; };
  const hora = (iso) => { try { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const ORDEM = ['sistema', 'vida', 'criadores', 'colecoes', 'interativos', 'estudios'];

  let estado = null, sit = null;
  const progresso = {};     // id -> { feitos, arquivos, bytes, total }
  const ocupados = new Set(); // instalando / desinstalando
  let todosRodando = false;

  document.documentElement.classList.add(Launcher.windows ? 'win' : 'mac');

  function aviso(txt, erro) {
    const a = $('#aviso'); a.textContent = txt; a.className = 'aviso' + (erro ? ' erro' : ''); a.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => { a.hidden = true; }, erro ? 7000 : 3500);
  }
  function status(txt, erro) { const s = $('#status'); s.textContent = txt || ''; s.classList.toggle('erro', !!erro); }

  /* ---------- conta ---------- */
  function mostrarConta(c) {
    const logado = !!(c && c.logado);
    $('#tela-entrar').hidden = logado;
    $('#tela-apps').hidden = !logado;
    $('#conta').hidden = !logado;
    $('#bt-drive').hidden = !logado;
    if (!logado) { setTimeout(() => $('#email').focus(), 50); return; }
    const nome = c.nome || (c.email || '').split('@')[0];
    $('#conta-nome').textContent = nome; $('#conta-nome-2').textContent = nome; $('#conta-email').textContent = c.email || '';
    $('#avatar').textContent = (nome || '?').trim().charAt(0).toUpperCase();
    if (!sit || !sit.apps || !sit.apps.length) carregar();
  }
  $('#form-entrar').addEventListener('submit', async (e) => {
    e.preventDefault();
    const bt = $('#bt-entrar'), er = $('#erro-entrar');
    er.hidden = true; bt.disabled = true; bt.textContent = 'Entrando…';
    try {
      const r = await Launcher.entrar($('#email').value, $('#senha').value);
      if (r && r.erro) { er.textContent = r.erro; er.hidden = false; return; }
      $('#senha').value = '';
      estado.conta = r.conta || estado.conta; mostrarConta(Object.assign({ logado: true }, r.conta));
    } finally { bt.disabled = false; bt.textContent = 'Entrar'; }
  });
  $('#bt-esqueci').addEventListener('click', () => Launcher.abrirIntegris('/login.html'));
  $('#bt-conta').addEventListener('click', (e) => { e.stopPropagation(); const m = $('#menu-conta'); m.hidden = !m.hidden; $('#bt-conta').setAttribute('aria-expanded', String(!m.hidden)); });
  $('#bt-sair').addEventListener('click', async () => { $('#menu-conta').hidden = true; await Launcher.sair(); sit = null; mostrarConta({ logado: false }); });
  $('#bt-drive').addEventListener('click', () => Launcher.abrirDrive());
  $('#bt-drive-conta').addEventListener('click', () => { $('#menu-conta').hidden = true; Launcher.abrirDrive('locais'); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#conta')) $('#menu-conta').hidden = true; if (!e.target.closest('#pop') && !e.target.closest('.mais')) fecharPop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('#menu-conta').hidden = true; fecharPop(); } });

  /* ---------- apps ---------- */
  async function carregar() {
    status('Lendo os apps do Integris…');
    const s = await Launcher.catalogo();
    if (s && s.erro && !s.apps) { status(s.erro, true); return; }
    sit = s; pintar();
  }
  function textoStatus() {
    if (!sit) return '';
    if (sit.erro) return { t: sit.erro, erro: true };
    const apps = sit.apps.filter(a => !a.foraDoCatalogo);
    const inst = sit.apps.filter(a => a.instalado).length;
    if (sit.atualizando) return { t: 'Conferindo atualizações…' };
    const partes = [apps.length + (apps.length === 1 ? ' app' : ' apps'), inst + (inst === 1 ? ' instalado' : ' instalados')];
    const novos = sit.apps.filter(a => a.desatualizado).length;
    if (novos) partes.push(novos + (novos === 1 ? ' com versão nova' : ' com versão nova'));
    if (sit.conferido) partes.push('conferido às ' + hora(sit.conferido));
    return { t: partes.join(' · ') };
  }
  function icone(a) {
    const letra = esc((a.nome || a.id).charAt(0).toUpperCase());
    const cor = /^#[0-9a-f]{3,8}$/i.test(a.cor || '') ? a.cor : '#6b7bd6';
    if (a.iconeLocal) return '<div class="icone"><img src="' + esc(a.iconeLocal) + '" alt=""></div>';
    if (!a.icone) return '<div class="icone" style="background:' + cor + '">' + letra + '</div>';
    const src = 'integris://icone/' + String(a.icone).replace(/^\/+/, '').split('?')[0];
    return '<div class="icone" data-letra="' + letra + '" data-cor="' + cor + '"><img src="' + esc(src) + '" alt=""></div>';
  }
  function cartao(a) {
    const ocupado = ocupados.has(a.id) || !!progresso[a.id];
    let meta, botao;
    if (a.embutido) { meta = 'Faz parte do Launcher · ' + esc(a.versaoLocal); botao = '<button class="primario" data-acao="drive">Abrir</button>'; }
    else if (a.tipo === 'espelho') { meta = 'Do site' + (a.versao ? ' · Versão ' + esc(a.versao) : ''); botao = '<button class="primario" data-acao="abrir">Abrir</button>'; }
    else if (ocupado) { meta = textoProgresso(a.id); botao = '<button class="primario" disabled>' + (a.instalado ? 'Atualizando…' : 'Instalando…') + '</button>'; }
    else if (a.instalado) {
      meta = a.desatualizado ? '<small class="novo">Versão nova: ' + esc(a.versao) + '</small>' : '<small>Versão ' + esc(a.versaoLocal || a.versao) + (a.tamanho ? ' · ' + bytes(a.tamanho) : '') + '</small>';
      botao = (a.desatualizado ? '<button class="secundario" data-acao="atualizar">Atualizar</button>' : '') + '<button class="primario" data-acao="abrir">Abrir</button><button class="mais" data-acao="mais" title="Mais" aria-label="Mais opções de ' + esc(a.nome) + '">⋯</button>';
    } else { meta = '<small>' + esc(a.versao ? 'Versão ' + a.versao : '') + (a.tamanho ? ' · ' + bytes(a.tamanho) : '') + '</small>'; botao = '<button class="secundario" data-acao="instalar">Instalar</button>'; }
    if (!/^<small/.test(meta)) meta = '<small>' + meta + '</small>';
    const pr = progresso[a.id];
    const pct = pr && pr.total ? Math.round(100 * pr.bytes / pr.total) : (ocupado ? 4 : 0);
    return '<article class="cartao vidro" data-id="' + esc(a.id) + '">' + icone(a) +
      '<div class="info"><h3>' + esc(a.nome || a.id) + (a.instalado && !a.embutido ? '' : '') + '</h3><p class="desc">' + esc(a.desc || '') + '</p></div>' +
      '<div class="meta">' + meta + '<div class="botoes">' + botao + '</div></div>' +
      '<div class="progresso"><i style="width:' + (ocupado ? pct : 0) + '%"></i></div></article>';
  }
  function textoProgresso(id) {
    const p = progresso[id];
    if (!p) return 'Preparando…';
    if (!p.arquivos) return 'Conferindo…';
    return 'Baixando ' + p.feitos + ' de ' + p.arquivos + ' arquivos' + (p.total ? ' · ' + bytes(p.bytes) + ' de ' + bytes(p.total) : '');
  }
  function pintar() {
    if (!sit) return;
    const st = textoStatus(); status(st.t, st.erro);
    const grupos = {};
    for (const a of sit.apps) (grupos[a.grupo || 'outros'] = grupos[a.grupo || 'outros'] || []).push(a);
    // o Integris Drive vem junto com o Launcher: primeiro do Sistema
    (grupos.sistema = grupos.sistema || []).unshift({ id: '_drive', embutido: true, nome: 'Integris Drive', iconeLocal: '../assets/icone.png', desc: 'As pastas do computador e dos HDs no Integris, separadas por perfil.', versaoLocal: 'versão ' + (estado.versaoDrive || '') });
    const nomes = Object.keys(grupos).sort((x, y) => (ORDEM.indexOf(x) + 1 || 99) - (ORDEM.indexOf(y) + 1 || 99));
    $('#grupos').innerHTML = nomes.map(g => '<section class="grupo"><h2>' + esc((sit.grupos || {})[g] || (g === 'outros' ? 'Outros' : g)) + '</h2><div class="grade">' + grupos[g].map(cartao).join('') + '</div></section>').join('');
    for (const img of document.querySelectorAll('.icone img')) img.addEventListener('error', () => { const d = img.parentElement; if (!d.dataset.letra) return; d.style.background = d.dataset.cor; d.textContent = d.dataset.letra; }, { once: true });
    const faltam = sit.apps.filter(a => !a.instalado && !a.foraDoCatalogo).length;
    $('#bt-todos').hidden = !faltam; $('#bt-todos').disabled = todosRodando; $('#bt-todos').textContent = todosRodando ? 'Instalando…' : 'Instalar todos (' + faltam + ')';
    $('#bt-conferir').disabled = !!sit.atualizando;
    $('#faixa-atalhos').hidden = !sit.avisoAtalhos; $('#texto-atalhos').textContent = sit.avisoAtalhos || '';
    $('#faixa-versao').hidden = !sit.novaVersao; $('#nova-versao').textContent = sit.novaVersao || '';
  }
  function pintarCartao(id) {
    const el = document.querySelector('.cartao[data-id="' + CSS.escape(id) + '"]');
    const a = sit && sit.apps.find(x => x.id === id);
    if (!el || !a) return;
    const novo = document.createElement('div'); novo.innerHTML = cartao(a);
    el.replaceWith(novo.firstChild);
  }

  async function acao(id, nome) {
    const a = sit.apps.find(x => x.id === id);
    if (nome === 'drive') return Launcher.abrirDrive();
    if (!a) return;
    if (nome === 'abrir') { const r = await Launcher.abrir(id); if (r && r.erro) aviso(r.erro, true); return; }
    if (nome === 'mais') return abrirPop(id);
    if (nome === 'instalar' || nome === 'atualizar') {
      ocupados.add(id); pintarCartao(id);
      const r = nome === 'instalar' ? await Launcher.instalar(id) : await Launcher.atualizar();
      ocupados.delete(id); delete progresso[id];
      if (r && r.erro && !r.apps) aviso((nome === 'instalar' ? 'Não deu para instalar ' : 'Não deu para atualizar ') + a.nome + ': ' + r.erro, true);
      else { sit = r; aviso(a.nome + (nome === 'instalar' ? ' instalado' : ' atualizado')); }
      pintar();
    }
  }
  $('#grupos').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-acao]'); if (!b || b.disabled) return;
    const c = b.closest('.cartao'); acao(c.dataset.id, b.dataset.acao);
  });
  $('#grupos').addEventListener('dblclick', (e) => {
    const c = e.target.closest('.cartao'); if (!c || e.target.closest('button')) return;
    const a = sit.apps.find(x => x.id === c.dataset.id);
    if (c.dataset.id === '_drive') Launcher.abrirDrive(); else if (a && a.instalado) acao(a.id, 'abrir');
  });

  /* menu ⋯ do app: desinstalar (com confirmação na hora) */
  function fecharPop() { $('#pop').hidden = true; }
  function abrirPop(id) {
    const a = sit.apps.find(x => x.id === id);
    const bt = document.querySelector('.cartao[data-id="' + CSS.escape(id) + '"] .mais');
    const pop = $('#pop');
    const r = bt.getBoundingClientRect();
    // app que abre arquivos (fotos, vídeos): pode virar o padrão do computador para eles
    const tipos = (a.abre || []).map(e => String(e).toLowerCase());
    const fotos = tipos.some(e => /^(jpe?g|png|webp|gif|avif|bmp|heic|tiff?)$/.test(e)), videos = tipos.some(e => /^(mp4|m4v|mov|mkv|webm|avi|wmv|mpe?g|flv|3gp|ogv)$/.test(e));
    const oQue = fotos && videos ? 'fotos e vídeos' : fotos ? 'fotos' : videos ? 'vídeos' : tipos.map(e => '.' + e).join(', ');
    const padrao = tipos.length ? '<button type="button" data-p="padrao" title="' + esc(tipos.map(e => '.' + e).join(' ')) + '">Abrir ' + esc(oQue) + ' com o ' + esc(a.nome) + '</button>' : '';
    const passo1 = () => { pop.innerHTML = '<button type="button" data-p="abrir">Abrir</button>' + padrao + '<button type="button" class="perigo" data-p="desinstalar">Desinstalar…</button>'; };
    // embaixo do botão; se não couber, em cima
    const posicionar = () => {
      const h = pop.offsetHeight;
      pop.style.top = (r.bottom + 6 + h > innerHeight - 12 ? Math.max(12, r.top - h - 6) : r.bottom + 6) + 'px';
      pop.style.left = Math.max(12, Math.min(r.right - 250, innerWidth - 262)) + 'px';
    };
    passo1();
    pop.hidden = false;
    posicionar();
    pop.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      e.stopPropagation();
      if (b.dataset.p === 'abrir') { fecharPop(); acao(id, 'abrir'); }
      if (b.dataset.p === 'padrao') {
        fecharPop();
        const r = await Launcher.tornarPadrao(id);
        if (!r || r.erro) aviso((r && r.erro) || 'Não deu', true);
        else if (r.confirmar) aviso(r.confirmar);
        else if (r.faltou && r.faltou.length) aviso('O ' + a.nome + ' abre agora ' + (r.padrao || []).map(e => '.' + e).join(', ') + '. Não deu para: ' + r.faltou.map(e => '.' + e).join(', '), true);
        else aviso('Agora ' + oQue + ' abrem com o ' + a.nome);
      }
      if (b.dataset.p === 'desinstalar') { pop.innerHTML = '<p>Desinstalar ' + esc(a.nome) + ' deste computador? Os dados continuam no Integris e dá para instalar de novo.</p><button type="button" class="perigo" data-p="sim">Desinstalar</button><button type="button" data-p="nao">Cancelar</button>'; posicionar(); }
      if (b.dataset.p === 'nao') fecharPop();
      if (b.dataset.p === 'sim') {
        fecharPop(); ocupados.add(id); pintarCartao(id);
        const s = await Launcher.desinstalar(id);
        ocupados.delete(id);
        if (s && s.erro && !s.apps) aviso(s.erro, true); else { sit = s; aviso(a.nome + ' desinstalado'); }
        pintar();
      }
    };
  }

  $('#bt-conferir').addEventListener('click', async () => {
    $('#bt-conferir').disabled = true; status('Conferindo atualizações…');
    const s = await Launcher.atualizar();
    if (s && s.erro && !s.apps) status(s.erro, true); else { sit = s; pintar(); }
  });
  $('#bt-todos').addEventListener('click', async () => {
    todosRodando = true; pintar();
    for (const a of sit.apps) if (!a.instalado) ocupados.add(a.id);
    pintar();
    const s = await Launcher.instalarTodos();
    todosRodando = false; ocupados.clear();
    for (const k of Object.keys(progresso)) delete progresso[k];
    if (s && s.erro && !s.apps) { aviso('Parou no meio: ' + s.erro, true); const c = await Launcher.estado(); sit = c.situacao; }
    else { sit = s; aviso('Todos os apps instalados'); }
    pintar();
  });
  $('#bt-baixar').addEventListener('click', () => Launcher.baixarNovaVersao());

  Launcher.aoProgresso((p) => { if (p.fim) delete progresso[p.id]; else progresso[p.id] = p; pintarCartao(p.id); });
  Launcher.aoSituacao((s) => { if (s && s.apps) { sit = s; pintar(); } });
  Launcher.aoConta((c) => { estado.conta = c; mostrarConta(c); });

  (async () => {
    estado = await Launcher.estado();
    $('#rodape').textContent = 'Integris Launcher ' + estado.versao + ' · Integris Drive ' + estado.versaoDrive;
    sit = estado.situacao && estado.situacao.apps && estado.situacao.apps.length ? estado.situacao : null;
    mostrarConta(estado.conta);
    if (sit) pintar();
  })();
})();
