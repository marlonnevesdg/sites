/* Integris Drive online (12/12/2026): o mesmo window.Nativo do app do PC, mas falando com o servidor (api.php)
   em vez do computador. A interface é a mesma do PC (copiada por _gerar/copiar-ui.js), sem mudar nada nela.
   - O login é o do Integris (Supabase do life-dev); sem login vai para /login.html e volta.
   - O único local é o Google Drive: Integris › Integris Drive › <nome da conta> › <perfis>.
   - Escolher pasta do computador, Downloads e apagar de vez não existem online (só no Integris Drive do PC). */
(function () {
  const SUPABASE_URL = 'https://liwbuoosxtzjuogphkwn.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_IZbvVFej1QxKLzxdzzVSzw_UvdYg1i1';
  const BASE = 'Google Drive/Integris/Integris Drive';
  const VERSAO = '__VERSAO__';
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const estado = { email: '', nome: '', uid: '', pasta: '', sincronizado: null };

  function irParaLogin() {
    location.href = '/login.html?volta=' + encodeURIComponent(location.pathname + location.search + location.hash);
  }
  async function token() {
    const { data } = await db.auth.getSession();
    if (!data.session) { irParaLogin(); throw new Error('Entrando no Integris…'); }
    estado.email = data.session.user.email || '';
    estado.uid = data.session.user.id;
    return data.session.access_token;
  }
  async function chamar(url, corpo) {
    const r = await fetch(url, {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: { 'X-Sessao': await token(), 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo), cache: 'no-store'
    });
    if (r.status === 401) { irParaLogin(); throw new Error('Faça login de novo.'); }
    const j = await r.json().catch(() => ({ erro: 'Resposta inválida (' + r.status + ')' }));
    if (!r.ok || j.erro) throw new Error(j.erro || ('Erro ' + r.status));
    return j;
  }
  const aviso = (t) => { if (window.App && window.App.aviso) window.App.aviso(t); };
  const recarregar = () => {
    try { sessionStorage.setItem('integris:tela', (location.hash || '#perfil').slice(1)); } catch (e) { /* nada */ }
    location.reload();
  };
  // o endereço que a interface mostra -> o caminho dentro da pasta da conta
  const raizConta = () => BASE + '/' + estado.pasta;
  function relativo(abs) {
    const r = raizConta();
    const a = String(abs || '');
    if (a === r) return '';
    return a.startsWith(r + '/') ? a.slice(r.length + 1) : null;
  }
  function perfilPorId(id) {
    const u = (window.Dados && window.Dados.usuarios || []).find(x => x.titular);
    const p = u && u.perfis.find(x => x.id === id);
    return p ? { nome: p.nome, sigla: p.sigla || '' } : null;
  }
  function acharNo(abs) {
    let achado = null;
    const f = window.Dados && window.Dados.fontesDeArquivos && window.Dados.fontesDeArquivos[0];
    const andar = (n) => { if (achado) return; if (n.abs === abs) { achado = n; return; } (n.filhos || []).forEach(andar); };
    if (f) andar(f.raiz);
    return achado;
  }
  // a árvore do servidor vem com o caminho relativo (c): vira o endereço completo, como o abs do PC
  function montar(n) {
    n.abs = raizConta() + (n.c ? '/' + n.c : '');
    delete n.c;
    (n.filhos || []).forEach(montar);
    return n;
  }
  const navegador = () => {
    const u = navigator.userAgent;
    const nav = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Navegador';
    const so = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Mac OS X/.test(u) ? 'macOS' : /Windows/.test(u) ? 'Windows' : 'Linux';
    return nav + ' · ' + so;
  };
  const semPasta = 'No Integris online as pastas ficam no Google Drive, na pasta Integris. Para escolher uma pasta do computador ou de um HD, use o Integris Drive do PC.';
  const contaAgora = () => ({ logado: true, email: estado.email, nome: estado.nome, sincronizado: estado.sincronizado, site: location.origin, online: true });

  window.Nativo = {
    online: true,
    async snapshot() {
      await token();
      const [tudo, perfis] = await Promise.all([
        chamar('/inicio/api.php?a=tudo').catch(() => ({})),
        chamar('/app_perfis/api.php?a=lista').catch(() => [])
      ]);
      estado.nome = tudo.nome || estado.email.split('@')[0];
      const lista = (Array.isArray(perfis) ? perfis : (perfis.perfis || [])).filter(p => p && p.id && p.nome && !p.arquivado).map(p => {
        const sigla = String(p.sigla || p.nome_resumido || p.nomeResumido || p.resumido || '').trim();
        return Object.assign({ id: String(p.id), nome: String(p.nome), cor: p.cor || '', papel: p.papel || 'dono' }, sigla ? { sigla } : {});
      });
      const r = await chamar('api.php?a=snapshot&nome=' + encodeURIComponent(estado.nome));
      estado.pasta = r.conta.pasta;
      estado.sincronizado = new Date().toISOString();
      const arvore = montar(r.arvore);
      return {
        real: true, online: true,
        // o titular tem o id 'marlon', como no app do PC (config.js), porque a tela começa por ele
        usuarios: [{ id: 'marlon', nome: estado.nome, titular: true, email: estado.email, integris: estado.uid, perfis: lista }],
        vinculos: [{ id: 'gdrive', fonte: 'f-gdrive', caminho: estado.pasta, usuario: 'marlon', perfil: '*', perfis: lista.map(p => p.id), desligado: false }],
        fontesDeArquivos: [{
          id: 'f-gdrive', maquina: 'este', nome: 'Google Drive', curto: 'Drive', papel: 'Conta Google (API)', tipo: 'gapi', conta: 'pasta Integris',
          conectado: true, capacidade: 0, usado: 0, base: BASE, montagem: BASE, raiz: { nome: BASE, pasta: true, filhos: [arvore] }
        }],
        downloads: { nome: 'Downloads', abs: '', pasta: true, filhos: [] }, enderecoDownloads: '—', ajustes: r.ajustes || {},
        maquinas: [{ id: 'este', nome: 'life-dev.online', detalhe: 'Integris online · ' + navegador(), agente: true, emCasa: true, online: true }],
        aparelhos: [{ id: 'ap1', nome: navegador(), acesso: 'Integris Drive (online)', metodo: 'Navegador', visto: 'agora', agente: true }],
        maquina: { nome: 'life-dev.online', so: 'Web', ipLocal: '', upload: 30 },
        conta: contaAgora()
      };
    },
    escolherPasta: () => Promise.resolve({ erro: semPasta }),
    adicionarLocal: () => Promise.resolve({ erro: semPasta }),
    async criarPastaPerfil(vinculoId, perfilId) {
      const p = perfilPorId(perfilId);
      if (!p) return { erro: 'Perfil não encontrado' };
      try { return await chamar('api.php?a=criarPerfil', { perfil: p, nome: estado.nome }); } catch (e) { return { erro: e.message }; }
    },
    async criarEstrutura(vinculoId, perfilId) {
      const p = perfilPorId(perfilId);
      if (!p) return { erro: 'Perfil não encontrado' };
      try { return await chamar('api.php?a=criarEstrutura', { perfil: p, nome: estado.nome }); } catch (e) { return { erro: e.message }; }
    },
    async salvar(dados) {
      if (!dados || !dados.ajustes) return true;
      try { await chamar('api.php?a=salvar', { ajustes: dados.ajustes }); return true; } catch (e) { aviso('Não consegui salvar os ajustes: ' + e.message); return false; }
    },
    // "Mostrar no Finder" do PC: abre a pasta ou o arquivo no Google Drive
    async revelar(abs) {
      const rel = relativo(abs);
      if (rel === null) return false;
      const janela = window.open('', '_blank');
      try {
        const r = await chamar('api.php?a=link', { caminho: rel });
        if (janela && r.link) janela.location = r.link; else if (r.link) location.href = r.link;
        return true;
      } catch (e) { if (janela) janela.close(); aviso(e.message); return false; }
    },
    // abrir com: no navegador, o próprio arquivo numa aba nova (os apps do computador não existem aqui)
    async abrirCom(abs, app) {
      const n = acharNo(abs);
      if (!n || !n.midia || (app && app !== 'padrao')) return false;
      window.open(n.midia, '_blank', 'noopener');
      return true;
    },
    // apagar = levar para a « Lixeira do perfil, com o caminho de onde saiu
    async moverParaLixeira(abs) {
      const rel = relativo(abs);
      if (!rel) { aviso('Este item não vai para a Lixeira'); setTimeout(recarregar, 1500); return { ok: true }; }
      try { return await chamar('api.php?a=lixeira', { caminho: rel, nome: estado.nome }); }
      catch (e) { aviso(e.message); setTimeout(recarregar, 1800); return { ok: true }; }
    },
    // apagar de vez só no Integris Drive do PC (Memor.ia: Organização das pastas)
    async excluir() {
      aviso('Apagar de vez só no Integris Drive do PC, quando esvaziar a Lixeira.');
      setTimeout(recarregar, 1800);
      return { ok: false };
    },
    copiar: () => Promise.resolve({ erro: 'Online não há Downloads para copiar.' }),
    versao: () => Promise.resolve(VERSAO + ' online'),
    windows: false,
    corBarra: () => Promise.resolve(),
    conta: () => Promise.resolve(contaAgora()),
    entrar: () => { irParaLogin(); return Promise.resolve({ erro: 'Entrando…' }); },
    sairConta: async () => { await db.auth.signOut(); location.href = '/login.html'; return true; },
    abrirIntegris: (caminho) => { window.open(caminho || '/', '_blank', 'noopener'); return Promise.resolve(true); },
    sincronizarConta: () => Promise.resolve(true),
    aoConta: () => {}, aoMudar: () => {}, aoIr: () => {}
  };
})();
