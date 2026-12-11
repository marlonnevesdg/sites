/* Ponte segura entre a interface e o computador (Mac ou Windows): só estas ações existem. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('Nativo', {
  snapshot: () => ipcRenderer.invoke('snapshot'),
  escolherPasta: () => ipcRenderer.invoke('escolherPasta'),
  adicionarLocal: (v) => ipcRenderer.invoke('adicionarLocal', v),
  criarPastaPerfil: (vinculoId, perfilId) => ipcRenderer.invoke('criarPastaPerfil', vinculoId, perfilId),
  criarEstrutura: (vinculoId, perfilId) => ipcRenderer.invoke('criarEstrutura', vinculoId, perfilId),
  salvar: (dados) => ipcRenderer.invoke('salvar', dados),
  revelar: (abs) => ipcRenderer.invoke('revelar', abs),
  abrirCom: (abs, app) => ipcRenderer.invoke('abrirCom', abs, app),
  moverParaLixeira: (abs) => ipcRenderer.invoke('moverParaLixeira', abs),
  excluir: (abs) => ipcRenderer.invoke('excluir', abs),
  copiar: (origem, destinoPasta) => ipcRenderer.invoke('copiar', origem, destinoPasta),
  versao: () => ipcRenderer.invoke('versao'),
  windows: process.platform === 'win32',
  corBarra: (cor) => ipcRenderer.invoke('corBarra', cor),
  conta: () => ipcRenderer.invoke('conta'),
  entrar: (email, senha) => ipcRenderer.invoke('entrar', email, senha),
  sairConta: () => ipcRenderer.invoke('sairConta'),
  abrirIntegris: (caminho) => ipcRenderer.invoke('abrirIntegris', caminho),
  sincronizarConta: () => ipcRenderer.invoke('sincronizarConta'),
  aoConta: (fn) => ipcRenderer.on('integris:conta', (e, c) => fn(c)),
  aoMudar: (fn) => ipcRenderer.on('integris:mudou', (e, nome) => fn(nome)),
  aoIr: (fn) => ipcRenderer.on('integris:ir', (e, tela) => fn(tela))
});
