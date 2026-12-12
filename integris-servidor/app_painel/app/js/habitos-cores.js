/* Cor do hábito: o ícone fica num círculo dessa cor (na TV e no Admin). O Marlon escolhe no Admin, no quadrinho ao lado do
   ícone (campo `cor`). Sem cor escolhida, vale a cor da pessoa. Carregado pelo app e pelo Admin, depois de icones-habito.js. */
'use strict';

const CORES_HAB = [
  '#2f6bff', '#4f8cff', '#38bdf8', '#06b6d4', '#14b8a6', '#22c3a6', '#10b981', '#3ccf7a',
  '#84cc16', '#a3d93b', '#facc15', '#f5b82e', '#fb923c', '#f07b2f', '#ef4444', '#ff6464',
  '#e11d74', '#f472b6', '#d946ef', '#c06cf0', '#8b6cf0', '#6366f1', '#a16207', '#94a3b8',
];
const COR_PESSOA_HAB = { marlon: '#1f4bc0', debora: '#f472b6', matteo: '#34d399', todos: '#86cfc0' };
const corDoHabito = h => h.cor || COR_PESSOA_HAB[h.quem] || CORES_HAB[0];
// ícone dentro do círculo colorido (cor clarinha no fundo, ícone na cor)
const circuloHabito = (h, cls = '') => `<span class="hab-circ ${cls}" style="--cor:${corDoHabito(h)}">${iconeDoHabito(h)}</span>`;
