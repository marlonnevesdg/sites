/* Teste das telas do aparelho pareado no Chrome sem cabeça (Playwright): TV (1920 × 1080) e celular (390 × 844),
   parear pelos dois jeitos, abrir o painel, os dois temas e abrir SEM internet (service worker).
   node testar-telas.js [pasta para as fotos]   (precisa do Playwright; monta o servidor de teste na porta 8790) */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const FOTOS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'paineis-telas-'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paineis-srv-'));
execFileSync('bash', [path.join(__dirname, 'servidor-ci.sh'), dir], { stdio: 'ignore' });
const SITE = 'http://127.0.0.1:8790/app_painel/', API = SITE + 'api/';
const admin = { 'X-Sessao': 'teste-u-marlon', 'Content-Type': 'application/json' };
const post = (rota, corpo) => fetch(API + rota, { method: 'POST', headers: admin, body: JSON.stringify(corpo) }).then(r => r.json());
let falhas = 0, n = 0;
const ok = (c, msg) => { n++; console.log((c ? '  ok ' : '  FALHOU ') + msg); if (!c) falhas++; };

(async () => {
  const b = await chromium.launch();
  const erros = [];
  const nova = async (vp, nome) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, serviceWorkers: 'allow' });
    const p = await ctx.newPage();
    p.on('pageerror', e => erros.push(nome + ': ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text())) erros.push(nome + ': ' + m.text()); });
    return { ctx, p };
  };
  const foto = (p, n) => p.screenshot({ path: path.join(FOTOS, n + '.png') });

  console.log('TV: o aparelho mostra o código e o Admin aprova');
  const tv = await nova({ width: 1920, height: 1080 }, 'tv');
  await tv.p.goto(SITE + 'tela/');
  await tv.p.waitForSelector('.ap-codigo', { timeout: 15000 });
  const codigo = (await tv.p.textContent('.ap-codigo')).replace(/\D/g, '');
  ok(/^\d{6}$/.test(codigo), 'TV mostra um código de 6 números: ' + codigo);
  ok(await tv.p.$('.ap-qr svg') !== null, 'com o QR para abrir o Admin');
  await tv.p.waitForTimeout(700);
  await foto(tv.p, 'tv-1-parear');
  await tv.p.keyboard.press('ArrowRight');
  const ap = await post('paineis.php?a=aprovar', { codigo, painel: 'principal', nome: 'TV da sala (teste)' });
  ok(!!ap.aparelho, 'Admin aprova o código');
  await tv.p.waitForSelector('.modulo', { timeout: 20000 });
  ok((await tv.p.$$('.modulo')).length > 3, 'TV pareada abre o painel com os módulos');
  ok(await tv.p.evaluate(() => !!localStorage.getItem('paineis-aparelho')), 'token guardado no navegador');
  await tv.p.waitForTimeout(1500);
  await foto(tv.p, 'tv-2-painel');
  ok(await tv.p.evaluate(() => /Atualizado/.test(document.getElementById('ap-sync')?.textContent || '')), 'marca discreta da última sincronização');

  console.log('TV: sem internet abre o que guardou');
  await tv.p.waitForTimeout(2500);   // dá tempo do service worker guardar as mídias
  await tv.ctx.setOffline(true);
  await tv.p.reload();
  await tv.p.waitForSelector('.modulo', { timeout: 20000 }).catch(() => {});
  ok((await tv.p.$$('.modulo')).length > 3, 'TV sem internet: o painel abre do que está guardado');
  await tv.p.waitForTimeout(800);
  ok(await tv.p.evaluate(() => /Sem internet/.test(document.getElementById('ap-sync')?.textContent || '')), 'marca "Sem internet"');
  await foto(tv.p, 'tv-3-sem-internet');
  await tv.ctx.setOffline(false);

  console.log('TV: digitar o código do Admin (controle remoto)');
  const tv2 = await nova({ width: 1920, height: 1080 }, 'tv2');
  await tv2.p.goto(SITE + 'tela/');
  await tv2.p.waitForSelector('[data-acao="digitar"]', { timeout: 15000 });
  await tv2.p.click('[data-acao="digitar"]');
  await tv2.p.waitForSelector('.ap-teclado');
  await tv2.p.waitForTimeout(700);
  await foto(tv2.p, 'tv-4-digitar');
  const cd = await post('paineis.php?a=codigo', { painel: 'principal', tipo: 'tv' });
  for (const d of cd.codigo) await tv2.p.keyboard.press(d);
  await tv2.p.waitForSelector('.modulo', { timeout: 20000 }).catch(() => {});
  ok((await tv2.p.$$('.modulo')).length > 3, 'digitando com os números do controle, pareia e abre');

  console.log('Celular: código do Admin pelo link (QR) e painel de pé');
  for (const tema of ['escuro', 'claro']){
    const cel = await nova({ width: 390, height: 844 }, 'celular-' + tema);
    await cel.ctx.addInitScript(t => { try { localStorage.setItem('painel-ajustes', JSON.stringify({ tema: t, descanso: 0, desfoque: 7 })); } catch {} }, tema);
    const c = await post('paineis.php?a=codigo', { painel: 'pn-celular', tipo: 'celular' });
    if (tema === 'escuro'){
      await cel.p.goto(SITE + 'tela/celular.html');
      await cel.p.waitForSelector('.ap-campo', { timeout: 15000 });
      await cel.p.waitForTimeout(700);
      await foto(cel.p, 'celular-1-parear');
      await cel.p.fill('.ap-campo', c.codigo);
    } else await cel.p.goto(SITE + 'tela/celular.html?codigo=' + c.codigo);
    await cel.p.waitForSelector('#celular .modulo, #celular .cel-vazio:not([hidden])', { timeout: 20000 }).catch(() => {});
    ok(await cel.p.$('#celular') !== null, `celular (${tema}): painel de pé aberto`);
    const larg = await cel.p.evaluate(() => document.documentElement.scrollWidth);
    ok(larg <= 390, `celular (${tema}): nada passa da largura da tela (${larg}px)`);
    await cel.p.waitForTimeout(1200);
    await foto(cel.p, 'celular-2-painel-' + tema);
    const m = await cel.p.$('#celular .modulo');
    if (m){ await m.click(); await cel.p.waitForSelector('.cm-modal'); await cel.p.waitForTimeout(400); await foto(cel.p, 'celular-3-modulo-' + tema); ok(true, `celular (${tema}): tocar no módulo abre ele maior`); }
    await cel.ctx.close();
  }

  console.log('PC: app/?painel=<id> (login do Integris, como no Integris Launcher) e sem internet');
  await post('paineis.php?a=publicar&p=pn-escritorio', { canais: [{ id: 'inicio', n: 'Escritório', icone: 'casa' }], tarefas: [{ id: 'tk9', titulo: 'Pagar a conta de luz', dia: '', canais: ['inicio'] }], fundos: [] });
  const pc = await nova({ width: 1440, height: 900 }, 'pc');
  const SUPA = 'window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:"teste-u-marlon"}}}),onAuthStateChange(){}},channel(){return{on(){return this},subscribe(){return this}}},removeChannel(){}})};';
  let cortar = false;
  await pc.p.route('https://cdn.jsdelivr.net/**', r => cortar ? r.abort() : r.fulfill({ contentType: 'text/javascript', body: SUPA }));
  await pc.p.route('**/app_painel/api/**', r => cortar ? r.abort() : r.continue());
  await pc.p.goto(SITE + 'app/?painel=pn-escritorio');
  await pc.p.waitForSelector('.modulo', { timeout: 20000 }).catch(() => {});
  const txt = await pc.p.textContent('body');
  ok(/Pagar a conta de luz/.test(txt), 'PC abre o publicado do painel pedido (pn-escritorio)');
  ok(await pc.p.evaluate(() => !!localStorage.getItem('painel-publicado-pn-escritorio')), 'o publicado fica guardado no navegador');
  await foto(pc.p, 'pc-1-painel');
  cortar = true;
  await pc.p.reload();
  await pc.p.waitForSelector('.modulo', { timeout: 20000 }).catch(() => {});
  ok(/Pagar a conta de luz/.test(await pc.p.textContent('body')), 'PC sem internet (sem o Supabase e sem a API): abre com o guardado');
  erros.splice(0, erros.length, ...erros.filter(e => !/^pc: .*(net::ERR_FAILED|Failed to fetch|controle|Controle)/.test(e)));
  await pc.ctx.close();

  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ':\n    ' + erros.slice(0, 8).join('\n    ') : ''));
  await b.close();
  try { execFileSync('pkill', ['-f', 'php -S 0.0.0.0:8790']); execFileSync('pkill', ['-f', 'php -S 127.0.0.1:8791']); } catch {}
  console.log(`\n${n} testes, ${falhas ? falhas + ' falharam' : 'todos ok'} · fotos em ${FOTOS}`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); try { execFileSync('pkill', ['-f', 'php -S 0.0.0.0:8790']); } catch {} process.exit(1); });
