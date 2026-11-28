/* Monta o retrato que a interface usa: usuários, pastas escolhidas (lidas do disco), Downloads e esta máquina. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const disco = require('./disco');
const R = require('../ui/js/regras.js');

async function montar({ config, nomeMaquina, urlArquivo, urlPrevia, home }) {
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
    const gdrive = abs.includes('/Library/CloudStorage/GoogleDrive');
    const arvore = existe ? disco.lerArvore(abs, { urlArquivo, urlPrevia }) : { nome: path.basename(abs), pasta: true, filhos: [] };
    const nomeVol = gdrive ? 'Google Drive' : info.externo ? info.nome : nomeMaquina;
    fontes.push({
      id: 'f-' + v.id, maquina: 'este', nome: nomeVol, curto: gdrive ? 'PC' : info.externo ? nomeVol.replace(/^HD\s*/i, '').slice(0, 6) : 'Mac',
      papel: gdrive ? 'Drive para computador' : info.externo ? 'HD externo' : 'Disco do Mac', tipo: gdrive ? 'gdrive' : info.externo ? 'hd' : 'interno', modo: gdrive ? 'streaming' : undefined,
      uuid: info.uuid || v.uuid, formato: info.formato, capacidade: info.capacidade, usado: info.usado, conectado: existe,
      base: path.dirname(abs), montagem: path.dirname(abs), raiz: { nome: path.dirname(abs), pasta: true, filhos: [arvore] }, enderecoAjustado: v.enderecoAjustado
    });
    if (info.uuid && !v.uuid) { v.uuid = info.uuid; config.salvar(); }
    vinculos.push({ id: v.id, fonte: 'f-' + v.id, caminho: arvore.nome, usuario: v.usuario, perfil: v.perfil, perfis: v.perfis || [], desligado: !!v.desligado });
  }
  const dl = path.join(home, 'Downloads');
  let downloads = { nome: 'Downloads', abs: dl, pasta: true, filhos: [] };
  try {
    downloads.filhos = fs.readdirSync(dl, { withFileTypes: true }).filter(e => e.isFile() && !R.ehOculto(e.name)).map(e => {
      const abs = path.join(dl, e.name); const st = fs.statSync(abs); const t = R.tipoDoArquivo(e.name);
      return { nome: e.name, abs, tamanho: st.size, mod: st.mtime.toISOString(), previa: ['imagem', 'video', 'pdf', 'psd', 'ai'].includes(t) ? urlPrevia(abs) : undefined };
    }).sort((a, b) => b.mod.localeCompare(a.mod));
  } catch (e) { /* sem permissão para Downloads */ }
  return {
    real: true, usuarios: c.usuarios, vinculos, fontesDeArquivos: fontes, downloads, enderecoDownloads: dl, ajustes: c.ajustes,
    maquinas: [{ id: 'este', nome: nomeMaquina, detalhe: 'Este Mac · macOS ' + os.release(), agente: true, emCasa: true, online: true }],
    aparelhos: [{ id: 'ap1', nome: nomeMaquina, acesso: 'Integris Drive (app)', metodo: 'Este Mac', visto: 'agora', agente: true }],
    maquina: { nome: nomeMaquina, so: 'macOS', ipLocal: ipDaRede(), upload: 30 }
  };
}

function ipDaRede() {
  for (const lista of Object.values(os.networkInterfaces())) for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  return '127.0.0.1';
}


module.exports = { montar, ipDaRede };
