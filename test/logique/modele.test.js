'use strict';
// Le modèle de tableur (src/import/modele.js) et le classement d'exemple (src/logique/zones.js).

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const XLSX = require('xlsx');
const M = require('../../src/import/modele');
const Z = require('../../src/logique/zones');
const langue = require('../../src/interface/langue');
const { dossierTemporaire } = require('../aide');

const ecrire = (feuilles, nom = 'rempli.xlsx') => {
  const wb = XLSX.utils.book_new();
  for (const [n, lignes] of Object.entries(feuilles)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(lignes), n);
  const f = path.join(dossierTemporaire('modele'), nom);
  XLSX.writeFile(wb, f);
  return f;
};

test('le modèle vide se relit : sa ligne d\'exemple donne un livre, un album et un film', () => {
  const f = path.join(dossierTemporaire('modele-vide'), 'modele.xlsx');
  XLSX.writeFile(M.fabriquer(), f);
  const { donnees, rapport } = M.lire(f, { locales: ['fr'] });
  assert.deepEqual([rapport.livres, rapport.albums, rapport.films], [1, 1, 1]);
  assert.deepEqual(rapport.refusees, []);
  assert.deepEqual(donnees.zones, [{ nom: 'Europe', pays: ['France'] }]);
});

test('chaque ligne refusée est donnée avec sa raison ; le classement suit l\'ordre du fichier', () => {
  const f = ecrire({ Livres: [
    ['Titre', 'Auteur (NOM Prénom)', 'Genre', 'Pays', 'Zone', 'Sorte (papier, numérique, à acheter)', 'Date d\'achat', 'Prix'],
    ['Germinal', 'ZOLA Émile', 'Romans', 'France', '', 'papier', '14/03/2019', '6,60 €'],
    ['', 'DICKENS Charles', 'Romans', 'Royaume-Uni', '', 'papier'],
    ['Le Chien des Baskerville', 'DOYLE Arthur Conan', 'Policiers', 'Royaume-Uni', '', 'occasion'],
    ['Emma', 'AUSTEN Jane', 'Romans', 'Royaume-Uni', '', 'à acheter', 'bientôt'],
    ['Faust', 'GOETHE Johann Wolfgang von', 'Théâtre', 'Allemagne', '', 'numérique'],
    ['Le Roman de Renart', '-', 'Romans', 'Atlantide', '', 'papier'],
  ] });
  const { donnees, rapport } = M.lire(f, { locales: ['fr'] });
  assert.deepEqual(rapport.refusees.map(r => [r.ligne, r.raison]), [
    [3, 'pas de titre'],
    [4, '« occasion » n\'est pas une sorte connue (papier, numérique ou à acheter)'],
    [5, '« bientôt » n\'est pas une date (par exemple 14/03/2019)'],
  ]);
  assert.equal(rapport.livres, 3);
  assert.deepEqual(donnees.genres, ['Romans', 'Théâtre']);
  assert.deepEqual(donnees.zones, [{ nom: 'Europe', pays: ['France', 'Allemagne'] }, { nom: 'Autres pays', pays: ['Atlantide'] }]);
  assert.deepEqual(donnees.livres[0], { auteur: 'ZOLA Émile', titre: 'Germinal', genre: 'Romans', pays: 'France', type: 'papier',
    dateAchat: '2019-03-14', prix: 6.6, edition: '', resume: '', notes: '' });
});

test('un modèle rempli en anglais s\'importe dans le logiciel en français', () => {
  const en = { Livres: 'Books', Titre: 'Title', 'Auteur (NOM Prénom)': 'Author (SURNAME First name)', Genre: 'Genre', Pays: 'Country',
    'Sorte (papier, numérique, à acheter)': 'Type (paper, e-book, to buy)', papier: 'paper', 'à acheter': 'to buy' };
  const f = ecrire({ Books: [
    ['Title', 'Author (SURNAME First name)', 'Genre', 'Country', 'Type (paper, e-book, to buy)'],
    ['Moby Dick', 'MELVILLE Herman', 'Novels', 'United States', 'paper'],
    ['Persuasion', 'AUSTEN Jane', 'Novels', 'United Kingdom', 'to buy'],
  ] });
  const { donnees, rapport } = M.lire(f, { dictionnaires: [en], locales: ['en'] });
  assert.deepEqual(rapport.refusees, []);
  assert.deepEqual(donnees.livres.map(l => l.type), ['papier', 'envie']);
  assert.deepEqual(donnees.zones, [{ nom: 'Amériques', pays: ['United States'] }, { nom: 'Europe', pays: ['United Kingdom'] }]);
});

test('le classement d\'exemple est dans la langue choisie, le pays de la personne en premier', () => {
  const fr = Z.classementExemple('fr-FR', 'BE');
  assert.equal(fr.zones[0].nom, 'Europe');
  assert.equal(fr.zones[0].pays[0], 'Belgique');
  assert.ok(fr.genres.includes('Romans'));
  const ca = Z.classementExemple('fr-CA', 'CA');
  assert.equal(ca.zones[0].nom, 'Amériques');
  assert.equal(ca.zones[0].pays[0], 'Canada');
  langue.definir('de', { Romans: 'Romane', Europe: 'Europa' });
  try {
    const de = Z.classementExemple('de', 'DE');
    assert.equal(de.genres[0], 'Romane');
    assert.deepEqual(de.zones[0].pays.slice(0, 2), ['Deutschland', 'Frankreich']);
  } finally {
    langue.definir('fr');
  }
});

test('le texte pour une IA décrit les colonnes et demande de ne rien inventer', () => {
  const texte = M.texteIA();
  assert.match(texte, /Titre\* \| Auteur \(NOM Prénom\)\*/);
  assert.match(texte, /N'invente rien/);
  assert.match(texte, /À vérifier/);
});
