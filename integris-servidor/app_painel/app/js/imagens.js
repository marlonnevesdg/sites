/* Imagens de demonstração geradas em SVG (sem internet). No real, as fotos vêm do Integris (Google Photos, HD). */
'use strict';

const IMG = (() => {
  const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;

  // paisagem, praia, cidade ao entardecer ou retrato, conforme a semente
  function foto(seed, w = 800, h = 600){
    const r = semente('f' + seed), h0 = r() * 360, tipo = Math.floor(r() * 4);
    let s = `<svg class="img" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="c${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hsl(h0, 60, 62)}"/><stop offset="1" stop-color="${hsl(h0 + 40, 55, 32)}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#c${seed})"/>`;
    if (tipo === 0){ // montanhas
      s += `<circle cx="${w * (0.2 + r() * 0.6)}" cy="${h * 0.3}" r="${h * 0.09}" fill="${hsl(h0 + 60, 90, 85)}" opacity=".9"/>`;
      for (let i = 0; i < 3; i++){
        const y = h * (0.45 + i * 0.15);
        let p = `M0 ${h} L0 ${y}`;
        for (let x = 0; x <= w; x += w / 7) p += ` L${x} ${y - r() * h * 0.18 + h * 0.04}`;
        s += `<path d="${p} L${w} ${h}Z" fill="${hsl(h0 + 150 + i * 10, 30, 32 - i * 7)}"/>`;
      }
    } else if (tipo === 1){ // praia
      s += `<rect y="${h * 0.55}" width="${w}" height="${h * 0.2}" fill="${hsl(195, 60, 45)}"/><rect y="${h * 0.72}" width="${w}" height="${h * 0.28}" fill="${hsl(40, 55, 72)}"/>`;
      s += `<circle cx="${w * 0.7}" cy="${h * 0.32}" r="${h * 0.1}" fill="${hsl(45, 95, 80)}"/>`;
      for (let i = 0; i < 4; i++) s += `<path d="M${w * (0.1 + i * 0.22)} ${h * 0.62} q${w * 0.04} -6 ${w * 0.08} 0" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/>`;
    } else if (tipo === 2){ // cidade
      s += `<rect width="${w}" height="${h}" fill="${hsl(h0 + 200, 40, 22)}"/><circle cx="${w * 0.3}" cy="${h * 0.35}" r="${h * 0.12}" fill="${hsl(25, 90, 65)}" opacity=".8"/>`;
      for (let x = 0; x < w; x += w / 12){ const bh = h * (0.25 + r() * 0.4); s += `<rect x="${x}" y="${h - bh}" width="${w / 13}" height="${bh}" fill="${hsl(h0 + 220, 25, 12 + r() * 8)}"/>`; for (let j = 0; j < 6; j++) if (r() > .5) s += `<rect x="${x + 6 + r() * (w / 13 - 16)}" y="${h - bh + 10 + r() * (bh - 20)}" width="5" height="7" fill="${hsl(45, 90, 70)}" opacity=".8"/>`; }
    } else { // retrato
      s += `<rect width="${w}" height="${h}" fill="${hsl(h0, 30, 28)}"/><circle cx="${w * 0.5}" cy="${h * 0.42}" r="${h * 0.17}" fill="${hsl(h0 + 20, 35, 72)}"/><path d="M${w * 0.25} ${h} Q${w * 0.5} ${h * 0.52} ${w * 0.75} ${h}Z" fill="${hsl(h0 + 200, 45, 52)}"/>`;
    }
    return s + '</svg>';
  }

  // código de pareamento desenhado como um QR (só visual na demonstração)
  function qr(codigo, tam = 25){
    const r = semente('qr' + codigo), c = 10;
    let s = `<svg viewBox="0 0 ${tam * c} ${tam * c}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/>`;
    const finder = (x, y) => `<rect x="${x * c}" y="${y * c}" width="${7 * c}" height="${7 * c}" fill="#111"/><rect x="${(x + 1) * c}" y="${(y + 1) * c}" width="${5 * c}" height="${5 * c}" fill="#fff"/><rect x="${(x + 2) * c}" y="${(y + 2) * c}" width="${3 * c}" height="${3 * c}" fill="#111"/>`;
    const livre = (x, y) => !((x < 8 && y < 8) || (x > tam - 9 && y < 8) || (x < 8 && y > tam - 9));
    for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) if (livre(x, y) && r() > .52) s += `<rect x="${x * c}" y="${y * c}" width="${c}" height="${c}" fill="#111"/>`;
    return s + finder(0, 0) + finder(tam - 7, 0) + finder(0, tam - 7) + '</svg>';
  }

  return { foto, qr };
})();
