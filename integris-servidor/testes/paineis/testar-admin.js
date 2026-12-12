/* Teste do Admin dos Painéis no Chrome sem cabeça (Playwright), com o servidor de teste (porta 8790):
   seção Painéis, painel aberto no Admin, "Onde aparece" em dois níveis, Canais e Telas do painel novo, publicar um painel
   novo e a página Publicar (gerar código, aprovar o código de um aparelho, renomear e desconectar).
   Confere também que nada do que já estava no rascunho mudou de lugar (canais, telas e "Onde aparece" do principal).
   node testar-admin.js [pasta para as fotos] */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const FOTOS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'paineis-admin-'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paineis-srv-'));
execFileSync('bash', [path.join(__dirname, 'servidor-ci.sh'), dir], { stdio: 'ignore' });
const SITE = 'http://127.0.0.1:8790/app_painel/', API = SITE + 'api/';
const admin = { 'X-Sessao': 'teste-u-marlon', 'Content-Type': 'application/json' };
const get = rota => fetch(API + rota, { headers: admin }).then(r => r.json());
const lerRascunho = () => JSON.parse(fs.readFileSync(path.join(dir, 'painel-dados/rascunho.json'), 'utf8'));
let falhas = 0, n = 0;
const ok = (c, msg) => { n++; console.log((c ? '  ok ' : '  FALHOU ') + msg); if (!c) falhas++; };
const SUPA = 'window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:"teste-u-marlon"}}}),onAuthStateChange(){}},channel(){return{on(){return this},subscribe(){return this}}},removeChannel(){}})};';

(async () => {
  // rascunho com telas no principal (como o do Marlon), para conferir que nada delas muda
  const base = lerRascunho();
  base.paineis = { inicio: [[{ id: 'tempo', tipo: 'tempo', c: 1, r: 1, w: 2, h: 1 }, { id: 'carrossel', tipo: 'carrossel', c: 3, r: 1, w: 2, h: 2 }]], cozinha: [[{ id: 'tempo', tipo: 'tempo', c: 1, r: 1, w: 2, h: 1 }]] };
  base.salvoEm = '2098-01-01T00:00:00';
  fs.writeFileSync(path.join(dir, 'painel-dados/rascunho.json'), JSON.stringify(base));
  const antes = lerRascunho();
  const b = await chromium.launch();
  const erros = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', e => erros.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text())) erros.push(m.text()); });
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: SUPA }));
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  const foto = nome => p.screenshot({ path: path.join(FOTOS, nome + '.png') });
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(D)));
  const esperarGravar = () => p.waitForFunction(() => /Rascunho salvo/.test(document.querySelector('#estado span')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});

  console.log('Admin abre com o nome Painéis e o painel aberto no menu');
  await p.goto(SITE + 'admin/');
  await p.waitForSelector('#secoes .secao', { timeout: 20000 });
  ok(await p.title() === 'Painéis · Admin', 'título da página: Painéis · Admin');
  ok((await p.textContent('#marca')).trim() === 'Painéis', 'marca do menu: Painéis');
  const secoes = await p.$$eval('#secoes .secao', l => l.map(e => e.dataset.secao));
  ok(secoes[0] === 'paineis' && secoes.includes('publicar'), 'menu com Painéis (primeiro) e Publicar');
  ok(await p.isVisible('#painel-atual'), 'com mais de um painel, o menu mostra o painel aberto');

  console.log('Seção Painéis: abrir o painel do celular no Admin');
  await p.click('[data-secao="paineis"]');
  await p.waitForSelector('#lista .linha[data-id="pn-celular"]');
  ok((await p.$$('#lista .linha')).length === 3, 'lista com os 3 painéis (principal, celular e PC)');
  ok(!/Fora deste painel/.test(await p.textContent('#lista')), 'linhas dos painéis sem etiqueta de "Onde aparece"');
  await p.click('#lista .linha[data-id="pn-celular"]');
  ok(/Celular da Débora/.test(await p.textContent('#painel-atual')), 'clicar no painel abre ele no Admin');
  ok(await p.$('#editor [data-painel-acao="publicar"]') !== null, 'editor do painel com Canais, Telas e Publicar');
  await p.waitForTimeout(400);
  await foto('admin-1-paineis');

  console.log('Canais do painel novo');
  await p.click('[data-secao="canais"]');
  await p.waitForSelector('#lista .linha');
  const canais = await p.$$eval('#lista .linha b', l => l.map(e => e.textContent.trim()));
  ok(canais.join(',') === 'Início,Cozinha', 'Canais mostra os do celular (Início e Cozinha): ' + canais.join(', '));

  console.log('"Onde aparece" em dois níveis');
  await p.click('[data-secao="tarefas"]');
  await p.waitForSelector('#lista .linha[data-id="tk3"]');
  ok(/Fora deste painel/.test(await p.textContent('#lista .linha[data-id="tk3"]')), 'tarefa fora do celular aparece como "Fora deste painel"');
  ok(/Início|Só no Início/.test(await p.textContent('#lista .linha[data-id="tk2"]')), 'tarefa que está no celular mostra os canais dele');
  await p.click('#lista .linha[data-id="tk3"]');
  await p.waitForSelector('#editor .onde-paineis');
  ok((await p.$$('#editor .onde-paineis .chip')).length === 3, 'primeiro nível: os 3 painéis');
  await p.click('#editor [data-onde-painel="pn-celular"]');
  await p.waitForSelector('#editor [data-onde-de="pn-celular"][data-onde-canal="cozinha"]');
  await p.click('#editor [data-onde-de="pn-celular"][data-onde-canal="cozinha"]');
  await p.click('#editor [data-onde-de="pn-celular"][data-onde-canal="inicio"]');
  let d = await D();
  ok(JSON.stringify(d.multi.paineis.find(x => x.id === 'pn-celular').onde.tk3) === '["cozinha"]', 'celular: tarefa só na Cozinha (fora do Início do celular)');
  ok(JSON.stringify(d.tarefas.find(x => x.id === 'tk3').canais) === '["cozinha"]' && !d.tarefas.find(x => x.id === 'tk3').foraDoInicio, 'o "Onde aparece" do principal não mudou');
  await p.click('#editor [data-onde-painel="principal"]');
  d = await D();
  ok(d.tarefas.find(x => x.id === 'tk3').foraDoPrincipal === true, 'desligar o principal grava foraDoPrincipal no item');
  await p.click('#editor [data-onde-painel="principal"]');
  d = await D();
  ok(!('foraDoPrincipal' in d.tarefas.find(x => x.id === 'tk3')), 'ligar de novo tira o foraDoPrincipal (volta como era)');
  await p.waitForTimeout(400);
  await foto('admin-2-onde-aparece');

  console.log('Item novo com o celular aberto entra nele');
  await p.click('#novo');
  await p.keyboard.type('Tarefa do celular');
  d = await D();
  const nova = d.tarefas.find(x => x.titulo === 'Tarefa do celular');
  ok(nova && JSON.stringify(d.multi.paineis.find(x => x.id === 'pn-celular').onde[nova.id]) === '["inicio"]', 'tarefa nova já está no Início do celular');

  console.log('Telas do painel novo');
  await p.click('[data-secao="telas"]');
  await p.waitForSelector('#telas .tl-titulo b');
  ok(/Telas · Celular da Débora/.test(await p.textContent('#telas .tl-titulo b')), 'título das Telas com o nome do painel');
  const chipsTelas = await p.$$eval('#tl-canais .chip', l => l.map(e => e.textContent.trim()));
  ok(chipsTelas.join(',') === 'Início,Cozinha', 'canais das Telas são os do celular');
  await p.waitForTimeout(800);
  await foto('admin-3-telas-celular');

  console.log('Publicar: página com o painel, aparelhos e conectar');
  await p.click('[data-secao="publicar"]');
  await p.waitForSelector('.pb-cartao');
  await p.waitForFunction(() => !/Lendo/.test(document.querySelector('#lista').textContent));
  ok(/Celular da Débora/.test(await p.textContent('.pb-cartao')), 'página Publicar abre no painel aberto no Admin');
  ok((await p.$$('#filtro [data-pb-painel]')).length === 3, 'chips dos 3 painéis no topo');
  ok(await p.$('#editor [data-pb-tipo="iphone"]') !== null, 'conectar: TV Android, TV Samsung, Celular, iPhone e PC');
  ok(await p.$('#editor .pb-qr svg') !== null, 'celular: QR para baixar o app');
  await p.click('#editor [data-pb-gerar]');
  await p.waitForSelector('#editor .pb-gerado b');
  const gerado = (await p.textContent('#editor .pb-gerado b')).replace(/\D/g, '');
  ok(/^\d{6}$/.test(gerado), 'gerar código para digitar no aparelho: ' + gerado);
  ok(/Códigos esperando/.test(await p.textContent('#lista')), 'o código aparece na lista, com Cancelar');
  // um aparelho (iPhone) pede um código e o Admin aprova pelo link do QR
  const pedido = await fetch(API + 'aparelho.php?a=pedir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'iphone', app: 'web-celular', versao: 'web-1.0' }) }).then(r => r.json());
  await p.goto(SITE + 'admin/#aprovar=' + pedido.codigo);
  await p.waitForSelector('[data-pb-codigo]', { timeout: 20000 });
  ok(await p.inputValue('[data-pb-codigo]') === pedido.codigo, 'link do QR (#aprovar=) abre o Publicar com o código escrito');
  await p.click('#editor [data-pb-tipo="iphone"]');
  await p.fill('[data-pb-codigo]', pedido.codigo);
  await p.click('[data-pb-aprovar]');
  await p.waitForSelector('#editor [data-pb-nome]', { timeout: 10000 });
  const ap = (await get('paineis.php?a=aparelhos')).aparelhos.find(a => a.tipo === 'iphone');
  ok(ap && ap.painel === 'pn-celular', 'aprovar cria o aparelho no painel do celular');
  const esp = await fetch(API + 'aparelho.php?a=esperar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo: pedido.codigo, segredo: pedido.segredo }) }).then(r => r.json());
  ok(/^pn_/.test(esp.token || ''), 'o aparelho recebe o token só dele');
  await p.fill('#editor [data-pb-nome]', 'iPhone do Marlon');
  await p.press('#editor [data-pb-nome]', 'Enter');
  await p.waitForFunction(() => /iPhone do Marlon/.test(document.querySelector('#lista').textContent), null, { timeout: 8000 }).catch(() => {});
  ok((await get('paineis.php?a=aparelhos')).aparelhos.find(a => a.id === ap.id).nome === 'iPhone do Marlon', 'renomear o aparelho');
  await p.waitForTimeout(300);
  await foto('admin-4-publicar-aparelho');

  console.log('Publicar o painel do celular');
  await p.click('[data-pb-voltar]');
  await p.click('[data-pb-publicar]');
  await p.waitForFunction(() => /Publicado hoje/.test(document.querySelector('.pb-cartao')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
  ok(/Publicado hoje/.test(await p.textContent('.pb-cartao')), 'publicar: o cartão diz "Publicado hoje"');
  const pub = await get('paineis.php?a=publicado&p=pn-celular');
  ok(pub.tarefas.some(t => t.id === 'tk3' && t.foraDoInicio && t.canais[0] === 'cozinha'), 'publicado do celular: a tarefa na Cozinha, fora do Início');
  ok(!pub.tarefas.some(t => t.id === 'tk1'), 'publicado do celular: sem o que não está nele');
  ok(pub.canais.map(c => c.id).join(',') === 'inicio,cozinha', 'publicado do celular: com os canais dele');
  ok(await p.textContent('#publicado span').then(t => /Celular da Débora desde/.test(t)), 'menu: o painel aberto em dia');
  await foto('admin-5-publicado');

  console.log('Desconectar o aparelho');
  await p.click(`[data-ap-id="${ap.id}"]`);
  await p.click('[data-pb-confirmar]');
  await p.click('[data-pb-desconectar]');
  await p.waitForSelector('#lista .linha.arquivada', { timeout: 8000 }).catch(() => {});
  ok(!!(await get('paineis.php?a=aparelhos')).aparelhos.find(a => a.id === ap.id).revogado, 'desconectado: o token deixa de valer');
  const info = await fetch(API + 'aparelho.php?a=info', { headers: { 'X-Aparelho-Token': esp.token } });
  ok(info.status === 401 || info.status === 410, 'o aparelho desconectado não lê mais nada (' + info.status + ')');

  console.log('Voltar ao principal: nada do que estava cadastrado mudou');
  await p.click('#painel-atual');
  await p.click('#lista .linha[data-id="principal"]');
  await p.click('[data-secao="canais"]');
  await p.waitForSelector('#lista .linha');
  ok((await p.$$eval('#lista .linha b', l => l.map(e => e.textContent.trim()))).length === antes.canais.length, 'Canais do principal de volta');
  await esperarGravar();
  await p.waitForTimeout(1200);
  const depois = lerRascunho();
  ok(JSON.stringify(depois.canais) === JSON.stringify(antes.canais), 'canais do principal iguais ao que estava');
  ok(JSON.stringify(depois.paineis || null) === JSON.stringify(antes.paineis || null), 'telas do principal iguais ao que estava');
  const so = l => l.map(x => [x.id, x.canais, !!x.foraDoInicio, !!x.foraDoPrincipal]);
  ok(JSON.stringify(so(depois.tarefas.filter(x => antes.tarefas.some(a => a.id === x.id)))) === JSON.stringify(so(antes.tarefas)), '"Onde aparece" das tarefas que já existiam igual ao que estava');
  ok(depois.publicadoEm === antes.publicadoEm, 'publicar o celular não mexeu no publicado do principal');

  console.log('Admin sem painéis novos (como está hoje no ar): fica como era');
  await fetch(API + 'dados.php?doc=rascunho', { method: 'POST', headers: { Authorization: 'Bearer teste-u-marlon' }, body: JSON.stringify({ ...antes, multi: undefined, salvoEm: '2099-01-01T00:00:00' }) });
  const p2 = await ctx.newPage();
  p2.on('pageerror', e => erros.push('sem-multi: ' + e.message));
  await p2.addInitScript(() => localStorage.clear());
  await p2.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: SUPA }));
  await p2.goto(SITE + 'admin/#tarefas');
  await p2.waitForSelector('#lista .linha[data-id="tk1"]', { timeout: 20000 });
  ok(!(await p2.isVisible('#painel-atual')), 'sem painéis novos, o menu não mostra o painel aberto');
  await p2.click('#lista .linha[data-id="tk1"]');
  ok(await p2.$('#editor .onde-paineis') === null && await p2.$('#editor [data-k="foraDoInicio"]') !== null, '"Onde aparece" igual ao de sempre (só os canais)');
  ok(!(await p2.textContent('#filtro')).includes('Fora deste painel'), 'filtros iguais aos de sempre');
  ok(await p2.evaluate(() => !('multi' in D)), 'abrir o Admin não cria nada novo no rascunho');
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: path.join(FOTOS, 'admin-6-um-painel.png') });

  console.log('Visual do Integris (visual.js): tema claro e escuro, no PC e num celular de 390 px');
  // o visual.js e o visual.css são os do site (life-dev.online); sem internet, esta parte fica de fora
  const vis = {};
  for (const [k, u] of [['js', 'https://life-dev.online/inicio/js/visual.js'], ['css', 'https://life-dev.online/inicio/css/visual.css']]){
    try { const r = await fetch(u); if (r.ok) vis[k] = await r.text(); } catch {}
  }
  if (vis.js && vis.css){
    for (const [tema, vp, nome] of [['claro', { width: 1440, height: 900 }, 'pc-claro'], ['escuro', { width: 1440, height: 900 }, 'pc-escuro'], ['claro', { width: 390, height: 844 }, 'celular-claro'], ['escuro', { width: 390, height: 844 }, 'celular-escuro']]){
      const c = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
      const q = await c.newPage();
      q.on('pageerror', e => erros.push(nome + ': ' + e.message));
      await c.addInitScript(t => { window.VISUAL_FORCAR = { tema: t, paleta: 'integris', intensidade: 100 }; }, tema);
      await q.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: SUPA }));
      await q.route('**/inicio/js/visual.js', r => r.fulfill({ contentType: 'text/javascript', body: vis.js }));
      await q.route('**/inicio/css/visual.css', r => r.fulfill({ contentType: 'text/css', body: vis.css }));
      await q.route('**/inicio/api.php**', r => r.fulfill({ contentType: 'application/json', body: '{}' }));
      await q.goto(SITE + 'admin/#tarefas');
      await q.waitForSelector('#lista .linha', { timeout: 20000 });
      ok(await q.evaluate(t => document.documentElement.dataset.tema === t, tema), `${nome}: o Admin segue o tema do Integris (${tema})`);
      ok(await q.$('#topo .vis-botao') !== null, `${nome}: botão do visual no topo, depois do Novo`);
      const larg = await q.evaluate(() => document.documentElement.scrollWidth);
      ok(larg <= vp.width, `${nome}: nada passa da largura da tela (${larg}px)`);
      await q.click('#lista .linha');
      await q.waitForTimeout(500);
      await q.screenshot({ path: path.join(FOTOS, `admin-7-${nome}-tarefas.png`), fullPage: vp.width < 500 });
      await q.click('[data-secao="publicar"]');
      await q.waitForSelector('.pb-cartao');
      await q.waitForTimeout(600);
      const larg2 = await q.evaluate(() => document.documentElement.scrollWidth);
      ok(larg2 <= vp.width, `${nome}: Publicar cabe na largura (${larg2}px)`);
      await q.screenshot({ path: path.join(FOTOS, `admin-8-${nome}-publicar.png`), fullPage: vp.width < 500 });
      await c.close();
    }
  } else console.log('  (sem o visual.js do site: parte do visual não testada)');

  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ':\n    ' + erros.slice(0, 8).join('\n    ') : ''));
  await b.close();
  try { execFileSync('pkill', ['-f', 'php -S 0.0.0.0:8790']); execFileSync('pkill', ['-f', 'php -S 127.0.0.1:8791']); } catch {}
  console.log(`\n${n} testes, ${falhas ? falhas + ' falharam' : 'todos ok'} · fotos em ${FOTOS}`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); try { execFileSync('pkill', ['-f', 'php -S 0.0.0.0:8790']); execFileSync('pkill', ['-f', 'php -S 127.0.0.1:8791']); } catch {} process.exit(1); });
