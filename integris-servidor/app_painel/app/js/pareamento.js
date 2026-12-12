/* Pareamento: a TV mostra um código e um QR; a pessoa aprova no celular (Integris) e escolhe quais painéis esta TV pode exibir.
   A TV nunca recebe senha nem o sistema completo. Demonstração: OK ou clique aprova. */
'use strict';

function telaPareamento(aoAprovar){
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  const p = el(`<div id="pareamento" class="camada">
    <div class="par-caixa vidro">
      <div class="par-lado">
        <div class="par-marca">${ICONES.tv}<b>Integris</b><span>Painel Info</span></div>
        <div class="par-codigo">${codigo.slice(0, 3)} ${codigo.slice(3)}</div>
        <div class="par-passos"><span>${ICONES.celular} Integris</span><span>${ICONES.ajustes} Telas</span><span>${ICONES.check} Aprovar</span></div>
        <button type="button" class="par-aprovar" data-foco>${ICONES.check} Aprovar</button>
      </div>
      <div class="par-qr">${IMG.qr(codigo)}</div>
    </div>
  </div>`);
  $('#palco').append(p);
  $('.par-aprovar', p).onclick = () => {
    pref.gravar('pareado', { em: new Date().toISOString(), paineis: PAINEIS.map(x => x.id) });
    sairAnimado(p, aoAprovar);
  };
  p._fechar = () => {};
  FOCO.focar($('.par-aprovar', p), false);
}
