/* Peças comuns às telas: selo de conexão e nomes das formas de conexão */
(function () {
  const { h, icone, folha } = window.UI;
  const A = window.Agente, S = A.S;
  window.Telas = window.Telas || {};

  const TRANSPORTES = { polling: 'Long-polling HTTPS', realtime: 'Supabase Realtime', websocket: 'WebSocket externo' };

  /* Estado do agente com o servidor: tomada verde quando conectado; texto só em pânico ou pausa. */
  function seloConexao() {
    if (S.conexao === 'panico') return h('span', { class: 'selo erro', title: 'Conexão cortada pelo botão de pânico' }, 'Pânico');
    if (S.conexao === 'pausado') return h('span', { class: 'selo aviso' }, 'Pausado');
    return window.UI.cabo('ok', 'Agente conectado ao servidor do Integris (só conexão de saída · ' + TRANSPORTES[S.transporte] + ')');
  }

  /* Pânico: sempre confirma, dizendo o que vai acontecer. */
  function confirmarPanico() {
    if (S.conexao === 'panico') return;
    folha(fechar => h('div', { style: { display: 'grid', gap: '14px' } },
      h('h4', { style: { color: 'var(--erro)' } }, icone('raio'), 'Acionar o pânico?'),
      h('div', { class: 'lista' }, [
        ['x', 'A conexão do Integris Drive com o servidor é cortada na hora.'],
        ['cadeado', 'Ninguém abre, baixa ou salva arquivos pelo Integris, de nenhum aparelho.'],
        ['pausa', 'As tarefas param: prévias, envios e alterações do Google Drive.'],
        ['hd', 'Nada é apagado nem mexido nos discos. O catálogo e as prévias continuam aparecendo, mas os originais ficam indisponíveis.'],
        ['ligar', 'Só volta religando aqui no Mac, pelo botão Religar.']
      ].map(([ic, t]) => h('div', { class: 'linha', style: { gridTemplateColumns: '28px minmax(0,1fr)', minHeight: '40px' } }, h('div', { class: 'ic-caixa ' + (ic === 'ligar' ? 'acento' : 'erro') }, icone(ic)), h('div', { class: 'principal' }, h('span', { style: { whiteSpace: 'normal', color: 'var(--texto)', fontSize: '13px' } }, t))))),
      h('div', { class: 'acoes' },
        h('button', { class: 'btn l120', onclick: fechar }, 'Cancelar'),
        h('button', { class: 'btn perigo cheio l170', onclick: () => { fechar(); A.acoes.panico(); } }, icone('raio'), 'Acionar pânico'))));
  }

  window.Telas.util = { seloConexao, TRANSPORTES, confirmarPanico };
})();
