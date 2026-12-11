/* Teste de fumaça do app empacotado (só roda com INTEGRIS_FUMACA=<arquivo de saída>; usado pelo build/fumaca-ci.js).
   Abre a janela, espera a interface, confere o servidor integris:// e grava o resultado em JSON. */
const fs = require('fs');

function rodar({ app, janela, config, drive }) {
  const erros = [];
  janela.webContents.on('console-message', (e, nivel, msg) => { if (nivel >= 3) erros.push(msg); });
  janela.webContents.on('render-process-gone', (e, d) => erros.push('render: ' + d.reason));
  const status = (lista) => JSON.stringify((lista || '').split('|').filter(Boolean));
  janela.webContents.once('did-finish-load', () => setTimeout(async () => {
    let r = {};
    try {
      r = await janela.webContents.executeJavaScript(`(async () => {
        const st = async (p) => { try { return (await fetch('integris://arquivo/?p=' + encodeURIComponent(p))).status; } catch (e) { return 'erro'; } };
        const pv = async (p) => { try { return (await fetch('integris://previa/?p=' + encodeURIComponent(p))).status; } catch (e) { return 'erro'; } };
        const sim = ${status(process.env.INTEGRIS_FUMACA_SIM)}, nao = ${status(process.env.INTEGRIS_FUMACA_NAO)};
        const txt = document.body.innerText;
        return {
          titulo: (document.querySelector('.titulo h1') || {}).textContent || '',
          perfis: document.querySelectorAll('.cartao-perfil').length,
          semNode: typeof require === 'undefined' && typeof process === 'undefined',
          entregues: await Promise.all(sim.map(st)),
          previa: sim.length ? await pv(sim[0]) : null,
          recusados: await Promise.all(nao.map(st)),
          nomesOcultosNaTela: nao.map(p => p.split(/[\\\\/]/).pop()).filter(n => txt.includes(n))
        };
      })()`);
      r.snapshot = JSON.stringify(await janela.webContents.executeJavaScript('window.Nativo.snapshot()'));
      if (process.env.INTEGRIS_FUMACA_FOTO) { // foto da tela de perfis com o menu do perfil sem pasta aberto
        await janela.webContents.executeJavaScript("document.querySelectorAll('.entrar-integris').forEach(e => e.remove()); const c = document.querySelector('.cartao-perfil.sem-pasta'); c && c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: c.getBoundingClientRect().left + 60, clientY: c.getBoundingClientRect().top + 80 }))");
        await new Promise(res => setTimeout(res, 700));
        fs.writeFileSync(process.env.INTEGRIS_FUMACA_FOTO, (await janela.webContents.capturePage()).toPNG());
        await janela.webContents.executeJavaScript("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))");
      }
      // perfil sem pasta: o cartão abre o menu e a pasta do perfil é criada no local já escolhido
      r.semPasta = await janela.webContents.executeJavaScript(`(() => {
        const c = document.querySelector('.cartao-perfil.sem-pasta');
        if (!c || c.disabled) return { ativo: false };
        c.click();
        const itens = [...document.querySelectorAll('.menu-suspenso button')].map(b => b.textContent);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return { ativo: true, itens };
      })()`);
      // » Triagem e « Lixeira: criadas sozinhas em cada pasta de perfil; apagar vai para a « Lixeira do perfil com o caminho
      if (process.env.INTEGRIS_FUMACA_LIXO) {
        const path = require('path');
        const perfil = path.dirname(path.dirname(process.env.INTEGRIS_FUMACA_LIXO)); // .../Pessoal/Documentos/arquivo -> .../Pessoal
        r.especiais = { triagem: fs.existsSync(path.join(perfil, '» Triagem')), lixeira: fs.existsSync(path.join(perfil, '« Lixeira')) };
        r.lixeira = await janela.webContents.executeJavaScript('window.Nativo.moverParaLixeira(' + JSON.stringify(process.env.INTEGRIS_FUMACA_LIXO) + ')');
        await janela.webContents.executeJavaScript('window.Nativo.snapshot()');
        r.lixeiraDeNovo = r.lixeira && r.lixeira.destino ? await janela.webContents.executeJavaScript('window.Nativo.moverParaLixeira(' + JSON.stringify(r.lixeira.destino) + ')') : null;
        r.lixeiraTriagem = await janela.webContents.executeJavaScript('window.Nativo.moverParaLixeira(' + JSON.stringify(path.join(perfil, '» Triagem')) + ')');
      }
      const eu = (config.dados.usuarios || []).find(u => u.titular);
      const outro = eu && eu.perfis.find(p => !(config.dados.vinculos[0].perfis || []).includes(p.id));
      if (outro && !process.env.INTEGRIS_FUMACA_CONTA) { // no teste da conta a lista de perfis é conferida depois
        r.criar = await janela.webContents.executeJavaScript('window.Nativo.criarPastaPerfil("v1", ' + JSON.stringify(outro.id) + ')');
        r.criarNome = outro.nome;
        r.criarDeNovo = await janela.webContents.executeJavaScript('window.Nativo.criarPastaPerfil("v1", ' + JSON.stringify(outro.id) + ')');
        r.perfisDepois = config.dados.vinculos[0].perfis;
      }
      r.criarErrado = await janela.webContents.executeJavaScript('window.Nativo.criarPastaPerfil("nao-existe", "pessoal")');
      if (!process.env.INTEGRIS_FUMACA_CONTA) { // no teste da conta a tela de entrar precisa continuar aberta
        // botão "Criar pastas" na tela do perfil: abre o menu com os locais; a árvore inteira é criada uma vez só
        r.botaoCriar = await janela.webContents.executeJavaScript(`(async () => {
          const c = [...document.querySelectorAll('.cartao-perfil:not(.sem-pasta)')].find(x => /Pessoal/.test(x.textContent));
          if (!c) return { achou: false };
          document.querySelectorAll('.entrar-integris').forEach(e => e.remove());
          c.click();
          await new Promise(res => setTimeout(res, 400));
          const b = [...document.querySelectorAll('.cabeca button')].find(x => /Criar pastas/.test(x.textContent));
          if (!b) return { achou: false };
          b.click();
          await new Promise(res => setTimeout(res, 300));
          const itens = [...document.querySelectorAll('.menu-suspenso button')].map(x => x.textContent);
          return { achou: true, itens };
        })()`);
        if (process.env.INTEGRIS_FUMACA_FOTO_CRIAR) fs.writeFileSync(process.env.INTEGRIS_FUMACA_FOTO_CRIAR, (await janela.webContents.capturePage()).toPNG());
        await janela.webContents.executeJavaScript("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))");
        r.estrutura = await janela.webContents.executeJavaScript('window.Nativo.criarEstrutura("v1", "pessoal")');
        r.estruturaDeNovo = await janela.webContents.executeJavaScript('window.Nativo.criarEstrutura("v1", "pessoal")');
        r.estruturaErrada = await janela.webContents.executeJavaScript('window.Nativo.criarEstrutura("nao-existe", "pessoal")');
      }
      if (process.env.INTEGRIS_FUMACA_CONTA) { // "email|senha": testa o login com a conta do Integris
        const [email, senha] = process.env.INTEGRIS_FUMACA_CONTA.split('|');
        r.telaEntrar = await janela.webContents.executeJavaScript("!!document.querySelector('.form-conta')");
        r.loginErrado = await janela.webContents.executeJavaScript('window.Nativo.entrar(' + JSON.stringify(email) + ', "senha-errada")');
        r.login = await janela.webContents.executeJavaScript('window.Nativo.entrar(' + JSON.stringify(email) + ', ' + JSON.stringify(senha) + ')');
        r.conta = await janela.webContents.executeJavaScript('window.Nativo.conta()');
      }
    } catch (e) { erros.push('fumaca: ' + e.message); }
    if (app.ultimoErro) erros.push(app.ultimoErro);
    r.erros = erros;
    fs.writeFileSync(process.env.INTEGRIS_FUMACA, JSON.stringify(r, null, 1));
    app.saindo = true;
    app.exit(0);
  }, 4000));
}

module.exports = { rodar };
