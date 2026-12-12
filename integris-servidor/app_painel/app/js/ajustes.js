/* Ajustes da TV: módulos escuros ou claros, intensidade do desfoque, tempo do descanso de tela e sair (desparear).
   O fundo é sempre o rodízio de fotos (fundos.js). O que aparece em cada área é montado no Integris; a TV só exibe. */
'use strict';

// cores de reserva: aparecem só enquanto a primeira foto carrega e no fundo do descanso de tela
const AMBIENTES = {
  aurora:   { fundo: '#0c1424', a: '#1d6f8f', b: '#5b3f9c', c: '#1f8a70' },
  noite:    { fundo: '#0b0d1c', a: '#27306b', b: '#6b2f6a', c: '#1b3c74' },
  areia:    { fundo: '#1d1712', a: '#8a5a2b', b: '#a8743f', c: '#5d4630' },
  floresta: { fundo: '#0d1813', a: '#1f6b45', b: '#3c7f2a', c: '#155a5a' },
};
// desfoque dos módulos em estágios; o Ajustes anda um estágio por vez. Cada estágio mexe no desfoque (px) E na opacidade do vidro
// (pedido do Marlon em 21/11/2026: "entre o 7 e o 11 quase não tem diferença e os níveis mais transparentes são poucos"):
// acima de ~40 px o desfoque já não muda nada; agora os passos são visíveis e metade deles fica do lado transparente.
const DESFOQUES = [0, 2, 4, 6, 9, 12, 16, 20, 26, 32, 40, 50];
const OPACIDADES = [.04, .08, .12, .17, .22, .28, .34, .41, .48, .56, .64, .74];          // vidro escuro
const OPACIDADES_CLARO = [.44, .47, .50, .53, .56, .59, .61, .62, .66, .70, .75, .80];   // vidro claro: perto do que era (fixo em .62 no estágio padrão 7); mais transparente deixava tudo cinza
const AJ_PADRAO = { descanso: 3600, tema: 'escuro', desfoque: 7 };   // descanso: 1 h parado
let AJ = { ...AJ_PADRAO, ...pref.ler('ajustes', {}) };
if (AJ.descanso > 0 && AJ.descanso < 1800) AJ.descanso = 3600;   // os tempos curtos antigos (30 s a 5 min) viram 1 h
if (!Number.isInteger(AJ.desfoque) || AJ.desfoque < 0 || AJ.desfoque >= DESFOQUES.length) AJ.desfoque = AJ_PADRAO.desfoque;
const gravarAjustes = () => pref.gravar('ajustes', { descanso: AJ.descanso, tema: AJ.tema, desfoque: AJ.desfoque });

// tema dos módulos: escuro, claro ou "Pela hora" (Marlon, 21/11/2026): claro de dia e escuro de noite, pelo nascer e pôr do sol
// do Rio (ehNoite, fundos.js — o mesmo dos wallpapers). Na virada, troca sozinho.
const temaAgora = () => AJ.tema !== 'auto' ? AJ.tema : (typeof ehNoite === 'function' && ehNoite() ? 'escuro' : 'claro');
setInterval(() => { if (AJ.tema === 'auto' && document.documentElement.dataset.tema !== temaAgora()) aplicarFundo(); }, 60e3);

function aplicarFundo(){
  const amb = AMBIENTES[painelAtual().ambiente] || AMBIENTES.aurora;
  const r = document.documentElement;
  r.style.setProperty('--fundo', amb.fundo);
  r.style.setProperty('--mancha-a', amb.a); r.style.setProperty('--mancha-b', amb.b); r.style.setProperty('--mancha-c', amb.c);
  r.style.setProperty('--vidro-desfoque', DESFOQUES[AJ.desfoque] + 'px');
  r.dataset.tema = temaAgora();
  aplicarVidro();
}

/* opacidade do vidro = a do estágio dos Ajustes, mas nunca abaixo do mínimo que o wallpaper da vez exige para ler
   (pedido do Marlon em 21/11/2026: "letra branca no fundo claro"). Tema escuro: quanto mais claro o fundo, mais escuro o vidro;
   tema claro: quanto mais escuro o fundo, mais claro o vidro. Fundo escuro (e as versões da noite): fica a transparência escolhida. */
let brilhoFundo = 90;   // 0 a 255, do wallpaper na tela (fundos.js chama definirBrilhoFundo)
function pisoVidro(b, claro){
  if (!claro) return b >= 140 ? .66 : b >= 115 ? .56 : b >= 90 ? .46 : b >= 65 ? .34 : 0;
  return 0;   // tema claro: sem ajuste automático (deixava o vidro leitoso e cinza); vale o estágio dos Ajustes
}
function aplicarVidro(){
  const claro = temaAgora() === 'claro', base = (claro ? OPACIDADES_CLARO : OPACIDADES)[AJ.desfoque];
  document.documentElement.style.setProperty('--vidro-opac', Math.max(base, pisoVidro(brilhoFundo, claro)).toFixed(2));
}
function definirBrilhoFundo(b){ if (typeof b === 'number' && isFinite(b)){ brilhoFundo = b; aplicarVidro(); } }

function abrirAjustes(){
  const chip = (k, v, n) => `<button type="button" class="chip${String(AJ[k]) === String(v) ? ' on' : ''}" data-foco data-aj="${k}" data-v="${v}">${n}</button>`;
  const c = el(`<div class="camada cheio">
    <div class="cheio-caixa vidro ajustes">
      <div class="cheio-cab"><span class="cheio-icone">${ICONES.ajustes}</span><div class="cheio-titulo"><b>Ajustes</b><small>Esta TV</small></div><button type="button" class="btn-redondo" data-foco data-aj="fechar" title="Fechar">${ICONES.fechar}</button></div>
      <div class="ajustes-corpo">
        <div class="aj-linha"><span>Módulos</span><div class="chips">${chip('tema', 'escuro', 'Escuro')}${chip('tema', 'claro', 'Claro')}${chip('tema', 'auto', 'Pela hora')}</div></div>
        <div class="aj-linha"><span>Desfoque</span><div class="passos"><button type="button" class="btn-redondo" data-foco data-aj="menos" title="Menos">${ICONES.anterior}</button><div class="passos-barra">${DESFOQUES.map((_, i) => `<i class="${i <= AJ.desfoque ? 'on' : ''}"></i>`).join('')}</div><button type="button" class="btn-redondo" data-foco data-aj="mais" title="Mais">${ICONES.proximo}</button><b class="passos-valor">${AJ.desfoque}</b></div></div>
        <div class="aj-linha"><span>Descanso de tela</span><div class="chips">${[[1800, '30 min'], [3600, '1 h'], [7200, '2 h'], [0, 'Nunca']].map(([v, n]) => chip('descanso', v, n)).join('')}</div></div>
        <div class="aj-linha"><span></span><div class="chips"><button type="button" class="chip" data-foco data-aj="descansar">${ICONES.lua} Descansar agora</button>${typeof ONLINE !== 'undefined' && ONLINE.nativo ? `<button type="button" class="chip" data-foco data-aj="aparelho">${ICONES.ajustes} Ajustes do aparelho</button>` : ''}<button type="button" class="chip perigo" data-foco data-aj="sair">${ICONES.sair} Desconectar esta TV</button></div></div>
      </div>
    </div>
  </div>`);
  $('#palco').append(c);
  const anterior = FOCO.atual();
  c._fechar = () => sairAnimado(c, () => { FUNDO.voltouAoPainel(); if (anterior && document.body.contains(anterior)) FOCO.focar(anterior, false); });
  c.addEventListener('click', ev => {
    if (ev.target === c) return c._fechar();
    const b = ev.target.closest('[data-aj]');
    if (!b) return;
    const k = b.dataset.aj;
    if (k === 'fechar') return c._fechar();
    if (k === 'descansar'){ c._fechar(); return setTimeout(DESCANSO.iniciar, 300); }
    if (k === 'aparelho') return ONLINE.ajustesNativos();
    if (k === 'sair'){ if (typeof ONLINE !== 'undefined' && ONLINE.aparelho) return ONLINE.sair(); pref.apagar('pareado'); return location.reload(); }
    if (k === 'menos' || k === 'mais'){
      const n = Math.max(0, Math.min(DESFOQUES.length - 1, AJ.desfoque + (k === 'mais' ? 1 : -1)));
      if (n === AJ.desfoque) return animar(b, 'anim-nao');
      AJ.desfoque = n; gravarAjustes(); aplicarFundo();
      $$('.passos-barra i', c).forEach((x, i) => x.classList.toggle('on', i <= n));
      $('.passos-valor', c).textContent = n;
      return animar(b, 'anim-pula');
    }
    AJ[k] = k === 'descanso' ? +b.dataset.v : b.dataset.v;
    gravarAjustes(); aplicarFundo();
    $$(`[data-aj="${k}"]`, c).forEach(x => x.classList.toggle('on', x === b));
    animar(b, 'anim-pula');
  });
  FOCO.focar($('.chip.on', c) || $('[data-foco]', c), false);
}
