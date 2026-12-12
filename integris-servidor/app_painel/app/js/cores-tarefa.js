/* Cores do cartão das tarefas em destaque (pedido do Marlon em 21/11/2026: "só algumas poucas cores interessantes").
   Cada cor é um degradê [início, fim]; o cartão leva ainda um brilho claro no canto de cima, como na referência que ele mandou.
   Sem cor escolhida, o cartão usa a cor da pessoa. Usado pela TV (modulos.js) e pelo Admin (campo "Cor no destaque"). */
'use strict';

const CORES_TAREFA = {
  azul:    ['#3d7bff', '#7cc0ff'],
  violeta: ['#6a4cf5', '#b48cff'],
  coral:   ['#f2545b', '#ff9a76'],
  verde:   ['#11a37f', '#5fdcae'],
  ambar:   ['#f08c00', '#ffcb5c'],
  grafite: ['#262b38', '#4d5568'],
};
const NOMES_COR_TAREFA = { azul: 'Azul', violeta: 'Violeta', coral: 'Coral', verde: 'Verde', ambar: 'Âmbar', grafite: 'Grafite' };
// degradê da tarefa: a cor escolhida ou, sem cor, a da pessoa (do tom dela para uma versão mais clara)
function degradeTarefa(x, corPessoa){
  const c = CORES_TAREFA[x.cor];
  // sem cor escolhida: a cor da pessoa sem clarear (antes misturava branco e o azul do Marlon ficava claro)
  return c ? `--c1:${c[0]};--c2:${c[1]}` : `--c1:color-mix(in srgb, ${corPessoa} 80%, #000);--c2:${corPessoa}`;
}
