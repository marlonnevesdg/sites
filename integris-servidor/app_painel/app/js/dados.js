/* Dados de demonstração. No real, o Painel Info recebe do Integris só o que foi liberado para este painel.
   O desenho das telas fica em paineis.js (e o que o Marlon monta no Admin, em DB.paineis); aqui ficam as pessoas e o tempo de demonstração.
   Todo o resto vem do Admin em dados-canais.js (DB). */
'use strict';


const PESSOAS = { marlon: { n: 'Marlon', cor: '#1f4bc0' }, debora: { n: 'Débora', cor: '#f472b6' }, matteo: { n: 'Matteo', cor: '#34d399' }, todos: { n: 'Família', cor: '#86cfc0' } };

const DADOS = {
  clima: { agora: 24, ceu: 'solNuvem', descricao: 'Parcialmente nublado', umidade: 72, vento: 11,
    dias: [['solNuvem', 27, 19], ['chuva', 23, 18], ['sol', 29, 20], ['sol', 30, 21], ['nuvem', 26, 19], ['chuva', 22, 17], ['solNuvem', 25, 18]],
    horas: [['sol', 24], ['solNuvem', 25], ['solNuvem', 26], ['nuvem', 25], ['chuva', 22], ['chuva', 21], ['nuvem', 20], ['nuvem', 19]] },
};
