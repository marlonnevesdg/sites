/* Conta do Integris: o mesmo login do life-dev.online (Supabase do LifeDEV), como uma conta Google.
   - entra com e-mail e senha (igual ao /login.html) e guarda só o "refresh token": cifrado pelo sistema
     no Windows (DPAPI); no Mac num arquivo que só o usuário lê (o Chaveiro travava o app, ver motor/cofre.js).
     Se não der para guardar, pede o login de novo.
   - chama as APIs do Integris com o cabeçalho X-Sessao, como as páginas do Integris
   - perfis: os do app Perfis (/app_perfis/api.php?a=lista) */
const fs = require('fs');
const path = require('path');

const SUPABASE = process.env.INTEGRIS_SUPABASE || 'https://liwbuoosxtzjuogphkwn.supabase.co';
const CHAVE = 'sb_publishable_IZbvVFej1QxKLzxdzzVSzw_UvdYg1i1'; // chave publicável (a mesma que está nas páginas do Integris)
const SITE = process.env.INTEGRIS_SITE || 'https://life-dev.online';
const SEM_CONEXAO = 'Sem conexão com o Integris. Confira a internet e tente de novo.';

class Integris {
  constructor({ pasta, cofre, buscar }) {
    this.arquivo = path.join(pasta, 'conta.bin');
    this.cofre = cofre;            // { disponivel(), cifrar(txt) -> Buffer, decifrar(Buffer) -> txt }  (safeStorage)
    this.buscar = buscar || fetch; // net.fetch do Electron
    this.sessao = null;            // { access_token, refresh_token, expira, user: { id, email } }
    this.erro = null;
    this.ler();
  }

  /* ---------- sessão guardada ---------- */
  ler() {
    try {
      if (!fs.existsSync(this.arquivo) || !this.cofre.disponivel()) return;
      const s = JSON.parse(this.cofre.decifrar(fs.readFileSync(this.arquivo)));
      if (s && s.refresh_token) this.sessao = { refresh_token: s.refresh_token, user: s.user || {}, expira: 0 };
    } catch (e) { this.sessao = null; }
  }
  guardar() {
    try {
      if (!this.sessao || !this.cofre.disponivel()) return;
      const txt = JSON.stringify({ refresh_token: this.sessao.refresh_token, user: this.sessao.user });
      fs.writeFileSync(this.arquivo, this.cofre.cifrar(txt), { mode: 0o600 });
      try { fs.chmodSync(this.arquivo, 0o600); } catch (e) { /* Windows */ }
    } catch (e) { /* sem cofre: fica só nesta sessão */ }
  }
  esquecer() { this.sessao = null; try { fs.rmSync(this.arquivo, { force: true }); } catch (e) { /* nada */ } }
  get logado() { return !!(this.sessao && this.sessao.refresh_token); }
  get email() { return this.sessao && this.sessao.user ? this.sessao.user.email || '' : ''; }

  /* ---------- login no Supabase ---------- */
  async token(grant, corpo) {
    let r;
    try {
      r = await this.buscar(SUPABASE + '/auth/v1/token?grant_type=' + grant, {
        method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo)
      });
    } catch (e) { throw Object.assign(new Error(SEM_CONEXAO), { status: 0 }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) {
      const msg = j.error_description || j.msg || j.error || ('Erro ' + r.status);
      const e = new Error(/invalid login credentials/i.test(msg) ? 'E-mail ou senha errados' : msg);
      e.status = r.status; throw e;
    }
    this.sessao = { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (Number(j.expires_in) || 3600) * 1000 - 60000,
      user: { id: j.user && j.user.id, email: j.user && j.user.email } };
    this.guardar();
    return this.sessao;
  }
  async entrar(email, senha) {
    this.erro = null;
    if (!email || !senha) throw new Error('Digite o e-mail e a senha');
    return this.token('password', { email: String(email).trim(), password: String(senha) });
  }
  async acesso() {
    if (!this.logado) throw Object.assign(new Error('Entre com a conta do Integris'), { status: 401 });
    if (this.sessao.access_token && Date.now() < this.sessao.expira) return this.sessao.access_token;
    try { await this.token('refresh_token', { refresh_token: this.sessao.refresh_token }); }
    catch (e) { if (e.status === 400 || e.status === 401) this.esquecer(); throw e; } // sessão vencida: pede o login de novo
    return this.sessao.access_token;
  }

  /* ---------- APIs do Integris (X-Sessao, como as páginas) ---------- */
  async api(caminho, corpo, tentou) {
    const token = await this.acesso();
    let r;
    try { r = await this.buscar(SITE + caminho, {
      method: corpo === undefined ? 'GET' : 'POST', cache: 'no-store',
      headers: { 'X-Sessao': token, 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo)
    }); } catch (e) { throw Object.assign(new Error(SEM_CONEXAO), { status: 0 }); }
    const j = await r.json().catch(() => ({ erro: 'Resposta inválida do Integris' }));
    if ((r.status === 401 || /login de novo/i.test(j.erro || '')) && !tentou) { this.sessao.expira = 0; return this.api(caminho, corpo, true); }
    if (!r.ok || j.erro) throw Object.assign(new Error(j.erro || ('Erro ' + r.status)), { status: r.status });
    return j;
  }

  /* Nome da conta e perfis do Integris. Perfis arquivados ficam de fora. */
  async conta() {
    const [tudo, perfis] = await Promise.all([this.api('/inicio/api.php?a=tudo').catch(() => ({})), this.api('/app_perfis/api.php?a=lista')]);
    const lista = (Array.isArray(perfis) ? perfis : (perfis.perfis || [])).filter(p => p && p.id && p.nome && !p.arquivado);
    return {
      user_id: this.sessao.user.id, email: this.email, nome: tudo.nome || this.email.split('@')[0],
      // nome resumido (sigla, ex.: CNR): vai no lugar do nome inteiro nas pastas; o app Perfis ainda não tem o campo
      perfis: lista.map(p => {
        const sigla = String(p.sigla || p.nome_resumido || p.nomeResumido || p.resumido || '').trim();
        return Object.assign({ id: String(p.id), nome: String(p.nome), cor: p.cor || '', papel: p.papel || 'dono' }, sigla ? { sigla } : {});
      })
    };
  }
}

/* Junta os perfis do Integris com a configuração do app: o titular passa a ter o nome e os perfis da conta.
   As pastas já escolhidas continuam marcadas: o perfil antigo é ligado ao novo pelo nome. */
function aplicarConta(dados, conta) {
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  let eu = dados.usuarios.find(u => u.titular);
  if (!eu) { eu = { id: 'eu', titular: true, perfis: [] }; dados.usuarios.unshift(eu); }
  const troca = {};
  for (const p of eu.perfis || []) { const novo = conta.perfis.find(x => norm(x.nome) === norm(p.nome)); if (novo) troca[p.id] = novo.id; }
  eu.nome = conta.nome;
  eu.email = conta.email;
  eu.integris = conta.user_id;
  eu.perfis = conta.perfis.map(p => Object.assign({ id: p.id, nome: p.nome, cor: p.cor, papel: p.papel }, p.sigla ? { sigla: p.sigla } : {}));
  for (const v of dados.vinculos) {
    if (v.usuario !== eu.id) continue;
    if (v.perfil && v.perfil !== '*') v.perfil = troca[v.perfil] || v.perfil;
    v.perfis = (v.perfis || []).map(id => troca[id] || id);
  }
  dados.conta = { user_id: conta.user_id, email: conta.email, nome: conta.nome, sincronizado: new Date().toISOString() };
  return dados;
}

module.exports = { Integris, aplicarConta, SITE };
