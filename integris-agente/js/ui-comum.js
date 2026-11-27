/* Peças comuns às telas: selo de conexão e nomes das formas de conexão */
(function () {
  const { h } = window.UI;
  const A = window.Agente, S = A.S;
  window.Telas = window.Telas || {};

  const TRANSPORTES = { polling: 'Long-polling HTTPS', realtime: 'Supabase Realtime', websocket: 'WebSocket externo' };

  function seloConexao() {
    if (S.conexao === 'panico') return h('span', { class: 'selo erro', title: 'Conexão cortada pelo botão de pânico' }, 'Pânico');
    if (S.conexao === 'pausado') return h('span', { class: 'selo aviso' }, 'Pausado');
    return h('span', { class: 'selo ok', title: 'Só conexão de saída · ' + TRANSPORTES[S.transporte] }, 'Online');
  }

  window.Telas.util = { seloConexao, TRANSPORTES };
})();
