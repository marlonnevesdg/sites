/* Telas: Segurança e Ajustes */
(function () {
  const { h, icone, suspenso, interruptor, segmento, folha, fmtRelativo } = window.UI;
  const A = window.Agente, S = A.S;

  function ajuste(nome, sub, controle, dica) {
    return h('div', { class: 'ajuste', title: dica }, h('div', { class: 'nome' }, h('strong', {}, nome), sub ? h('span', {}, sub) : null), controle);
  }

  window.Telas.seguranca = {
    intro: 'Proteções do app. O botão de pânico corta a conexão na hora. Aparelhos autorizados são os que podem abrir seus arquivos. As regras fixas valem sempre e não podem ser desligadas.',
    titulo: 'Segurança', icone: 'escudo', dica: 'Botão de pânico, aparelhos autorizados, regras fixas e alertas',
    contador: () => S.alertas.filter(a => a.nivel === 'alto').length || '',
    render(el) {
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Segurança')));
      el.append(h('div', { class: 'lista', style: { '--i': 1 } },
        S.conexao === 'panico'
          ? ajuste('Conexão cortada', 'Só volta religando aqui no Mac', h('button', { class: 'btn primario l150', onclick: () => A.acoes.religar() }, icone('ligar'), 'Religar'))
          : ajuste('Botão de pânico', 'Corta a conexão na hora', h('button', { class: 'btn perigo cheio l150', onclick: () => window.Telas.util.confirmarPanico() }, icone('raio'), 'Pânico'), 'Também existe no Integris. Depois de acionado, só volta religando no próprio Mac.')));

      el.append(h('section', { class: 'secao', style: { '--i': 2 } }, h('h3', {}, 'Aparelhos autorizados'), h('div', { class: 'lista' }, S.aparelhos.map(a => h('div', { class: 'linha' },
        h('div', { class: 'ic-caixa ' + (a.agente ? 'acento' : '') }, icone(a.agente ? 'integris' : 'globo')),
        h('div', { class: 'principal' }, h('strong', {}, a.nome), h('span', {}, a.acesso + ' · ' + a.metodo + ' · ' + a.visto)),
        h('div', { class: 'lado' }, a.agente
          ? h('button', { class: 'btn l120', disabled: true, title: 'É o próprio app que serve os arquivos; para desligar use o botão de pânico' }, 'Desconectar')
          : h('button', { class: 'btn l120', onclick: () => A.acoes.desconectarAparelho(a.id) }, 'Desconectar')))))));

      el.append(h('section', { class: 'secao', style: { '--i': 3 } }, h('h3', {}, 'Regras fixas'), h('div', { class: 'lista' },
        [['cadeado', 'Ocultos nunca saem pela internet', '.env  .git  .DS_Store  ._arquivo  Thumbs.db  flag de oculto'],
          ['cadeado', '#Arquivados: bloqueio total', 'Não lê, não cataloga, não envia e não registra, nem em casa'],
          ['nuvem', 'Pasta Integris no Drive: só o app mexe', 'Prévias, temporários e enviados; nunca listada nem escolhida como local'],
          ['hd', 'HD reconhecido pelo UUID', 'Se o endereço mudar, o app acha o mesmo HD e ajusta; outro HD com o mesmo nome é ignorado'],
          ['pasta', 'Só perfis escolhidos', 'Pasta ou arquivo solto, sem perfil ou fora da seleção, não é lido'],
          ['casa', 'Ocultos em casa só com senha', 'Nunca no histórico, nos recentes ou nas cópias temporárias'],
          ['pasta', 'Só as pastas escolhidas', 'Recusa .., caminho absoluto e link que sai da pasta'],
          ['upload', 'Só conexões de saída', 'Nenhuma porta aberta no roteador'],
          ['lixeira', 'Nada se apaga e nada se move', 'Apagar vai para a Lixeira no mesmo lugar'],
          ['download', 'Limite de ' + S.limiteDownload + ' arquivos por vez', 'Download grande gera alerta'],
          ['cadeado', 'Chave de acesso no Keychain', 'Login do agente com passkey']]
          .map(([ic, a, b]) => h('div', { class: 'linha' }, h('div', { class: 'ic-caixa ok' }, icone(ic)), h('div', { class: 'principal' }, h('strong', {}, a), h('span', { class: a.startsWith('Ocultos nunca') ? 'mono' : '' }, b)), h('span', { class: 'selo ok' }, 'Fixo'))))));

      if (S.alertas.length) el.append(h('section', { class: 'secao', style: { '--i': 4 } }, h('h3', {}, 'Alertas'), h('div', { class: 'lista' }, S.alertas.map(a => h('div', { class: 'linha' },
        h('div', { class: 'ic-caixa ' + (a.nivel === 'alto' ? 'erro' : a.nivel === 'medio' ? 'aviso' : '') }, icone('alerta')),
        h('div', { class: 'principal' }, h('strong', {}, a.texto)), h('span', { class: 'num', style: { fontSize: '12px', color: 'var(--texto-3)' } }, fmtRelativo(a.hora)))))));
    }
  };

  function trocarSenha() {
    folha(fechar => {
      const inp = h('input', { type: 'password', id: 'nova-senha', autocomplete: 'new-password' });
      const erro = h('div', { class: 'erro-campo' });
      return h('form', { style: { display: 'grid', gap: '14px' }, onsubmit: (ev) => { ev.preventDefault(); if (inp.value.length < 4) { erro.textContent = 'Use pelo menos 4 caracteres'; return; } S.senhaOcultos = inp.value; fechar(); A.emit('estrutura'); } },
        h('h4', {}, icone('cadeado'), 'Senha dos ocultos'),
        h('div', { class: 'campo' }, h('label', { for: 'nova-senha' }, 'Nova senha'), inp, erro),
        h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn l120', onclick: fechar }, 'Cancelar'), h('button', { type: 'submit', class: 'btn primario l120' }, icone('disquete'), 'Salvar')));
    });
  }

  window.Telas.ajustes = {
    intro: 'Como o app roda no Mac e como ele se conecta ao Integris.',
    titulo: 'Ajustes', icone: 'ajustes', dica: 'Abrir com o Mac, manter acordado, conexão, limite, tema e conta',
    render(el) {
      const T = window.Telas.util.TRANSPORTES;
      el.append(h('div', { class: 'cabeca', style: { '--i': 0 } }, h('h2', {}, 'Ajustes')));
      el.append(h('section', { class: 'secao', style: { '--i': 1 } }, h('h3', {}, 'Mac'), h('div', { class: 'lista' },
        ajuste('Abrir com o Mac', 'launchd · volta sozinho depois de reiniciar', interruptor(S.iniciarComMac, (v) => A.acoes.definir('iniciarComMac', v), 'Abrir com o Mac')),
        ajuste('Manter o Mac acordado', 'Enquanto o agente estiver ligado', interruptor(S.manterAcordado, (v) => A.acoes.definir('manterAcordado', v), 'Manter acordado')),
        ajuste('Upload de casa', S.medindo ? 'Medindo…' : 'Medido automaticamente a cada 6 h · último ' + window.UI.fmtRelativo(window.Dados.maquina.uploadMedidoEm) + ' · usado para estimar o tempo de abrir de fora',
          h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
            h('span', { class: 'selo sem-ponto num', style: { minWidth: '84px' } }, S.medindo ? '…' : window.Dados.maquina.upload + ' Mb/s'),
            h('button', { class: 'btn l120', disabled: S.medindo, onclick: () => A.acoes.medirUpload() }, icone('girar'), S.medindo ? 'Medindo' : 'Medir agora'))))));
      el.append(h('section', { class: 'secao', style: { '--i': 2 } }, h('h3', {}, 'Conexão'), h('div', { class: 'lista' },
        ajuste(h('span', {}, 'Como o servidor fala com o agente ', h('span', { class: 'selo aviso sem-ponto', style: { minWidth: 0 } }, 'A decidir')), 'Sempre saindo do Mac',
          suspenso(Object.keys(T).map(k => ({ valor: k, texto: T[k], detalhe: k === 'polling' ? 'recomendado' : '' })), S.transporte, (v) => A.acoes.definir('transporte', v), { style: { minWidth: '200px' } }),
          'Hospedagem compartilhada da Hostinger pode não segurar WebSocket aberto'),
        ajuste('Conexão direta em casa', 'Na mesma rede, vem direto do Mac', h('span', { class: 'selo ok' }, 'Automática')),
        ajuste('Limite por vez', 'Downloads de vários arquivos', suspenso([10, 20, 50].map(n => ({ valor: n, texto: n + ' arquivos' })), S.limiteDownload, (v) => A.acoes.definir('limiteDownload', v))),
        ajuste('Senha dos ocultos', 'Só pedida em casa', h('button', { class: 'btn l120', onclick: trocarSenha }, 'Trocar')))));
      el.append(h('section', { class: 'secao', style: { '--i': 3 } }, h('h3', {}, 'Aparência e conta'), h('div', { class: 'lista' },
        ajuste('Tema', null, segmento([{ valor: 'sistema', texto: 'Sistema' }, { valor: 'light', texto: 'Claro' }, { valor: 'dark', texto: 'Escuro' }], S.tema, (v) => { A.acoes.definir('tema', v); window.App.tema(); }, 'Tema')),
        ajuste('Conta', 'Marlon · life-dev.online · passkey', h('button', { class: 'btn l120', title: 'Na demonstração, não sai de verdade' }, icone('sair'), 'Sair')))));
    }
  };
})();
