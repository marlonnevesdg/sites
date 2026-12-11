/* As pastas dos perfis no computador, com as regras de 11/12/2026 (Memor.ia: Organização das pastas e Regras dos nomes):
     Integris Drive LOCAL › Conta - LOCAL › Perfil LOCAL › Perfil - Área LOCAL
   - LOCAL é o nome curto do disco, em maiúsculas (PC, HD1TB, HD5TB); o perfil pode usar o nome resumido (sigla: CNR)
   - a pasta antiga, só com o nome do perfil, continua valendo; se existirem as duas, vale a nova
   - sub-perfil: Perfil - Subs LOCAL › Perfis › Sub-perfil LOCAL, com a própria » Triagem e « Lixeira
   - oculto, # e ≈ Backup não existem para o Integris
   Sem Electron: usado pelo núcleo do Drive (drive.js) e testado em build/testar-pastas.js. */
const fs = require('fs');
const path = require('path');
const R = require('../ui/js/regras.js');

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const visivel = (nome) => !R.ehOculto(nome) && !R.ehArquivado(nome);
function pastasDe(abs) {
  try { return fs.readdirSync(abs, { withFileTypes: true }).filter(e => e.isDirectory() && visivel(e.name)).map(e => e.name); } catch (e) { return []; }
}

/* O local dito pela própria pasta escolhida ou pela de cima: "Marlon - HD1TB" ou "Integris Drive HD1TB". */
function localAcima(abs) {
  let p = abs;
  for (let i = 0; i < 2; i++) {
    const n = path.basename(p);
    const l = (R.pastaDaConta(n) || {}).local || R.pastaDoDrive(n);
    if (l) return l;
    const pai = path.dirname(p);
    if (pai === p) break;
    p = pai;
  }
  return '';
}

/* A pasta deste perfil dentro de uma pasta de usuário: { nome, local } ou null. Com a antiga e a nova, a nova. */
function acharPastaDoPerfil(dir, perfil) {
  let achada = null;
  for (const nome of pastasDe(dir)) {
    const local = R.ehPastaDoPerfil(nome, perfil);
    if (local === null) continue;
    if (!achada || (local && !achada.local)) achada = { nome, local };
  }
  return achada;
}

/* Onde fica a pasta de cada perfil: [{ perfil, usuario, abs, vinculo, raizPerfil, local }]
   raizPerfil = a pasta do perfil dentro do local ('' quando o local já é a pasta do perfil). */
function pastasDosPerfis(dados) {
  const saida = [];
  for (const v of dados.vinculos || []) {
    if (v.desligado || !fs.existsSync(v.caminho)) continue;
    const u = (dados.usuarios || []).find(x => x.id === v.usuario);
    if (v.perfil && v.perfil !== '*') {
      const p = u && (u.perfis || []).find(x => x.id === v.perfil);
      const l = p ? R.ehPastaDoPerfil(path.basename(v.caminho), p) : null;
      saida.push({ perfil: v.perfil, usuario: v.usuario, abs: v.caminho, vinculo: v.id, raizPerfil: '', local: l || localAcima(path.dirname(v.caminho)) });
      continue;
    }
    if (!u) continue;
    for (const id of v.perfis || []) {
      const p = (u.perfis || []).find(x => x.id === id);
      const achada = p && acharPastaDoPerfil(v.caminho, p);
      if (achada) saida.push({ perfil: id, usuario: v.usuario, abs: path.join(v.caminho, achada.nome), vinculo: v.id, raizPerfil: achada.nome, local: achada.local || localAcima(v.caminho) });
    }
  }
  return saida;
}

const perfilDe = (dados, x) => { const u = (dados.usuarios || []).find(y => y.id === x.usuario); return u && (u.perfis || []).find(p => p.id === x.perfil); };

/* Os sub-perfis de cada pasta de perfil: Perfil - Subs LOCAL › Perfis › cada pasta. */
function subperfis(pastas, dados) {
  const saida = [];
  for (const x of pastas) {
    const p = perfilDe(dados, x);
    if (!p) continue;
    const subs = pastasDe(x.abs).find(n => semAcento(R.areaDaPasta(n, p)) === 'subs');
    if (!subs) continue;
    const perfisDir = pastasDe(path.join(x.abs, subs)).find(n => semAcento(n) === 'perfis');
    if (!perfisDir) continue;
    for (const n of pastasDe(path.join(x.abs, subs, perfisDir))) {
      saida.push({ perfil: x.perfil, usuario: x.usuario, abs: path.join(x.abs, subs, perfisDir, n), vinculo: x.vinculo, sub: n, local: R.localDoNome(n) || x.local });
    }
  }
  return saida;
}

/* Cria a » Triagem e a « Lixeira em cada pasta (de perfil ou sub-perfil) que ainda não tem. Só cria; nunca move nem apaga. */
function garantirPastasEspeciais(pastas) {
  const criadas = [];
  for (const p of pastas) {
    for (const nome of [R.TRIAGEM, R.LIXEIRA]) {
      const alvo = path.join(p.abs, nome);
      if (fs.existsSync(alvo)) continue;
      try { fs.mkdirSync(alvo); criadas.push(alvo); } catch (e) { /* disco só de leitura ou sem permissão: fica sem */ }
    }
  }
  return criadas;
}

/* A pasta (de perfil ou sub-perfil) que contém este arquivo: a mais funda. dentro(filho, pai) vem do disco.js. */
function perfilDoArquivo(abs, pastas, dentro) {
  const contem = dentro || ((f, p) => { const a = path.resolve(f), b = path.resolve(p); return a === b || a.startsWith(b + path.sep); });
  let achado = null;
  for (const p of pastas) if (contem(abs, p.abs) && (!achado || p.abs.length > achado.abs.length)) achado = p;
  return achado;
}

/* Escolheu a pasta "Integris Drive LOCAL": a pasta da conta dentro dela ({ abs, existe }), ou null se não for essa pasta.
   A conta é reconhecida pelo nome inteiro ou pelo primeiro nome, sem acento. */
function contaNoDrive(abs, titular) {
  const local = R.pastaDoDrive(path.basename(abs));
  if (!local || !titular || !titular.nome) return null;
  const inteiro = semAcento(titular.nome), primeiro = inteiro.split(' ')[0];
  for (const n of pastasDe(abs)) {
    const c = R.pastaDaConta(n);
    if (c && c.local === local && [inteiro, primeiro].includes(semAcento(c.nome))) return { abs: path.join(abs, n), existe: true };
  }
  const nome = String(titular.nome).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[#.]+/, '');
  return nome ? { abs: path.join(abs, nome + ' - ' + local), existe: false } : null;
}

/* Nome da pasta nova de um perfil numa pasta de usuário: com o local da pasta (ou o do disco) e a sigla, se tiver. */
function nomeNovaPastaPerfil(dirUsuario, perfil, localDoDisco) {
  return R.nomePastaDoPerfil(perfil, localAcima(dirUsuario) || localDoDisco || 'PC');
}

module.exports = { pastasDosPerfis, subperfis, garantirPastasEspeciais, perfilDoArquivo, contaNoDrive, nomeNovaPastaPerfil, acharPastaDoPerfil, localAcima };
