/* IntegrisNativo: o que um app do Integris aberto no Launcher pode fazer no computador.
   Sempre pelo perfil e por um caminho dentro da pasta do perfil ("Documentos/contrato.pdf"); nunca um caminho do computador.
   Um perfil pode ter pasta em mais de um local (HD, HD2, este computador): perfis() diz quais, e cada função aceita no
   fim o id do local; sem ele, vale o primeiro. Erros viram exceção com a mensagem em português.
   Nada é apagado: paraLixeira() leva para a « Lixeira do perfil. */
const { contextBridge, ipcRenderer } = require('electron');

async function chamar(acao, ...args) {
  const r = await ipcRenderer.invoke('integris:nativo', acao, args);
  if (r && r.erro) throw new Error(r.erro);
  return r ? r.valor : undefined;
}
// o endereço termina com o nome do arquivo (só para o leitor de PDF e o "Salvar como"; quem vale é o c=)
const url = (perfil, caminho, local) => 'integris://apps/_integris/arquivo/' + encodeURIComponent(String(caminho || '').split('/').pop() || 'arquivo') +
  '?perfil=' + encodeURIComponent(String(perfil || '')) + '&c=' + encodeURIComponent(String(caminho || '')) + (local ? '&l=' + encodeURIComponent(String(local)) : '');

let aoAbrir = null, pediu = false;
contextBridge.exposeInMainWorld('IntegrisNativo', {
  launcher: true,
  plataforma: process.platform === 'win32' ? 'windows' : (process.platform === 'darwin' ? 'mac' : process.platform),
  versao: () => chamar('versao'),
  perfis: () => chamar('perfis'),                    // [{ id, nome, cor, temPasta, locais: [{ id, nome, curto, tipo }] }]
  listar: (perfil, pasta, local) => chamar('listar', perfil, pasta || '', local), // [{ nome, pasta, tamanho, mudado }]
  arvore: (perfil, local, pasta) => chamar('arvore', perfil, pasta || '', local), // a pasta inteira de uma vez
  info: (perfil, caminho, local) => chamar('info', perfil, caminho, local),
  lerTexto: (perfil, caminho, local) => chamar('ler', perfil, caminho, 'texto', local),
  lerBytes: (perfil, caminho, local) => chamar('ler', perfil, caminho, 'bytes', local),
  url,                                               // para <img>, <video>, <iframe> de PDF
  gravar: (perfil, caminho, conteudo, opcoes, local) => chamar('gravar', perfil, caminho, conteudo, opcoes || {}, local), // texto, ArrayBuffer ou Uint8Array
  criarPasta: (perfil, caminho, local) => chamar('criarPasta', perfil, caminho, local),
  paraLixeira: (perfil, caminho, local) => chamar('paraLixeira', perfil, caminho, local),
  abrir: (perfil, caminho, local) => chamar('abrir', perfil, caminho, local),     // com o app padrão do computador
  revelar: (perfil, caminho, local) => chamar('revelar', perfil, caminho, local), // mostra no Finder / Explorador
  // ficha do Player (<nome>.player ao lado do arquivo, com as informações e as miniaturas): Uint8Array ou null
  lerFicha: (perfil, caminho, local) => chamar('lerFicha', perfil, caminho, local),
  // arquivo que o computador mandou este app abrir (duplo clique, "Abrir com"): fn({ nome, url, perfil, caminho, local })
  // para arquivo da pasta de um perfil; fn({ nome, url, avulso: true, soLeitura: true }) para arquivo de fora (só aquele, só ler)
  aoAbrirArquivo: (fn) => {
    if (typeof fn !== 'function') return;
    aoAbrir = fn;
    if (!pediu) { pediu = true; ipcRenderer.on('integris:abrir-arquivo', (e, d) => { if (aoAbrir) aoAbrir(d); }); }
    ipcRenderer.invoke('integris:arquivos').then(l => { for (const d of l || []) aoAbrir(d); });
  },
  gravarFicha: (perfil, caminho, bytes, local) => chamar('gravarFicha', perfil, caminho, bytes, local)
});
