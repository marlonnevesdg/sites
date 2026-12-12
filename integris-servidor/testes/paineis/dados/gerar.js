/* Dados de teste dos Painéis (inventados; nada do Marlon): rascunho com o painel principal e dois painéis novos,
   publicado do principal e mapa das mídias. node dados/gerar.js */
const fs = require('fs'), path = require('path');
const hoje = new Date(), iso = d => d.toISOString().slice(0, 10), mais = n => { const d = new Date(hoje); d.setDate(d.getDate() + n); return iso(d); };
const canais = [
  { id: 'inicio', n: 'Início', icone: 'casa', programas: ['agenda', 'fotos', 'lista', 'conteudos', 'tarefas', 'receitas', 'habitos', 'tempo'] },
  { id: 'cozinha', n: 'Cozinha', icone: 'cozinha', programas: ['lista', 'receitas', 'armazem'] },
  { id: 'familia', n: 'Família', icone: 'familia', programas: ['fotos', 'agenda', 'tarefas'] },
];
const r = {
  versao: 1, salvoEm: hoje.toISOString(), publicadoEm: hoje.toISOString(), canais,
  tarefas: [
    { id: 'tk1', titulo: 'Levar o carro na revisão', dia: mais(1), hora: '09:00', quem: 'marlon', destaque: true, feita: false, canais: ['familia'], prioridade: 2 },
    { id: 'tk2', titulo: 'Comprar presente da vovó', dia: '', hora: '', quem: 'debora', destaque: false, feita: false, canais: [] },
    { id: 'tk3', titulo: 'Regar as plantas', dia: iso(hoje), hora: '', quem: 'todos', destaque: true, feita: false, canais: ['cozinha'] },
  ],
  agenda: [{ id: 'ev1', titulo: 'Aniversário do Matteo', repete: 'ano', dia: mais(20), hora: '', quem: 'matteo', canais: ['familia'] }],
  produtos: [{ id: 'pr1', nome: 'Leite', tipo: 'produto', valor: 'R$ 6', repete: 'nao', vence: mais(2), feito: false, canais: ['cozinha'] }],
  lembrancas: [
    { id: 'lb1', arquivo: 'lembrancas/praia.jpg', tipo: 'foto', legenda: 'Praia', canais: ['familia'] },
    { id: 'lb2', arquivo: 'lembrancas/parque.jpg', tipo: 'foto', legenda: 'Parque', canais: [] },
  ],
  receitas: [{ id: 'rc1', titulo: 'Bolo de cenoura', tempo: 50, porcoes: 8, ingredientes: 'Cenoura\nOvos\nFarinha', preparo: 'Bater\nAssar', imagem: 'receitas/bolo.webp', pronto: true, canais: ['cozinha'] }],
  habitos: [{ id: 'hb1', nome: 'Beber água', icone: 'gota', periodos: ['manha'], feito: 0, repete: 'nao', quem: 'todos', canais: [] }],
  conteudos: [], recados: [], noticias: [], armazem: [{ id: 'az1', nome: 'Iogurte', local: 'Geladeira', validade: mais(1), canais: ['cozinha'] }],
  tempo: [{ id: 'tempo', cidade: 'Rio de Janeiro', canais: [] }], louvores: [], pedidos: [],
  fundos: [{ id: 'fu1', arquivo: 'fundos/montanha.webp', nome: 'Montanha', tom: 'claro', canais: [] }],
  multi: {
    principal: { nome: 'TV da sala', tipo: 'tv' },
    paineis: [
      { id: 'pn-celular', nome: 'Celular da Débora', tipo: 'celular', criadoEm: hoje.toISOString(),
        canais: [{ id: 'inicio', n: 'Início', icone: 'casa', programas: ['agenda', 'fotos', 'tarefas', 'receitas'] }, { id: 'cozinha', n: 'Cozinha', icone: 'cozinha', programas: ['receitas', 'lista'] }],
        onde: { tk2: ['inicio'], rc1: ['cozinha'], lb2: ['inicio'], pr1: ['cozinha'] }, telas: {} },
      { id: 'pn-escritorio', nome: 'PC do escritório', tipo: 'pc', criadoEm: hoje.toISOString(), canais: [{ id: 'inicio', n: 'Início', icone: 'casa', programas: ['agenda', 'tarefas'] }], onde: { tk1: ['inicio'] }, telas: {} },
    ],
  },
};
const pub = { salvoEm: r.salvoEm, canais, tarefas: r.tarefas, agenda: r.agenda, produtos: r.produtos, lembrancas: r.lembrancas, receitas: r.receitas, habitos: r.habitos,
  conteudos: [], recados: [], noticias: [], armazem: r.armazem, tempo: r.tempo, louvores: [], historico: [], fundos: [{ id: 'fu1', arquivo: 'fundos/montanha.webp', canais: [] }] };
const midias = { pastas: { lembrancas: 'pasta-lb' }, arquivos: { 'lembrancas/praia.jpg': { id: 'drive-praia', tipo: 'image/jpeg', tamanho: 1234 } } };
const d = path.join(__dirname);
fs.writeFileSync(path.join(d, 'rascunho.json'), JSON.stringify(r, null, 1));
fs.writeFileSync(path.join(d, 'publicado.json'), JSON.stringify(pub, null, 1));
fs.writeFileSync(path.join(d, 'midias.json'), JSON.stringify(midias, null, 1));
console.log('dados de teste gravados');
