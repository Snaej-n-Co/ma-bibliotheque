'use strict';
// Petits outils sur les textes : comparer des noms sans tenir compte des accents, des majuscules
// ni de la ponctuation, et trier dans l'ordre alphabétique français.

const sansAccents = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');

// Une clé pour reconnaître un nom : « Grande-Bretagne », « grande bretagne » et « GRANDE BRETAGNE »
// donnent tous « grandebretagne ».
const cle = s => sansAccents(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]/g, '');

// Pour la recherche : sans accents, en minuscules, avec des espaces simples.
const pourRecherche = s => sansAccents(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .replace(/[’'`´]/g, ' ').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

// L'ordre alphabétique de LibreOffice : celui de ses listes (accents et majuscules ignorés,
// « Tome 10 » avant « Tome 2 », comme dans son tableur).
const collateur = new Intl.Collator('fr', { sensitivity: 'base', numeric: false });
const comparerTexte = (a, b) => collateur.compare(a ?? '', b ?? '');

// Espaces en trop retirés (« ALEXIS & LAUZIER Gérard   » → « ALEXIS & LAUZIER Gérard »).
const nettoyer = s => String(s ?? '').replace(/\s+/g, ' ').trim();

module.exports = { cle, pourRecherche, comparerTexte, nettoyer, sansAccents };
