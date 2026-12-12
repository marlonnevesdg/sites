/* Volume da TV (pedido do Marlon em 21/11/2026): controle vertical à direita, embaixo das páginas — aumentar, nível, diminuir e mudo.
   Funciona com as setas e OK do controle e com as teclas de volume do controle, quando a TV as repassa ao app.
   É um volume geral: multiplica o volume que cada vídeo ou louvor já usa (o do painel um pouco mais baixo, etc.), sem mexer no "mudo"
   que o app usa para tocar sozinho. Fica guardado nesta TV. Ícones: Streamline Flex Solid (volume-level-high, volume-mute). */
'use strict';

Object.assign(ICONES, {
  volAlto: _s('<path fill="currentColor" fill-rule="evenodd" d="M8.42 2.54c-.033-.795-.43-1.468-1.051-1.745c-.659-.294-1.4-.07-1.906.604q-.275.365-.525.758a1.89 1.89 0 0 1-1.457.88c-.328.021-.61.05-.855.085C1.446 3.29.599 4.258.405 5.371A9.7 9.7 0 0 0 .25 7c0 .557.067 1.126.155 1.63c.194 1.111 1.041 2.08 2.22 2.247c.246.035.528.065.856.086l.033-.499l-.033.499a1.89 1.89 0 0 1 1.457.88q.25.392.525.758c.507.674 1.247.898 1.906.604c.62-.277 1.018-.95 1.05-1.746c.045-1.094.081-2.562.081-4.46c0-1.896-.036-3.364-.08-4.458m3.79.24a.75.75 0 0 0-.996 1.122c.737.653 1.287 1.692 1.287 3.098s-.55 2.444-1.287 3.098a.75.75 0 1 0 .995 1.122c1.067-.945 1.792-2.397 1.792-4.22s-.725-3.275-1.792-4.22m-1.456 2.647a.75.75 0 1 0-1.009 1.11c.087.08.176.222.176.463c0 .24-.089.383-.176.462a.75.75 0 0 0 1.009 1.11c.408-.37.667-.92.667-1.572c0-.653-.259-1.202-.667-1.573" clip-rule="evenodd"/>'),
  volMudo: _s('<path fill="currentColor" fill-rule="evenodd" d="M8.42 2.54c-.033-.795-.43-1.468-1.051-1.745c-.659-.294-1.4-.07-1.906.604q-.275.365-.525.758a1.89 1.89 0 0 1-1.457.88c-.328.021-.61.05-.855.085C1.446 3.29.599 4.258.405 5.371A9.7 9.7 0 0 0 .25 7c0 .557.067 1.126.155 1.63c.194 1.111 1.041 2.08 2.22 2.247c.246.035.528.065.856.086l.033-.499l-.033.499a1.89 1.89 0 0 1 1.457.88q.25.392.525.758c.507.674 1.247.898 1.906.604c.62-.277 1.018-.95 1.05-1.746c.045-1.094.081-2.562.081-4.46c0-1.896-.036-3.364-.08-4.458m2.11 2.43a.75.75 0 1 0-1.06 1.06l.97.97l-.97.97a.75.75 0 1 0 1.06 1.06l.97-.97l.97.97a.75.75 0 0 0 1.06-1.06L12.56 7l.97-.97a.75.75 0 0 0-1.06-1.06l-.97.97z" clip-rule="evenodd"/>'),
  volMais: _s('<path d="M7 1.2a1 1 0 0 1 1 1V6h3.8a1 1 0 1 1 0 2H8v3.8a1 1 0 1 1-2 0V8H2.2a1 1 0 0 1 0-2H6V2.2a1 1 0 0 1 1-1Z"/>'),
  volMenos: _s('<path d="M2.2 6h9.6a1 1 0 1 1 0 2H2.2a1 1 0 0 1 0-2Z"/>'),
});

const VOLUME = (() => {
  const PASSOS = 10;
  let { nivel = PASSOS, mudo = false } = pref.ler('volume', {});
  nivel = Math.max(0, Math.min(PASSOS, Math.round(nivel)));
  const fator = () => mudo ? 0 : nivel / PASSOS;

  // o volume que o código pede (base) vezes o volume geral
  const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
  Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
    configurable: true,
    get(){ return this._volBase ?? 1; },
    set(v){ this._volBase = Math.max(0, Math.min(1, +v)); desc.set.call(this, this._volBase * fator()); },
  });
  const aplicarEm = m => desc.set.call(m, (m._volBase ?? 1) * fator());
  const aplicarTodos = () => document.querySelectorAll('video, audio').forEach(aplicarEm);
  // mídia nova (ou o louvor, que é um Audio fora da página) pega o volume geral ao tocar
  ['play', 'loadedmetadata'].forEach(t => document.addEventListener(t, e => { if (e.target instanceof HTMLMediaElement) aplicarEm(e.target); }, true));
  const fora = new Set();   // áudios criados por código (ex.: louvores) que não estão na página
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function(){ if (!this.isConnected) fora.add(this); aplicarEm(this); return origPlay.apply(this, arguments); };

  function mudar(n, m){
    nivel = Math.max(0, Math.min(PASSOS, n)); mudo = m;
    pref.gravar('volume', { nivel, mudo });
    aplicarTodos(); fora.forEach(aplicarEm);
    render(true);
  }
  // aumentar ou diminuir tira do mudo; mudo alterna sem perder o nível
  const mais = () => mudar(nivel + 1, false), menos = () => mudar(nivel - 1, false), alternarMudo = () => mudar(nivel, !mudo);

  function html(){
    return `<nav id="volume" class="vidro-leve" aria-label="Volume">
      <button type="button" class="vol-btn" data-foco data-vol="mais" title="Aumentar">${ICONES.volMais}</button>
      <div class="vol-barra"><i></i></div>
      <button type="button" class="vol-btn" data-foco data-vol="menos" title="Diminuir">${ICONES.volMenos}</button>
      <button type="button" class="vol-btn vol-mudo" data-foco data-vol="mudo" title="Mudo"></button>
    </nav>`;
  }
  function render(animado){
    const v = document.getElementById('volume'); if (!v) return;
    v.style.setProperty('--nivel', (mudo ? 0 : nivel / PASSOS).toFixed(2));
    v.classList.toggle('mudo', mudo || nivel === 0);
    const b = v.querySelector('.vol-mudo'); b.innerHTML = mudo || nivel === 0 ? ICONES.volMudo : ICONES.volAlto; b.title = mudo ? 'Tirar do mudo' : 'Mudo';
    if (animado && typeof animar === 'function') animar(v.querySelector('.vol-barra'), 'anim-pula');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-vol]'); if (!b) return;
    ({ mais, menos, mudo: alternarMudo })[b.dataset.vol]();
  });
  // teclas de volume do controle (Tizen: 447 aumentar, 448 diminuir, 449 mudo), quando a TV repassa
  try { ['VolumeUp', 'VolumeDown', 'VolumeMute'].forEach(k => window.tizen?.tvinputdevice?.registerKey(k)); } catch {}
  document.addEventListener('keydown', e => {
    const k = e.key, c = e.keyCode;
    if (k === 'AudioVolumeUp' || k === 'VolumeUp' || c === 447){ e.preventDefault(); mais(); }
    else if (k === 'AudioVolumeDown' || k === 'VolumeDown' || c === 448){ e.preventDefault(); menos(); }
    else if (k === 'AudioVolumeMute' || k === 'VolumeMute' || c === 449){ e.preventDefault(); alternarMudo(); }
  });

  return { html, render, mais, menos, alternarMudo, nivel: () => nivel, mudo: () => mudo };
})();
