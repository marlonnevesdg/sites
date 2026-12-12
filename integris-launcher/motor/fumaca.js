/* Teste de fumaça do Launcher (só roda com INTEGRIS_FUMACA, chamado por build/fumaca-ci.js com um site de mentira):
   entra pela tela, lê o catálogo, instala dois apps, abre um (que testa a ponte e a sessão lá dentro), atualiza,
   desinstala, abre o Drive e sai da conta. Grava o resultado em JSON no arquivo de INTEGRIS_FUMACA e fecha. */
const fs = require('fs');
const path = require('path');
const { net } = require('electron');

const passo = (n) => console.error('[fumaça ' + new Date().toISOString().slice(11, 19) + '] ' + n);
const espera = (ms) => new Promise(r => setTimeout(r, ms));
async function ate(fn, ms, passo) { const fim = Date.now() + ms; let v; while (Date.now() < fim) { try { v = await fn(); if (v) return v; } catch (e) { /* ainda não */ } await espera(passo || 200); } return v; }
const carregou = (w) => new Promise(res => { if (!w.webContents.isLoading()) return res(); w.webContents.once('did-finish-load', res); });

function rodar(ctx) {
  const { app, drive, pacotes, janela, sessaoApps } = ctx;
  const r = {};
  const site = process.env.INTEGRIS_SITE;
  let terminou = false;
  const fim = (extra) => {
    if (terminou) return; terminou = true;
    try { fs.writeFileSync(process.env.INTEGRIS_FUMACA, JSON.stringify(Object.assign(r, extra || {}), null, 1)); } catch (e) { console.error(e); }
    app.saindo = true; setTimeout(() => app.exit(0), 200);
  };
  setTimeout(() => fim({ erro: 'tempo esgotado' }), 400000); // Mac: os bundles dos apps; no Windows cada conferência de oculto chama o PowerShell

  (async () => {
    passo('janela');
    const w = janela();
    await carregou(w);
    await espera(800);
    const js = (c) => w.webContents.executeJavaScript(c, true);
    r.launcherSemNode = await js('typeof require === "undefined" && typeof process === "undefined" && typeof window.Nativo === "undefined"');
    r.telaEntrar = await js('!document.querySelector("#tela-entrar").hidden && document.querySelector("#tela-apps").hidden');
    passo('tela carregada; entrando');
    r.senhaErrada = await js('Launcher.entrar("' + process.env.INTEGRIS_FUMACA_EMAIL + '", "errada")');
    r.entrou = await js('Launcher.entrar(' + JSON.stringify(process.env.INTEGRIS_FUMACA_EMAIL) + ',' + JSON.stringify(process.env.INTEGRIS_FUMACA_SENHA) + ')');
    passo('entrou');
    r.sessaoApps = await sessaoApps.temSessao();
    r.perfisNoDrive = (drive.config.dados.usuarios.find(u => u.titular) || {}).perfis;
    r.especiais = drive.pastasDosPerfis().map(p => ({ perfil: p.perfil, triagem: fs.existsSync(path.join(p.abs, '» Triagem')), lixeira: fs.existsSync(path.join(p.abs, '« Lixeira')) }));

    passo('catálogo');
    const cat = await js('Launcher.catalogo()');
    r.catalogo = cat && cat.apps ? cat.apps.map(a => a.id) : cat;
    await espera(400);
    r.telaApps = await js('!document.querySelector("#tela-apps").hidden && document.querySelectorAll(".cartao").length');
    passo('instalar');
    const inst = await js('Launcher.instalar("teste")');
    r.instalou = inst && inst.apps ? inst.apps.find(a => a.id === 'teste') : inst;
    const inst2 = await js('Launcher.instalar("outro")');
    r.instalouOutro = !!(inst2 && inst2.apps && inst2.apps.find(a => a.id === 'outro').instalado);
    r.arquivosLocais = ['app_teste/index.html', 'app_teste/app.js', 'inicio/js/comum.js', 'app_painel/js/comum-painel.js', 'app_outro/index.html'].map(f => [f, fs.existsSync(path.join(pacotes.siteDir, ...f.split('/')))]);
    r.foraDaCopia = fs.existsSync(path.join(pacotes.raiz, 'evil.txt')) || fs.existsSync(path.join(pacotes.siteDir, 'evil.txt')) || fs.existsSync(path.join(pacotes.siteDir, 'app_teste', '.oculto.js'));

    // abre o app: roda no próprio processo (aplicativo próprio). A página de teste usa a ponte e grava o resultado em
    // window.RESULTADO; o processo do app passa isso para um arquivo em INTEGRIS_FUMACA_APP
    const DIR_APPS = process.env.INTEGRIS_FUMACA_APP;
    const relato = (id) => { try { return JSON.parse(fs.readFileSync(path.join(DIR_APPS, id + '.json'), 'utf8')); } catch (e) { return null; } };
    passo('abrir o app');
    r.instalouEditor = await js('Launcher.instalar("editor")');
    // cada app instalado vira um aplicativo do computador
    r.atalho = ctx.atalhos ? { teste: ctx.atalhos().onde('teste'), problema: ctx.atalhos().problema() } : null;
    if (r.atalho && r.atalho.teste && process.platform === 'darwin') {
      const cp = require('child_process');
      const roda = (c, a) => { try { return cp.execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'ERRO ' + (e.stderr || e.message); } };
      const plist = path.join(r.atalho.teste, 'Contents', 'Info.plist');
      console.error('[fumaça] Info.plist do Teste.app:\n' + roda('plutil', ['-p', plist]).split('\n').filter(l => /CFBundle(Identifier|Name|DisplayName|Executable|IconFile)|LSEnvironment|INTEGRIS/.test(l)).join('\n'));
      console.error('[fumaça] assinatura: ' + roda('sh', ['-c', 'codesign --verify --deep --strict --verbose=1 "' + r.atalho.teste + '" 2>&1 | tail -3']));
      try { r.atalho.helpers = fs.readdirSync(path.join(r.atalho.teste, 'Contents', 'Frameworks')).filter(n => n.endsWith('.app')).sort(); } catch (e) { r.atalho.helpers = String(e.message); }
    }
    r.abriu = await js('Launcher.abrir("teste")');
    const ra = await ate(() => { const x = relato('teste'); return x && x.resultado ? x : null; }, 40000, 300);
    r.app = ra && ra.resultado;
    r.appUrl = ra && ra.url;
    r.appTitulo = ra && ra.tituloJanela;
    r.appOutroProcesso = !!(ra && ra.pid && ra.pid !== process.pid);
    r.appExe = ra && ra.exe;
    r.reabriuMesmaJanela = (await js('Launcher.abrir("teste")'), await espera(1500), ctx.clientesDoApp('teste').length === 1);
    // link da página do teste para a página do editor (outro app instalado): abre o app editor, no processo dele
    const re = await ate(() => relato('editor'), 20000, 300);
    r.link = re && { url: re.url, v: re.v, pid: re.pid, pidTeste: ra && ra.pid, testeContinua: (relato('teste') || {}).url };

    // arquivo aberto pelo computador com o app já aberto (como o duplo clique / "Abrir com" faz): do perfil, solto, oculto, #Arquivados
    passo('abrir arquivos');
    {
      const T = path.dirname(process.env.INTEGRIS_DADOS);
      const doPerfil = drive.pastasDosPerfis().map(p => path.join(p.abs, 'Pessoal - Documentos HD1TB', 'nota.txt')).find(f => fs.existsSync(f));
      for (const f of [doPerfil, path.join(T, 'soltos', 'solto.txt'), path.join(T, 'soltos', '.escondida', 'x.txt'), path.join(T, 'soltos', '#Arquivados', 'y.txt')]) { ctx.ligarApp('teste', '', [f]); await espera(1200); }
      const rr = await ate(() => { const x = relato('teste'); return x && x.arquivos && x.arquivos.length >= 2 ? x : null; }, 30000, 300);
      await espera(2500);
      r.arquivos = (relato('teste') || rr || {}).arquivos || null;
      r.arquivoNaoAbreOutroProcesso = ctx.clientesDoApp('teste').length === 1;
      r.padrao = await js('Launcher.tornarPadrao("teste")');
      r.enderecosAbertos = ctx.enderecosAbertos.slice();
    }

    // app espelho: não instala, abre o site direto (sempre a versão do site)
    passo('espelho');
    r.espelho = {};
    r.espelho.sit = ((await js('Launcher.catalogo()')) || { apps: [] }).apps.find(a => a.id === 'espelho') || null;
    r.espelho.botoes = await js('[...document.querySelectorAll(".cartao[data-id=\\"espelho\\"] button[data-acao]")].map(b => b.dataset.acao).join(",")');
    r.espelho.instalar = await js('Launcher.instalar("espelho")');
    r.espelho.abriu = await js('Launcher.abrir("espelho")');
    const rs = await ate(() => { const x = relato('espelho'); return x && x.v ? x : null; }, 20000, 300);
    r.espelho.texto = rs && rs.v;
    // espelho em outro endereço do Integris (como o Leitor, em lifebooks.life-dev.online)
    r.fora = {};
    r.fora.abriu = await js('Launcher.abrir("fora")');
    const rf = await ate(() => { const x = relato('fora'); return x && x.v ? x : null; }, 20000, 300);
    r.fora.texto = rf && rf.v;
    r.fora.ponte = rf && rf.ponte;
    r.fora.estranho = await js('Launcher.abrir("estranho")');
    await espera(1500);
    r.fora.janelaEstranho = !!relato('estranho') || ctx.clientesDoApp('estranho').length > 0;
    // versão nova no site: só o arquivo que mudou é baixado de novo
    passo('atualizar');
    await net.fetch(site + '/_teste/mudar', { method: 'POST' });
    const at = await js('Launcher.atualizar()');
    r.espelho.depoisDeAtualizar = at && at.apps ? (at.apps.find(a => a.id === 'espelho') || {}).instalado : null;
    const antesDeRecarregar = rs ? rs.em : 0;
    ctx.canal().enviarA(c => c.id === 'espelho', 'recarregar', {});
    const rs2 = await ate(() => { const x = relato('espelho'); return x && x.em > antesDeRecarregar && x.v ? x : null; }, 15000, 300);
    r.espelho.textoDepois = rs2 && rs2.v;
    r.atualizou = at && at.apps ? at.apps.find(a => a.id === 'teste') : at;
    r.conteudoNovo = fs.readFileSync(path.join(pacotes.siteDir, 'app_teste', 'app.js'), 'utf8').includes('versao 2');
    r.saiuDoSite = !fs.existsSync(path.join(pacotes.siteDir, 'app_teste', 'antigo.css'));

    // desinstalar o teste com ele aberto: o app fecha; o que o outro app também usa fica
    await js('Launcher.desinstalar("editor")');
    const des = await js('Launcher.desinstalar("teste")');
    r.desinstalou = des && des.apps ? !des.apps.find(a => a.id === 'teste').instalado : des;
    r.fechouAoDesinstalar = !!(await ate(() => ctx.clientesDoApp('teste').length === 0, 8000));
    r.atalhoDepoisDeDesinstalar = ctx.atalhos ? ctx.atalhos().onde('teste') : 'sem atalhos';
    r.erroAoDesinstalar = (des && des.erro) || null;
    r.depoisDeDesinstalar = ['app_teste/index.html', 'inicio/js/comum.js', 'app_painel/js/comum-painel.js', 'app_outro/index.html'].map(f => [f, fs.existsSync(path.join(pacotes.siteDir, ...f.split('/')))]);
    // um arquivo que não é imagem chegou diferente da lista: esse é recusado, nada fica pela metade
    await js('Launcher.desinstalar("outro")');
    await net.fetch(site + '/_teste/estragar', { method: 'POST' });
    r.estragado = await js('Launcher.instalar("outro")');
    r.estragadoInstalado = ((await js('Launcher.catalogo()')).apps.find(a => a.id === 'outro') || {}).instalado;
    r.estragadoArquivo = fs.existsSync(path.join(pacotes.siteDir, 'inicio', 'js', 'cdn.js'));

    // o Drive abre dentro do Launcher, já com a conta
    const wd = ctx.mostrarDrive();
    await carregou(wd);
    await espera(2500);
    r.drive = await wd.webContents.executeJavaScript('({ titulo: document.title, nativo: typeof window.Nativo === "object" })');
    r.driveConta = await wd.webContents.executeJavaScript('window.Nativo.conta()');
    // o Drive não mostra os arquivos internos do Player (.player, prévia antiga, temporário), mas mostra o vídeo
    const retrato = JSON.stringify(await wd.webContents.executeJavaScript('window.Nativo.snapshot()'));
    r.driveSemInternos = retrato.includes('"clipe.mp4"') && !/\.player"|_thumb\.jpg"|\.crswap"/i.test(retrato) ? true : retrato.slice(0, 300);

    // sair da conta: a sessão dos apps sai junto
    r.abertoAntesDeSair = ctx.clientesDoApp('espelho').length === 1;
    await js('Launcher.sair()');
    r.fechouAoSair = !!(await ate(() => ctx.clientesDoApp('espelho').length === 0 && ctx.clientesDoApp('fora').length === 0, 8000));
    r.sessaoDepoisDeSair = await sessaoApps.temSessao();
    r.telaEntrarDepois = await js('!document.querySelector("#tela-entrar").hidden');
    r.ultimoErro = app.ultimoErro || null;
    fim();
  })().catch(e => fim({ erro: e && e.stack || String(e) }));
}

module.exports = { rodar };
