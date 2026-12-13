'use strict';
// Outils communs aux tests : une base de test dans un dossier temporaire, jamais sa vraie base.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Le tableur d'origine (jamais publié) : seulement chez nous ; les tests qui l'utilisent sont dans prive/test.
const ODS = require('../outils/prive').tableurPrive();
const ODS_PRESENT = Boolean(ODS);

function dossierTemporaire(nom) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `ma-biblio-test-${nom}-`));
}

// Une base remplie avec la copie de son tableur (quelques secondes).
function baseImportee(nom) {
  const { ouvrirBase } = require('../src/logique/base');
  const { importerEtControler } = require('../src/import');
  const chemin = path.join(dossierTemporaire(nom), 'bibliotheque.sqlite');
  const db = ouvrirBase(chemin);
  const resultat = importerEtControler(db, ODS);
  return { db, chemin, resultat };
}

// Une base remplie avec la bibliothèque d'exemple (des œuvres anciennes, des achats inventés) : elle est toujours là.
function baseExemple(nom) {
  const { ouvrirBase } = require('../src/logique/base');
  const { remplirExemple } = require('./exemple');
  const chemin = path.join(dossierTemporaire(nom), 'bibliotheque.sqlite');
  const db = ouvrirBase(chemin);
  const rapport = remplirExemple(db);
  return { db, chemin, rapport };
}

module.exports = { ODS, ODS_PRESENT, dossierTemporaire, baseImportee, baseExemple };
