/* Teste de fumaça do app empacotado (só roda com INTEGRIS_FUMACA=<arquivo de saída>; usado pelo build/fumaca-ci.js).
   Abre a janela, espera a interface, confere o servidor integris:// e grava o resultado em JSON. */
const fs = require('fs');

function rodar({ app, janela }) {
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
