'use strict';
// Le processus d'import : il lit son tableur et l'importe dans une base de travail, à part, pour que la fenêtre
// du logiciel ne se fige pas pendant ce temps (cela peut prendre une demi-minute sur un vieil ordinateur).
// Lancé par main.js (utilityProcess d'Electron) ; il reçoit { fichier, travail } et renvoie le résumé de l'import.

const { importerDansTravail } = require('../logique/reprise');

process.parentPort.once('message', ({ data }) => {
  try {
    // La langue du logiciel : les messages et le rapport de l'import sont écrits dans cette langue
    if (data.langue) { const L = require('../interface/langue'); L.definir(data.langue.code, data.langue.dico, data.langue.secours); L.definirMonnaie(data.langue.monnaie); }
    const resume = importerDansTravail(data.fichier, data.travail);
    process.parentPort.postMessage({ ok: true, resume });
  } catch (e) {
    process.parentPort.postMessage({ ok: false, message: e && e.message ? e.message : String(e) });
  }
});
