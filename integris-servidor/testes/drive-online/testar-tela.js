/* A tela do Integris Drive online no navegador (Playwright), com o Google Drive de mentira e o login de mentira.
   Rodar:  node integris-servidor/testes/drive-online/testar-tela.js [pasta para os prints]
   Confere: abre sem erro, mostra a conta e os perfis do Integris, as fotos do Drive, e nada oculto. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const AQUI = __dirname;
const APP = path.join(AQUI, '..', '..', 'app_drive');
const P_PHP = 18190, P_G = 18191;
const PRINTS = process.argv[2] || '';
let falhas = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) falhas++; };
const esperar = (ms) => new Promise(r => setTimeout(r, ms));

// o supabase-js de mentira: já está logado como o Marlon (X-Sessao "marlon" no _comum.php de teste)
const SUPABASE_FALSO = `window.supabase = { createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: window.__semLogin ? null : { access_token: 'marlon', user: { id: '526c922e-ca40-4af4-aa89-fee503d48012', email: 'marlon@exemplo.com' } } } }),
  signOut: async () => { window.__semLogin = true; } } }) };`;

(async () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-tela-'));
  fs.cpSync(path.join(AQUI, 'site'), site, { recursive: true });
  fs.mkdirSync(path.join(site, 'integris-dados'), { recursive: true });
  fs.cpSync(APP, path.join(site, 'public_html', 'app_drive'), { recursive: true, filter: (f) => !f.includes('_gerar') });
  const g = spawn(process.execPath, [path.join(AQUI, 'google-falso.js'), String(P_G)], { stdio: 'ignore' });
  const php = spawn('php', ['-S', '127.0.0.1:' + P_PHP, '-t', path.join(site, 'public_html')], {
    stdio: 'ignore', env: Object.assign({}, process.env, { DRIVE_API: 'http://127.0.0.1:' + P_G + '/drive/v3/', PAINEL_DADOS: path.join(site, 'painel-dados') })
  });
  const b = await chromium.launch();
  try {
    await esperar(900);
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: PRINTS ? 2 : 1 });
    const erros = [];
    p.on('pageerror', e => erros.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) erros.push(m.text()); });
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'application/javascript', body: SUPABASE_FALSO }));
    await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: '' }));
    const base = 'http://127.0.0.1:' + P_PHP + '/app_drive/';
    await p.goto(base);
    await p.waitForFunction(() => window.App && document.querySelector('#lateral') && document.querySelector('#lateral').children.length > 0, null, { timeout: 15000 });
    await esperar(800);
    if (PRINTS) await p.screenshot({ path: path.join(PRINTS, 'drive-online-1-inicio.png') });
    const texto = await p.evaluate(() => document.body.innerText);
    ok(erros.length === 0, 'abre sem erro no console: ' + erros.slice(0, 3).join(' | '));
    ok(/Pessoal/.test(texto), 'mostra os perfis do Integris (Pessoal)');
    const dados = await p.evaluate(() => ({ fonte: window.Dados.fontesDeArquivos[0].nome, tipo: window.Dados.fontesDeArquivos[0].tipo, perfis: window.Dados.usuarios[0].perfis.map(x => x.nome), conta: window.Dados.conta,
      tudo: JSON.stringify(window.Dados.fontesDeArquivos) }));
    ok(dados.fonte === 'Google Drive' && dados.tipo === 'gapi', 'o local é o Google Drive (pela API)');
    ok(dados.perfis.join(',') === 'Pessoal,ProLife,Crescer na Real' && dados.conta.logado && dados.conta.email === 'marlon@exemplo.com', 'conta e perfis vêm do Integris: ' + dados.perfis.join(', '));
    ok(!/segredo|carta\.txt|≈ Backup|\.player|"\.oculta"|#Particular/.test(dados.tudo), 'nada oculto, # ou ≈ Backup chegou ao navegador');
    ok(!/token-do-painel/.test(await p.content()) && !/token-do-painel/.test(dados.tudo), 'a chave do Google não está na página');

    // as telas principais abrem
    for (const tela of ['locais', 'downloads', 'fila', 'pedidos', 'drive', 'seguranca', 'ajustes', 'conta', 'perfil']) {
      await p.evaluate((t) => window.App.ir(t), tela);
      await esperar(500);
      if (PRINTS) await p.screenshot({ path: path.join(PRINTS, 'drive-online-' + tela + '.png') });
    }
    ok(erros.length === 0, 'todas as telas abrem sem erro: ' + erros.slice(0, 3).join(' | '));
    // a foto abre pelo endereço assinado
    const midia = await p.evaluate(() => { let m = null; const andar = (n) => { if (n.nome === 'foto.png') m = n.midia; (n.filhos || []).forEach(andar); }; andar(window.Dados.fontesDeArquivos[0].raiz); return m; });
    const r = await p.request.get(base + midia);
    ok(r.status() === 200 && (r.headers()['content-type'] || '').startsWith('image/'), 'a foto do perfil abre no navegador (' + r.status() + ')');
    // perfil sem pasta: o menu cria a pasta no Google Drive e o perfil passa a ter local
    await p.evaluate(() => window.App.ir('perfil'));
    await esperar(400);
    await p.click('.cartao-perfil.sem-pasta:has-text("ProLife")');
    await p.waitForSelector('.menu-suspenso button', { timeout: 5000 });
    if (PRINTS) await p.screenshot({ path: path.join(PRINTS, 'drive-online-2-criar.png') });
    const opcoes = await p.$$eval('.menu-suspenso button', bs => bs.map(b => b.textContent));
    ok(opcoes.some(t => /Marlon/.test(t) && /criar pasta/.test(t)), 'perfil sem pasta: o menu oferece criar a pasta no Google Drive: ' + opcoes.join(' | '));
    await Promise.all([p.waitForEvent('load', { timeout: 15000 }), p.click('.menu-suspenso button:has-text("criar pasta")')]);
    await p.waitForFunction(() => window.App && window.Dados && document.querySelector('.grade-perfis'), null, { timeout: 15000 });
    await esperar(600);
    const semPasta = await p.$$eval('.cartao-perfil.sem-pasta', cs => cs.map(c => c.textContent));
    ok(!semPasta.some(t => /ProLife/.test(t)), 'depois de criar, o ProLife tem pasta: ' + semPasta.join(' | '));
    // entra no Pessoal e vê os arquivos
    await p.click('.cartao-perfil:has-text("Pessoal")');
    await esperar(700);
    if (PRINTS) await p.screenshot({ path: path.join(PRINTS, 'drive-online-3-pessoal.png') });
    const dentro = await p.evaluate(() => document.querySelector('#conteudo').innerText);
    ok(/Imagens/.test(dentro) && /Videos/.test(dentro) && !/oculta|Particular|Backup/.test(dentro), 'dentro do Pessoal: as áreas, sem nada oculto');
    ok(erros.length === 0, 'sem erro depois de criar e entrar: ' + erros.slice(0, 3).join(' | '));
    // escolher pasta do computador não existe online
    const esc = await p.evaluate(() => window.Nativo.escolherPasta());
    ok(esc && /Google Drive/.test(esc.erro || ''), 'escolher pasta do computador: explica que online é o Google Drive');
    // sem login vai para o login do Integris
    const p2 = await b.newPage();
    await p2.route('https://cdn.jsdelivr.net/**', r2 => r2.fulfill({ contentType: 'application/javascript', body: SUPABASE_FALSO + 'window.__semLogin = true;' }));
    await p2.route('https://fonts.googleapis.com/**', r2 => r2.fulfill({ contentType: 'text/css', body: '' }));
    await p2.goto(base + '#integris');
    await p2.waitForURL(/login\.html\?volta=/, { timeout: 10000 }).catch(() => {});
    ok(/\/login\.html\?volta=%2Fapp_drive%2F/.test(p2.url()), 'sem login: vai para o login do Integris e volta: ' + p2.url().replace(/^https?:\/\/[^/]+/, ''));
  } catch (e) {
    ok(false, 'o teste parou: ' + (e.stack || e));
  } finally {
    await b.close(); g.kill(); php.kill();
    fs.rmSync(site, { recursive: true, force: true });
  }
  console.log(falhas ? falhas + ' falha(s)' : 'Tela do Drive online OK');
  process.exit(falhas ? 1 : 0);
})();
