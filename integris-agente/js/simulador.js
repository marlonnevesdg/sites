/* Simulador: dispara eventos e pedidos de teste para ver como o agente reage.
   Não faz parte do app de verdade. */
(function () {
  const { h, icone, segmento, folha } = window.UI;
  const A = window.Agente, S = A.S;

  function acao(ic, texto, fn, lado, perigo) {
    return h('button', { class: 'acao-sim' + (perigo ? ' perigo' : ''), onclick: fn, title: texto }, icone(ic), h('span', {}, texto), lado ? h('small', {}, lado) : h('span'));
  }
  const v1 = () => A.vinculo('v1:pessoal');
  const entrada = (v, caminho) => ({ vinculo: v, caminho, nome: caminho.split('/').pop(), no: A.noDoVinculo(v, caminho) || { nome: caminho.split('/').pop(), tamanho: 0 }, classe: 'arquivo' });
  function pedirTeste(caminho, extra, vId) {
    const v = vId ? A.vinculo(vId) : v1();
    if (!v) return;
    window.Explorer.abrir(entrada(v, caminho), extra);
  }

  function rodarTestes() {
    const casos = window.CasosDeTeste(window.Regras);
    const res = casos.map(([nome, fn]) => { let ok = false; try { ok = !!fn(); } catch (e) { ok = false; } return { nome, ok }; });
    const passou = res.filter(r => r.ok).length;
    folha(fechar => h('div', { style: { display: 'grid', gap: '14px' } },
      h('div', { class: 'resumo-testes' }, h('h4', { style: { flex: 1 } }, icone('frasco'), 'Regras do agente'), h('span', { class: 'selo num ' + (passou === res.length ? 'ok' : 'erro') }, passou + ' de ' + res.length)),
      h('div', { class: 'testes' }, res.map((r, i) => h('div', { class: 't ' + (r.ok ? 'ok' : 'falha'), style: { '--i': i } }, icone(r.ok ? 'check' : 'x'), r.nome))),
      h('div', { class: 'acoes' }, h('button', { class: 'btn primario l120', onclick: fechar }, 'Fechar'))), true);
  }

  function render() {
    const el = document.getElementById('simulador');
    const recolhido = el.classList.contains('recolhido');
    const hds = S.fontes.filter(f => f.tipo === 'hd');
    el.replaceChildren(
      h('header', {}, icone('frasco'), h('strong', {}, 'Simulador'), h('span', { class: 'selo sem-ponto', title: 'Painel de teste: não existe no app de verdade' }, 'Teste'),
        h('button', { class: 'btn icone fantasma', 'aria-label': recolhido ? 'Abrir simulador' : 'Recolher simulador', title: recolhido ? 'Abrir' : 'Recolher', onclick: () => { el.classList.toggle('recolhido'); render(); } }, icone(recolhido ? 'mais' : 'baixo'))),
      h('div', { class: 'rolar' },
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Onde está quem abre'),
          segmento([{ valor: false, texto: 'Fora de casa', icone: 'globo' }, { valor: true, texto: 'Em casa', icone: 'wifi' }], S.lan, (v) => A.acoes.definir('lan', v), 'Rede')),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Discos'),
          hds.map(f => acao('hd', (f.conectado ? 'Desconectar ' : 'Conectar ') + f.nome, () => A.acoes.alternarHd(f.id), f.conectado ? 'ligado' : 'desligado'))),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Eventos'),
          acao('imagem', 'Foto nova no HD 5TB', () => { A.acoes.novoArquivo(); }),
          acao('globo', 'Explorer abre Vídeos', () => A.acoes.explorerAbriuPasta(v1().id, 'Vídeos')),
          acao('nuvem', 'Alguém altera no Drive', () => { if (!A.drive.alterar()) window.App.aviso('Nada sincronizado no Drive'); else window.App.ir('drive'); }),
          acao('relogio', 'Passar 3 dias', () => A.acoes.envelhecerCache(3), 'cópias')),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Pedidos de teste'),
          acao('imagem', 'Abrir foto', () => pedirTeste('Imagens/Lembranças/Inverno 2024.jpg')),
          acao('video', 'Abrir vídeo', () => pedirTeste('Vídeos/Lembranças/Flor no jardim.mp4')),
          acao('cadeado', 'Pedir .senhas.txt', () => pedirTeste('Documentos/.senhas.txt', { }), S.lan ? 'em casa' : 'internet'),
          acao('cadeado', 'Pedir #Arquivados', () => pedirTeste('Documentos/#Arquivados/IR 2015.pdf'), S.lan ? 'em casa' : 'internet'),
          acao('x', 'Pedir ../../.ssh/id_ed25519', () => pedirTeste('../../Users/marlon/.ssh/id_ed25519')),
          acao('x', 'Pedir node_modules', () => pedirTeste('Projetos/2026-03-10 Site Levitas/node_modules/pacote-1', null, 'v1:projeto-levitas')),
          acao('download', 'Baixar 40 de uma vez', () => { const it = A.pedir({ vinculo: v1().id, caminho: 'Imagens/Lembranças', acao: 'baixar', quantidade: 40 }); window.App.aviso(it.ok ? 'Baixado' : it.motivo); }),
          acao('x', 'Mover um arquivo', () => { const it = A.pedir({ vinculo: v1().id, caminho: 'Imagens/Lembranças/Lago.jpg', acao: 'mover' }); window.App.aviso(it.motivo || 'Movido'); })),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Conferir'),
          acao('frasco', 'Rodar testes das regras', rodarTestes, window.CasosDeTeste(window.Regras).length + ''),
          S.conexao === 'panico' ? acao('ligar', 'Religar no Mac', () => A.acoes.religar()) : acao('raio', 'Pânico pelo Integris', () => A.acoes.panico(), '', true)))
    );
  }

  window.Simulador = { render, rodarTestes };
})();
