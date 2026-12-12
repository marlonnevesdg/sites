/* Explorer simulado (o navegador de quem abre um arquivo no Integris).
   Mostra o caminho do pedido até o Mac, o tempo pelo upload de casa e o arquivo aberto. */
(function () {
  const { h, icone, suspenso, folha, fmtBytes, fmtData, fmtSegundos } = window.UI;
  const A = window.Agente, S = A.S, R = window.Regras;
  const OFFICE = { docx: 'Google Docs', doc: 'Google Docs', odt: 'Google Docs', xlsx: 'Planilhas Google', xls: 'Planilhas Google', pptx: 'Apresentações Google', ppt: 'Apresentações Google' };
  const EDITAVEIS = ['psd', 'psb', 'ai', 'eps', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'odt', 'indd'];
  let atual = null;

  function fechar() { if (atual) { atual.remove(); atual = null; document.removeEventListener('keydown', esc); } }
  function esc(ev) { if (ev.key === 'Escape' && !document.querySelector('.veu')) fechar(); }

  function moldura(titulo, url) {
    fechar();
    const vista = h('div', { class: 'vista' });
    const ficha = h('aside', { class: 'ficha' });
    const passos = h('div', { class: 'passos' });
    const prog = h('div', { class: 'barra-prog' }, h('i', { style: { width: '0%' } }));
    const tempo = h('span', { class: 'num corta', style: { textAlign: 'right', minWidth: '150px' } }, '');
    const nav = h('div', { class: 'navegador', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo },
      h('div', { class: 'endereco' }, h('div', { class: 'semaforo', style: { paddingLeft: 0 } }, h('button', { onclick: fechar, title: 'Fechar', 'aria-label': 'Fechar' }), h('span'), h('span')),
        h('div', { class: 'url', title: url }, icone('cadeado'), h('span', { class: 'corta' }, url)),
        h('button', { class: 'btn icone fantasma fechar', onclick: fechar, 'aria-label': 'Fechar' }, icone('x'))),
      h('div', { class: 'palco' }, vista, ficha),
      h('div', { class: 'estado' }, prog, passos, tempo));
    atual = h('div', { class: 'explorer', onpointerdown: (ev) => { if (ev.target === atual) fechar(); } }, nav);
    document.body.append(atual);
    document.addEventListener('keydown', esc);
    return { vista, ficha, passos, prog, tempo };
  }

  function marcarPassos(el, lista, feitos) {
    el.replaceChildren();
    lista.forEach((p, i) => { if (i) el.append(icone('direita')); el.append(h('span', { class: i < feitos ? 'feito' : '' }, p)); });
  }

  function animar(m, lista, duracao, aoFim) {
    const t0 = performance.now();
    const passo = () => {
      const p = Math.min(1, (performance.now() - t0) / duracao);
      m.prog.firstChild.style.width = (p * 100).toFixed(1) + '%';
      marcarPassos(m.passos, lista, Math.floor(p * (lista.length - 1)) + (p >= 1 ? 1 : 0));
      if (p < 1 && atual) requestAnimationFrame(passo); else if (atual) aoFim();
    };
    requestAnimationFrame(passo);
  }

  function linhaFicha(dt, dd, dica) { return [h('dt', {}, dt), h('dd', { title: dica || (typeof dd === 'string' ? dd : '') }, dd)]; }

  function montarFicha(m, e, item) {
    const n = e.no, f = A.fonte(e.vinculo.fonte);
    const ext = R.extensao(n.nome);
    const noCache = S.cache.some(c => c.no === n);
    const estados = [f.tipo === 'gapi' ? (f.conectado ? 'Na conta Google' : 'Conta desconectada') : f.tipo === 'gdrive' ? (n.nuvem ? 'Só na nuvem' : 'Baixado no Mac') : (f.conectado ? 'No disco' : 'Disco desligado')];
    if (noCache) estados.push('com cópia temporária');
    if (n.emEdicao) estados.push('em edição');
    m.ficha.replaceChildren(
      h('h5', {}, n.nome),
      h('div', { class: 'locais' }, h('span', { class: 'origem' }, icone(window.UI.iconeDaFonte(f)), f.nome), n.emEdicao ? h('span', { class: 'etiqueta projeto', title: 'Desde ' + fmtData(n.emEdicao.desde) }, 'Em edição · ' + n.emEdicao.onde) : null),
      h('dl', {},
        linhaFicha('Tamanho', fmtBytes(n.tamanho || 0)),
        n.dims ? linhaFicha('Dimensões', n.dims) : null,
        n.duracao ? linhaFicha('Duração', n.duracao) : null,
        linhaFicha('Modificado', fmtData(n.mod)),
        linhaFicha('Estado', estados.join(' · ')),
        linhaFicha('Prévia', n.nuvem && f.tipo === 'gapi' && n.previaGoogle ? 'Miniatura do Google' : n.nuvem ? 'Nenhuma (só na nuvem)' : { webp: 'WebP 200 px', 'webp-animado': 'WebP animado', carrossel: 'Carrossel', pranchetas: 'Pranchetas', 'primeira-pagina': '1ª página', 'forma-de-onda': 'Forma de onda' }[R.previaPara(n.nome)] || 'Ícone'),
        f.tipo === 'gdrive' || f.tipo === 'gapi' ? linhaFicha('Conexão', f.tipo === 'gapi' ? 'API do Google' : 'Drive para computador') : null,
        linhaFicha('Hash', h('span', { class: 'mono' }, n.hash ? n.hash.slice(0, 12) + '…' : '—'), n.hash),
        linhaFicha('Caminho', e.caminho)),
      h('div', { class: 'acoes-ficha' },
        EDITAVEIS.includes(ext) ? (n.emEdicao
          ? h('button', { class: 'btn primario', title: 'Simula subir o arquivo editado: vira nova versão e a anterior é guardada', onclick: () => salvarDeVolta(e) }, icone('disquete'), 'Salvar de volta')
          : h('button', { class: 'btn primario', onclick: () => escolherEditor(e) }, icone('editar'), 'Editar')) : null,
        h('button', { class: 'btn', disabled: !f.conectado, onclick: () => abrir(e, { acao: 'baixar' }) }, icone('download'), 'Baixar'),
        botaoDrive(e, f),
        h('button', { class: 'btn perigo', disabled: !f.conectado || e.classe === 'oculto', title: 'Vai para a « Lixeira do perfil, com o caminho de onde saiu', onclick: () => confirmarLixeira(e) }, icone('lixeira'), 'Lixeira')));
  }

  function botaoDrive(e, f) {
    const d = S.drive.find(x => x.no === e.no);
    if (d) return h('button', { class: 'btn', title: d.destino, onclick: () => { fechar(); window.App.ir('drive'); } }, icone('nuvem'), d.estado === 'alterado' ? 'Alterado no Drive' : 'No Google Drive');
    return h('button', { class: 'btn', disabled: !f.conectado || e.classe === 'oculto', title: 'Envia direto do disco para o seu Drive, ligado ao original', onclick: () => enviarDrive(e) }, icone('nuvem'), 'Enviar ao Google Drive');
  }

  /* Envia ao Drive e mostra o andamento no próprio Explorer. */
  function enviarDrive(e, editar) {
    const d = A.drive.enviar(e.vinculo.id, e.caminho, editar);
    if (!atual) abrirVazio(e);
    const m = { vista: atual.querySelector('.vista'), ficha: atual.querySelector('.ficha'), passos: atual.querySelector('.passos'), prog: atual.querySelector('.barra-prog'), tempo: atual.querySelector('.estado > span') };
    if (!d.ok) return erro(m, { motivo: d.motivo, caminho: e.caminho });
    const ext = R.extensao(e.no.nome);
    m.vista.replaceChildren(h('div', { class: 'espera' }, h('div', { style: { color: 'var(--acento)' } }, icone('nuvem')),
      h('strong', { style: { color: '#fff', fontSize: '15px' } }, d.ja ? 'Já está no Google Drive' : editar && OFFICE[ext] ? 'Abrindo no ' + OFFICE[ext] : 'Enviando ao Google Drive'),
      h('span', {}, d.destino), h('span', {}, 'Aviso quando terminar, mesmo com o site fechado'),
      h('button', { class: 'btn', style: { marginTop: '6px' }, onclick: () => { fechar(); window.App.ir('drive'); } }, 'Acompanhar')));
    m.prog.className = 'barra-prog';
    m.prog.firstChild.style.width = '8%';
    marcarPassos(m.passos, ['Pedido', 'Agente', 'Disco → Google Drive'], 2);
    m.tempo.textContent = fmtBytes(d.bytes) + ' · ~' + fmtSegundos(A.tempoDeEnvio(d.bytes, 'cache')) + ' a ' + window.Dados.maquina.upload + ' Mb/s';
    if (!e.no.pasta) montarFicha(m, e);
  }

  function abrirVazio(e) {
    const m = moldura(e.nome, 'life-dev.online/app_explorer/' + e.caminho);
    m.ficha.append(h('h5', {}, e.nome), e.no.pasta ? h('span', { class: 'etiqueta projeto' }, 'Projeto') : null);
    return m;
  }

  function conteudo(m, e, item) {
    const n = e.no, t = R.tipoDoArquivo(n.nome);
    const ext = R.extensao(n.nome);
    m.vista.replaceChildren();
    if (t === 'imagem' && n.midia) m.vista.append(h('img', { src: n.midia, alt: n.nome }));
    else if (t === 'video' && n.midia) {
      const v = h('video', { src: n.midia, controls: true, autoplay: true, muted: true, loop: true, playsinline: true });
      let q = 'auto';
      const sel = () => suspenso([{ valor: 'auto', texto: 'Auto' }, { valor: '1080', texto: '1080p' }, { valor: '720', texto: '720p' }, { valor: '480', texto: '480p' }], q,
        (val) => { q = val; caixaQ.replaceChildren(sel()); }, { title: 'Qualidade do streaming (o Mac converte na hora com ffmpeg)' });
      const caixaQ = h('div', { class: 'qualidade' }, sel());
      m.vista.append(v, caixaQ);
    } else if (t === 'audio' && n.midia) m.vista.append(h('div', { style: { display: 'grid', gap: '18px', justifyItems: 'center', width: '100%' } }, h('img', { class: 'onda', src: n.previa, alt: '' }), h('audio', { src: n.midia, controls: true })));
    else if ((t === 'psd' || t === 'ai') && n.prancheta) m.vista.append(h('img', { src: n.prancheta, alt: n.nome }), h('div', { style: { position: 'absolute', bottom: '14px', color: '#cfd5e2', fontSize: '12px', background: 'rgba(0,0,0,.55)', padding: '2px 8px', borderRadius: '5px' } }, 'Prévia · ' + (t === 'psd' ? 'prancheta 1' : 'página 1')));
    else if (t === 'psd' || t === 'ai') m.vista.append(h('div', { class: 'previa-doc arte' }, n.nome.replace(/\.\w+$/, '')), h('div', { style: { position: 'absolute', bottom: '14px', color: '#9aa3b8', fontSize: '12px' } }, 'Prévia · ' + (t === 'psd' ? 'pranchetas' : 'páginas')));
    else if (t === 'pdf' || t === 'documento') m.vista.append(h('div', { class: 'previa-doc' }, h('b', {}, n.nome.replace(/\.\w+$/, '')), ...[90, 70, 85, 60, 92, 40, 75, 66].map(w => h('i', { style: { width: w + '%' } }))));
    else m.vista.append(h('div', { class: 'espera' }, icone(window.UI.iconeDoTipo(n.nome, e.classe)), n.nome));
    if (EDITAVEIS.includes(ext) && !n.emEdicao) m.vista.append(h('div', { style: { position: 'absolute', top: '12px', left: '12px' } }, h('span', { class: 'selo sem-ponto', title: 'O Integris não edita este formato por dentro' }, 'Só prévia')));
  }

  function erro(m, item) {
    m.vista.replaceChildren(h('div', { class: 'espera' }, h('div', { style: { color: 'var(--erro)' } }, icone('x')), h('strong', { style: { color: '#fff', fontSize: '15px' } }, item.motivo),
      item.caminho.split('/').some(x => R.ehOculto(x) || R.ehArquivado(x)) ? h('span', {}, 'Pedido não fica no histórico') : null));
    m.prog.className = 'barra-prog erro';
    m.prog.firstChild.style.width = '100%';
    m.tempo.textContent = 'Recusado pelo agente';
  }

  /* Abre (ou baixa) um item pelo Explorer. opts: { acao, editar } */
  function abrir(e, opts) {
    opts = opts || {};
    const acao = opts.acao || 'abrir';
    const ac = A.acessoAtual();
    const origem = opts.origem || ac.origem;
    const aparelho = opts.aparelho || ac.aparelho;
    const noMac = !opts.origem && S.acesso === 'mac';
    const caminhoWeb = A.nomeUsuario(e.vinculo.usuario).toLowerCase() + '/' + A.nomePerfil(e.vinculo.usuario, e.vinculo.perfil).toLowerCase() + '/' + e.caminho;
    const url = noMac ? 'Hackintosh · ' + A.raizAbsoluta(e.vinculo) + '/' + e.caminho
      : origem === 'lan' ? window.Dados.maquina.ipLocal + ' · Integris na rede de casa · ' + caminhoWeb + ' · ' + aparelho
      : 'life-dev.online/app_explorer/' + caminhoWeb + ' · ' + aparelho;
    const m = moldura(e.nome, url);
    const n = e.no;
    m.vista.append(h('div', { class: 'espera' }, n.previa && !n.nuvem ? h('img', { src: n.previa, alt: '' }) : icone('relogio'), origem === 'lan' ? 'Lendo do disco' : 'Pedindo ao Mac'));
    montarFicha(m, e);
    const item = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: acao === 'zip' ? 'baixar' : acao, origem, aparelho, editar: opts.editar });
    if (!item.ok) { marcarPassos(m.passos, ['Pedido', 'Agente'], 1); erro(m, item); return; }
    const lista = item.entrega === 'streaming' ? ['Pedido', 'Agente', 'ffmpeg → HLS', 'Tocando']
      : item.entrega === 'direto' ? (noMac ? ['Pedido', 'Lendo do disco do Mac', 'Pronto'] : ['Pedido', 'Mac pela rede de casa', 'Pronto'])
      : item.entrega === 'google' ? ['Pedido', 'Agente', 'HD → Google Drive', 'Pronto']
      : item.doCache ? ['Pedido', 'Cópia temporária', 'Pronto']
      : item.entrega === 'nuvem' ? ['Pedido', 'Agente', 'Drive do Mac baixa', 'Integris › Temporários', 'Pronto']
      : item.entrega === 'api' ? ['Pedido', 'Agente', 'Baixa pela API do Google', acao === 'baixar' ? 'Enviando' : 'Integris › Temporários', 'Pronto']
      : ['Pedido', 'Agente', 'Lendo do disco', acao === 'baixar' ? 'Enviando' : 'Integris › Temporários', 'Pronto'];
    const real = item.segundos || 0;
    m.tempo.textContent = (n.pasta ? 'ZIP' : fmtBytes(n.tamanho)) + ' · ' + (item.entrega === 'streaming' ? 'começa em ~2 s' : item.entrega === 'direto' ? (noMac ? 'no próprio Mac' : 'rede de casa, sem servidor') : fmtSegundos(real) + ' a ' + window.Dados.maquina.upload + ' Mb/s');
    m.tempo.title = 'Tempo real estimado pelo upload da internet de casa';
    animar(m, lista, Math.min(3200, Math.max(700, real * 1000)), () => {
      m.prog.className = 'barra-prog ok';
      if (acao === 'baixar') {
        m.vista.replaceChildren(h('div', { class: 'espera' }, h('div', { style: { color: 'var(--ok)' } }, icone('download')), h('strong', { style: { color: '#fff', fontSize: '15px' } }, n.pasta ? n.nome + '.zip pronto' : 'Download pronto'),
          opts.editar ? h('span', {}, 'Marcado em edição · ao subir de volta vira nova versão') : null));
      } else if (acao === 'google') {
        m.vista.replaceChildren(h('div', { class: 'espera' }, h('div', { style: { color: 'var(--ok)' } }, icone('nuvem')), h('strong', { style: { color: '#fff', fontSize: '15px' } }, 'Aberto no ' + OFFICE[R.extensao(n.nome)]), h('span', {}, 'Cópia em Meu Drive › Integris › Enviados')));
      } else conteudo(m, e, item);
      if (!n.pasta) montarFicha(m, e, item); else m.ficha.replaceChildren(h('h5', {}, n.nome), h('span', { class: 'etiqueta dev' }, 'DEV'));
    });
  }

  function escolherEditor(e) {
    const ext = R.extensao(e.no.nome);
    const google = OFFICE[ext];
    folha(fechar => h('div', { style: { display: 'grid', gap: '14px' } },
      h('h4', {}, icone('editar'), 'Onde editar ' + e.no.nome + '?'),
      h('div', { class: 'opcoes' },
        h('button', { class: 'opcao', disabled: !google, title: google ? 'O agente manda direto do HD para o seu Drive; depois você escolhe aplicar as alterações no PC' : 'O Google não edita este formato', onclick: () => { fechar(); enviarDrive(e, true); } },
          h('div', { class: 'ic-caixa' }, icone('nuvem')), h('div', {}, h('strong', {}, google || 'Google Drive'), h('span', {}, google ? 'Abre no navegador' : 'Indisponível para .' + ext)), icone('direita')),
        h('button', { class: 'opcao', onclick: () => { fechar(); abrir(e, { acao: 'baixar', editar: true }); } },
          h('div', { class: 'ic-caixa' }, icone('download')), h('div', {}, h('strong', {}, 'Baixar'), h('span', {}, 'Editar no ' + ({ psd: 'Photoshop', psb: 'Photoshop', ai: 'Illustrator', eps: 'Illustrator', xlsx: 'Excel', xls: 'Excel', docx: 'Word', doc: 'Word', pptx: 'PowerPoint', ppt: 'PowerPoint' }[ext] || 'app do computador'))), icone('direita'))),
      h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'))));
  }

  function salvarDeVolta(e) {
    const item = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'gravar', origem: 'lan' });
    if (!atual) return;
    const m = { vista: atual.querySelector('.vista'), ficha: atual.querySelector('.ficha'), passos: atual.querySelector('.passos'), prog: atual.querySelector('.barra-prog'), tempo: atual.querySelector('.estado > span') };
    if (!item.ok) return erro(m, item);
    m.prog.className = 'barra-prog';
    animar(m, ['Enviando', 'Agente', 'Grava no disco', 'Guarda a anterior'], 1400, () => {
      m.prog.className = 'barra-prog ok';
      m.vista.replaceChildren(h('div', { class: 'espera' }, h('div', { style: { color: 'var(--ok)' } }, icone('disquete')), h('strong', { style: { color: '#fff', fontSize: '15px' } }, 'Nova versão gravada'), h('span', {}, 'Anterior: ' + item.anterior)));
      montarFicha(m, e);
      m.tempo.textContent = 'Salvo no ' + A.fonte(e.vinculo.fonte).nome;
    });
  }

  function confirmarLixeira(e) {
    folha(f => h('div', { style: { display: 'grid', gap: '14px' } },
      h('h4', {}, icone('lixeira'), 'Mover para a « Lixeira?'),
      h('div', { class: 'mono', style: { color: 'var(--texto-2)', fontSize: '12px', wordBreak: 'break-all' } }, R.caminhoLixeira(e.caminho, e.vinculo && e.vinculo.perfil === '*' ? String(e.caminho).split('/')[0] : '')),
      h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: f }, 'Cancelar'),
        h('button', { class: 'btn perigo cheio l120', onclick: () => { f(); const it = A.pedir({ vinculo: e.vinculo.id, caminho: e.caminho, acao: 'apagar' }); if (it.ok) fechar(); } }, 'Mover'))));
  }

  /* Site estático: o agente entrega cada arquivo quando a página pede. */
  function abrirSite(e) {
    const m = moldura(e.nome, 'life-dev.online/app_explorer/site/' + e.no.nome + '/index.html');
    const arquivos = [];
    (function andar(n, cam) { for (const f of n.filhos || []) { const c = (cam ? cam + '/' : '') + f.nome; if (R.ehOculto(f.nome) || R.ehIgnorado(f.nome)) continue; if (f.pasta) andar(f, c); else if (/\.(html|css|js|svg|png|jpe?g)$/i.test(f.nome) && !/^capa\./.test(f.nome)) arquivos.push([c, f.tamanho]); } })(e.no, '');
    arquivos.sort((a, b) => (a[0] === 'index.html' ? -1 : b[0] === 'index.html' ? 1 : 0));
    const log = h('div', { class: 'lista', style: { width: 'min(420px, 90%)' } });
    m.vista.append(log);
    m.ficha.append(h('h5', {}, e.nome), h('span', { class: 'etiqueta dev' }, 'DEV'), h('div', { style: { fontSize: '12px', color: 'var(--texto-3)' } }, 'Arquivo por arquivo, direto do disco'));
    marcarPassos(m.passos, ['index.html'], 0);
    arquivos.forEach(([c, t], i) => setTimeout(() => {
      if (!atual) return;
      log.append(h('div', { class: 'linha', style: { animation: 'entrar .25s ease both' } }, h('div', { class: 'ic-caixa ok' }, icone('check')), h('div', { class: 'principal' }, h('strong', { class: 'mono' }, c)), h('span', { class: 'num', style: { color: 'var(--texto-3)', fontSize: '12px' } }, fmtBytes(t))));
      m.prog.firstChild.style.width = ((i + 1) / arquivos.length * 100) + '%';
      m.tempo.textContent = (i + 1) + ' de ' + arquivos.length + ' pedidos';
      if (i === arquivos.length - 1) { m.prog.className = 'barra-prog ok'; marcarPassos(m.passos, ['Site aberto'], 1); }
    }, 350 + i * 420));
  }

  window.Explorer = { abrir, abrirSite, enviarDrive, fechar, aberto: () => !!atual };
})();
