/* Ícones do tempo em estilo realista (volume, brilho e sombra), coloridos e transparentes.
   CLIMA[ceu]() devolve o SVG; cada chamada usa ids próprios nos degradês (o mesmo id repetido some quando o primeiro está escondido).
   Céus: sol, solNuvem, nuvem (nublado, nuvem escura atrás), chuva, noite. */
'use strict';

const CLIMA = (() => {
  let n = 0;
  const NUVEM = 'M17 50a10 10 0 0 1-1.2-19.9A14 14 0 0 1 43 24.5a12.5 12.5 0 0 1 4 25.5Z';

  const defs = (k, d) => `<defs>${d.replace(/§/g, k)}</defs>`;
  const svg = corpo => `<svg class="clima-ic" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${corpo}</svg>`;

  // sol com brilho em volta
  function sol(k, cx = 32, cy = 32, r = 15){
    return `<circle cx="${cx}" cy="${cy}" r="${r * 1.9}" fill="url(#g§)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#s§)"/>`
      .replace(/§/g, k) + `<ellipse cx="${cx - r * .35}" cy="${cy - r * .4}" rx="${r * .38}" ry="${r * .24}" fill="#fff" opacity=".45"/>`;
  }
  const defsSol = `<radialGradient id="s§" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff7c7"/><stop offset=".42" stop-color="#ffd43b"/><stop offset="1" stop-color="#ff8f1f"/></radialGradient>
    <radialGradient id="g§"><stop offset=".45" stop-color="#ffc93c" stop-opacity=".55"/><stop offset="1" stop-color="#ffc93c" stop-opacity="0"/></radialGradient>`;

  // nuvem com sombra embaixo e luz em cima; escura = nublado/chuva
  function nuvem(k, t = '', escura = false){
    return `<g transform="${t}"><path d="${NUVEM}" transform="translate(1.5 3)" fill="#0b1830" opacity=".22"/>
      <path d="${NUVEM}" fill="url(#${escura ? 'e' : 'c'}${k})"/>
      <path d="M20 31a12 12 0 0 1 21-6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity="${escura ? .25 : .7}"/></g>`;
  }
  const defsNuvem = `<linearGradient id="c§" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e9eff7"/><stop offset="1" stop-color="#b9c7da"/></linearGradient>
    <linearGradient id="e§" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa6b8"/><stop offset=".55" stop-color="#6b7689"/><stop offset="1" stop-color="#3f4858"/></linearGradient>
    <linearGradient id="d§" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8ff"/><stop offset="1" stop-color="#2b7de9"/></linearGradient>
    <linearGradient id="l§" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset=".55" stop-color="#ffe08a"/><stop offset="1" stop-color="#f2b33d"/></linearGradient>`;

  const gota = (k, x, y) => `<path d="M${x} ${y}c0 0-3.6 5-3.6 7.4a3.6 3.6 0 0 0 7.2 0c0-2.4-3.6-7.4-3.6-7.4Z" fill="url(#d${k})"/><ellipse cx="${x - 1.1}" cy="${y + 6.6}" rx="1" ry="1.5" fill="#fff" opacity=".6"/>`;

  const CEUS = {
    sol: k => sol(k),
    solNuvem: k => sol(k, 25, 24, 12.5) + nuvem(k, 'translate(6 7) scale(.88)'),
    nuvem: k => nuvem(k, 'translate(12 -6) scale(.75)', true) + nuvem(k, 'translate(-2 6) scale(.92)'),
    chuva: k => nuvem(k, 'translate(0 -6)', true) + gota(k, 22, 47) + gota(k, 33, 50) + gota(k, 44, 47),
    noite: k => `<circle cx="32" cy="32" r="27" fill="url(#g${k})" opacity=".35"/><path d="M38 11a21 21 0 1 0 15.5 33A17 17 0 0 1 38 11Z" fill="url(#l${k})"/><circle cx="25" cy="26" r="2.4" fill="#e8b84a" opacity=".55"/><circle cx="30" cy="40" r="3.2" fill="#e8b84a" opacity=".45"/>`,
  };

  const icone = ceu => { const k = 'cl' + (++n); return svg(defs(k, defsSol + defsNuvem) + (CEUS[ceu] || CEUS.nuvem)(k)); };
  return new Proxy({}, { get: (_, ceu) => icone(ceu) });
})();
