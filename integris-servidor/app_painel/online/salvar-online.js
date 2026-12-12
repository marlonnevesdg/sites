/* Painel Info online (Marlon, 23/11/2026): o SALVAR do Admin no life-dev, no lugar do admin/js/salvar.js (mesmas funções).
   - Rascunho: a cada alteração, no navegador na hora e no servidor meio segundo depois (api/dados.php?doc=rascunho).
   - Publicar: grava o que a TV mostra (doc=publicado), com o mesmo GERAR do PC.
   - Arquivos (lembranças, louvores, capas, fundos…): vão para o Google Drive, pasta Integris/<pasta>, e entram no mapa
     (doc=midias); a TV e o Admin continuam usando "conteudos/x.mp4" e o sw.js busca no Drive. Sem pasta para conectar. */
'use strict';

const SALVAR = (() => {
  const CHAVE = 'painel-admin-dados';
  let timer = 0, estado = 'pronto', ultimo = '', aoMudar = null;
  const novo = (a, b) => (a?.salvoEm || '') > (b?.salvoEm || '') ? a : b;
  const horaCurta = () => { const d = new Date(); return `${doisDig(d.getHours())}:${doisDig(d.getMinutes())}`; };
  function mudar(e){ estado = e; aoMudar?.(estado, ultimo, true); }
  function guardarLocal(dados){ try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch {} }

  function carregarInicial(){
    let local = null;
    try { local = JSON.parse(localStorage.getItem(CHAVE)); } catch {}
    const base = novo(local, window.PAINEL_SALVO) || window.PAINEL_SALVO || { versao: 1, canais: [] };
    return JSON.parse(JSON.stringify(base));
  }

  async function gravar(dados){
    clearTimeout(timer); timer = 0;
    mudar('salvando');
    try { await ONLINE.api('dados.php?doc=rascunho', dados); ultimo = horaCurta(); mudar('salvo'); return true; }
    catch (e) { console.error(e); mudar('erro'); return false; }
  }

  /* ---------- Google Drive ---------- */
  let chave = null;
  async function token(){ if (!chave || chave.vence * 1000 < Date.now() + 120000) chave = await ONLINE.token(); return chave; }
  const drive = async (url, op = {}) => fetch(url, { ...op, headers: { Authorization: 'Bearer ' + (await token()).token, ...(op.headers || {}) } });
  async function mapa(){ return await ONLINE.api('dados.php?doc=midias'); }
  async function pastaDe(nome){
    const m = await mapa();
    if (m.pastas?.[nome]) return m.pastas[nome];
    const r = await (await drive('https://www.googleapis.com/drive/v3/files', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome, mimeType: 'application/vnd.google-apps.folder', parents: [(await token()).raiz] }) })).json();
    if (!r.id) throw new Error('Drive: não criou a pasta ' + nome);
    await ONLINE.api('dados.php?doc=midias&op=pasta', { nome, id: r.id });
    return r.id;
  }
  async function enviar(pasta, nome, arq){
    const caminho = `${pasta}/${nome}`, tipo = arq.type || 'application/octet-stream';
    const ini = await drive('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Type': tipo }, body: JSON.stringify({ name: nome, parents: [await pastaDe(pasta)] }) });
    const onde = ini.headers.get('Location');
    if (!onde) throw new Error('Drive: envio recusado (' + ini.status + ')');
    const r = await (await fetch(onde, { method: 'PUT', body: arq })).json();
    if (!r.id) throw new Error('Drive: envio falhou');
    const antigo = (await mapa()).arquivos?.[caminho];
    await ONLINE.api('dados.php?doc=midias&op=pôr', { caminho, id: r.id, tipo, tamanho: arq.size });
    if (antigo?.id && antigo.id !== r.id) drive(`https://www.googleapis.com/drive/v3/files/${antigo.id}`, { method: 'DELETE' }).catch(() => {});
    ONLINE.mapaMudou();
  }
  async function apagar(caminho){
    try {
      const item = (await mapa()).arquivos?.[caminho];
      if (!item) return;
      await drive(`https://www.googleapis.com/drive/v3/files/${item.id}`, { method: 'DELETE' });
      await ONLINE.api('dados.php?doc=midias&op=tirar', { caminho });
      ONLINE.mapaMudou();
    } catch (e) { console.error('Apagar do Drive:', e); }
  }

  return {
    carregarInicial, novo,
    conectado: () => true,
    motivo: () => '',
    ouvir(fn){ aoMudar = fn; mudar(estado); },
    async reconectar(){ mudar('pronto'); return window.PAINEL_SALVO || null; },
    async conectar(){ mudar('pronto'); return null; },
    async soltar(){ return null; },
    salvar(dados){
      dados.salvoEm = agoraISO();
      guardarLocal(dados);
      clearTimeout(timer);
      mudar('salvando');
      timer = setTimeout(() => gravar(dados), 500);
    },
    gravarAgora: gravar,
    async publicar(dados){
      mudar('publicando');
      try {
        dados.salvoEm = dados.publicadoEm = agoraISO();
        GERAR.preparar(dados);
        await ONLINE.api('dados.php?doc=publicado', GERAR.db(dados));
        guardarLocal(dados);
        return await gravar(dados);
      } catch (e) { console.error(e); mudar('erro'); return false; }
    },
    // ao voltar para a janela: o rascunho pode ter sido mudado pela IA ou noutro PC
    async verificar(){ if (timer) return null; try { return await ONLINE.api('dados.php?doc=rascunho'); } catch { return null; } },
    gravarMidia: (nome, arq) => enviar('lembrancas', nome, arq),
    gravarArquivo: (pasta, nome, arq) => enviar(pasta, nome, arq),
    apagarArquivo: apagar,
    apagarMidia: nome => apagar('lembrancas/' + nome),
    async lerArquivoApp(caminho){
      try { const r = await fetch('../app/' + caminho); if (!r.ok) return null; const b = await r.blob(); return new File([b], caminho.split('/').pop(), { type: b.type }); } catch { return null; }
    },
  };
})();
