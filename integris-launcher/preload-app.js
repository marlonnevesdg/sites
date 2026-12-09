/* IntegrisNativo: o que um app do Integris aberto no Launcher pode fazer no computador.
   Sempre pelo perfil e por um caminho dentro da pasta do perfil ("Documentos/contrato.pdf"); nunca um caminho do computador.
   Erros viram exceção com a mensagem em português. Nada é apagado: paraLixeira() leva para a « Lixeira do perfil. */
const { contextBridge, ipcRenderer } = require('electron');

async function chamar(acao, ...args) {
  const r = await ipcRenderer.invoke('integris:nativo', acao, args);
  if (r && r.erro) throw new Error(r.erro);
  return r ? r.valor : undefined;
}
const url = (perfil, caminho) => 'integris://apps/_integris/arquivo?perfil=' + encodeURIComponent(String(perfil || '')) + '&c=' + encodeURIComponent(String(caminho || ''));

contextBridge.exposeInMainWorld('IntegrisNativo', {
  launcher: true,
  plataforma: process.platform === 'win32' ? 'windows' : (process.platform === 'darwin' ? 'mac' : process.platform),
  versao: () => chamar('versao'),
  perfis: () => chamar('perfis'),                                   // [{ id, nome, cor, temPasta }]
  listar: (perfil, pasta) => chamar('listar', perfil, pasta || ''), // [{ nome, pasta, tamanho, mudado }]
  info: (perfil, caminho) => chamar('info', perfil, caminho),
  lerTexto: (perfil, caminho) => chamar('ler', perfil, caminho, 'texto'),
  lerBytes: (perfil, caminho) => chamar('ler', perfil, caminho, 'bytes'),
  url,                                                              // para <img>, <video>, <iframe> de PDF
  gravar: (perfil, caminho, conteudo, opcoes) => chamar('gravar', perfil, caminho, conteudo, opcoes || {}), // texto, ArrayBuffer ou Uint8Array
  criarPasta: (perfil, caminho) => chamar('criarPasta', perfil, caminho),
  paraLixeira: (perfil, caminho) => chamar('paraLixeira', perfil, caminho),
  abrir: (perfil, caminho) => chamar('abrir', perfil, caminho),     // com o app padrão do computador
  revelar: (perfil, caminho) => chamar('revelar', perfil, caminho)  // mostra no Finder / Explorador
});
