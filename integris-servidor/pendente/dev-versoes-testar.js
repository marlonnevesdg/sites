// Abre o DEV do ar com o dev.js/dev.css novos, login de mentira e dados de mentira, e confere as versões.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const DIR = process.argv[2] || 'novo';
const sessao = fs.readFileSync('sessao-vivo.js', 'utf8')
  .replace(/const db = supabase\.createClient\([^)]*\);/, 'const db = { auth: {} };')
  .replace('async function token() {', 'async function token() { return "teste"; }\nasync function token_antigo() {')
  .replace('async function entrar() {', 'async function entrar() { SESSAO.usuario = { id: "m", nome: "Marlon" }; SESSAO.admin = true; return true; }\nasync function entrar_antigo() {');
const VERSOES = { videos: { online: '1.2', mudado: '2026-12-11T12:00:00-03:00', pc: '1.2', mobile: null }, biblia: { online: '1.0', mudado: '2026-12-10T10:00:00-03:00', pc: null, mobile: null } };
let falhas = 0;
const ok = (c, t, x) => { console.log((c ? '✓ ' : '✗ ') + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); if (!c) falhas++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('dev.pref', JSON.stringify({ visaoApps: 'lista' })); } catch (e) {} });
  await p.route('**/*', async (r) => {
    const u = r.request().url();
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (/\/app_dev\/dev\.js/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(DIR, 'dev.js')) });
    if (/\/app_dev\/dev\.css/.test(u)) return r.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(DIR, 'dev.css')) });
    if (/\/inicio\/js\/sessao\.js/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: sessao });
    if (/supabase-js|jsdelivr|fonts\.g/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: '' });
    if (/api\.github\.com/.test(u)) return json([]);
    if (/integris-apps\/api\.php\?a=versoes/.test(u)) return json({ versoes: VERSOES });
    if (/integris-apps\/api\.php\?a=apps/.test(u)) return json({ apps: [{ id: 'videos', nome: 'Player', versao: '1.2', tamanho: 1000 }], grupos: {}, pacotes: {} });
    if (/integris-apps\/api\.php\?a=launcher/.test(u)) return json({ versao: '0.3.1' });
    if (/app_dev\/api\.php/.test(u)) return json({ tickets: [], apps: {}, tarefas: [], chats: {}, wallpapers: [], fundos: [] });
    if (/\.php/.test(u)) return json({});
    return r.continue();
  });
  await p.goto('https://life-dev.online/app_dev/#apps', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const linha = await p.$eval('.dv-linha[data-app="videos"] .dv-versoes', e => e.textContent).catch(() => null);
  ok(linha && /Online 1\.2/.test(linha) && /PC\/Mac 1\.2/.test(linha) && !/Mobile/.test(linha), 'lista: Player com Online e PC/Mac pequenos ao lado do nome', linha);
  const bib = await p.$eval('.dv-linha[data-app="biblia"] .dv-versoes', e => e.textContent).catch(() => null);
  ok(bib && /Online 1\.0/.test(bib) && !/PC/.test(bib), 'lista: Bíblia só com Online', bib);
  await p.screenshot({ path: 'lista.png' });
  await (await p.$('.dv-linha[data-app="videos"]')).screenshot({ path: 'linha-player.png' });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); await (await p.$('.dv-linha[data-app="videos"]')).screenshot({ path: 'linha-player-celular.png' }); await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto('https://life-dev.online/app_dev/#app/videos', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const ficha = await p.$eval('.dv-titulo .dv-versoes', e => e.textContent).catch(() => null);
  ok(ficha && /Online 1\.2/.test(ficha) && /PC\/Mac 1\.2/.test(ficha) && /Mobile —/.test(ficha), 'ficha: Online, PC/Mac e Mobile (sem versão ainda)', ficha);
  await p.screenshot({ path: 'ficha.png' });
  await p.goto('https://life-dev.online/app_dev/#downloads', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const dl = await p.$$eval('.dv-dl', es => es.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  ok(dl.some(t => /Player/.test(t) && /PC\/Mac 1\.2/.test(t)), 'Downloads: cartão do Player com as versões', dl);
  ok(!dl.some(t => /VideoEdit|PhotoEdit/.test(t) && !/ficam de fora/.test(t)), 'Downloads: sem VideoEdit e PhotoEdit');
  await p.screenshot({ path: 'downloads.png' });
  ok(!erros.length, 'sem erros na página', erros);
  await b.close();
  console.log(falhas ? falhas + ' falharam' : 'DEV versões OK');
  process.exit(falhas ? 1 : 0);
})();
