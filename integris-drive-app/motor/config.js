/* Configuração salva no Mac: usuários, perfis e pastas escolhidas (locais).
   Fica em ~/Library/Application Support/Integris Drive/config.json */
const fs = require('fs');
const path = require('path');

const PERFIS_MARLON = ['Ativação Integral', 'ProLife', 'Crescer na Real', 'Inteligência Analógica', 'LifeStudio', 'LifePrint', 'Pessoal', 'CameraLife',
  'Projeto Levitas', 'Herdade', 'Marcos', 'Trabalho', 'Liven', 'Design', 'Integris'];
const idPerfil = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

function padrao() {
  return {
    versao: 1,
    usuarios: [
      { id: 'marlon', nome: 'Marlon', titular: true, perfis: PERFIS_MARLON.map(n => ({ id: idPerfil(n), nome: n })) },
      { id: 'debora', nome: 'Débora', tutela: false, perfis: [{ id: 'pessoal', nome: 'Pessoal' }] },
      { id: 'matteo', nome: 'Matteo', tutela: true, perfis: [{ id: 'pessoal', nome: 'Pessoal' }] }
    ],
    // { id, caminho (absoluto), uuid do volume, usuario, perfil ('*' = pasta do usuário), perfis: [...] }
    vinculos: [],
    ajustes: { abrirComMac: true, manterAcordado: true, limiteDownload: 20 }
  };
}

class Config {
  constructor(pasta) {
    this.arquivo = path.join(pasta, 'config.json');
    fs.mkdirSync(pasta, { recursive: true });
    try { this.dados = Object.assign(padrao(), JSON.parse(fs.readFileSync(this.arquivo, 'utf8'))); }
    catch (e) { this.dados = padrao(); this.salvar(); }
  }
  salvar() {
    const tmp = this.arquivo + '.tmp';
    const txt = JSON.stringify(this.dados, null, 2);
    fs.writeFileSync(tmp, txt);
    // no Windows o antivírus (ou outro programa) pode estar lendo o arquivo: tenta de novo antes de desistir
    for (let i = 0; i < 6; i++) {
      try { fs.renameSync(tmp, this.arquivo); return true; } catch (e) {
        if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
        const ate = Date.now() + 80 * (i + 1); while (Date.now() < ate) { /* espera curta */ }
      }
    }
    try { fs.writeFileSync(this.arquivo, txt); fs.rmSync(tmp, { force: true }); return true; } catch (e) { console.error('Não consegui gravar a configuração:', e.message); return false; }
  }
  idPerfil(n) { return idPerfil(n); }
}

module.exports = { Config, idPerfil };
