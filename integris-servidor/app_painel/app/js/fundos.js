/* Fundos: wallpapers em app/fundos/. Toda vez que se volta ao painel (fechar a tela cheia ou os ajustes,
   trocar de aba, sair do descanso de tela) entra uma imagem diferente, com troca suave entre duas camadas.
   Quais entram e em que canal: seção Wallpapers do Admin (DB.fundos, gerado ao publicar). Sem canal marcado = todos os canais;
   desativado não vai para a TV. Antes de publicar a primeira vez, vale a lista de partida (FUNDOS_PADRAO, fundos-padrao.js).
   Dia e noite (pedido do Marlon em 21/11/2026): do pôr ao nascer do sol no Rio entra a versão escura de cada wallpaper (escuro);
   na virada, o mesmo wallpaper troca de versão suavemente. Só o fundo muda: o tema dos módulos (Ajustes) continua o mesmo.
   ?noite ou ?dia no endereço forçam a versão, para conferir. */
'use strict';

// nascer e pôr do sol no Rio de Janeiro (fórmula da NOAA), em minutos do dia na hora do aparelho
const SOL_LUGAR = { lat: -22.9068, lon: -43.1729 };
function solDoDia(d = new Date()){
  const rad = Math.PI / 180, dia = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (dia - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = SOL_LUGAR.lat * rad;
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) / rad;
  const fuso = -d.getTimezoneOffset();
  return { nasce: 720 - 4 * (SOL_LUGAR.lon + ha) - eq + fuso, poe: 720 - 4 * (SOL_LUGAR.lon - ha) - eq + fuso };
}
const FORCAR_FASE = /[?&]noite\b/.test(location.search) ? true : /[?&]dia\b/.test(location.search) ? false : null;
// noite = das 19h às 4h30 (horário fixo escolhido pelo Marlon em 21/11/2026, no lugar do nascer e pôr do sol): vale para os
// wallpapers escuros e para o tema "Pela hora" dos módulos. solDoDia fica guardado, sem uso.
const NOITE_COMECA = 19 * 60, NOITE_ACABA = 4 * 60 + 30;
function ehNoite(d = new Date()){
  if (FORCAR_FASE !== null) return FORCAR_FASE;
  const m = d.getHours() * 60 + d.getMinutes();
  return m >= NOITE_COMECA || m < NOITE_ACABA;
}
// a versão do wallpaper para agora: à noite a escura (se tiver), de dia a clara
const versaoDoFundo = (f, noite = ehNoite()) => noite && f.escuro ? f.escuro : f.arquivo;
// de dia só os claros; à noite só o que é escuro: a versão escura dos claros e os de tom escuro (claro sem versão escura não entra)
const fundoDaFase = (f, noite) => noite ? f.tom === 'escuro' || !!f.escuro : f.tom !== 'escuro';

// os wallpapers que valem para o canal agora: os do Admin (ou os de partida) ativos, da fase do dia (claro de dia, escuro à noite),
// com o canal marcado ou sem canal (= todos). Canal sem nenhum: usa todos os da fase. Nenhum: lista vazia (fica a cor de reserva).
function fundosDoCanal(canal, noite = ehNoite()){
  const todos = (typeof DB !== 'undefined' && Array.isArray(DB.fundos) ? DB.fundos : FUNDOS_PADRAO).filter(f => f.arquivo && !f.desativado && fundoDaFase(f, noite));
  const doCanal = todos.filter(f => !(f.canais || []).length || f.canais.includes(canal));
  return doCanal.length ? doCanal : todos;
}
function canalDoFundo(){ try { return painelAtual().id; } catch { return ''; } }

const FUNDO = (() => {
  let atual = null, frente = 0, noite = ehNoite();

  // sorteia um wallpaper do canal diferente do atual; carrega antes de mostrar para não piscar
  function proximo(){
    const l = fundosDoCanal(canalDoFundo(), noite);
    if (!l.length) return;
    const ultimo = atual?.id || pref.ler('fundoId', '');
    const outras = l.length > 1 ? l.filter(f => f.id !== ultimo) : l;
    atual = outras[Math.floor(Math.random() * outras.length)];
    pref.gravar('fundoId', atual.id);
    carregar(versaoDoFundo(atual, noite));
  }

  function carregar(src){
    const img = new Image();
    img.onload = () => mostrar(src);
    img.src = src;
  }

  function mostrar(src){
    // o vidro dos módulos se ajusta ao brilho deste wallpaper (ajustes.js): fundo claro, vidro mais escuro para ler
    definirBrilhoFundo(BRILHO_FUNDOS[src] ?? (atual && (src === atual.escuro ? atual.brilhoEscuro : atual.brilho)) ?? 90);
    const camadas = $$('#fundo .papel');
    frente = 1 - frente;
    camadas[frente].style.backgroundImage = `url("${src}")`;
    camadas[frente].classList.add('on');
    camadas[1 - frente].classList.remove('on');
  }

  // na virada do dia para a noite (e de volta): o claro troca para a versão dele, com a mesma troca suave;
  // o que não vale na nova fase (escuro ao amanhecer, claro sem versão escura ao anoitecer) dá lugar a outro wallpaper
  setInterval(() => {
    const n = ehNoite();
    if (n === noite) return;
    noite = n;
    if (atual && fundoDaFase(atual, noite)) carregar(versaoDoFundo(atual, noite));
    else proximo();
  }, 60e3);

  // volta ao painel = a última camada (tela cheia, ajustes) saiu
  function voltouAoPainel(){ if (!$('#palco .camada')) proximo(); }

  return { proximo, voltouAoPainel, noite: () => noite };
})();
