/* Apps instalados no Launcher (09/12/2026).
   Cada app do life-dev é um ou mais pacotes (a pasta dele e o inicio, que é comum a todos). Instalar = baixar os
   arquivos de tela de cada pacote, pelo endereço normal do site, para uma cópia local do site (apps/site/...).
   Atualizar = baixar só o que mudou (md5 da lista do servidor). Desinstalar = tirar os arquivos que nenhum outro
   app instalado usa. Os dados dos apps continuam no servidor: aqui só ficam as telas.
   A lista e as versões vêm de /integris-apps/api.php (com o login do Integris). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PACOTE_OK = /^(inicio|app_[a-z0-9_]{1,40})$/;
const PARALELO = 6;

/* Caminho de arquivo vindo do servidor: app_x/js/a.js. Nada de .., oculto, #, barra invertida ou absoluto. */
function relOk(rel) {
  if (typeof rel !== 'string' || !rel || rel.length > 400 || /[\0\\:*?"<>|]/.test(rel) || rel.startsWith('/')) return false;
  const partes = rel.split('/');
  if (!PACOTE_OK.test(partes[0]) || partes.length < 2) return false;
  return partes.every(p => p && p !== '.' && p !== '..' && !p.startsWith('.') && !p.startsWith('#') && !/[. ]$/.test(p));
}
const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');
/* A CDN da Hostinger recomprime as fotos (JPG, PNG...) no caminho: chegam com outros bytes que os da lista (12/12/2026).
   É a mesma imagem que o site mostra no navegador, então essas são aceitas; todo o resto (html, js, css...) tem que
   chegar igual à lista. */
const IMAGEM = /\.(jpe?g|png|gif|webp|avif|bmp)$/i;

class Pacotes {
  /* pasta: onde guardar (apps/), site: https://life-dev.online, api(caminho) -> json com login, buscar: net.fetch */
  constructor({ pasta, site, api, buscar }) {
    this.raiz = pasta;
    this.siteDir = path.join(pasta, 'site');
    this.arquivo = path.join(pasta, 'instalados.json');
    this.site = site.replace(/\/+$/, '');
    this.api = api;
    this.buscar = buscar;
    this.fila = Promise.resolve();
    this.ouvintes = new Set();
    this.ultimo = null; // último catálogo lido
    fs.mkdirSync(this.siteDir, { recursive: true });
    try { this.estado = JSON.parse(fs.readFileSync(this.arquivo, 'utf8')); } catch (e) { this.estado = null; }
    if (!this.estado || typeof this.estado !== 'object') this.estado = {};
    this.estado.apps = this.estado.apps || {};
    this.estado.pacotes = this.estado.pacotes || {};
  }
  salvar() {
    const tmp = this.arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.estado, null, 1));
    fs.renameSync(tmp, this.arquivo);
  }
  aoProgresso(fn) { this.ouvintes.add(fn); return () => this.ouvintes.delete(fn); }
  avisar(p) { for (const fn of this.ouvintes) try { fn(p); } catch (e) { /* nada */ } }
  /* uma operação por vez (instalar, atualizar, desinstalar) */
  enfileirar(fn) { const r = this.fila.then(fn, fn); this.fila = r.catch(() => {}); return r; }

  /* arquivo local da cópia do site (ou null) */
  local(rel) {
    if (!relOk(rel)) return null;
    const abs = path.join(this.siteDir, ...rel.split('/'));
    return abs.startsWith(this.siteDir + path.sep) ? abs : null;
  }

  async catalogo() {
    const c = await this.api('/integris-apps/api.php?a=apps');
    if (!c || !Array.isArray(c.apps)) throw new Error('Resposta inválida do Integris');
    this.ultimo = c;
    return c;
  }
  /* catálogo + o que está instalado aqui */
  situacao() {
    const c = this.ultimo || { apps: [], grupos: {}, pacotes: {} };
    const apps = c.apps.map(a => {
      // espelho: só uma janela para o site, nada fica no computador
      if (a.tipo === 'espelho') return Object.assign({}, a, { instalado: false, versaoLocal: '', desatualizado: false });
      const inst = this.estado.apps[a.id];
      const desatualizado = !!inst && a.pacotes.some(p => !this.estado.pacotes[p] || (c.pacotes[p] && c.pacotes[p].hash !== this.estado.pacotes[p].hash));
      const principal = inst && this.estado.pacotes[a.pacotes[0]];
      return Object.assign({}, a, { instalado: !!inst, versaoLocal: principal ? principal.versao : '', desatualizado });
    });
    // apps instalados que saíram do catálogo continuam abrindo
    for (const [id, inst] of Object.entries(this.estado.apps)) {
      if (!apps.some(a => a.id === id)) apps.push(Object.assign({ id, pacotes: inst.pacotes, entrada: inst.entrada, nome: inst.nome || id, abre: inst.abre || [] }, { instalado: true, foraDoCatalogo: true, versaoLocal: (this.estado.pacotes[inst.pacotes[0]] || {}).versao || '' }));
    }
    return { apps, grupos: c.grupos || {}, launcher: c.launcher || null, conferido: this.conferido || null };
  }
  instalado(id) { return this.estado.apps[id] || null; }

  instalar(id, catalogo) {
    return this.enfileirar(async () => {
      const c = catalogo || this.ultimo || await this.catalogo();
      const a = c.apps.find(x => x.id === id);
      if (!a) throw new Error('App não encontrado no catálogo');
      if (a.tipo === 'espelho') throw new Error('Este app abre direto do site, não precisa instalar');
      for (const p of a.pacotes) await this.baixarPacote(p, id);
      this.estado.apps[id] = { nome: a.nome || id, entrada: a.entrada, pacotes: a.pacotes.slice(), abre: Array.isArray(a.abre) ? a.abre.slice() : [], instalado: (this.estado.apps[id] || {}).instalado || new Date().toISOString(), atualizado: new Date().toISOString() };
      this.salvar();
      this.avisar({ id, fim: true });
      return true;
    });
  }

  desinstalar(id) {
    return this.enfileirar(async () => {
      if (!this.estado.apps[id]) return false;
      delete this.estado.apps[id];
      this.limparPacotes();
      this.salvar();
      this.avisar({ id, fim: true });
      return true;
    });
  }

  /* tira os pacotes que nenhum app instalado usa mais */
  limparPacotes() {
    const usados = new Set(Object.values(this.estado.apps).flatMap(a => a.pacotes));
    for (const p of Object.keys(this.estado.pacotes)) if (!usados.has(p)) this.tirarPacote(p);
  }

  /* Confere o catálogo e atualiza o que mudou nos apps instalados. Devolve os ids atualizados. */
  atualizarTudo() {
    return this.enfileirar(async () => {
      const c = await this.catalogo();
      this.conferido = new Date().toISOString();
      const feitos = [];
      for (const [id, inst] of Object.entries(this.estado.apps)) {
        const a = c.apps.find(x => x.id === id);
        if (!a) continue;
        // virou espelho no site: a cópia daqui sai, ele passa a abrir do site
        if (a.tipo === 'espelho') { delete this.estado.apps[id]; this.limparPacotes(); feitos.push(id); continue; }
        let mudou = false;
        for (const p of a.pacotes) {
          const local = this.estado.pacotes[p];
          if (local && c.pacotes[p] && local.hash === c.pacotes[p].hash && this.pacoteInteiro(p)) continue;
          await this.baixarPacote(p, id); mudou = true;
        }
        if (mudou || JSON.stringify(inst.pacotes) !== JSON.stringify(a.pacotes) || inst.entrada !== a.entrada) {
          Object.assign(inst, { nome: a.nome || id, entrada: a.entrada, pacotes: a.pacotes.slice(), atualizado: new Date().toISOString() });
          feitos.push(id);
        }
      }
      if (feitos.length) this.salvar();
      return feitos;
    });
  }

  pacoteInteiro(p) {
    const info = this.estado.pacotes[p];
    return !!info && info.lista.every(([rel, tam]) => { try { return fs.statSync(this.local(rel)).size === tam; } catch (e) { return false; } });
  }
  /* arquivos que outros pacotes também usam (ex.: um ícone de outra pasta que dois apps usam) */
  usadosPorOutros(pacote) {
    const s = new Set();
    for (const [p, info] of Object.entries(this.estado.pacotes)) if (p !== pacote) for (const [rel] of info.lista) s.add(rel);
    return s;
  }
  tirarPacote(p) {
    const info = this.estado.pacotes[p];
    if (!info) return;
    const outros = this.usadosPorOutros(p);
    for (const [rel] of info.lista) if (!outros.has(rel)) this.apagarLocal(rel);
    delete this.estado.pacotes[p];
  }
  /* só mexe dentro da cópia do site do próprio Launcher */
  apagarLocal(rel) {
    const abs = this.local(rel);
    if (!abs) return;
    try { fs.rmSync(abs, { force: true }); } catch (e) { return; }
    let dir = path.dirname(abs);
    while (dir.startsWith(this.siteDir + path.sep)) { try { fs.rmdirSync(dir); } catch (e) { break; } dir = path.dirname(dir); } // pasta vazia sai
  }

  async baixarPacote(pacote, appId) {
    if (!PACOTE_OK.test(pacote)) throw new Error('Pacote inválido: ' + pacote);
    const info = await this.api('/integris-apps/api.php?a=pacote&p=' + encodeURIComponent(pacote));
    if (!info || !Array.isArray(info.lista)) throw new Error('Lista do pacote ' + pacote + ' inválida');
    const lista = info.lista.filter(([rel, tam, h]) => relOk(rel) && Number.isFinite(tam) && /^[0-9a-f]{32}$/.test(h));
    const antes = new Map(((this.estado.pacotes[pacote] || {}).lista || []).map(a => [a[0], a]));
    const falta = lista.filter(([rel, tam, h]) => {
      const a = antes.get(rel); const abs = this.local(rel);
      // a[1] é o tamanho do que ficou aqui (a foto recomprimida pela CDN tem outro tamanho que o da lista)
      try { if (a && a[2] === h && fs.statSync(abs).size === a[1]) return false; } catch (e) { /* não tem */ }
      // pode estar lá por outro pacote (arquivo compartilhado): confere o conteúdo
      try { if (!a && fs.statSync(abs).size === tam && md5(fs.readFileSync(abs)) === h) return false; } catch (e) { /* não tem */ }
      return true;
    });
    const total = falta.reduce((s, a) => s + a[1], 0);
    let feitos = 0, bytes = 0;
    const tmpDir = path.join(this.raiz, '.baixando', pacote);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.mkdirSync(tmpDir, { recursive: true });
    const baixados = [];
    const tamanhoAqui = new Map();
    this.avisar({ id: appId, pacote, feitos, arquivos: falta.length, bytes, total });
    const baixar = async ([rel, tam, h]) => {
      const url = this.site + '/' + rel.split('/').map(encodeURIComponent).join('/') + '?v=' + h;
      let buf = null;
      for (let tentativa = 0; tentativa < 3 && !buf; tentativa++) {
        try {
          const r = await this.buscar(url, { cache: 'no-store' });
          if (!r.ok) throw new Error('Erro ' + r.status + ' em ' + rel);
          const b = Buffer.from(await r.arrayBuffer());
          if (md5(b) !== h) {
            const tipo = String(r.headers && r.headers.get ? r.headers.get('content-type') || '' : '');
            const recomprimida = IMAGEM.test(rel) && b.length > 0 && (!tipo || /^image\//i.test(tipo));
            if (!recomprimida) throw new Error('O arquivo ' + rel + ' mudou no servidor durante o download. Tente de novo.');
          }
          buf = b;
        } catch (e) { if (tentativa === 2) throw e; await new Promise(res => setTimeout(res, 600 * (tentativa + 1))); }
      }
      const tmp = path.join(tmpDir, String(baixados.length) + '-' + h);
      fs.writeFileSync(tmp, buf);
      baixados.push([tmp, rel]);
      tamanhoAqui.set(rel, buf.length);
      feitos++; bytes += tam;
      this.avisar({ id: appId, pacote, feitos, arquivos: falta.length, bytes, total });
    };
    const fila = falta.slice();
    await Promise.all(Array.from({ length: Math.min(PARALELO, fila.length) }, async () => { while (fila.length) await baixar(fila.shift()); }));
    // tudo baixado e conferido: só agora troca os arquivos (o app aberto nunca fica com metade velha e metade nova)
    for (const [tmp, rel] of baixados) {
      const abs = this.local(rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.renameSync(tmp, abs);
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
    const novos = new Set(lista.map(a => a[0]));
    const outros = this.usadosPorOutros(pacote);
    for (const rel of antes.keys()) if (!novos.has(rel) && !outros.has(rel)) this.apagarLocal(rel); // saiu do site
    // guarda o tamanho do que ficou aqui (para saber depois se o arquivo está inteiro)
    const guardada = lista.map(([rel, tam, h]) => {
      if (tamanhoAqui.has(rel)) return [rel, tamanhoAqui.get(rel), h];
      const a = antes.get(rel);
      return [rel, a && a[2] === h ? a[1] : tam, h];
    });
    this.estado.pacotes[pacote] = { versao: info.versao, hash: info.hash, mudado: info.mudado, atualizado: new Date().toISOString(), lista: guardada };
    this.salvar();
    return true;
  }
}

module.exports = { Pacotes, relOk, PACOTE_OK };
