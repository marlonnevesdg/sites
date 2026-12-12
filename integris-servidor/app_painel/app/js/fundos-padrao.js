/* Wallpapers de partida (app/fundos/): usados pela TV antes da primeira publicação com a seção Wallpapers
   e pelo Admin para começar a lista. Depois disso quem manda é o Admin (painel.json → fundos → DB.fundos).
   Cada um tem a versão clara (arquivo) e a escura (escuro), que entra à noite (fundos.js). As escuras foram geradas
   com um tratamento de noite (mais escuro, menos cor, tom azul de luar); o Odin usa a versão escura dele, do elementary OS.
   Tom (pedido do Marlon em 21/11/2026: "claros aparecem de dia, escuros de noite"): claro (padrão) = de dia ele, à noite a versão
   escura; escuro (tom: 'escuro') = já é escuro por natureza e só entra à noite. */
'use strict';

// lista de partida: os 15 do Integris e os 15 do elementary OS (21/11/2026). O Admin também começa por ela.
const FUNDOS_PADRAO = [
  ...Array.from({ length: 15 }, (_, i) => { const n = String(i + 1).padStart(2, '0'); return { id: `fu-${n}`, arquivo: `fundos/fundo-${n}.webp`, escuro: `fundos/fundo-${n}-escuro.webp`, nome: `Integris ${n}`, origem: 'Integris' }; }),
  ...[
    ['a-large-body-of-water-surrounded-by-mountains', 'Lago entre montanhas', 'Peter Thomas (Unsplash)'],
    ['a-trail-of-footprints-in-the-sand', 'Pegadas na areia', 'David Emrich (Unsplash)'],
    ['ashim-dsilva', "Ashim D'Silva", "Ashim D'Silva (Unsplash, CC0)"],
    ['canazei-granite-ridges', 'Cristas de Canazei', 'Unsplash (CC0)'],
    ['martin-adams', 'Martin Adams', 'Martin Adams (Unsplash)'],
    ['morskie-oko', 'Morskie Oko', 'Unsplash', 'escuro'],
    ['mr-lee', 'Mr. Lee', 'Mr. Lee (Unsplash, CC0)', 'escuro'],
    ['nattu-adnan', 'Nattu Adnan', 'Nattu Adnan (Unsplash)'],
    ['photo-by-spacex', 'SpaceX', 'SpaceX (Unsplash, CC0)'],
    ['photo-of-valley', 'Vale', 'Aniket Doele (Unsplash)'],
    ['snow-capped-mountain', 'Montanha com neve', 'Pexels', 'escuro'],
    ['sunset-by-the-pier', 'Pôr do sol no píer', 'Unsplash (CC0)'],
    ['tj-holowaychuk', 'Tj Holowaychuk', 'Tj Holowaychuk (Unsplash)'],
    ['viktor-forgacs', 'Viktor Forgacs', 'Viktor Forgacs (Unsplash)'],
    ['odin', 'Odin', 'Ryan Gorley e Brendon Porter (CC BY-SA 4.0)', 'fundos/elementary-odin-dark.webp'],
  ].map(([slug, nome, credito, escuro]) => escuro === 'escuro'
    // escuro por natureza (foto de noite, fundo escuro): tom escuro, só entra à noite, sem outra versão
    ? { id: `fu-el-${slug}`, arquivo: `fundos/elementary-${slug}.webp`, tom: 'escuro', nome, origem: 'elementary OS', credito }
    : { id: `fu-el-${slug}`, arquivo: `fundos/elementary-${slug}.webp`, escuro: escuro || `fundos/elementary-${slug}-escuro.webp`, nome, origem: 'elementary OS', credito }),
];
