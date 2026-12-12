/* Tela Integris: como o Explorer enxerga as pastas de um perfil.
   Unificado (padrão): pastas de lugares diferentes aparecem como uma só. Por origem: cada pasta no lugar de onde vem. */
(function () {
  const { h, icone, suspenso, segmento, folha, fmtBytes, fmtData, iconeDoTipo, iconeDaFonte } = window.UI;
  const A = window.Agente, S = A.S, R = window.Regras;
  let itensVisiveis = [];
  const nav = { usuario: 'marlon', perfil: null, modo: 'junto', rel: '', vinculo: null, exibir: 'm' };

  function origemChip(v) {
    const f = A.fonte(v.fonte);
    return h('span', { class: 'origem compacta' + (f.conectado ? '' : ' off'), title: f.nome + (f.papel && f.tipo !== 'hd' ? ' · ' + f.papel : '') + (f.conectado ? '' : ' · desligado: só a prévia') }, icone(iconeDaFonte(f)), f.curto ? h('span', {}, f.curto) : null);
  }
  /* Vários locais num espaço fixo: até 3 selos curtos e "+N" com a lista completa na dica. */
  function origens(vs, max) {
    const unicos = [...new Map(vs.map(v => [v.fonte, v])).values()];
    max = max || 3;
    const mostrar = unicos.length > max ? unicos.slice(0, max - 1) : unicos;
    const resto = unicos.slice(mostrar.length);
    return h('span', { class: 'origens', title: unicos.map(v => A.fonte(v.fonte).nome + (A.fonte(v.fonte).papel && A.fonte(v.fonte).tipo !== 'hd' ? ' (' + A.fonte(v.fonte).papel + ')' : '')).join(' + ') },
      mostrar.map(origemChip), resto.length ? h('span', { class: 'origem compacta mais' }, '+' + resto.length) : null);
  }

  function miniatura(e) {
    const n = e.no, c = e.classe;
    const capaDev = c === 'dev' && (n.filhos || []).find(x => /^capa\.(jpe?g|png|webp)$/i.test(x.nome));
    if (c === 'oculto') return h('div', { class: 'miniatura oculto-mini' }, icone('cadeado'));
    if (c === 'pasta') return h('div', { class: 'miniatura pasta-mini' }, icone('pasta'));
    const pelaApi = e.vinculo && A.fonte(e.vinculo.fonte).tipo === 'gapi';
    if (n.nuvem && pelaApi && n.previaGoogle) return h('div', { class: 'miniatura', title: 'Miniatura do Google: nada foi baixado' }, h('img', { src: n.previa, alt: '', loading: 'lazy' }), h('div', { class: 'canto' }, h('span', { class: 'etiqueta' }, 'Google')));
    if (n.nuvem) return h('div', { class: 'miniatura nuvem', title: pelaApi ? 'O Google não tem miniatura deste tipo' : 'Só na nuvem: sem prévia para não forçar o download pelo Drive do Mac' }, icone('nuvem'));
    const src = c === 'projeto' ? n.capa : capaDev ? capaDev.previa : n.previa;
    const m = h('div', { class: 'miniatura' }, src ? h('img', { src, alt: '', loading: 'lazy', decoding: 'async' }) : icone(iconeDoTipo(n.nome, c)));
    const canto = h('div', { class: 'canto' });
    if (c === 'dev') canto.append(h('span', { class: 'etiqueta dev', title: 'Pacote DEV: nada dentro é listado' }, 'DEV'));
    if (c === 'fontes') canto.append(h('span', { class: 'etiqueta' }, 'Fontes'));
    if (e.duplicado) canto.append(h('span', { class: 'etiqueta dup', title: 'Mesmo hash em outro local' }, 'Duplicado'));
    if (n.emEdicao) canto.append(h('span', { class: 'etiqueta projeto', title: 'Em edição · ' + n.emEdicao.onde }, 'Em edição'));
    if (n.novo) canto.append(h('span', { class: 'etiqueta projeto' }, 'Novo'));
    if (canto.childNodes.length) m.append(canto);
    if (n.duracao) m.append(h('div', { class: 'canto-d' }, h('span', { class: 'duracao num' }, n.duracao)));
    if (c === 'projeto') {
      const p = R.lerProjeto(n.nome);
      m.append(h('div', { class: 'sobre' }, h('strong', { class: 'corta' }, p.titulo), h('span', {}, fmtData(p.data + 'T12:00:00') + ' · ' + (n.cliente || ''))));
    }
    return m;
  }

  function item(e, i) {
    const n = e.no;
    const c = e.classe || 'pasta';
    const projeto = c === 'projeto';
    const detalhe = e.pasta && !n ? '' :
      c === 'dev' ? 'Pacote ' + (R.lerPacoteDev(n.filhos).tipo) : c === 'fontes' ? (n.familias || 0).toLocaleString('pt-BR') + ' famílias' :
      c === 'oculto' ? 'Só em casa' : n.pasta ? (n.filhos || []).length + ' itens' : fmtBytes(n.tamanho);
    const chips = nav.modo === 'junto' ? origens(e.origens ? e.origens.map(o => o.vinculo) : [e.vinculo]) : null;
    const b = h('button', { class: 'item-arq' + (projeto ? ' largo projeto-capa' : ''), style: { '--i': i }, title: e.nome, onclick: () => abrir(e) },
      miniatura(e),
      projeto ? h('div', { class: 'nome' }, h('span', {}, chips, h('em', {}, (n.filhos || []).length + ' itens'))) :
        h('div', { class: 'nome' }, h('strong', {}, e.nome), h('span', {}, chips, h('em', {}, detalhe))));
    if (n && !n.pasta && ['video', 'audio'].includes(R.tipoDoArquivo(n.nome))) {
      const mini = b.querySelector('.miniatura');
      mini.append(h('span', { class: 'bt-player', role: 'button', tabindex: '0', title: 'Abrir no Integris Player', 'aria-label': 'Abrir no Integris Player',
        onclick: (ev) => { ev.stopPropagation(); window.App.aviso('Abrindo ' + n.nome + ' no Integris Player'); } }, icone('play'), 'Player'));
    }
    if (c === 'pasta' && !n) b.querySelector('.miniatura').title = e.origens.map(o => A.fonte(o.vinculo.fonte).nome).join(' + ');
    return b;
  }

  function abrir(e) {
    const ehPasta = e.pasta || (e.no && e.no.pasta);
    if (ehPasta && ['pasta', 'oculto', undefined].includes(e.classe)) { nav.rel = e.caminho; window.App.render(); return; }
    if (e.classe === 'projeto') { nav.rel = e.caminho; if (nav.modo === 'local') nav.vinculo = e.vinculo.id; window.App.render(); return; }
    if (e.classe === 'dev') return abrirDev(e);
    if (e.classe === 'fontes') return abrirFontes(e);
    window.Explorer.abrir(e, { lista: itensVisiveis });
  }

  function abrirDev(e) {
    const d = R.lerPacoteDev(e.no.filhos);
    const f = A.fonte(e.vinculo.fonte);
    folha(fechar => h('div', { style: { display: 'grid', gap: '14px' } },
      h('h4', {}, icone('codigo'), e.nome, h('span', { class: 'etiqueta dev' }, 'DEV')),
      h('dl', { style: { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 14px', margin: 0, fontSize: '12.5px' } },
        h('dt', { style: { color: 'var(--texto-3)' } }, 'Tipo'), h('dd', { style: { margin: 0 } }, { node: 'Node', git: 'Git', estatico: 'Site estático', wordpress: 'Tema WordPress', php: 'PHP' }[d.tipo]),
        h('dt', { style: { color: 'var(--texto-3)' } }, 'Detectado por'), h('dd', { class: 'mono', style: { margin: 0 } }, d.marca),
        h('dt', { style: { color: 'var(--texto-3)' } }, 'Local'), h('dd', { style: { margin: 0 } }, f.nome + ' › ' + e.caminho)),
      h('div', { style: { color: 'var(--texto-3)', fontSize: '12px' }, title: 'Ocultos e pastas ignoradas não vão no ZIP' }, '.env, .git, .htaccess, node_modules e dist não vêm junto'),
      h('div', { class: 'acoes' },
        h('button', { class: 'btn l120', onclick: fechar }, 'Fechar'),
        h('button', { class: 'btn l150', disabled: !d.abrir, title: d.abrir ? 'O agente entrega cada arquivo quando a página pede' : 'PHP e WordPress: só download', onclick: () => { fechar(); window.Explorer.abrirSite(e); } }, icone('globo'), 'Abrir site'),
        h('button', { class: 'btn primario l150', disabled: !f.conectado, title: f.conectado ? 'O agente compacta e envia' : 'HD desligado', onclick: () => { fechar(); window.Explorer.abrir(e, { acao: 'baixar' }); } }, icone('download'), 'Baixar ZIP'))));
  }

  function abrirFontes(e) {
    const familias = [['Onest', 'var(--fonte)', 'Sem serifa'], ['Georgia', 'Georgia, serif', 'Serifada'], ['Courier', '"Courier New", monospace', 'Mono'], ['Palatino', '"Palatino Linotype", Palatino, serif', 'Serifada'], ['Trebuchet', '"Trebuchet MS", sans-serif', 'Sem serifa'], ['Brush', '"Brush Script MT", cursive', 'Manuscrita']];
    const st = { frase: 'Integris guarda tudo no lugar', filtro: 'Todas' };
    folha(fechar => {
      const caixa = h('div', { style: { display: 'grid', gap: '14px' } });
      const desenhar = () => {
        const lista = familias.filter(x => st.filtro === 'Todas' || x[2] === st.filtro);
        caixa.replaceChildren(
          h('h4', {}, icone('fonte'), e.nome, h('span', { class: 'selo sem-ponto num' }, (e.no.familias || 0).toLocaleString('pt-BR') + ' famílias')),
          h('input', { type: 'text', id: 'frase-fontes', value: st.frase, 'aria-label': 'Frase de teste', oninput: (ev) => { st.frase = ev.target.value; caixa.querySelectorAll('.amostra').forEach(a => { a.textContent = st.frase || 'Aa'; }); } }),
          segmento(['Todas', 'Sem serifa', 'Serifada', 'Manuscrita', 'Mono'].map(x => ({ valor: x, texto: x })), st.filtro, (v) => { st.filtro = v; desenhar(); }, 'Estilo'),
          h('div', { class: 'lista' }, lista.map(x => h('div', { class: 'linha', style: { gridTemplateColumns: 'minmax(0,1fr) auto' } },
            h('div', { class: 'principal' }, h('span', {}, x[0] + ' · ' + x[2]), h('strong', { class: 'amostra', style: { fontFamily: x[1], fontSize: '19px', fontWeight: 400 } }, st.frase || 'Aa')),
            h('button', { class: 'btn l120', title: 'Ativa só esta família no Mac', onclick: (ev) => { ev.currentTarget.replaceChildren(icone('check'), 'Ativa'); ev.currentTarget.disabled = true; } }, 'Ativar')))),
          h('div', { class: 'acoes' }, h('button', { class: 'btn l120', onclick: fechar }, 'Fechar')));
        const inp = caixa.querySelector('input'); if (inp) inp.style.cssText = 'height:34px;border-radius:7px;border:1px solid var(--linha-forte);background:var(--superficie);color:var(--texto);padding:0 11px;font:inherit';
      };
      desenhar();
      return caixa;
    }, true);
  }

  /* Capa do cartão de perfil: a primeira prévia de imagem encontrada nas pastas dele. */
  function capaDoPerfil(vs) {
    for (const v of vs) {
      const raiz = A.noDoVinculo(v);
      const pilha = raiz ? [A.noDoVinculo(v, 'Imagens') || raiz, raiz] : [];
      while (pilha.length) {
        const n = pilha.shift();
        for (const f of n.filhos || []) {
          if (R.ehOculto(f.nome) || R.ehArquivado(f.nome)) continue;
          if (!f.pasta && f.previa && !f.nuvem && R.tipoDoArquivo(f.nome) === 'imagem') return f.previa;
          if (f.pasta && !f.biblioteca) pilha.push(f);
        }
      }
    }
    return null;
  }

  /* Capa sem foto: iniciais sobre uma cor própria de cada perfil. */
  function iniciais(nome) { return nome.split(/\s+/).filter(w => w.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase(); }
  function matiz(nome) { let x = 0; for (const c of nome) x = (x * 31 + c.charCodeAt(0)) % 360; return x; }

  function entrar(u, p) { Object.assign(nav, { usuario: u, perfil: p, rel: '', vinculo: null, modo: 'junto' }); window.App.render(true); }

  /* Tela inicial: todos os perfis, por usuário. */
  function renderPerfis(el) {
    const trocar = h('button', { class: 'troca-usuario', 'aria-haspopup': 'menu', title: 'Trocar de usuário' }, icone('usuario'), A.nomeUsuario(nav.usuario), icone('baixo'));
    trocar.addEventListener('click', () => window.UI.abrirMenu(trocar, S.usuarios.map(u => ({ valor: u.id, texto: u.nome, icone: 'usuario', desativado: !(u.titular || u.tutela), detalhe: u.titular || u.tutela ? u.perfis.length + (u.perfis.length > 1 ? ' perfis' : ' perfil') : 'não está sob sua tutela', dica: u.titular || u.tutela ? '' : 'Só a própria pessoa vê esses perfis' })), (v) => { nav.usuario = v; window.App.render(true); }, nav.usuario));
    el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Perfis'), trocar));
    S.usuarios.filter(u => u.id === nav.usuario).forEach((u, i) => {
      const cartoes = u.perfis.map((p, j) => {
        const vs = A.vinculosDoPerfil(u.id, p.id);
        const capa = vs.length ? capaDoPerfil(vs) : null;
        const fontes = [...new Set(vs.map(v => v.fonte))].map(id => A.fonte(id));
        // no app instalado, perfil sem pasta abre o menu para dar um local a ele (clique ou botão direito)
        const semLocal = !vs.length && window.Telas.nativo && window.Telas.nativo.menuSemPasta;
        const menu = (ev, ponto) => { ev.preventDefault(); window.Telas.nativo.menuSemPasta(ev.currentTarget, u, p, ponto); };
        return h('button', { class: 'cartao-perfil' + (vs.length ? '' : ' sem-pasta'), style: { '--i': j }, disabled: !vs.length && !semLocal, 'aria-haspopup': semLocal ? 'menu' : null,
          title: vs.length ? fontes.map(f => f.nome).join(' + ') : semLocal ? 'Dar um local a este perfil' : 'Nenhuma pasta com este perfil nos locais escolhidos',
          onclick: semLocal ? (ev) => menu(ev) : () => entrar(u.id, p.id),
          oncontextmenu: semLocal ? (ev) => menu(ev, { x: ev.clientX, y: ev.clientY }) : null },
          semLocal ? h('span', { class: 'mais-local', 'aria-hidden': 'true' }, icone('mais')) : null,
          h('div', { class: 'miniatura capa-perfil', style: capa ? null : { '--matiz': String(matiz(p.nome)) } },
            capa ? h('img', { src: capa, alt: '', loading: 'lazy' }) : h('span', { class: 'iniciais' }, iniciais(p.nome))),
          h('div', { class: 'nome' }, h('strong', {}, p.nome),
            h('span', {}, vs.length ? origens(vs, 3) : h('em', {}, 'Sem pasta'))));
      });
      el.append(h('div', { class: 'grade-perfis', style: { '--i': i + 1 } }, cartoes));
    });
  }

  /* Colunas (como no Finder): cada pasta escolhida abre a próxima coluna; arquivo mostra a prévia. */
  const navegavel = (e) => (e.pasta || (e.no && e.no.pasta)) && ['pasta', 'projeto', undefined].includes(e.classe);
  function listarEm(rel, vinculoId) {
    if (nav.modo === 'local' && vinculoId) return A.listarLocal(A.vinculo(vinculoId), rel);
    return A.listarJunto(nav.usuario, nav.perfil, rel);
  }
  function vistaColunas(vs) {
    const caixa = h('div', { class: 'colunas', style: { '--i': 4 } });
    const partes = nav.rel ? nav.rel.split('/') : [];
    const vinc = nav.modo === 'local' ? nav.vinculo : null;
    // primeira coluna em "Por origem" sem local escolhido: os locais
    if (nav.modo === 'local' && !vinc) {
      caixa.append(h('div', { class: 'coluna' }, vs.map(v => h('button', { class: 'col-item pasta', onclick: () => { nav.vinculo = v.id; nav.rel = ''; nav.selArquivo = null; window.App.render(); } },
        icone(iconeDaFonte(A.fonte(v.fonte))), h('span', { class: 'corta' }, A.fonte(v.fonte).nome + ' › ' + A.nomeVinculo(v)), icone('direita', 'col-seta')))));
    } else {
      for (let k = 0; k <= partes.length; k++) {
        const rel = partes.slice(0, k).join('/');
        const sel = partes[k];
        const itens = listarEm(rel, vinc);
        caixa.append(h('div', { class: 'coluna' }, itens.length ? itens.map(e => {
          const ehDir = navegavel(e);
          const ativo = ehDir ? e.nome === sel : nav.selArquivo === e.caminho;
          return h('button', { class: 'col-item' + (ehDir ? ' pasta' : '') + (ativo ? ' ativo' : ''), title: e.nome,
            onclick: () => { if (ehDir) { nav.rel = e.caminho; nav.selArquivo = null; } else { nav.rel = rel; nav.selArquivo = e.caminho; } window.App.render(); },
            ondblclick: () => { if (!ehDir) abrir(e); } },
            icone(ehDir ? 'pasta' : window.UI.iconeDoTipo(e.nome, e.classe)), h('span', { class: 'corta' }, e.nome),
            ehDir ? icone('direita', 'col-seta') : (e.classe === 'dev' ? h('span', { class: 'etiqueta dev' }, 'DEV') : null));
        }) : h('div', { class: 'col-vazia' }, 'Pasta vazia')));
      }
      // arquivo escolhido: coluna de prévia
      if (nav.selArquivo) {
        const e = listarEm(nav.rel, vinc).find(x => x.caminho === nav.selArquivo);
        if (e) {
          const n = e.no;
          caixa.append(h('div', { class: 'coluna previa-col' },
            h('div', { class: 'miniatura' }, n.previa && (!n.nuvem || n.previaGoogle) ? h('img', { src: n.previa, alt: '' }) : icone(window.UI.iconeDoTipo(n.nome, e.classe))),
            h('strong', {}, n.nome),
            h('div', { class: 'locais' }, origens([e.vinculo], 1)),
            h('dl', {}, h('dt', {}, 'Tamanho'), h('dd', {}, fmtBytes(A.tamanhoDe(n))), h('dt', {}, 'Atualizado'), h('dd', {}, fmtData(n.mod))),
            h('button', { class: 'btn primario', onclick: () => abrir(e) }, 'Abrir')));
        }
      }
    }
    requestAnimationFrame(() => { caixa.scrollLeft = caixa.scrollWidth; });
    return caixa;
  }

  /* Entrar num perfil pela lateral: abre em colunas. */
  function entrarColunas(u, p) {
    Object.assign(nav, { usuario: u, perfil: p, rel: '', vinculo: null, modo: 'junto', exibir: 'colunas', selArquivo: null });
    window.App.ir('perfil');
  }

  window.Telas.perfil = {
    entrarColunas,
    intro: () => nav.perfil && A.vinculosDoPerfil(nav.usuario, nav.perfil).length > 1
      ? 'Unificado mostra as pastas deste perfil que estão em lugares diferentes como se fossem uma só. Por origem separa cada pasta no lugar de onde ela vem. O selo em cada item diz onde o arquivo está de verdade.'
      : null,
    titulo: 'Perfis', icone: 'usuario', dica: 'Todos os perfis; ao entrar em um, as pastas dele aparecem juntas', nav,
    render(el) {
      if (!nav.perfil) return renderPerfis(el);
      const vs = A.vinculosDoPerfil(nav.usuario, nav.perfil);
      if (nav.modo === 'local' && nav.vinculo && !vs.some(v => v.id === nav.vinculo)) { nav.vinculo = null; nav.rel = ''; }
      if (vs.length <= 1 && nav.modo !== 'junto') { nav.modo = 'junto'; nav.vinculo = null; }


      el.append(
        h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, A.nomePerfil(nav.usuario, nav.perfil), h('small', { style: { fontSize: '14px', fontWeight: 500, color: 'var(--texto-3)', marginLeft: '8px' } }, A.nomeUsuario(nav.usuario))), h('div', { class: 'espaco' }), botaoCriarPastas(), seletorExibir()),
      );
      if (vs.length > 1) el.append(h('div', { class: 'barra-integris', style: { '--i': 1 } }, linhaVista(vs)));

      if (!vs.length) { el.append(h('div', { class: 'lista vazio', style: { '--i': 2 } }, 'Nenhuma pasta neste perfil')); return; }


      // caminho
      const raizNome = nav.modo === 'junto' ? nomePerfil() : (nav.vinculo ? A.fonte(A.vinculo(nav.vinculo).fonte).nome + ' › ' + A.nomeVinculo(A.vinculo(nav.vinculo)) : 'Origens');
      const partes = nav.rel ? nav.rel.split('/') : [];
      const cam = h('nav', { class: 'caminho', 'aria-label': 'Caminho', style: { '--i': 3 } });
      cam.append(h('button', { onclick: () => { nav.perfil = null; window.App.render(true); } }, 'Perfis'), icone('direita'));
      if (nav.modo === 'local' && nav.vinculo) cam.append(h('button', { onclick: () => { nav.vinculo = null; nav.rel = ''; window.App.render(); } }, 'Origens'), icone('direita'));
      cam.append(h('button', { onclick: () => { nav.rel = ''; window.App.render(); } }, raizNome));
      partes.forEach((p, i) => cam.append(icone('direita'), h('button', { onclick: () => { nav.rel = partes.slice(0, i + 1).join('/'); window.App.render(); } }, p)));
      el.append(cam);
      // dentro de um projeto: enviar o projeto inteiro ao Google Drive
      const projeto = partes.length && R.lerProjeto(partes[partes.length - 1]);
      if (projeto) {
        const vsDoProj = nav.modo === 'local' && nav.vinculo ? [A.vinculo(nav.vinculo)] : vs;
        const v = vsDoProj.find(x => A.noDoVinculo(x, nav.rel));
        const no = v && A.noDoVinculo(v, nav.rel);
        const d = no && S.drive.find(x => x.no === no);
        el.append(h('div', { class: 'lista', style: { '--i': 3 } }, h('div', { class: 'linha' },
          h('div', { class: 'ic-caixa acento' }, icone('calendario')),
          h('div', { class: 'principal' }, h('strong', {}, projeto.titulo), h('span', {}, fmtData(projeto.data + 'T12:00:00') + ' · ' + (no.cliente || '') + ' · ' + fmtBytes(A.tamanhoDe(no)))),
          h('div', { class: 'lado' }, d
            ? h('button', { class: 'btn l170', onclick: () => window.App.ir('drive') }, icone('nuvem'), d.estado === 'alterado' ? 'Alterado no Drive' : 'No Google Drive')
            : h('button', { class: 'btn primario l170', disabled: !A.fonte(v.fonte).conectado, title: 'Envia o projeto direto do disco para o seu Drive, ligado ao original', onclick: () => window.Explorer.enviarDrive({ no, vinculo: v, caminho: nav.rel, nome: no.nome, classe: 'projeto' }) }, icone('nuvem'), 'Enviar ao Drive')))));
      }

      let itens;
      if (nav.modo === 'local' && !nav.vinculo) {
        itens = vs.map(v => ({ nome: A.nomeVinculo(v), pasta: true, classe: 'pasta', vinculoRaiz: v, origens: [{ vinculo: v }] }));
      } else if (nav.modo === 'local') itens = A.listarLocal(A.vinculo(nav.vinculo), nav.rel);
      else itens = A.listarJunto(nav.usuario, nav.perfil, nav.rel);

      if (nav.exibir === 'colunas') { el.append(vistaColunas(vs)); return; }
      if (nav.exibir === 'lista' && itens.length) { el.append(listaDetalhada(itens)); return; }
      const grade = h('div', { class: 'grade tam-' + nav.exibir, style: { '--i': 4 } });
      itensVisiveis = itens.filter(x => !x.vinculoRaiz);
      itens.forEach((e, i) => {
        if (e.vinculoRaiz) {
          const v = e.vinculoRaiz, f = A.fonte(v.fonte);
          grade.append(h('button', { class: 'item-arq', style: { '--i': i }, onclick: () => { const w = document.querySelector('.vista-wrap'); if (w) trocarVista(w, 'local', v.id); else { nav.vinculo = v.id; nav.rel = ''; window.App.render(); } } },
            h('div', { class: 'miniatura pasta-mini' }, icone(iconeDaFonte(f))), h('div', { class: 'nome' }, h('strong', {}, e.nome), h('span', {}, origemChip(v)))));
        } else grade.append(item(e, i));
      });
      el.append(itens.length ? grade : h('div', { class: 'lista vazio', style: { '--i': 4 } }, 'Pasta vazia'));
    }
  };
  /* Controle Unificado | Por origem: destaque que desliza e ícones de três cartões (os locais)
     que se empilham (unificado) ou se separam com um pino em cada (por origem). */
  function controleVista() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const desenho = (tipo) => {
      const s = document.createElementNS(svgNS, 'svg');
      s.setAttribute('viewBox', '0 0 30 20'); s.setAttribute('class', 'vt-ic ' + tipo); s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<rect class="c1" x="1" y="6" width="8" height="10" rx="2"/><rect class="c2" x="11" y="6" width="8" height="10" rx="2"/><rect class="c3" x="21" y="6" width="8" height="10" rx="2"/>' +
        (tipo === 'origem' ? '<circle class="p1" cx="5" cy="2.6" r="1.8"/><circle class="p2" cx="15" cy="2.6" r="1.8"/><circle class="p3" cx="25" cy="2.6" r="1.8"/>' : '');
      return s;
    };
    const caixa = h('div', { class: 'vista-toggle', 'data-modo': nav.modo, role: 'radiogroup', 'aria-label': 'Como mostrar as pastas' },
      h('span', { class: 'vt-destaque', 'aria-hidden': 'true' }));
    [['junto', 'Unificado', 'unificado', 'As pastas de todos os lugares como uma só'], ['local', 'Por origem', 'origem', 'Cada pasta no lugar de onde vem (HD, Mac ou Google Drive)']].forEach(([valor, texto, tipo, dica]) => {
      caixa.append(h('button', { role: 'radio', 'aria-checked': String(nav.modo === valor), title: dica, onclick: () => {
        if (nav.modo === valor && !nav.vinculo) return;
        trocarVista(caixa.closest('.vista-wrap') || caixa, valor, null);
      } }, desenho(tipo), h('span', {}, texto)));
    });
    return caixa;
  }

  /* Anima antes de trocar: o controle desliza e os selos se juntam (unificado) ou se separam (por origem). */
  function trocarVista(wrap, modo, vinculoId) {
    wrap.dataset.modo = modo;
    wrap.querySelector('.vista-toggle').dataset.modo = modo;
    wrap.querySelectorAll('.vista-toggle button').forEach((b, i) => b.setAttribute('aria-checked', String((i === 0) === (modo === 'junto'))));
    wrap.querySelectorAll('.chips-locais .loc').forEach(c => c.classList.toggle('sel', c.dataset.v === vinculoId));
    wrap.classList.toggle('com-sel', !!vinculoId);
    const espera = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 480;
    setTimeout(() => { nav.modo = modo; nav.vinculo = vinculoId; nav.rel = ''; window.App.render(true); }, espera);
  }

  /* Controle e selos de local na mesma linha. */
  function linhaVista(vs) {
    const wrap = h('div', { class: 'vista-wrap vista-caixa' + (nav.modo === 'local' && nav.vinculo ? ' com-sel' : ''), 'data-modo': nav.modo });
    const chips = h('div', { class: 'chips-locais', role: 'group', 'aria-label': 'Locais deste perfil' });
    vs.forEach((v, i) => {
      const f = A.fonte(v.fonte);
      const sel = nav.modo === 'local' && nav.vinculo === v.id;
      chips.append(h('button', { class: 'loc' + (f.conectado ? '' : ' off') + (sel ? ' sel' : ''), 'data-v': v.id, style: { zIndex: String(vs.length - i) },
        title: f.nome + (f.papel && f.tipo !== 'hd' ? ' (' + f.papel + ')' : '') + ' · ' + A.raizAbsoluta(v) + (sel ? ' · clique para ver todos' : ' · ver só este local'),
        onclick: () => sel ? trocarVista(wrap, 'local', null) : trocarVista(wrap, 'local', v.id) },
        icone(iconeDaFonte(f)), h('span', { class: 'rot' }, f.curto)));
    });
    chips.append(h('span', { class: 'chips-legenda num' }, vs.length + (vs.length === 1 ? ' local' : ' locais')));
    wrap.append(controleVista(), h('span', { class: 'vista-divisor', 'aria-hidden': 'true' }), chips);
    return wrap;
  }

  /* Miniaturas pequenas, médias, grandes ou lista detalhada. */
  /* No app instalado: cria a pasta do perfil e todas as subpastas dele num local, de uma vez. */
  function botaoCriarPastas() {
    const N = window.Telas.nativo;
    if (!N || !N.criarPastas) return null;
    const u = S.usuarios.find(x => x.id === nav.usuario);
    const p = u && u.perfis.find(x => x.id === nav.perfil);
    if (!p) return null;
    return h('button', { class: 'btn', 'aria-haspopup': 'menu', title: 'Cria a » Triagem, a « Lixeira e todas as áreas deste perfil num local, já com os nomes certos. Não mexe no que já existe.',
      onclick: (ev) => N.criarPastas(ev.currentTarget, u, p) }, icone('pastaMais'), 'Criar pastas');
  }

  function seletorExibir() {
    const ops = [['p', 'grade-p', 'Miniaturas pequenas'], ['m', 'grade', 'Miniaturas médias'], ['g', 'grade-g', 'Miniaturas grandes'], ['lista', 'lista', 'Lista detalhada'], ['colunas', 'colunas', 'Colunas']];
    return h('div', { class: 'segmento exibir', role: 'radiogroup', 'aria-label': 'Exibição' },
      ops.map(([v, ic, nome]) => h('button', { 'aria-pressed': String(nav.exibir === v), 'aria-label': nome, title: nome, onclick: () => { nav.exibir = v; window.App.render(true); } }, icone(ic))));
  }

  /* Lista detalhada: última atualização, locais, tamanho total e por local. */
  function listaDetalhada(itens) {
    const partes = (e) => {
      if (e.vinculoRaiz) { const n = A.noDoVinculo(e.vinculoRaiz); return [{ v: e.vinculoRaiz, no: n }]; }
      if (e.origens) return e.origens.map(o => ({ v: o.vinculo, no: o.no || A.noDoVinculo(o.vinculo) }));
      return [{ v: e.vinculo, no: e.no }];
    };
    const linhas = itens.map((e, i) => {
      const ps = partes(e).filter(p => p.no);
      const total = ps.reduce((s, p) => s + A.tamanhoDe(p.no), 0);
      const mod = ps.map(p => p.no.mod).filter(Boolean).sort().pop();
      const porLocal = ps.length > 1 ? ps.map(p => (A.fonte(p.v.fonte).curto || A.fonte(p.v.fonte).nome) + ' ' + fmtBytes(A.tamanhoDe(p.no))).join(' · ') : '—';
      const n = e.no || {};
      const ehPasta = e.pasta || n.pasta;
      const ic = e.vinculoRaiz ? iconeDaFonte(A.fonte(e.vinculoRaiz.fonte)) : ehPasta && (e.classe === 'pasta' || e.classe === 'projeto') ? 'pasta' : window.UI.iconeDoTipo(e.nome, e.classe);
      const clicar = () => { if (e.vinculoRaiz) { const w = document.querySelector('.vista-wrap'); if (w) trocarVista(w, 'local', e.vinculoRaiz.id); } else abrir(e); };
      return h('tr', { style: { '--i': i }, tabindex: '0', onclick: clicar, onkeydown: (ev) => { if (ev.key === 'Enter') clicar(); } },
        h('td', { class: 'ld-nome' }, h('span', { class: 'ld-ic' + (ehPasta ? ' pasta' : '') }, icone(ic)), h('span', { class: 'corta' }, e.nome),
          e.classe === 'dev' ? h('span', { class: 'etiqueta dev' }, 'DEV') : null, e.duplicado ? h('span', { class: 'etiqueta dup' }, 'Duplicado') : null),
        h('td', { class: 'num' }, mod ? fmtData(mod) : '—'),
        h('td', {}, origens(ps.map(p => p.v), 3)),
        h('td', { class: 'num ld-dir' }, fmtBytes(total)),
        h('td', { class: 'num ld-local' }, porLocal));
    });
    return h('div', { class: 'lista-detalhada', style: { '--i': 4 } }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Nome'), h('th', {}, 'Atualizado'), h('th', {}, 'Locais'), h('th', { class: 'ld-dir' }, 'Tamanho'), h('th', {}, 'Por local'))),
      h('tbody', {}, linhas)));
  }

  function nomePerfil() { return A.nomeUsuario(nav.usuario) + ' · ' + A.nomePerfil(nav.usuario, nav.perfil); }
})();
