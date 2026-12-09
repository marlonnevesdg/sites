/* Monta o retrato que a interface usa: usuários, pastas escolhidas (lidas do disco), Downloads e esta máquina. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const disco = require('./disco');
const R = require('../ui/js/regras.js');

const WIN = disco.WIN;
const AQUI = WIN ? 'PC' : 'Mac';

/* vistos: Set preenchido com tudo que vai para a interface (no Windows o servidor só entrega o que está nele).
   downloadsDir: a pasta Downloads do sistema (no Windows pode ter sido mudada de lugar). */
async function montar({ config, nomeMaquina, urlArquivo, urlPrevia, home, vistos, downloadsDir }) {
  const c = config.dados;
  const fontes = [], vinculos = [];
  for (const v of c.vinculos) {
    let abs = v.caminho;
    // HD trocou de endereço? acha pelo UUID e ajusta
    if (!fs.existsSync(abs) && v.uuid) {
      const nova = await disco.acharVolumePorUuid(v.uuid);
      if (nova) { const antigoVol = disco.raizDoVolume(abs); abs = nova + abs.slice(antigoVol.length); v.caminho = abs; v.enderecoAjustado = new Date().toISOString(); config.salvar(); }
    }
    const existe = fs.existsSync(abs);
    const vol = disco.raizDoVolume(abs);
    const info = existe ? await disco.infoVolume(vol) : { nome: path.basename(vol), capacidade: 0, usado: 0, formato: '', externo: vol !== '/' };
    const gdrive = abs.includes('/Library/CloudStorage/GoogleDrive') || !!info.google;
    // Windows: o endereço completo (sem nomes curtos tipo MARLON~1), igual ao que o servidor confere
    const lido = existe && WIN ? (() => { try { return fs.realpathSync.native(abs); } catch (e) { return abs; } })() : abs;
    const ocultos = existe && WIN ? await disco.win.ocultos(lido) : null;
    const arvore = existe ? disco.lerArvore(lido, { urlArquivo, urlPrevia, ocultos, vistos }) : { nome: path.basename(abs), pasta: true, filhos: [] };
    const nomeVol = gdrive ? 'Google Drive' : info.externo ? info.nome : nomeMaquina;
    fontes.push({
      id: 'f-' + v.id, maquina: 'este', nome: nomeVol, curto: gdrive ? 'PC' : info.externo ? nomeVol.replace(/^HD\s*/i, '').slice(0, 6) : AQUI,
      papel: gdrive ? 'Drive para computador' : info.externo ? 'HD externo' : 'Disco do ' + AQUI, tipo: gdrive ? 'gdrive' : info.externo ? 'hd' : 'interno', modo: gdrive ? 'streaming' : undefined,
      uuid: info.uuid || v.uuid, formato: info.formato, capacidade: info.capacidade, usado: info.usado, conectado: existe,
      base: path.dirname(abs), montagem: path.dirname(abs), raiz: { nome: path.dirname(abs), pasta: true, filhos: [arvore] }, enderecoAjustado: v.enderecoAjustado
    });
    if (info.uuid && !v.uuid) { v.uuid = info.uuid; config.salvar(); }
    vinculos.push({ id: v.id, fonte: 'f-' + v.id, caminho: arvore.nome, usuario: v.usuario, perfil: v.perfil, perfis: v.perfis || [], desligado: !!v.desligado });
  }
  let dl = downloadsDir || path.join(home, 'Downloads');
  if (WIN) try { dl = fs.realpathSync.native(dl); } catch (e) { /* sem Downloads */ }
  const ocultosDl = WIN ? await disco.win.ocultos(dl, 0) : null;
  let downloads = { nome: 'Downloads', abs: dl, pasta: true, filhos: [] };
  try {
    downloads.filhos = fs.readdirSync(dl, { withFileTypes: true }).filter(e => e.isFile() && !R.ehOculto(e.name) && !R.ehArquivado(e.name) && !R.ehArquivoInterno(e.name) && !(ocultosDl && ocultosDl.has(path.join(dl, e.name).toLowerCase()))).map(e => {
      const abs = path.join(dl, e.name);
      if (vistos) vistos.add(disco.chave(abs)); const st = fs.statSync(abs); const t = R.tipoDoArquivo(e.name);
      return { nome: e.name, abs, tamanho: st.size, mod: st.mtime.toISOString(), previa: ['imagem', 'video', 'pdf', 'psd', 'ai'].includes(t) ? urlPrevia(abs) : undefined };
    }).sort((a, b) => b.mod.localeCompare(a.mod));
  } catch (e) { /* sem permissão para Downloads */ }
  return {
    real: true, usuarios: c.usuarios, vinculos, fontesDeArquivos: fontes, downloads, enderecoDownloads: dl, ajustes: c.ajustes,
    maquinas: [{ id: 'este', nome: nomeMaquina, detalhe: WIN ? 'Este PC · Windows ' + os.release() : 'Este Mac · macOS ' + os.release(), agente: true, emCasa: true, online: true }],
    aparelhos: [{ id: 'ap1', nome: nomeMaquina, acesso: 'Integris Drive (app)', metodo: 'Este ' + AQUI, visto: 'agora', agente: true }],
    maquina: { nome: nomeMaquina, so: WIN ? 'Windows' : 'macOS', ipLocal: ipDaRede(), upload: 30 }
  };
}

function ipDaRede() {
  for (const lista of Object.values(os.networkInterfaces())) for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  return '127.0.0.1';
}


module.exports = { montar, ipDaRede };
