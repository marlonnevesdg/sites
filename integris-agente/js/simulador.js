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
    window.Explorer.abrir(entrada(v, caminho), Object.assign({ origem: 'internet', aparelho: 'Thinkpad · Chrome' }, extra));
  }

  /* ---------- simulações de atividade ---------- */
  let roteiro = null;
  const silencioso = (vId, caminho, aparelho, extra) => A.pedir(Object.assign({ vinculo: vId, caminho, acao: 'abrir', origem: 'internet', aparelho }, extra));
  const passo = (ms, aviso, fn) => [ms, aviso, fn];
  function simularDia() {
    if (roteiro) return;
    const passos = [
      passo(0, '08:00 · o Mac liga e o Integris Drive abre sozinho', () => A.acoes.definir('lan', false)),
      passo(2500, '08:10 · 2 fotos novas no HD 5TB: as prévias entram na fila', () => { A.acoes.novoArquivo(); A.acoes.novoArquivo(); window.App.ir('fila'); }),
      passo(5500, '10:30 · Thinkpad (fora de casa) abriu Inverno 2024.jpg: virou cópia temporária', () => { silencioso('v1:pessoal', 'Imagens/Lembranças/Inverno 2024.jpg', 'Thinkpad · Chrome'); window.App.ir('pedidos'); }),
      passo(8500, '11:00 · DELL16 assistiu Viagem 2025.mp4 em streaming, sem copiar o vídeo', () => silencioso('v1:pessoal', 'Vídeos/Lembranças/Viagem 2025.mp4', 'DELL16 · Edge')),
      passo(11500, '11:05 · alguém pediu .senhas.txt pela internet: recusado e não registrado', () => silencioso('v1:pessoal', 'Documentos/.senhas.txt', 'Desconhecido · Firefox')),
      passo(14500, '14:00 · o projeto Usina Solar Norte foi para o Google Drive', () => { A.drive.enviar('v1:liven', 'Projetos/2026-08-14 Usina Solar Norte'); window.App.ir('drive'); }),
      passo(19500, '16:20 · o cliente ajustou o projeto no Drive: decida se aplica no PC', () => { const d = S.drive.find(x => x.nome === '2026-08-14 Usina Solar Norte'); if (d) A.drive.alterar(d.id); }),
      passo(23000, '18:00 · você abriu CameraLife no Integris: essa pasta passa na frente', () => { A.acoes.explorerAbriuPasta('v2:cameralife', 'Imagens'); window.App.ir('fila'); }),
      passo(26500, 'Uma semana depois · as cópias temporárias sem uso foram apagadas', () => { A.acoes.envelhecerCache(8); window.App.ir('cache'); }),
      passo(30000, 'Fim do dia simulado', () => {})
    ];
    roteiro = [];
    passos.forEach(([ms, aviso, fn], i) => roteiro.push(setTimeout(() => {
      fn(); window.App.aviso(aviso);
      if (i === passos.length - 1) { roteiro = null; render(); }
    }, ms)));
    render();
  }
  function pararDia() { (roteiro || []).forEach(clearTimeout); roteiro = null; render(); }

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
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Ver como'),
          window.UI.suspenso([{ titulo: 'App Integris Drive em' }, ...A.maquinas.map(m => ({ valor: m.id, texto: m.nome, icone: 'mac', detalhe: (m.emCasa ? 'em casa' : 'fora') + (m.online ? '' : ' · desligado'), desativado: !m.online })), 'sep', { valor: 'navegador', texto: 'Navegador (online)', icone: 'globo', detalhe: 'life-dev.online' }],
            S.acesso, (v) => A.acoes.definir('acesso', v), { style: { width: '100%' } })),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Máquinas'),
          A.maquinas.filter(m => m.id !== 'hackintosh').map(m => acao('mac', (m.online ? 'Desligar ' : 'Ligar ') + m.nome, () => { if (S.acesso === m.id && m.online) A.acoes.definir('acesso', 'hackintosh'); A.acoes.alternarMaquina(m.id); }, m.online ? 'ligado' : 'desligado'))),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Discos'),
          hds.map(f => acao('hd', (f.conectado ? 'Desconectar ' : 'Conectar ') + f.nome, () => A.acoes.alternarHd(f.id), f.conectado ? 'ligado' : 'desligado')),
          acao('girar', 'HD 5TB volta em outro endereço', () => { A.acoes.hdEmOutroEndereco('hd5'); window.App.ir('locais'); }, 'UUID'),
          acao('alerta', 'Outro HD com o mesmo nome', () => A.acoes.hdComMesmoNome(), 'UUID')),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Google Drive'),
          S.fontes.filter(f => f.tipo === 'gdrive' || f.tipo === 'gapi').map(f => acao('nuvem', (f.conectado ? 'Desconectar ' : 'Conectar ') + f.nome + (f.tipo === 'gapi' ? ' (API)' : ' (no Mac)'), () => A.acoes.alternarGoogle(f.id), f.conectado ? 'ligado' : 'desligado')),
          acao('imagem', 'Abrir foto do Google Drive (API)', () => pedirTeste('Evento ProLife.jpg', null, 'v5')),
          acao('documento', 'Abrir PDF só na nuvem (no Mac)', () => pedirTeste('Documentos/Relatório Q3.pdf', null, 'v4'))),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Atividade'),
          roteiro ? acao('pausa', 'Parar o dia simulado', pararDia, 'rodando') : acao('play', 'Simular um dia', simularDia, '30 s'),
          acao('globo', 'Thinkpad abre 3 arquivos', () => { silencioso('v1:pessoal', 'Imagens/Lembranças/Lago.jpg', 'Thinkpad · Chrome'); silencioso('v1:lifestudio', 'Projetos/2025.04.23 Casamento Ana/Álbum.pdf', 'Thinkpad · Chrome'); silencioso('v2:cameralife', 'Imagens/Estoque/DSC_0412.jpg', 'Thinkpad · Chrome'); window.App.ir('pedidos'); window.App.aviso('3 arquivos abertos pelo Thinkpad: veja o Histórico e as Cópias'); }),
          acao('video', 'DELL16 assiste um vídeo', () => { silencioso('v1:pessoal', 'Vídeos/Lembranças/Flor no jardim.mp4', 'DELL16 · Edge'); window.App.ir('pedidos'); window.App.aviso('Streaming: o vídeo não vira cópia temporária'); }),
          acao('download', 'Download grande', () => { silencioso('v1:design', 'Mockups/Cartaz Show.psd', 'DELL16 · Edge', { acao: 'baixar' }); window.App.ir('seguranca'); window.App.aviso('Download de 1,2 GB: gera alerta'); }),
          acao('fila', 'HD com 2.000 fotos novas', () => { A.acoes.lote(2000); window.App.ir('fila'); }),
          acao('nuvem', 'Enviar projeto ao Drive', () => { A.drive.enviar('v1:liven', 'Projetos/2026-08-14 Usina Solar Norte'); window.App.ir('drive'); })),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Eventos'),
          acao('imagem', 'Foto nova no HD 5TB', () => { A.acoes.novoArquivo(); }),
          acao('globo', 'Explorer abre Vídeos', () => A.acoes.explorerAbriuPasta(v1().id, 'Vídeos')),
          acao('nuvem', 'Alguém altera no Drive', () => { if (!A.drive.alterar()) window.App.aviso('Nada sincronizado no Drive'); else window.App.ir('drive'); }),
          acao('relogio', 'Passar 3 dias', () => A.acoes.envelhecerCache(3), 'cópias')),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Pedidos de teste'),
          acao('imagem', 'Abrir foto', () => pedirTeste('Imagens/Lembranças/Inverno 2024.jpg')),
          acao('video', 'Abrir vídeo', () => pedirTeste('Vídeos/Lembranças/Flor no jardim.mp4')),
          acao('cadeado', 'Pedir .senhas.txt', () => pedirTeste('Documentos/.senhas.txt'), 'Thinkpad'),
          acao('cadeado', 'Pedir #Arquivados', () => pedirTeste('Documentos/#Arquivados/IR 2015.pdf'), 'Thinkpad'),
          acao('x', 'Pedir pasta sem perfil', () => pedirTeste('Desenhos antigos/rascunho.jpg', null, 'v1')),
          acao('x', 'Pedir ../../.ssh/id_ed25519', () => pedirTeste('../../Users/marlon/.ssh/id_ed25519')),
          acao('x', 'Pedir node_modules', () => pedirTeste('Projetos/2026-03-10 Site Levitas/node_modules/pacote-1', null, 'v1:projeto-levitas')),
          acao('download', 'Baixar 40 de uma vez', () => { const it = A.pedir({ vinculo: v1().id, caminho: 'Imagens/Lembranças', acao: 'baixar', quantidade: 40 }); window.App.aviso(it.ok ? 'Baixado' : it.motivo); }),
          acao('x', 'Mover um arquivo', () => { const it = A.pedir({ vinculo: v1().id, caminho: 'Imagens/Lembranças/Lago.jpg', acao: 'mover' }); window.App.aviso(it.motivo || 'Movido'); })),
        h('div', { class: 'grupo-sim' }, h('b', {}, 'Conferir'),
          acao('frasco', 'Rodar testes das regras', rodarTestes, window.CasosDeTeste(window.Regras).length + ''),
          S.conexao === 'panico' ? acao('ligar', 'Religar no Mac', () => A.acoes.religar()) : acao('raio', 'Pânico pelo Integris', () => window.Telas.util.confirmarPanico(), '', true)))
    );
  }

  window.Simulador = { render, rodarTestes };
})();
