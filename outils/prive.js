'use strict';
// Le tableur d'origine (celui de la personne pour qui le logiciel a été fait) : il n'est jamais publié.
// Son emplacement est noté dans prive/config.json : { "tableur": "chemin/vers/son/fichier.ods" } (relatif au projet).
// Sans ce fichier (chez tout le monde sauf chez nous), il n'y en a pas : les tests et l'aperçu prennent
// la bibliothèque d'exemple.

const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, '..');

function tableurPrive() {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(RACINE, 'prive', 'config.json'), 'utf8'));
    const fichier = path.resolve(RACINE, config.tableur);
    return fs.existsSync(fichier) ? fichier : null;
  } catch {
    return null;
  }
}

module.exports = { tableurPrive, RACINE };
