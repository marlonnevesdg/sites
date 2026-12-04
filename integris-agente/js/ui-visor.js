/* Visor de arquivos no estilo prévia: só o arquivo na tela, setas para navegar,
   clique esconde a interface, "i" mostra as informações completas. Ações só com ícone.
   Pedido bloqueado (oculto, #Arquivados, fora de perfil...) não abre janela nenhuma: só um aviso. */
(function () {
  const { h, icone, folha, fmtBytes, fmtData, fmtSegundos } = window.UI;
  const A = window.Agente, S = A.S, R = window.Regras;
  const OFFICE = { docx: 'Google Docs', doc: 'Google Docs', odt: 'Google Docs', xlsx: 'Planilhas Google', xls: 'Planilhas Google', pptx: 'Apresentações Google', ppt: 'Apresentações Google' };
  const EDITAVEIS = ['psd', 'psb', 'ai', 'eps', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'odt'];
  const APPS = {
    imagem: ['Pré-visualização', 'Photoshop', 'Lightroom'], video: ['Integris Player', 'QuickTime', 'VLC', 'Premiere'], audio: ['Integris Player', 'Música', 'Audition'],
    psd: ['Photoshop', 'Photopea'], ai: ['Illustrator', 'Photopea'], pdf: ['Pré-visualização', 'Acrobat'], documento: ['Word', 'Pages', 'Google Docs'], outro: ['Finder']
  };
  const SO_MAC = /^(Pré-visualização|QuickTime|Música|Pages|Numbers|Keynote|Finder)$/;
  const appsPara = (nome) => {
    if (!window.Dados.real) return appsBase(nome);
    const win = window.Nativo && window.Nativo.windows;
    const lista = appsBase(nome).filter(a => !/Google|Photopea|Integris Player/.test(a) && !(win && SO_MAC.test(a)));
    return win ? ['Padrão do Windows'].concat(lista, ['Outro app…']) : ['Padrão do Mac'].concat(lista);
  };
  const appsBase = (nome) => {
    const e = R.extensao(nome), t = R.tipoDoArquivo(nome);
    if (['xlsx', 'xls'].includes(e)) return ['Excel', 'Numbers', 'Planilhas Google'];
    if (['pptx', 'ppt'].includes(e)) return ['PowerPoint', 'Keynote', 'Apresentações Google'];
    return APPS[t] || APPS.outro;
  };
  let vis = null;

  function fechar() { if (vis) { vis.el.remove(); document.removeEventListener('keydown', teclas); vis = null; } }
  function teclas(ev) {
    if (!vis || document.querySelector('.veu')) return;
    if (ev.key === 'Escape') fechar();
    else if (ev.key === 'ArrowRight') ir(1);
    else if (ev.key === 'ArrowLeft') ir(-1);
    else if (ev.key.toLowerCase() === 'i') vis.el.classList.toggle('com-info');
  }

  function origemPedido(e) {
    const ac = A.acessoAtual();
    const r = A.rota(A.fonte(e.vinculo.fonte));
    return { origem: r.origem, aparelho: ac.aparelho, noMac: r.tipo === 'local', texto: r.texto };
  }

  /* Abre o visor. lista: arquivos da pasta atual (para as setas). */
  function abrir(e, opts) {
    opts = opts || {};
    const o = opts.origem ? { origem: opts.origem, aparelho: opts.aparelho || 'Navegador · Chrome', noMac: false, texto: 'Pelo servidor', fixo: true } : origemPedido(e);
    if (opts.acao === 'baixar') {
      const it = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'baixar', origem: o.origem, aparelho: o.aparelho });
      window.App.aviso(it.ok ? (e.no.pasta ? e.no.nome + '.zip pronto para baixar' : 'Download pronto: ' + e.no.nome) : 'Recusado: ' + it.motivo);
      return;
    }
    const item = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'abrir', origem: o.origem, aparelho: o.aparelho });
    if (!item.ok) { window.App.aviso('Recusado: ' + item.motivo); return; }
    const lista = (opts.lista || [e]).filter(x => !(x.no && x.no.pasta));
    let i = lista.findIndex(x => x.caminho === e.caminho && x.vinculo.id === e.vinculo.id);
    if (i < 0) { lista.unshift(e); i = 0; }
    montar(lista, i, o, item);
  }

  function montar(lista, i, o, primeiroItem) {
    fechar();
    const el = h('div', { class: 'visor', role: 'dialog', 'aria-modal': 'true' });
    vis = { el, lista, i, o, fixo: !!o.fixo };
    document.body.append(el);
    document.addEventListener('keydown', teclas);
    mostrar(primeiroItem);
  }

  function ir(passo) {
    if (!vis || vis.lista.length < 2) return;
    vis.i = (vis.i + passo + vis.lista.length) % vis.lista.length;
    const e = vis.lista[vis.i];
    if (!vis.fixo) vis.o = origemPedido(e);
    const item = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'abrir', origem: vis.o.origem, aparelho: vis.o.aparelho });
    mostrar(item);
  }

  function botao(ic, nome, fn, extra) {
    return h('button', Object.assign({ class: 'vs-bt', title: nome, 'aria-label': nome, onclick: (ev) => { ev.stopPropagation(); fn(ev); } }, extra || {}), typeof ic === 'string' ? icone(ic) : ic);
  }

  /* Confirmação compacta, no estilo dos outros apps. */
  function confirmar(ic, texto, rotulo, fn) {
    const velho = vis.el.querySelector('.vs-confirma'); if (velho) velho.remove();
    const bar = h('div', { class: 'vs-confirma', onclick: (ev) => ev.stopPropagation() }, icone(ic), h('strong', {}, texto),
      h('button', { class: 'btn vs-cancelar', onclick: () => bar.remove() }, 'Cancelar'),
      h('button', { class: 'btn perigo cheio', onclick: () => { bar.remove(); fn(); } }, rotulo));
    vis.el.append(bar);
  }

  function tirarDaLista(msg) {
    vis.lista.splice(vis.i, 1);
    window.App.aviso(msg);
    if (!vis.lista.length) return fechar();
    vis.i = vis.i % vis.lista.length;
    ir(0);
  }

  function mostrar(item) {
    const { el, lista, o } = vis;
    const e = lista[vis.i], n = e.no, f = A.fonte(e.vinculo.fonte);
    const t = R.tipoDoArquivo(n.nome), ext = R.extensao(n.nome);
    const comInfo = el.classList.contains('com-info');
    el.replaceChildren();
    el.classList.toggle('com-info', comInfo);

    // palco
    const palco = h('div', { class: 'vs-palco', onclick: () => el.classList.toggle('sem-ui') });
    const carregando = h('div', { class: 'vs-carregando' }, h('i'));
    const conteudo = h('div', { class: 'vs-conteudo' });
    palco.append(conteudo);
    if (!item.ok) conteudo.append(h('div', { class: 'vs-msg' }, icone('alerta'), h('strong', {}, item.motivo)));
    else {
      if (n.previa && (!n.nuvem || n.previaGoogle)) conteudo.append(h('img', { class: 'vs-esboco', src: n.previa, alt: '' }));
      const dur = item.entrega === 'direto' ? 250 : Math.min(2200, Math.max(500, (item.segundos || 0) * 1000));
      carregando.firstChild.style.transitionDuration = dur + 'ms';
      requestAnimationFrame(() => requestAnimationFrame(() => { carregando.firstChild.style.width = '100%'; }));
      setTimeout(() => { if (!vis || vis.lista[vis.i] !== e) return; carregando.classList.add('pronto'); conteudo.replaceChildren(midia(e, t)); }, dur);
    }

    // topo
    const acoes = [];
    if (['video', 'audio'].includes(t)) acoes.push(botao('play', 'Abrir no Integris Player', () => { if (window.Nativo && n.abs) window.Nativo.abrirCom(n.abs, 'padrao'); window.App.aviso('Abrindo ' + n.nome + ' no Integris Player'); }));
    const abrirCom = botao('direita', 'Abrir com…', (ev) => {
      const apps = appsPara(n.nome);
      window.UI.abrirMenu(ev.currentTarget, [{ titulo: 'Abrir com' }, ...apps.map(a => ({ valor: a, texto: a, icone: a.includes('Google') ? 'gdrive' : a === 'Integris Player' ? 'play' : 'arquivo' }))], (app) => {
        if (app.includes('Google')) { const d = A.drive.enviar(e.vinculo.id, e.caminho, true); window.App.aviso(d.ok ? 'Enviando ao Google Drive para abrir no ' + app : 'Recusado: ' + d.motivo); return; }
        if (window.Nativo && n.abs) { window.Nativo.abrirCom(n.abs, app).then(ok => window.App.aviso(ok ? 'Abrindo no ' + app + ': ' + n.nome : 'Não achei o ' + app + ' neste Mac')); return; }
        if (EDITAVEIS.includes(ext) && !o.noMac) { A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'baixar', origem: o.origem, aparelho: o.aparelho, editar: true }); n.emEdicao = { onde: app, desde: new Date() }; }
        window.App.aviso((o.noMac ? 'Abrindo no ' : 'Baixando e abrindo no ') + app + ': ' + n.nome);
        mostrar(item);
      });
    });
    abrirCom.replaceChildren(icone('editar'));
    acoes.push(abrirCom);
    if (n.emEdicao) acoes.push(botao('disquete', 'Salvar de volta (vira nova versão, a anterior fica guardada)', () => {
      const r = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'gravar', origem: 'lan' });
      window.App.aviso(r.ok ? 'Nova versão gravada · anterior: ' + r.anterior : 'Recusado: ' + r.motivo); mostrar(item);
    }));
    acoes.push(botao('download', window.Nativo ? 'Mostrar no Finder' : 'Baixar', () => { if (window.Nativo && n.abs) { window.Nativo.revelar(n.abs); return; } const r = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'baixar', origem: o.origem, aparelho: o.aparelho }); window.App.aviso(r.ok ? 'Download pronto: ' + n.nome : 'Recusado: ' + r.motivo); }));
    const d = S.drive.find(x => x.no === n);
    if (!window.Dados.real) acoes.push(botao('gdrive', d ? 'No Google Drive (Arquivos Online)' : 'Enviar ao Google Drive', () => {
      if (d) { fechar(); window.App.ir('drive'); return; }
      const r = A.drive.enviar(e.vinculo.id, e.caminho); window.App.aviso(r.ok ? 'Enviando ao Google Drive · aviso quando terminar' : 'Recusado: ' + r.motivo); mostrar(item);
    }, d ? { class: 'vs-bt ativo' } : null));
    acoes.push(h('span', { class: 'vs-sep' }));
    acoes.push(botao('lixeira', 'Mover para a Lixeira', () => confirmar('lixeira', 'Deseja mover para a lixeira?', 'Mover', () => {
      const r = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'apagar', origem: o.origem, aparelho: o.aparelho });
      r.ok ? tirarDaLista('Movido para ' + r.destino) : window.App.aviso('Recusado: ' + r.motivo);
    })));
    if (vis.o.noMac) acoes.push(botao('x', 'Excluir (só na máquina onde o arquivo está)', () => confirmar('lixeira', 'Apagar de vez?', 'Apagar', () => { A.acoes.excluir(e.vinculo.id, e.caminho); tirarDaLista('Apagado: ' + n.nome); }), { class: 'vs-bt perigo' }));
    acoes.push(h('span', { class: 'vs-sep' }));
    acoes.push(botao('info', 'Informações', () => el.classList.toggle('com-info'), { class: 'vs-bt vs-i' }));
    acoes.push(botao('x', 'Fechar', fechar));

    const topo = h('div', { class: 'vs-topo', onclick: (ev) => ev.stopPropagation() },
      h('div', { class: 'vs-nome' }, h('strong', { class: 'corta' }, n.nome), h('span', { class: 'num' }, (vis.i + 1) + ' de ' + lista.length)),
      h('div', { class: 'vs-acoes' }, acoes));

    // informações completas
    const estado = [f.tipo === 'gapi' ? 'Na conta Google' : f.tipo === 'gdrive' ? (n.nuvem ? 'Só na nuvem' : 'Baixado no Mac') : (f.conectado ? 'No disco' : 'Disco desligado')];
    if (S.cache.some(c => c.no === n)) estado.push('com cópia temporária');
    if (n.emEdicao) estado.push('em edição (' + n.emEdicao.onde + ')');
    const linha = (a, b) => [h('dt', {}, a), h('dd', { title: typeof b === 'string' ? b : '' }, b)];
    const via = !item.ok ? item.motivo : item.entrega === 'direto' ? (vis.o.texto || 'Direto') : item.entrega === 'streaming' ? 'Streaming (o Mac converte na hora)' : item.via + (item.segundos ? ' · ' + fmtSegundos(item.segundos) + ' a ' + window.Dados.maquina.upload + ' Mb/s' : '');
    const info = h('aside', { class: 'vs-info', onclick: (ev) => ev.stopPropagation() },
      h('h5', {}, n.nome),
      h('div', { class: 'locais' }, h('span', { class: 'origem' }, icone(window.UI.iconeDaFonte(f)), f.nome)),
      h('dl', {}, linha('Tamanho', fmtBytes(n.tamanho || 0)), n.dims ? linha('Dimensões', n.dims) : null, n.duracao ? linha('Duração', n.duracao) : null,
        linha('Modificado', fmtData(n.mod)), linha('Estado', estado.join(' · ')), linha('Como abriu', via),
        linha('Hash', h('span', { class: 'mono' }, n.hash ? n.hash.slice(0, 12) + '…' : '—')), linha('Endereço', A.raizAbsoluta(e.vinculo) + '/' + e.caminho)));

    el.append(carregando, palco, topo, info);
    if (lista.length > 1) el.append(
      h('button', { class: 'vs-seta esq', title: 'Anterior (←)', 'aria-label': 'Anterior', onclick: (ev) => { ev.stopPropagation(); ir(-1); } }, icone('direita')),
      h('button', { class: 'vs-seta dir', title: 'Próximo (→)', 'aria-label': 'Próximo', onclick: (ev) => { ev.stopPropagation(); ir(1); } }, icone('direita')));
  }

  function midia(e, t) {
    const n = e.no;
    if (t === 'imagem' && n.midia) return h('img', { src: n.midia, alt: n.nome });
    if (t === 'video' && n.midia) {
      const v = h('video', { src: n.midia, controls: true, autoplay: true, muted: true, loop: true, playsinline: true, onclick: (ev) => ev.stopPropagation() });
      let q = 'auto';
      const bq = h('button', { class: 'vs-qualidade', title: 'Qualidade do streaming', 'aria-label': 'Qualidade', onclick: (ev) => {
        ev.stopPropagation();
        window.UI.abrirMenu(bq, ['auto', '1080', '720', '480'].map(x => ({ valor: x, texto: x === 'auto' ? 'Automática' : x + 'p' })), (val) => { q = val; bq.lastChild.textContent = q === 'auto' ? 'Auto' : q + 'p'; }, q);
      } }, icone('ajustes'), h('span', {}, 'Auto'));
      return h('div', { class: 'vs-video' }, v, bq);
    }
    if (t === 'audio' && n.midia) return h('div', { class: 'vs-audio', onclick: (ev) => ev.stopPropagation() }, h('img', { src: n.previa, alt: '' }), h('audio', { src: n.midia, controls: true }));
    if ((t === 'psd' || t === 'ai') && n.prancheta) return h('img', { src: n.prancheta, alt: n.nome });
    if (t === 'pdf' || t === 'documento') return h('div', { class: 'previa-doc' }, h('b', {}, n.nome.replace(/\.\w+$/, '')), ...[90, 70, 85, 60, 92, 40, 75, 66].map(w => h('i', { style: { width: w + '%' } })));
    return h('div', { class: 'vs-msg' }, icone(window.UI.iconeDoTipo(n.nome, e.classe)), h('strong', {}, n.nome));
  }

  /* Enviar ao Drive sem janela: só o aviso. */
  function enviarDrive(e, editar) {
    const d = A.drive.enviar(e.vinculo.id, e.caminho, editar);
    window.App.aviso(d.ok ? (d.ja ? 'Já está no Google Drive' : 'Enviando ao Google Drive · aviso quando terminar') : 'Recusado: ' + d.motivo);
  }

  const antigo = window.Explorer;
  window.Explorer = { abrir, abrirSite: antigo.abrirSite, enviarDrive, fechar: () => { fechar(); antigo.fechar(); }, aberto: () => !!vis || antigo.aberto() };
})();
