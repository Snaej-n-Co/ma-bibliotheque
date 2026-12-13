'use strict';
// Importer son tableur puis contrôler le résultat avec ses propres feuilles.

const { importerOds } = require('./importer-ods');
const { comparerRecaps, comparerListes } = require('./controle');
const { ecrireRapport } = require('./rapport');
const { lireCatalogue } = require('../logique/catalogue');

function importerEtControler(db, fichier, options = {}) {
  const { rapport, classeur } = importerOds(db, fichier, options);
  const catalogue = lireCatalogue(db);
  const recaps = comparerRecaps(db, classeur, catalogue);
  const listes = comparerListes(classeur, catalogue);
  const totalBase = catalogue.livres.length;
  const texte = ecrireRapport({ rapport, recaps, listes, totalBase });
  return { rapport, recaps, listes, totalBase, texte, classeur };
}

module.exports = { importerEtControler };
