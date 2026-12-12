/* Login único dos apps (12/12/2026): cada app roda no próprio processo, e o login deles fica aqui, no Launcher.
   - Ao entrar no Launcher, ele pede ao Supabase uma segunda sessão (separada da do Drive, para uma nunca derrubar a outra)
     e guarda em <dados>/sessao-apps.bin, pelo cofre (DPAPI no Windows; no Mac um arquivo só do usuário).
   - Os apps recebem a sessão pelo canal e gravam no próprio localStorage (onde o supabase-js das páginas procura).
   - Só o Launcher renova: o pedido de renovação do supabase-js de cada app vem para cá. Renovações ao mesmo tempo viram
     uma só, e um app com o login antigo recebe o atual (o Supabase derruba o login se o mesmo for renovado duas vezes).
   - Ao sair do Launcher, a sessão é apagada. */
const fs = require('fs');
const path = require('path');

const SUPABASE = process.env.INTEGRIS_SUPABASE || 'https://liwbuoosxtzjuogphkwn.supabase.co';
const CHAVE = 'sb_publishable_IZbvVFej1QxKLzxdzzVSzw_UvdYg1i1';
const CHAVE_SB = 'sb-liwbuoosxtzjuogphkwn-auth-token'; // a mesma chave que o supabase-js do life-dev usa

/* opts: { pasta, cofre: { disponivel, cifrar, decifrar }, buscar(url, opcoes) -> Response } */
function criarSessaoApps({ pasta, cofre, buscar }) {
  const arquivo = path.join(pasta, 'sessao-apps.bin');
  let atual = ler();
  let renovando = null;

  function ler() {
    try { if (!fs.existsSync(arquivo) || !cofre.disponivel()) return null; const s = JSON.parse(cofre.decifrar(fs.readFileSync(arquivo))); return s && s.refresh_token ? s : null; }
    catch (e) { return null; }
  }
  function guardar(s) {
    atual = s;
    try {
      if (!cofre.disponivel()) return;
      fs.mkdirSync(pasta, { recursive: true });
      fs.writeFileSync(arquivo, cofre.cifrar(JSON.stringify(s)), { mode: 0o600 });
      try { fs.chmodSync(arquivo, 0o600); } catch (e) { /* Windows */ }
    } catch (e) { /* fica só na memória */ }
  }
  const formato = (j) => {
    const expira = Number(j.expires_in) || 3600;
    return { access_token: j.access_token, token_type: j.token_type || 'bearer', expires_in: expira, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + expira, refresh_token: j.refresh_token, user: j.user || null };
  };
  async function token(grant, corpo) {
    const r = await buscar(SUPABASE + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || ('Erro ' + r.status));
    return formato(j);
  }

  async function abrir(email, senha) {
    guardar(await token('password', { email: String(email).trim(), password: String(senha) }));
    return true;
  }
  function fechar() { atual = null; try { fs.rmSync(arquivo, { force: true }); } catch (e) { /* nada */ } }
  function temSessao() { return !!atual; }
  function obter() { return atual ? Object.assign({}, atual) : null; }

  /* rt: o refresh_token que o app tem. Se já foi trocado, o app recebe o atual. */
  function renovar(rt) {
    if (!atual) return Promise.reject(new Error('Entre com a conta do Integris no Launcher'));
    if (renovando) return renovando;
    if (rt && rt !== atual.refresh_token) return Promise.resolve(obter());
    renovando = token('refresh_token', { refresh_token: atual.refresh_token })
      .then((s) => { guardar(s); return obter(); })
      .finally(() => { renovando = null; });
    return renovando;
  }

  return { abrir, fechar, temSessao, obter, renovar, CHAVE_SB };
}

module.exports = { criarSessaoApps, CHAVE_SB };
