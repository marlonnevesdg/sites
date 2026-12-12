/* Telas de cada canal: as páginas, cada uma uma grade de 6 × 3 (c = coluna, r = linha, w/h = largura e altura em células).
   Este é o desenho de partida (feito pela IA). Quem edita agora é o Marlon, no Admin (seção Telas): o que ele monta vai para o
   painel.json (paineis) e, ao publicar, para DB.paineis, que vale sobre este. Canal sem desenho usa o da Família.
   Carregado pelo app e pelo Admin (só dados, nada que dependa de um ou de outro). */
'use strict';
const PAINEIS = [
  { id: 'inicio', n: 'Início', icone: 'casa', ambiente: 'aurora', paginas: [
    [
      { id: 'tempo', tipo: 'tempo', c: 1, r: 1, w: 2, h: 1 },
      { id: 'carrossel', tipo: 'carrossel', c: 3, r: 1, w: 2, h: 2 },
      { id: 'habitos', tipo: 'habitos', c: 5, r: 1, w: 2, h: 1 },
      { id: 'agora', tipo: 'agora', c: 1, r: 2, w: 2, h: 1 },
      { id: 'tarefas', tipo: 'tarefas', c: 5, r: 2, w: 2, h: 2 },
      { id: 'previsao', tipo: 'previsao', c: 1, r: 3, w: 2, h: 1 },
      { id: 'receitas', tipo: 'receitas', c: 3, r: 3, w: 2, h: 1 },
    ],
    [
      { id: 'proximos', tipo: 'proximos', c: 1, r: 1, w: 4, h: 1 },
      { id: 'fotos', tipo: 'fotos', c: 5, r: 1, w: 2, h: 3 },
      { id: 'habitos', tipo: 'habitos', c: 1, r: 3, w: 2, h: 1 },
    ],
    [
      { id: 'conteudos', tipo: 'conteudos', c: 1, r: 1, w: 4, h: 3 },
    ],
  ] },
  { id: 'cozinha', n: 'Cozinha', icone: 'cozinha', ambiente: 'areia', paginas: [
    [
      { id: 'conteudos', tipo: 'conteudos', c: 1, r: 1, w: 4, h: 3 },
      { id: 'lista', tipo: 'lista', c: 5, r: 1, w: 2, h: 1 },
      { id: 'tarefas', tipo: 'tarefas', c: 5, r: 2, w: 2, h: 2 },
    ],
    [
      { id: 'carrossel', tipo: 'carrossel', c: 1, r: 1, w: 2, h: 2 },
      { id: 'receitas', tipo: 'receitas', c: 3, r: 1, w: 2, h: 2 },
      { id: 'armazem', tipo: 'armazem', c: 5, r: 1, w: 2, h: 3 },
      { id: 'relogio', tipo: 'relogio', c: 1, r: 3, w: 2, h: 1 },
      { id: 'habitos', tipo: 'habitos', c: 3, r: 3, w: 2, h: 1 },
    ],
  ] },
  { id: 'familia', n: 'Família', icone: 'familia', ambiente: 'noite', paginas: [
    [
      { id: 'fotos', tipo: 'fotos', c: 1, r: 1, w: 2, h: 3 },
      { id: 'carrossel', tipo: 'carrossel', c: 3, r: 1, w: 2, h: 1 },
      { id: 'agenda', tipo: 'agenda', c: 5, r: 1, w: 2, h: 1 },
      { id: 'agora', tipo: 'agora', c: 3, r: 2, w: 2, h: 1 },
      { id: 'tarefas', tipo: 'tarefas', c: 5, r: 2, w: 2, h: 2 },
      { id: 'lista', tipo: 'lista', c: 3, r: 3, w: 2, h: 1 },
    ],
    [
      { id: 'conteudos', tipo: 'conteudos', c: 1, r: 1, w: 4, h: 3 },
      { id: 'tempo', tipo: 'tempo', c: 5, r: 1, w: 2, h: 1 },
      { id: 'lista', tipo: 'lista', c: 5, r: 2, w: 2, h: 2 },
    ],
  ] },
  { id: 'matteo', n: 'Matteo', icone: 'crianca', ambiente: 'floresta', paginas: [
    [
      { id: 'conteudos', tipo: 'conteudos', c: 1, r: 1, w: 4, h: 3, fonte: 'matteo' },
      { id: 'tempo', tipo: 'tempo', c: 5, r: 1, w: 2, h: 1 },
      { id: 'tarefas', tipo: 'tarefas', c: 5, r: 2, w: 2, h: 2 },
    ],
    [
      { id: 'fotos', tipo: 'fotos', c: 1, r: 1, w: 2, h: 3, fonte: 'matteo' },
      { id: 'carrossel', tipo: 'carrossel', c: 3, r: 1, w: 2, h: 2 },
      { id: 'habitos', tipo: 'habitos', c: 5, r: 1, w: 2, h: 1, fonte: 'matteo' },
      { id: 'agenda', tipo: 'agenda', c: 3, r: 3, w: 4, h: 1, fonte: 'matteo' },
    ],
  ] },
];

/* Catálogo dos módulos para o editor de telas do Admin (como os widgets do Android):
   n = nome, programa = de que programa é (o canal precisa ter o programa), tam = tamanhos prontos [w, h] (o primeiro é o padrão),
   livre = pode redimensionar para qualquer tamanho entre o menor e o maior de tam; sem livre, só os tamanhos de tam
   (um tamanho só = não redimensiona). Ordem = a da lista de módulos no Admin. */
const CATALOGO = {
  agora:     { n: 'Hoje e agora', programa: 'agenda', tam: [[2, 1]], desc: 'Folhinha com a data de hoje e o próximo evento, junto do relógio' },
  datas:     { n: 'Folhinha', programa: 'agenda', tam: [[1, 1]], desc: 'Folhinha: o dia de hoje grande e o próximo evento das próximas 2 semanas' },
  mes:       { n: 'Mês', programa: 'agenda', tam: [[2, 2], [2, 3], [3, 2]], livre: true, desc: 'O mês em quadradinhos: risca os dias que já passaram e mostra o ícone dos dias com acontecimento' },
  agenda:    { n: 'Calendário', programa: 'agenda', tam: [[2, 2], [2, 1], [4, 1], [2, 3]], livre: true, desc: 'Lista dos próximos eventos (tudo que tem data), com o dia e a hora' },
  proximos:  { n: 'Próximos eventos', programa: 'agenda', tam: [[4, 1], [2, 2]], livre: true, desc: 'Lista dos eventos a partir de amanhã' },
  relogio:   { n: 'Relógio', programa: 'agenda', tam: [[2, 1], [1, 1], [4, 1]], livre: true, desc: 'Hora e data; com 3 colunas ou mais, o tempo de hoje ao lado' },
  tempo:     { n: 'Tempo agora', programa: 'tempo', tam: [[2, 1], [3, 1]], livre: true, desc: 'Temperatura de agora e das próximas horas' },
  previsao:  { n: 'Previsão', programa: 'tempo', tam: [[2, 1], [3, 1]], livre: true, desc: 'Previsão dos próximos dias' },
  fotos:     { n: 'Lembranças', programa: 'fotos', tam: [[2, 3], [4, 2], [2, 2], [1, 1]], livre: true, desc: 'Fotos e vídeos da família, um por vez: só os em pé no vertical, só os deitados no comprido, só fotos no quadrado' },
  lista:     { n: 'Compras e contas', programa: 'lista', tam: [[2, 2], [2, 1], [2, 3]], livre: true, desc: 'O que comprar e as contas que vencem nos próximos 5 dias' },
  // deitados (4 × 3, 2 × 1) só mostram vídeo deitado; em pé (1 × 2, 2 × 3) só vídeo em pé (Marlon, 23/11/2026; ele pediu 2 × 4, a grade só tem 3 linhas)
  conteudos: { n: 'Conteúdos', programa: 'conteudos', tam: [[4, 3], [2, 1], [1, 2], [2, 3]], desc: 'Comprido: vídeos deitados (tocando, com título, descrição e comentários; o 2 × 1 só capa e título). Vertical: vídeos em pé (o 2 × 3 tocando, o 1 × 2 só capa e título)' },
  tarefas:   { n: 'Tarefas', programa: 'tarefas', tam: [[2, 2], [2, 1], [3, 2], [2, 3]], livre: true, desc: 'Lista das tarefas: Em breve (as com data) e Sem data' },
  carrossel: { n: 'Tarefas em destaque', programa: 'tarefas', tam: [[2, 2], [2, 1], [1, 1]], livre: true, desc: 'As tarefas com estrela, uma por vez, num cartão grande' },
  receitas:  { n: 'Receitas', programa: 'receitas', tam: [[2, 2], [2, 1], [1, 1], [2, 3]], livre: true, desc: 'Foto e nome das receitas, passando uma por vez' },
  habitos:   { n: 'Hábitos', programa: 'habitos', tam: [[2, 1], [1, 1]], desc: 'Um hábito por vez: ícone, nome, de quem e quando (pontinhos mostram quantos são)' },
  armazem:   { n: 'Armazém', programa: 'armazem', tam: [[2, 3], [2, 1], [2, 2]], livre: true, desc: 'O que tem em casa, do que vence antes para o que vence depois' },
  louvores:  { n: 'Louvores', programa: 'louvores', tam: [[2, 2], [2, 1], [4, 2], [2, 3]], livre: true, desc: 'O louvor que está tocando, com a capa; no comprido, também os próximos' },
  recado:    { n: 'Lembretes', programa: 'recado', tam: [[1, 1], [2, 1]], livre: true },
};