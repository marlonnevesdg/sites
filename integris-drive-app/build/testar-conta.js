/* Testa a conta do Integris com um Integris de mentira (servidor local): login, senha errada,
   perfis do app Perfis no lugar da lista fixa e as pastas já marcadas continuando marcadas.
   node build/testar-conta.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'idr-conta-')));
fs.mkdirSync(path.join(base, 'HD', 'Marlon Neves', 'Pessoal'), { recursive: true });
fs.mkdirSync(path.join(base, 'dados'));
fs.writeFileSync(path.join(base, 'dados', 'config.json'), JSON.stringify({ vinculos: [{ id: 'v1', caminho: path.join(base, 'HD', 'Marlon Neves'), usuario: 'marlon', perfil: '*', perfis: ['pessoal'] }] }));

const chamadas = [];
const srv = http.createServer((req, res) => {
  let corpo = ''; req.on('data', d => corpo += d); req.on('end', () => {
    const u = new URL(req.url, 'http://x'); chamadas.push(req.method + ' ' + u.pathname + u.search);
    const json = (st, j) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(j)); };
    if (u.pathname === '/auth/v1/token') {
      const b = JSON.parse(corpo || '{}');
      if (req.headers.apikey !== 'sb_publishable_IZbvVFej1QxKLzxdzzVSzw_UvdYg1i1') return json(401, { msg: 'sem apikey' });
      if (u.searchParams.get('grant_type') === 'password' && b.email === 'marlon@teste' && b.password === 'certa')
        return json(200, { access_token: 'A1', refresh_token: 'R1', expires_in: 3600, user: { id: 'u-marlon', email: 'marlon@teste' } });
      return json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
    }
    if (req.headers['x-sessao'] !== 'A1') return json(401, { erro: 'Faça login de novo.' });
    if (u.pathname === '/inicio/api.php') return json(200, { nome: 'Marlon Neves', admin: true });
    if (u.pathname === '/app_perfis/api.php' && u.searchParams.get('a') === 'lista')
      return json(200, [{ id: 'pf-pessoal', nome: 'Pessoal', cor: '#4a9' }, { id: 'pf-herdade', nome: 'Herdade', cor: '#c95', papel: 'dono' }, { id: 'pf-velho', nome: 'Velho', arquivado: true }]);
    json(404, { erro: 'rota' });
  });
});
srv.listen(0, '127.0.0.1', () => {
  const porta = srv.address().port, url = 'http://127.0.0.1:' + porta;
  const saida = path.join(base, 'resultado.json');
  const env = Object.assign({}, process.env, { INTEGRIS_DADOS: path.join(base, 'dados'), INTEGRIS_FUMACA: saida, INTEGRIS_SUPABASE: url, INTEGRIS_SITE: url, INTEGRIS_FUMACA_CONTA: 'marlon@teste|certa' });
  const exe = process.argv[2] && process.argv[2] !== 'electron' ? process.argv[2] : require('electron');
  const args = (process.argv[2] && process.argv[2] !== 'electron' ? [] : [path.join(__dirname, '..')]).concat(process.platform === 'linux' ? ['--no-sandbox'] : []);
  const filho = require('child_process').spawn(exe, args, { env, stdio: 'inherit' });
  const limite = setTimeout(() => filho.kill(), 90000);
  filho.on('exit', () => {
    clearTimeout(limite); srv.close();
    let falhas = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
    if (!fs.existsSync(saida)) { console.error('✗ o app não gravou o resultado'); process.exit(1); }
    const r = JSON.parse(fs.readFileSync(saida, 'utf8'));
    const cfg = JSON.parse(fs.readFileSync(path.join(base, 'dados', 'config.json'), 'utf8'));
    const eu = cfg.usuarios.find(u => u.titular) || {};
    ok(r.telaEntrar, 'sem conta: o app pede para entrar com a conta do Integris');
    ok(r.loginErrado && /E-mail ou senha errados/.test(r.loginErrado.erro || ''), 'senha errada: avisa (' + (r.loginErrado && r.loginErrado.erro) + ')');
    ok(r.login && r.login.ok, 'senha certa: entra');
    ok(r.conta && r.conta.logado && r.conta.email === 'marlon@teste' && r.conta.nome === 'Marlon Neves', 'conta: e-mail e nome do Integris');
    ok(eu.nome === 'Marlon Neves' && eu.perfis.map(p => p.id).join(',') === 'pf-pessoal,pf-herdade', 'perfis do app Perfis no lugar da lista fixa (sem os arquivados)');
    ok(cfg.vinculos[0].perfis.join(',') === 'pf-pessoal', 'pasta já escolhida continua marcada no perfil (Pessoal → ' + cfg.vinculos[0].perfis + ')');
    ok(!JSON.stringify(cfg).includes('certa') && !JSON.stringify(cfg).includes('R1'), 'senha e token não ficam no config.json');
    ok(chamadas.every(c => !c.includes('certa') && !c.includes('senha-errada')), 'senha nunca vai na URL');
    ok(!(r.erros || []).length, 'sem erros na interface' + ((r.erros || []).length ? ': ' + r.erros.join(' | ') : ''));
    console.log(falhas ? falhas + ' falha(s)' : 'Conta OK');
    process.exit(falhas ? 1 : 0);
  });
});
