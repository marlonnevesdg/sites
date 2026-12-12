/* Página Publicar (Painéis, 12/12/2026): mandar cada painel para os aparelhos.
   No meio: o painel escolhido (publicar e quando foi), os aparelhos dele e os códigos abertos. À direita: conectar um
   aparelho (TV Android, TV Samsung, celular Android, iPhone ou PC), com os passos de cada um; clicar num aparelho abre
   ele à direita (nome, painel, desconectar).
   Exportar não compila nada: os apps (Android) são os mesmos para todos os painéis, feitos uma vez no GitHub; o aparelho
   pareado baixa o que foi publicado e se atualiza sozinho. O aparelho só recebe um token de leitura daquele painel
   (api/aparelho.php), nunca o login do Integris nem a chave do Drive. */
'use strict';

const PUBLICAR = (() => {
  const APARELHOS = {
    tv: ['TV Android', 'painelTv', 'TV com Android, TV box ou projetor'],
    samsung: ['TV Samsung', 'painelTv', 'Pelo navegador da TV'],
    celular: ['Celular Android', 'celular', 'App Painéis para Android'],
    iphone: ['iPhone', 'iphone', 'Na Tela de Início, pelo Safari'],
    pc: ['PC', 'pc', 'No Integris Launcher'],
    navegador: ['Navegador', 'pc', ''],
  };
  // os apps Android: os mesmos para todos os painéis (Release paineis-ultima do GitHub; o /baixar mostra também)
  const RELEASE = 'https://github.com/marlonnevesdg/sites/releases/download/paineis-ultima/';
  const APK = { tv: RELEASE + 'Paineis-TV.apk', celular: RELEASE + 'Paineis-Celular.apk' };
  const site = c => new URL(c, location.href).href;
  const BAIXAR = () => new URL('/baixar/#paineis', location.href).href;

  let painelSel = null, aparelhoSel = null, tipoSel = null, dados = { aparelhos: [], codigos: [] }, carregou = false, erro = '';
  let codigoGerado = null, aprovarCodigo = '', confirmar = false, ocupado = false, espera = 0, msg = '';

  const painel = () => MULTI.painel(painelSel) && !MULTI.painel(painelSel).arquivado ? painelSel : MULTI.atualId();
  const aparelho = () => dados.aparelhos.find(a => a.id === aparelhoSel);
  const tipoDoPainel = () => ({ tv: 'tv', pc: 'pc', celular: 'celular' })[MULTI.painel(painel()).tipo] || 'tv';
  const qr = texto => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
  const hora = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${doisDig(d.getHours())}:${doisDig(d.getMinutes())}`; };
  function visto(iso){
    const t = Date.parse(iso); if (!t) return 'nunca';
    const m = Math.round((Date.now() - t) / 6e4);
    if (m < 2) return 'agora'; if (m < 60) return `há ${m} min`;
    const h = Math.round(m / 60); if (h < 24) return `há ${h} h`;
    const d = new Date(t); return `em ${d.getDate()} ${MESES_C[d.getMonth()]}`;
  }

  /* ---------- servidor ---------- */
  async function buscar(){
    try { dados = await ONLINE.api('paineis.php?a=aparelhos'); erro = ''; }
    catch (e) { erro = 'Não deu para ler os aparelhos agora.'; console.error(e); }
    carregou = true;
  }
  // o servidor só conhece o painel que está no rascunho salvo
  const garantirSalvo = () => MULTI.ehPrincipal(painel()) ? null : SALVAR.gravarAgora(D);
  async function chamar(rota, corpo){
    ocupado = true; msg = ''; render(true);
    try { await garantirSalvo(); const r = await ONLINE.api(rota, corpo); return r; }
    catch (e) { msg = (e && e.message) || 'Não deu certo. Tente de novo.'; console.error(e); return null; }
    finally { ocupado = false; }
  }
  // atualiza a lista sozinho enquanto a página está aberta (mais depressa com um código esperando o aparelho)
  function vigiar(){
    clearTimeout(espera);
    if (secao !== 'publicar') return;
    espera = setTimeout(async () => {
      if (secao !== 'publicar' || document.hidden){ vigiar(); return; }
      const antes = JSON.stringify(dados);
      await buscar();
      if (codigoGerado && !dados.codigos.some(c => c.codigo === codigoGerado.codigo)){ msg = 'Aparelho conectado.'; codigoGerado = null; }
      if (JSON.stringify(dados) !== antes) render(true);
      vigiar();
    }, codigoGerado ? 3000 : 20000);
  }

  /* ---------- publicar ---------- */
  async function publicar(id){
    try {
      if (MULTI.ehPrincipal(id)){ await window.publicar('principal'); return; }
      else { ocupado = true; render(true); await MULTI.publicar(id); animar($('#salvar'), 'anim-pula'); }
    } catch (e) { msg = (e && e.message) || 'Não publicou. Tente de novo.'; console.error(e); }
    ocupado = false;
    renderPublicar();
    if (secao === 'publicar') render(true);
  }

  /* ---------- meio: o painel e os aparelhos ---------- */
  function linhaAparelho(a){
    const [n, ic] = APARELHOS[a.tipo] || APARELHOS.navegador;
    const meta = [n, a.versao && `app ${a.versao}`, a.revogado ? `desconectado em ${dataBR(a.revogado.slice(0, 10))}` : `visto ${visto(a.visto)}`].filter(Boolean).join(' · ');
    return `<button type="button" class="linha com-mini${a.id === aparelhoSel ? ' on' : ''}${a.revogado ? ' arquivada' : ''}" data-ap-id="${esc(a.id)}">
      <span class="l-mini">${ICONES[ic] || ICONES.tv}</span>
      <span class="l-txt"><b class="l-nome"><span>${esc(a.nome || n)}</span></b><small>${esc(meta)}</small></span>
      <span class="l-marcas"></span><span class="tags">${a.revogado ? '<i class="so-inicio">Sem acesso</i>' : `<i>${esc(MULTI.painel(a.painel)?.nome || 'Painel apagado')}</i>`}</span></button>`;
  }
  function renderLista(){
    const id = painel(), p = MULTI.painel(id), pend = MULTI.pendente(id), quando = MULTI.publicadoEm(id);
    const meus = dados.aparelhos.filter(a => a.painel === id && !a.revogado), fora = dados.aparelhos.filter(a => a.painel === id && a.revogado);
    const codigos = dados.codigos.filter(c => c.painel === id);
    $('#lista').classList.remove('galeria', 'galeria-larga');
    $('#lista').innerHTML = `
      <div class="pb-cartao">
        <span class="l-mini">${MULTI.tipoIcone(p.tipo)}</span>
        <span class="l-txt"><b>${esc(p.nome)}</b><small>${esc(MULTI.tipoNome(p.tipo))}${MULTI.ehPrincipal(id) ? ' · Principal' : ''}</small></span>
        <div class="situacao ${!quando ? '' : pend ? 'aviso' : 'ok'}"><i></i><span>${!quando ? 'Nunca publicado' : pend ? 'Alterações não publicadas' : `Publicado ${quando.slice(0, 10) === hojeISO() ? 'hoje às ' + hora(quando) : 'em ' + dataBR(quando.slice(0, 10))}`}</span></div>
        <button type="button" class="btn-primario pb-publicar" data-pb-publicar="${esc(id)}"${ocupado ? ' disabled' : ''}>${ICONES.publicar}<span>Publicar</span></button>
      </div>
      ${msg ? `<div class="pb-msg">${esc(msg)}</div>` : ''}
      <h4 class="lista-sub">${ICONES.transmitir}<span>Aparelhos deste painel</span></h4>
      ${!carregou ? '<div class="pb-vazio">Lendo os aparelhos…</div>' : erro ? `<div class="pb-vazio">${esc(erro)}</div>` : meus.length ? meus.map(linhaAparelho).join('') : '<div class="pb-vazio">Nenhum aparelho ainda. Use Conectar um aparelho.</div>'}
      ${codigos.length ? `<h4 class="lista-sub">${ICONES.relogio}<span>Códigos esperando o aparelho</span></h4>${codigos.map(c => `<div class="linha-feriado pb-codigo"><i>${ICONES.relogio}</i><span><b>${esc(c.codigo.replace(/(\d{3})(\d{3})/, '$1 $2'))}</b><small>${esc((APARELHOS[c.tipo] || APARELHOS.navegador)[0])} · vale até ${hora(c.vence)}</small></span><button type="button" class="btn" data-pb-cancelar="${esc(c.codigo)}">Cancelar</button></div>`).join('')}` : ''}
      ${fora.length ? `<h4 class="lista-sub">${ICONES.desconectar}<span>Desconectados</span></h4>${fora.map(linhaAparelho).join('')}` : ''}`;
  }

  /* ---------- direita: conectar um aparelho, ou o aparelho escolhido ---------- */
  function passos(tipo, id){
    const pid = encodeURIComponent(id);
    const codigo = `<div class="campo"><span>Código que aparece na tela do aparelho</span>
        <div class="pb-aprovar"><div class="entrada curta"><input type="text" inputmode="numeric" maxlength="7" placeholder="000 000" data-pb-codigo value="${esc(aprovarCodigo)}"></div>
        <button type="button" class="btn-primario" data-pb-aprovar${ocupado ? ' disabled' : ''}>${ICONES.check}<span>Aprovar</span></button></div></div>
      <div class="campo"><span>Ou digite no aparelho um código daqui</span>
        ${codigoGerado ? `<div class="pb-gerado"><b>${esc(codigoGerado.codigo.replace(/(\d{3})(\d{3})/, '$1 $2'))}</b><small>Vale até ${hora(codigoGerado.vence)}. Esta página avisa quando o aparelho conectar.</small></div>`
          : `<button type="button" class="btn" data-pb-gerar>${ICONES.mais}Gerar código</button>`}</div>`;
    const qrBloco = (link, legenda) => `<div class="pb-qr"><span class="pb-qr-img">${qr(link)}</span><span><small>${esc(legenda)}</small><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link.replace(/^https?:\/\//, ''))}</a></span></div>`;
    if (tipo === 'tv') return `<ol class="pb-passos">
        <li>Na TV, instale e abra o app <b>Painéis TV</b>. Para baixar, use o app Downloader (Play Store) com o endereço abaixo, ou um pendrive.</li>
        <li>O app mostra um código. Aprove aqui, ou digite no app o código gerado aqui.</li>
        <li>Pronto: a TV abre o painel e continua mostrando o último publicado mesmo sem internet.</li></ol>
      ${qrBloco(BAIXAR(), 'Baixar o app (o mesmo para todos os painéis)')}
      <div class="arq-botoes"><a class="btn" href="${APK.tv}">${ICONES.baixar}Baixar o APK</a></div>${codigo}`;
    if (tipo === 'samsung') return `<ol class="pb-passos">
        <li>Na TV, abra o navegador (Internet) e entre no endereço abaixo.</li>
        <li>A tela mostra um código. Aprove aqui, ou digite lá o código gerado aqui.</li>
        <li>Deixe a página aberta em tela cheia. O app para Tizen fica para depois.</li></ol>
      ${qrBloco(site('../tela/'), 'Endereço para abrir na TV')}${codigo}`;
    if (tipo === 'celular') return `<ol class="pb-passos">
        <li>No celular, baixe e instale o app <b>Painéis</b> pelo QR abaixo (permita instalar de fora da Play Store).</li>
        <li>O app mostra um código. Aprove aqui, ou digite no app o código gerado aqui.</li>
        <li>O painel fica de pé, funciona sem internet e se atualiza sozinho, mesmo com o app fechado.</li></ol>
      ${qrBloco(APK.celular, 'Baixar o app no celular')}${codigo}`;
    if (tipo === 'iphone') return `<ol class="pb-passos">
        <li>No iPhone, abra o endereço abaixo no <b>Safari</b> (leia o QR com a câmera).</li>
        <li>Toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>. Abra pelo ícone novo.</li>
        <li>Ele mostra um código. Aprove aqui, ou digite lá o código gerado aqui.</li></ol>
      ${qrBloco(site('../tela/celular.html'), 'Endereço para abrir no iPhone')}${codigo}`;
    // PC: pelo Integris Launcher, com o login do Integris (sem código)
    const app = site('../app/?painel=' + pid);
    return `<ol class="pb-passos">
        <li>No PC, abra o painel no <b>Integris Launcher</b>: ele guarda tudo e abre mesmo sem internet.</li>
        <li>Sem o Launcher, baixe em life-dev.online/baixar, ou abra o endereço abaixo no navegador (com o login do Integris).</li></ol>
      <div class="arq-botoes"><a class="btn" href="integris://apps/app_painel/app/?painel=${pid}">${ICONES.pc}Abrir no Integris Launcher</a><a class="btn" href="${esc(app)}" target="_blank" rel="noopener">${ICONES.link}Abrir no navegador</a></div>
      <div class="arq-botoes"><a class="btn" href="${esc(new URL('/baixar/', location.href).href)}" target="_blank" rel="noopener">${ICONES.baixar}Baixar o Integris Launcher</a></div>`;
  }
  function renderLado(){
    const ed = $('#editor'), a = aparelho();
    if (a){
      const [n, ic] = APARELHOS[a.tipo] || APARELHOS.navegador;
      ed.innerHTML = `<div class="ed-cab"><span class="ed-icone">${ICONES[ic] || ICONES.tv}</span><b>${esc(a.nome || n)}</b></div>
        <div class="ed-corpo">
          <label class="campo"><span>Nome</span><div class="entrada"><input type="text" maxlength="40" data-pb-nome value="${esc(a.nome)}" spellcheck="false"${a.revogado ? ' disabled' : ''}></div></label>
          ${a.revogado ? '' : `<div class="campo"><span>Mostra o painel</span><div class="chips">${MULTI.ativos().map(p => `<button type="button" class="chip${p.id === a.painel ? ' on' : ''}" data-pb-mover="${esc(p.id)}">${MULTI.tipoIcone(p.tipo)}${esc(p.nome)}</button>`).join('')}</div></div>`}
          <div class="campo"><span>Aparelho</span><div class="leitura">${esc([n, a.app, a.versao && `versão ${a.versao}`].filter(Boolean).join(' · '))}</div></div>
          <div class="campo"><span>Última sincronização</span><div class="leitura">${a.revogado ? 'Desconectado: não recebe mais nada' : esc(visto(a.visto))}${a.criado ? ` · conectado em ${esc(dataBR(a.criado.slice(0, 10)))}` : ''}</div></div>
          ${msg ? `<div class="pb-msg">${esc(msg)}</div>` : ''}
        </div>
        <div class="ed-pe">${a.revogado ? `<button type="button" class="btn" data-pb-voltar>${ICONES.voltarLista}Voltar</button>` : confirmar
          ? `<span class="ed-pergunta">${ICONES.desconectar}Desconectar este aparelho?</span><button type="button" class="btn" data-pb-nao>Cancelar</button><button type="button" class="btn btn-perigo" data-pb-desconectar>Desconectar</button>`
          : `<button type="button" class="btn" data-pb-voltar>${ICONES.voltarLista}Conectar outro</button><button type="button" class="btn btn-perigo" data-pb-confirmar>${ICONES.desconectar}Desconectar</button>`}</div>`;
      return;
    }
    const tipo = tipoSel || ({ tv: 'tv', pc: 'pc', celular: 'celular' })[tipoDoPainel()];
    const p = MULTI.painel(painel());
    ed.innerHTML = `<div class="ed-cab"><span class="ed-icone">${ICONES.transmitir}</span><b>Conectar um aparelho</b></div>
      <div class="ed-corpo">
        <div class="campo"><span>Aparelho que vai mostrar ${esc(p.nome)}</span><div class="chips">${['tv', 'samsung', 'celular', 'iphone', 'pc'].map(t => `<button type="button" class="chip${t === tipo ? ' on' : ''}" data-pb-tipo="${t}">${ICONES[APARELHOS[t][1]]}${APARELHOS[t][0]}</button>`).join('')}</div></div>
        ${passos(tipo, painel())}
        ${msg ? `<div class="pb-msg">${esc(msg)}</div>` : ''}
      </div>`;
  }

  // chips do topo: os painéis (o escolhido aqui é o que se publica e se conecta)
  function renderTopoPublicar(){
    const id = painel();
    $('#filtro').innerHTML = MULTI.ativos().length > 1 ? MULTI.ativos().map(p => `<button type="button" class="chip${p.id === id ? ' on' : ''}" data-pb-painel="${esc(p.id)}">${MULTI.tipoIcone(p.tipo)}${esc(p.nome)}</button>`).join('') : '';
    $('#ordem').style.display = 'none';
    $('#sub-linha').hidden = MULTI.ativos().length < 2;
  }

  function render(quieto){
    if (secao !== 'publicar') return;
    renderTopoPublicar(); renderLista(); renderLado();
    if (!quieto) animar($('#editor'), 'anim-troca');
  }

  async function abrir(manter){
    if (!manter){ painelSel = MULTI.atualId(); aparelhoSel = null; confirmar = false; msg = ''; }
    render();
    await buscar();
    render(true);
    vigiar();
  }

  /* ---------- cliques ---------- */
  document.addEventListener('click', async ev => {
    if (secao !== 'publicar') return;
    const t = ev.target;
    const pp = t.closest('[data-pb-painel]');
    if (pp){ painelSel = pp.dataset.pbPainel; MULTI.escolher(painelSel); aparelhoSel = null; tipoSel = null; codigoGerado = null; msg = ''; renderMenu(); renderPublicar(); render(); return; }
    const pub = t.closest('[data-pb-publicar]');
    if (pub){ publicar(pub.dataset.pbPublicar); return; }
    const la = t.closest('[data-ap-id]');
    if (la){ aparelhoSel = la.dataset.apId; confirmar = false; msg = ''; render(); return; }
    const tp = t.closest('[data-pb-tipo]');
    if (tp){ tipoSel = tp.dataset.pbTipo; msg = ''; renderLado(); return; }
    if (t.closest('[data-pb-voltar]')){ aparelhoSel = null; confirmar = false; msg = ''; render(); return; }
    if (t.closest('[data-pb-confirmar]')){ confirmar = true; renderLado(); return; }
    if (t.closest('[data-pb-nao]')){ confirmar = false; renderLado(); return; }
    if (t.closest('[data-pb-desconectar]')){
      const r = await chamar('paineis.php?a=desconectar', { id: aparelhoSel });
      confirmar = false;
      if (r){ msg = 'Desconectado: o aparelho não recebe mais nada.'; await buscar(); }
      render(true); return;
    }
    const mv = t.closest('[data-pb-mover]');
    if (mv){
      const r = await chamar('paineis.php?a=aparelho', { id: aparelhoSel, painel: mv.dataset.pbMover });
      if (r){ msg = `Agora mostra ${MULTI.painel(mv.dataset.pbMover)?.nome}. Ele troca na próxima sincronização.`; await buscar(); }
      render(true); return;
    }
    if (t.closest('[data-pb-gerar]')){
      const tipo = tipoSel || tipoDoPainel();
      const r = await chamar('paineis.php?a=codigo', { painel: painel(), tipo });
      if (r?.codigo){ codigoGerado = r; await buscar(); }
      render(true); vigiar(); return;
    }
    if (t.closest('[data-pb-aprovar]')){
      const codigo = ($('[data-pb-codigo]')?.value || '').replace(/\D/g, '');
      if (codigo.length !== 6){ msg = 'O código tem 6 números.'; renderLado(); return; }
      const tipo = tipoSel || tipoDoPainel();
      const nome = `${APARELHOS[tipo]?.[0] || 'Aparelho'} · ${MULTI.painel(painel()).nome}`.slice(0, 40);
      const r = await chamar('paineis.php?a=aprovar', { codigo, painel: painel(), nome });
      if (r?.aparelho){ aprovarCodigo = ''; msg = 'Aprovado: o aparelho abre o painel em alguns segundos.'; await buscar(); aparelhoSel = r.aparelho.id; }
      render(true); return;
    }
    const cc = t.closest('[data-pb-cancelar]');
    if (cc){
      await chamar('paineis.php?a=cancelar', { codigo: cc.dataset.pbCancelar });
      if (codigoGerado?.codigo === cc.dataset.pbCancelar) codigoGerado = null;
      await buscar(); render(true); return;
    }
  });
  document.addEventListener('input', ev => {
    if (secao !== 'publicar') return;
    const c = ev.target.closest('[data-pb-codigo]');
    if (c){ aprovarCodigo = c.value; return; }
  });
  // nome do aparelho: grava ao sair do campo (ou Enter)
  document.addEventListener('change', async ev => {
    if (secao !== 'publicar') return;
    const n = ev.target.closest('[data-pb-nome]');
    if (!n || !aparelho() || n.value.trim() === aparelho().nome) return;
    const r = await chamar('paineis.php?a=aparelho', { id: aparelhoSel, nome: n.value.trim() });
    if (r) await buscar();
    render(true);
  });
  document.addEventListener('keydown', ev => {
    if (secao !== 'publicar' || ev.key !== 'Enter') return;
    if (ev.target.closest('[data-pb-nome]')) ev.target.blur();
    if (ev.target.closest('[data-pb-codigo]')) $('[data-pb-aprovar]')?.click();
  });

  // QR da TV (admin/#aprovar=<código>): abre a página com o código já escrito
  function aprovarDoLink(codigo){ aprovarCodigo = codigo; history.replaceState(null, '', location.pathname + '#publicar'); }

  return { abrir, publicar, aprovarDoLink };
})();
