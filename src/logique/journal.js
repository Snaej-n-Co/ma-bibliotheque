'use strict';
// Le journal des erreurs, pour toi : un petit fichier texte à côté de la base (« journal.txt »).
// Rien n'est envoyé : il entre seulement dans le rapport de dépannage, qu'elle choisit de t'envoyer elle-même.

const fs = require('node:fs');
const path = require('node:path');

const TAILLE_MAX = 200 * 1024; // au-delà, on garde seulement la fin
const fichierJournal = chemin => path.join(path.dirname(chemin), 'journal.txt');

function noter(chemin, texte) {
  if (!chemin || chemin === ':memory:') return;
  try {
    const f = fichierJournal(chemin);
    const ligne = `${new Date().toISOString()}  ${String(texte).replace(/\s+/g, ' ').slice(0, 2000)}\n`;
    if (fs.existsSync(f) && fs.statSync(f).size > TAILLE_MAX) {
      fs.writeFileSync(f, fs.readFileSync(f, 'utf8').slice(-TAILLE_MAX / 2), 'utf8');
    }
    fs.appendFileSync(f, ligne, 'utf8');
  } catch {
    /* le journal ne doit jamais gêner le logiciel */
  }
}

function lire(chemin, combien = 100) {
  try {
    return fs.readFileSync(fichierJournal(chemin), 'utf8').split('\n').filter(Boolean).slice(-combien);
  } catch {
    return [];
  }
}

module.exports = { noter, lire, fichierJournal };
