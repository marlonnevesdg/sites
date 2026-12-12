/* Sessão dos apps no Launcher (12/12/2026): fica num arquivo (pelo cofre) e só o Launcher renova.
   Cada app roda no próprio processo; se dois apps renovassem o mesmo login, o Supabase derrubaria todos.
   Roda com: node build/testar-sessao.js */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criarSessaoApps } = require('../motor/sessao-apps');

let falhas = 0;
const ok = (cond, txt) => { console.log((cond ? '✓ ' : '✗ ') + txt); if (!cond) falhas++; };
const cofre = { disponivel: () => true, cifrar: (t) => Buffer.from('C' + t), decifrar: (b) => Buffer.from(b).toString().slice(1) };

(async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sessao-'));
  const pedidos = [];
  let n = 0;
  const buscar = async (url, o) => {
    const corpo = JSON.parse(o.body);
    pedidos.push({ url, corpo });
    await new Promise(r => setTimeout(r, 80)); // o Supabase demora um pouco
    if (/grant_type=password/.test(url)) {
      if (corpo.password !== 'certa') return { ok: false, status: 400, json: async () => ({ error_description: 'Invalid login credentials' }) };
      n++; return { ok: true, status: 200, json: async () => ({ access_token: 'a' + n, refresh_token: 'r' + n, expires_in: 3600, token_type: 'bearer', user: { id: 'u-1', email: 'x@y.z' } }) };
    }
    if (/grant_type=refresh_token/.test(url)) {
      if (corpo.refresh_token !== 'r' + n) return { ok: false, status: 400, json: async () => ({ error_description: 'Invalid Refresh Token: Already Used' }) };
      n++; return { ok: true, status: 200, json: async () => ({ access_token: 'a' + n, refresh_token: 'r' + n, expires_in: 3600, token_type: 'bearer', user: { id: 'u-1', email: 'x@y.z' } }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const s = criarSessaoApps({ pasta, cofre, buscar });
  ok(!s.temSessao() && s.obter() === null, 'sem login: sem sessão');
  let erro = null; try { await s.abrir('x@y.z', 'errada'); } catch (e) { erro = e.message; }
  ok(/Invalid login/.test(erro || ''), 'senha errada: erro do Supabase');
  await s.abrir('x@y.z', 'certa');
  const s1 = s.obter();
  ok(s.temSessao() && s1.access_token === 'a1' && s1.refresh_token === 'r1' && s1.expires_at > Date.now() / 1000 && s1.user.email === 'x@y.z', 'entrou: sessão no formato do supabase-js');
  ok(fs.existsSync(path.join(pasta, 'sessao-apps.bin')) && !fs.readFileSync(path.join(pasta, 'sessao-apps.bin'), 'utf8').startsWith('{'), 'a sessão fica no arquivo, pelo cofre');

  // outro processo do Launcher (reabriu) lê a mesma sessão
  ok(criarSessaoApps({ pasta, cofre, buscar }).obter().access_token === 'a1', 'ao abrir de novo, a sessão continua');

  // dois apps renovam ao mesmo tempo com o mesmo login: uma renovação só no Supabase
  pedidos.length = 0;
  const [x, y] = await Promise.all([s.renovar('r1'), s.renovar('r1')]);
  ok(pedidos.length === 1 && x.access_token === 'a2' && y.access_token === 'a2', 'dois apps renovando juntos: uma renovação só: ' + pedidos.length);
  // um app atrasado (ainda com o login antigo) recebe o atual, sem pedir de novo
  pedidos.length = 0;
  const z = await s.renovar('r1');
  ok(pedidos.length === 0 && z.access_token === 'a2' && z.refresh_token === 'r2', 'app com o login antigo recebe o atual sem renovar de novo');
  ok(criarSessaoApps({ pasta, cofre, buscar }).obter().refresh_token === 'r2', 'a renovação fica guardada');

  // renovação recusada pelo Supabase: erro, e a sessão guardada não some à toa
  n = 99;
  erro = null; try { await s.renovar('r2'); } catch (e) { erro = e.message; }
  ok(/Already Used/.test(erro || '') && s.temSessao(), 'renovação recusada: erro, sem apagar a sessão');

  s.fechar();
  ok(!s.temSessao() && !fs.existsSync(path.join(pasta, 'sessao-apps.bin')), 'sair apaga a sessão dos apps');
  fs.rmSync(pasta, { recursive: true, force: true });
  if (falhas) { console.error(falhas + ' falha(s)'); process.exit(1); }
  console.log('Sessão OK');
})().catch(e => { console.error(e); process.exit(1); });
