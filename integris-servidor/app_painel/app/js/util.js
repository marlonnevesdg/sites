/* Utilidades: seletores, escape, template, preferências, datas, semente, animação */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

function esc(s){
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function el(html){
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// preferências da TV (painel aberto, ajustes, destaques). No real ficam no servidor, por TV pareada.
const pref = {
  ler(k, padrao){ try { return JSON.parse(localStorage.getItem('painel-' + k)) ?? padrao; } catch { return padrao; } },
  gravar(k, v){ try { localStorage.setItem('painel-' + k, JSON.stringify(v)); } catch {} },
  apagar(k){ try { localStorage.removeItem('painel-' + k); } catch {} },
};

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const doisDig = n => String(n).padStart(2, '0');
const horaAgora = (d = new Date()) => `${doisDig(d.getHours())}:${doisDig(d.getMinutes())}`;
const dataLonga = (d = new Date()) => `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
const diaMais = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const duracao = s => `${Math.floor(s / 60)}:${doisDig(Math.floor(s % 60))}`;
const plural = (n, um, varios) => n === 1 ? `1 ${um}` : `${n} ${varios}`;

// números estáveis a partir de um texto (as mesmas imagens a cada abertura)
function semente(str){
  let h = 2166136261;
  for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

// toca uma animação (classe) e tira no fim, pra poder tocar de novo
function animar(elm, classe){
  if (!elm) return;
  elm.classList.remove(classe);
  void elm.offsetWidth;
  elm.classList.add(classe);
  elm.addEventListener('animationend', () => elm.classList.remove(classe), { once: true });
}

function sairAnimado(elm, depois, ms = 260){
  if (!elm) return depois?.();
  elm.classList.add('saindo');
  setTimeout(() => { elm.remove(); depois?.(); }, ms);
}
