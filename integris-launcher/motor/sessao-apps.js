/* Login único: quando a pessoa entra no Launcher, os apps já abrem com a conta.
   O Launcher pede ao Supabase uma segunda sessão (separada da do Drive, para uma nunca derrubar a outra ao renovar)
   e grava no lugar onde o supabase-js das páginas do Integris procura (localStorage da origem integris://apps).
   Ao sair do Launcher, essa sessão é apagada daqui. */
const { BrowserWindow, session, net } = require('electron');

const SUPABASE = process.env.INTEGRIS_SUPABASE || 'https://liwbuoosxtzjuogphkwn.supabase.co';
const CHAVE = 'sb_publishable_IZbvVFej1QxKLzxdzzVSzw_UvdYg1i1';
const CHAVE_SB = 'sb-liwbuoosxtzjuogphkwn-auth-token'; // a mesma chave que o supabase-js do life-dev usa

function criarSessaoApps({ particao }) {
  /* roda um código numa página vazia da origem dos apps, escondida */
  async function naOrigem(codigo) {
    const w = new BrowserWindow({ show: false, width: 200, height: 200, webPreferences: { partition: particao, sandbox: true, contextIsolation: true, nodeIntegration: false } });
    try {
      await w.loadURL('integris://apps/_integris/vazio.html');
      const r = await w.webContents.executeJavaScript(codigo, true);
      session.fromPartition(particao).flushStorageData();
      return r;
    } finally { if (!w.isDestroyed()) w.destroy(); }
  }

  async function abrir(email, senha) {
    const r = await net.fetch(SUPABASE + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(email).trim(), password: String(senha) })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || ('Erro ' + r.status));
    const expira = Number(j.expires_in) || 3600;
    const valor = { access_token: j.access_token, token_type: j.token_type || 'bearer', expires_in: expira, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + expira, refresh_token: j.refresh_token, user: j.user || null };
    await naOrigem('localStorage.setItem(' + JSON.stringify(CHAVE_SB) + ',' + JSON.stringify(JSON.stringify(valor)) + '); true');
    return true;
  }

  async function fechar() {
    try { await naOrigem('localStorage.removeItem(' + JSON.stringify(CHAVE_SB) + '); true'); } catch (e) { /* nada */ }
  }

  async function temSessao() {
    try { return !!(await naOrigem('!!localStorage.getItem(' + JSON.stringify(CHAVE_SB) + ')')); } catch (e) { return false; }
  }

  return { abrir, fechar, temSessao, CHAVE_SB };
}

module.exports = { criarSessaoApps, CHAVE_SB };
