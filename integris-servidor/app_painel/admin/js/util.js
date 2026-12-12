/* Utilidades do Admin: seletores, escape, datas e ícones que faltam no app da TV. */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const doisDig = n => String(n).padStart(2, '0');
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`; };
const agoraISO = () => { const d = new Date(); return `${hojeISO()}T${doisDig(d.getHours())}:${doisDig(d.getMinutes())}:${doisDig(d.getSeconds())}`; };
const isoDe = d => `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`;   // usado pelos feriados (app/js/feriados.js)
// endereço de um arquivo do app visto pelo Admin; imagem colada ainda sem arquivo (data:) vai como está
const srcApp = v => /^data:/.test(v || '') ? v : '../app/' + v;
const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dataBR = iso => { if (!iso) return ''; const [a, m, d] = iso.split('-'); return `${+d} ${MESES_C[+m - 1]} ${a}`; };
const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function animar(e, cls){ if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); e.addEventListener('animationend', () => e.classList.remove(cls), { once: true }); }

// ícones que o app da TV não tem, desenhados no mesmo estilo (sólidos, grade de 14)
Object.assign(ICONES, {
  // seta da ordem da lista (para baixo; .cima gira)
  setaOrdem: _s('<path d="M7 1.8a1 1 0 0 1 1 1v6l1.8-1.8a1 1 0 1 1 1.4 1.4l-3.5 3.5a1 1 0 0 1-1.4 0L2.8 8.4a1 1 0 0 1 1.4-1.4L6 8.8v-6a1 1 0 0 1 1-1Z"/>'),
  // olho (wallpaper aparece na TV) e olho riscado (desativado)
  olho: _s('<path fill-rule="evenodd" d="M7 2.5c-3.1 0-5.4 2.1-6.4 3.9a1.2 1.2 0 0 0 0 1.2c1 1.8 3.3 3.9 6.4 3.9s5.4-2.1 6.4-3.9a1.2 1.2 0 0 0 0-1.2C12.4 4.6 10.1 2.5 7 2.5Zm0 6.8a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6Z"/>'),
  olhoFechado: _s('<path d="M1.6 1.3a1 1 0 0 1 1.4 0l9.7 9.7a1 1 0 0 1-1.4 1.4l-1.5-1.5c-.8.4-1.8.6-2.8.6-3.1 0-5.4-2.1-6.4-3.9a1.2 1.2 0 0 1 0-1.2c.5-.9 1.3-1.9 2.3-2.6L1.6 2.7a1 1 0 0 1 0-1.4Zm3.9 5.3a1.6 1.6 0 0 0 2 2L5.5 6.6ZM7 2.5c3.1 0 5.4 2.1 6.4 3.9.2.4.2.8 0 1.2-.4.7-.9 1.4-1.6 2L9.3 7.1a2.3 2.3 0 0 0-2.4-2.4L5.1 2.8c.6-.2 1.2-.3 1.9-.3Z"/>'),
  // controle remoto (botão do celular de teste; o Streamline Flex gratuito não tem)
  controle: _s('<path fill-rule="evenodd" d="M5.7.5h2.6a2.2 2.2 0 0 1 2.2 2.2v8.6a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2V2.7A2.2 2.2 0 0 1 5.7.5ZM7 2.6a2 2 0 1 0 0 4a2 2 0 1 0 0-4Zm0 1.25a.75.75 0 1 1 0 1.5a.75.75 0 1 1 0-1.5ZM5.55 8.2a.75.75 0 1 0 0 1.5a.75.75 0 1 0 0-1.5Zm2.9 0a.75.75 0 1 0 0 1.5a.75.75 0 1 0 0-1.5ZM7 10.35a.75.75 0 1 0 0 1.5a.75.75 0 1 0 0-1.5Z"/>'),
  p1: ICONES.bandeira, p2: ICONES.bandeira, p3: ICONES.bandeira,   // bandeira da prioridade na linha da tarefa
  mais: _s('<path d="M7 1.2a1 1 0 0 1 1 1V6h3.8a1 1 0 1 1 0 2H8v3.8a1 1 0 1 1-2 0V8H2.2a1 1 0 0 1 0-2H6V2.2a1 1 0 0 1 1-1Z"/>'),
  menos: _s('<path d="M2.2 6h9.6a1 1 0 1 1 0 2H2.2a1 1 0 0 1 0-2Z"/>'),
  pasta: _s('<path d="M1 3.2C1 2.5 1.5 2 2.2 2h3c.4 0 .7.2.9.5L6.8 3.6h5c.7 0 1.2.5 1.2 1.2v6c0 .7-.5 1.2-1.2 1.2H2.2C1.5 12 1 11.5 1 10.8V3.2Z"/>'),
  link: _s('<path d="M6.2 3.4 7.4 2.2a3 3 0 0 1 4.3 4.3L10.5 7.7a1 1 0 0 1-1.4-1.4l1.2-1.2a1 1 0 0 0-1.4-1.4L7.6 4.8a1 1 0 0 1-1.4-1.4ZM4.9 6.3a1 1 0 0 1 0 1.4L3.7 8.9a1 1 0 0 0 1.4 1.4l1.2-1.2a1 1 0 0 1 1.4 1.4l-1.2 1.2a3 3 0 0 1-4.3-4.3l1.2-1.2a1 1 0 0 1 1.5.1Zm3.6-.8a1 1 0 0 1 0 1.4L6.9 8.5a1 1 0 0 1-1.4-1.4l1.6-1.6a1 1 0 0 1 1.4 0Z"/>'),
  restaurar: _s('<path d="M7 1.5a5.5 5.5 0 1 1-5.3 6.9 1 1 0 0 1 1.9-.5A3.5 3.5 0 1 0 4.5 4.5H5.7a1 1 0 0 1 0 2H2.5a1 1 0 0 1-1-1V2.3a1 1 0 0 1 2 0v.8A5.5 5.5 0 0 1 7 1.5Z"/>'),
  lixeira: _s('<path d="M5.6 1h2.8c.6 0 1 .4 1 1v.6h2.3a.9.9 0 0 1 0 1.8H2.3a.9.9 0 0 1 0-1.8h2.3V2c0-.6.4-1 1-1Z"/><path fill-rule="evenodd" d="M2.9 5.4h8.2l-.6 6.4c-.1.7-.6 1.2-1.3 1.2H4.8c-.7 0-1.2-.5-1.3-1.2l-.6-6.4Zm2.9 1.8a.6.6 0 0 0-.6.6v3a.6.6 0 0 0 1.2 0v-3a.6.6 0 0 0-.6-.6Zm2.4 0a.6.6 0 0 0-.6.6v3a.6.6 0 0 0 1.2 0v-3a.6.6 0 0 0-.6-.6Z"/>'),
  publicar: _s('<path d="M7 1a1 1 0 0 1 .7.3l3 3a1 1 0 0 1-1.4 1.4L8 4.4V9a1 1 0 1 1-2 0V4.4L4.7 5.7a1 1 0 0 1-1.4-1.4l3-3A1 1 0 0 1 7 1ZM2 9a1 1 0 0 1 1 1v1h8v-1a1 1 0 1 1 2 0v1.2c0 1-.8 1.8-1.8 1.8H2.8c-1 0-1.8-.8-1.8-1.8V10a1 1 0 0 1 1-1Z"/>'),
  conta: _s('<path fill-rule="evenodd" d="M3.2 1h7.6c.7 0 1.2.5 1.2 1.2v10.4a.4.4 0 0 1-.6.3l-1.4-.9-1.5 1a.5.5 0 0 1-.5 0L7 12l-1.5 1a.5.5 0 0 1-.5 0l-1.5-1-1.4.9a.4.4 0 0 1-.6-.3V2.2C2 1.5 2.5 1 3.2 1Zm1.3 3a.6.6 0 0 0 0 1.2h5a.6.6 0 0 0 0-1.2h-5Zm0 2.4a.6.6 0 0 0 0 1.2h5a.6.6 0 0 0 0-1.2h-5Zm0 2.4a.6.6 0 0 0 0 1.2h2.6a.6.6 0 0 0 0-1.2H4.5Z"/>'),
  robo: _s('<path d="M7 .8a1 1 0 0 1 1 1v.9h2.2c1 0 1.8.8 1.8 1.8v5c0 1-.8 1.8-1.8 1.8H8.6L6 13a.6.6 0 0 1-1-.4v-1.3H3.8c-1 0-1.8-.8-1.8-1.8v-5c0-1 .8-1.8 1.8-1.8H6v-.9a1 1 0 0 1 1-1ZM5 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm4 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/>'),
});
