/* Feriados da cidade do Rio de Janeiro (nacionais, estaduais do RJ e municipais), calculados para cada ano: entram sozinhos no
   calendário, sem cadastro no Admin (pedido do Marlon em 20/11/2026). Conferido no Diário do Rio (feriados de 2027): 14 por ano.
   Ponto facultativo (segunda e quarta de Carnaval, vésperas de Natal e Ano-Novo) não entra.
   Carnaval (terça) é feriado estadual pela Lei 5.243/2008; Corpus Christi virou feriado estadual pela Lei 11.002/2025.
   Ícone: Streamline Flex Solid "calendar-smiley-happy-face" (escolhido pelo Marlon; bandeira não (pedido do Marlon em 21/11/2026: bandeira é da prioridade das tarefas). Carrega depois de icones-png.js e antes de modulos.js. */
'use strict';

ICONES.feriado = ICONES.calendarioFeriado;   // calendário com carinha do Streamline Flex Solid (PNG em icones-png.js)
ICONES_CAL.feriado = ICONES.feriado;

// domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano)
function pascoa(ano){
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

const FERIADOS_FIXOS = [
  ['01-01', 'Confraternização Universal', 'nacional'],
  ['01-20', 'Dia de São Sebastião', 'municipal'],
  ['04-21', 'Tiradentes', 'nacional'],
  ['04-23', 'Dia de São Jorge', 'estadual'],
  ['05-01', 'Dia do Trabalho', 'nacional'],
  ['09-07', 'Independência do Brasil', 'nacional'],
  ['10-12', 'Nossa Senhora Aparecida', 'nacional'],
  ['11-02', 'Finados', 'nacional'],
  ['11-15', 'Proclamação da República', 'nacional'],
  ['11-20', 'Dia de Zumbi e da Consciência Negra', 'nacional'],
  ['12-25', 'Natal', 'nacional'],
];
// a partir da Páscoa (dias de diferença)
const FERIADOS_MOVEIS = [
  [-47, 'Carnaval', 'estadual'],
  [-2, 'Sexta-feira Santa', 'nacional'],
  [60, 'Corpus Christi', 'estadual'],
];

function feriadosDoAno(ano){
  const p = pascoa(ano);
  const moveis = FERIADOS_MOVEIS.map(([n, titulo, esfera]) => { const d = new Date(p); d.setDate(d.getDate() + n); return [isoDe(d), titulo, esfera]; });
  return [...FERIADOS_FIXOS.map(([md, titulo, esfera]) => [`${ano}-${md}`, titulo, esfera]), ...moveis]
    .map(([dia, titulo, esfera]) => ({ id: `feriado-${dia}`, titulo, dia, hora: '', quem: 'todos', icone: 'feriado', esfera: `Feriado ${esfera}`, fonte: 'feriado' }));
}
// ano passado, este e o próximo (a semana, o mês e os próximos 30 dias atravessam a virada do ano)
const feriados = () => { const a = new Date().getFullYear(); return [a - 1, a, a + 1].flatMap(feriadosDoAno); };
// marcação sutil nas grades e listas do calendário (pedido do Marlon em 21/11/2026): o dia de feriado e o fim de semana
const ehFeriado = iso => feriados().some(f => f.dia === iso);
const ehFimDeSemana = iso => { const d = new Date(iso + 'T00:00').getDay(); return d === 0 || d === 6; };
const classesDia = iso => `${ehFimDeSemana(iso) ? ' fds' : ''}${ehFeriado(iso) ? ' feriado' : ''}`;
