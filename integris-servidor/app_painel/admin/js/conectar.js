/* Conectar celular (Marlon, 21/11/2026): botão do menu do Admin, logo abaixo de Controle remoto. Abre uma janela com o QR
   do link do controle pelo celular (o celular de verdade, no mesmo Wi-Fi, vira o controle da TV aberta neste PC).
   Quem gera o link é o servidor deste PC (admin/controle-celular.js, aberto por "Controle pelo celular.cmd"); desligado,
   a janela diz como abrir e se atualiza sozinha quando ele liga. "Gerar novo link" troca o código: o link antigo para de valer.
   QR: qrcode-generator (Kazuhiko Arase, MIT), em admin/js/qrcode.js. */
'use strict';

Object.assign(ICONES, {
  qr: _s('<path fill-rule="evenodd" d="M1 2.2A1.2 1.2 0 0 1 2.2 1h2.6A1.2 1.2 0 0 1 6 2.2v2.6A1.2 1.2 0 0 1 4.8 6H2.2A1.2 1.2 0 0 1 1 4.8Zm1.6.4v1.8h1.8V2.6ZM8 2.2A1.2 1.2 0 0 1 9.2 1h2.6A1.2 1.2 0 0 1 13 2.2v2.6A1.2 1.2 0 0 1 11.8 6H9.2A1.2 1.2 0 0 1 8 4.8Zm1.6.4v1.8h1.8V2.6ZM1 9.2A1.2 1.2 0 0 1 2.2 8h2.6A1.2 1.2 0 0 1 6 9.2v2.6A1.2 1.2 0 0 1 4.8 13H2.2A1.2 1.2 0 0 1 1 11.8Zm1.6.4v1.8h1.8V9.6Z"/><rect x="8" y="8" width="2.2" height="2.2" rx=".5"/><rect x="10.8" y="8" width="2.2" height="2.2" rx=".5"/><rect x="8" y="10.8" width="2.2" height="2.2" rx=".5"/><rect x="10.8" y="10.8" width="2.2" height="2.2" rx=".5"/>'),
});

const CONECTAR = (() => {
  const SERVIDOR = 'http://127.0.0.1:8765';
  let caixa = null, espera = 0, info = null, visto = '';

  function abrir(){
    if (caixa) return;
    caixa = document.createElement('div');
    caixa.id = 'conectar';
    document.body.appendChild(caixa);
    visto = ''; info = null;
    desenhar();
    buscar();
  }
  function fechar(){
    if (!caixa) return;
    clearTimeout(espera);
    caixa.remove(); caixa = null;
  }

  // pergunta ao servidor deste PC; repete enquanto a janela estiver aberta (mostra quando ele liga e quantos celulares)
  // versão online (life-dev, 23/11/2026): o link leva ao controle pela internet (admin/controle.html?c=<código>), sem
  // servidor no PC; o código vem de api/controle.php e "Gerar novo link" troca ele
  const ONLINE_ = typeof ONLINE !== 'undefined';
  const linkOnline = codigo => ({ link: `${location.origin}${ONLINE.base}admin/controle.html?c=${encodeURIComponent(codigo)}`, online: true });
  async function buscar(){
    clearTimeout(espera);
    if (ONLINE_){
      try { info = linkOnline((await ONLINE.api('controle.php')).codigo); } catch { info = null; }
      if (caixa) desenhar();
      return;
    }
    try { info = await (await fetch(SERVIDOR + '/info', { cache: 'no-store' })).json(); }
    catch { info = null; }
    if (!caixa) return;
    desenhar();
    espera = setTimeout(buscar, info ? 3000 : 2000);
  }

  function qr(texto){
    const q = qrcode(0, 'M');
    q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }

  function desenhar(){
    const chave = info ? `${info.link}|${info.tv}|${info.celulares}` : 'off';
    if (chave === visto) return;   // nada mudou: não redesenha (o QR não pisca)
    visto = chave;
    const n = info?.celulares || 0;
    caixa.innerHTML = `<div class="cn-caixa" role="dialog" aria-label="Conectar celular">
      <header><span class="cn-ic">${ICONES.qr}</span><b>Conectar celular</b><button type="button" class="btn-icone" data-cn-fechar title="Fechar">${ICONES.fechar}</button></header>
      ${info ? `
        <div class="cn-qr">${qr(info.link)}</div>
        <p class="cn-dica">${info.online ? 'Aponte a câmera do celular. Funciona em qualquer rede, com a TV aberta no Painel online.' : 'Aponte a câmera do celular. Ele precisa estar no mesmo Wi-Fi deste PC.'}</p>
        <div class="cn-link"><code>${esc(info.link)}</code><button type="button" class="cn-btn" data-cn-copiar>Copiar</button></div>
        <div class="cn-rodape">
          <span>${info.online ? 'O link vale até gerar outro' : `<i class="${info.tv ? 'on' : ''}"></i>${info.tv ? 'TV aberta' : 'Nenhuma TV aberta'} · ${n === 1 ? '1 celular' : `${n} celulares`}`}</span>
          <button type="button" class="cn-btn" data-cn-novo title="Troca o código: o link antigo para de funcionar">Gerar novo link</button>
        </div>` : `
        <div class="cn-off">
          ${ONLINE_ ? `<b>Não deu para gerar o link</b>
          <p>Feche e abra de novo. Se continuar, confira a internet.</p>` : `<b>O controle pelo celular está desligado</b>
          <p>Abra <strong>Controle pelo celular</strong> na pasta do projeto e deixe a janela aberta. Esta tela atualiza sozinha.</p>
          <div class="cn-girando"></div>`}
        </div>`}
    </div>`;
  }

  document.addEventListener('click', async ev => {
    if (!caixa) return;
    if (ev.target === caixa || ev.target.closest('[data-cn-fechar]')) return fechar();
    const cp = ev.target.closest('[data-cn-copiar]');
    if (cp && info){
      try { await navigator.clipboard.writeText(info.link); cp.textContent = 'Copiado'; }
      catch { getSelection().selectAllChildren($('.cn-link code', caixa)); }
      setTimeout(() => { if (cp.isConnected) cp.textContent = 'Copiar'; }, 1500);
      return;
    }
    if (ev.target.closest('[data-cn-novo]')){
      try { info = ONLINE_ ? linkOnline((await ONLINE.api('controle.php', {})).codigo) : await (await fetch(SERVIDOR + '/novo', { method: 'POST' })).json(); } catch {}
      desenhar();
    }
  });
  document.addEventListener('keydown', ev => { if (caixa && ev.key === 'Escape'){ ev.stopPropagation(); fechar(); } }, true);

  return { abrir, fechar };
})();
