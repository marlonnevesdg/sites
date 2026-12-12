/* Ponte da janela do Launcher: login (os mesmos canais do Drive), catálogo e apps. Só estas ações existem. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('Launcher', {
  estado: () => ipcRenderer.invoke('launcher:estado'),
  catalogo: () => ipcRenderer.invoke('launcher:catalogo'),
  instalar: (id) => ipcRenderer.invoke('launcher:instalar', id),
  instalarTodos: () => ipcRenderer.invoke('launcher:instalarTodos'),
  desinstalar: (id) => ipcRenderer.invoke('launcher:desinstalar', id),
  atualizar: () => ipcRenderer.invoke('launcher:atualizar'),
  abrir: (id) => ipcRenderer.invoke('launcher:abrir', id),
  tornarPadrao: (id) => ipcRenderer.invoke('launcher:tornarPadrao', id),
  abrirDrive: (tela) => ipcRenderer.invoke('launcher:abrirDrive', tela),
  baixarNovaVersao: () => ipcRenderer.invoke('launcher:baixarNovaVersao'),
  // conta do Integris (canais do núcleo do Drive)
  entrar: (email, senha) => ipcRenderer.invoke('entrar', email, senha),
  sair: () => ipcRenderer.invoke('sairConta'),
  abrirIntegris: (caminho) => ipcRenderer.invoke('abrirIntegris', caminho),
  aoConta: (fn) => ipcRenderer.on('launcher:conta', (e, c) => fn(c)),
  aoProgresso: (fn) => ipcRenderer.on('launcher:progresso', (e, p) => fn(p)),
  aoSituacao: (fn) => ipcRenderer.on('launcher:situacao', (e, s) => fn(s)),
  windows: process.platform === 'win32'
});
