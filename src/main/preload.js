'use strict';
// Le seul passage entre l'écran et le reste du logiciel : l'écran peut seulement « appeler »
// une des fonctions de src/logique/api.js. Il n'a aucun accès direct aux fichiers ni au système.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('biblio', {
  appeler: (nom, ...args) => ipcRenderer.invoke('biblio', nom, args),
});
