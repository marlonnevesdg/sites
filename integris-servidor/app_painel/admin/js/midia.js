/* Fotos e vídeos das Lembranças: escolher no PC, copiar para app/lembrancas/ (pela pasta conectada) e mostrar no Admin.
   O item guarda arquivo = "lembrancas/<nome>" (caminho a partir de app/) e tipo = foto ou video. */
'use strict';

const MIDIA = (() => {
  const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
  const src = x => '../app/' + x.arquivo;

  // abre a janela do Windows para escolher arquivos (vários, se varios)
  function escolher(varios){
    return new Promise(ok => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = 'image/*,video/*'; i.multiple = !!varios;
      i.onchange = () => ok([...i.files]);
      i.addEventListener('cancel', () => ok([]));
      i.click();
    });
  }

  // copia o arquivo para app/lembrancas/ com nome novo (id + carimbo, para a TV e o Admin não usarem a cópia velha)
  async function gravar(arq, id){
    const ext = (arq.name.match(/\.[a-z0-9]+$/i)?.[0] || '.jpg').toLowerCase();
    const nome = `${id}-${Date.now().toString(36)}${ext}`;
    await SALVAR.gravarMidia(nome, arq);
    return { arquivo: 'lembrancas/' + nome, tipo: VIDEO.test(ext) || arq.type.startsWith('video/') ? 'video' : 'foto' };
  }

  // tira o arquivo antigo da pasta (ao trocar ou apagar a lembrança)
  async function apagar(x){ if (x?.arquivo) await SALVAR.apagarMidia(x.arquivo.replace(/^lembrancas\//, '')); }

  const tag = x => x.tipo === 'video' ? `<video src="${esc(src(x))}#t=0.5" muted preload="metadata"></video>` : `<img src="${esc(src(x))}" alt=""${x.foco ? ` style="object-position:${+x.foco.x}% ${+x.foco.y}%"` : ''}>`;
  const mini = x => x.arquivo ? `${tag(x)}${x.tipo === 'video' ? `<i class="mini-play">${ICONES.play}</i>` : ''}` : ICONES.foto;
  // prévia no formato da própria foto ou vídeo (nada cortado); na foto, o ponto de interesse (foco) por cima
  const previa = x => !x.arquivo ? `<span class="midia-sem">${ICONES.foto}</span>`
    : x.tipo === 'video' ? `<video src="${esc(src(x))}#t=0.5" controls muted preload="metadata"></video>`
    : `<span class="mp-foto" data-foco-pick title="Clique no que mais importa na foto"><img src="${esc(src(x))}" alt=""><i class="mp-ponto" style="left:${x.foco?.x ?? 50}%;top:${x.foco?.y ?? 50}%"${x.foco ? '' : ' hidden'}></i></span>`;

  // wallpaper escolhido no PC: até 2400 de largura, em webp (mais leve para a TV); se não der para converter, vai o original
  async function paraWebp(arq, largura = 2400, qualidade = .85){
    try {
      const bmp = await createImageBitmap(arq);
      const f = Math.min(1, largura / bmp.width), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/webp', qualidade));
      return blob ? new File([blob], arq.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' }) : arq;
    } catch (e) { console.error(e); return arq; }
  }

  // versão escura do wallpaper (à noite): o mesmo tratamento das de partida — mais escura (70%), menos cor (70%)
  // e multiplicada por um azul de luar (120, 140, 210). Sai em webp; se não der, null.
  async function versaoEscura(arq){
    try {
      const bmp = await createImageBitmap(arq), c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      const g = c.getContext('2d');
      g.filter = 'brightness(.7) saturate(.7)';
      g.drawImage(bmp, 0, 0);
      g.filter = 'none'; g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(120, 140, 210)';
      g.fillRect(0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/webp', .85));
      return blob ? new File([blob], 'escuro.webp', { type: 'image/webp' }) : null;
    } catch (e) { console.error(e); return null; }
  }

  // miniatura do wallpaper para a galeria do Admin (app/fundos-mini/, 520 px); falhar não impede nada (a galeria usa a inteira)
  async function gravarMiniFundo(caminho, arq){
    try { await SALVAR.gravarArquivo('fundos-mini', miniFundo(caminho).split('/').pop(), await paraWebp(arq, 520)); } catch (e) { console.error(e); }
  }
  const apagarMiniFundo = caminho => SALVAR.apagarArquivo(miniFundo(caminho));

  // brilho médio da imagem (0 a 255), numa cópia pequena: abaixo de BRILHO_ESCURO o wallpaper é escuro por natureza (só à noite)
  async function brilho(arq){
    try {
      const bmp = await createImageBitmap(arq), c = document.createElement('canvas');
      c.width = 64; c.height = 40;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, 0, 0, 64, 40);
      const px = g.getImageData(0, 0, 64, 40).data;
      let s = 0;
      for (let i = 0; i < px.length; i += 4) s += .299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2];
      return s / (px.length / 4);
    } catch (e) { console.error(e); return 128; }
  }

  return { escolher, gravar, apagar, mini, previa, paraWebp, versaoEscura, gravarMiniFundo, apagarMiniFundo, brilho, BRILHO_ESCURO: 62 };
})();
