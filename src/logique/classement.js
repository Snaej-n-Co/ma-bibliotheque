'use strict';
// Son classement : genre → zone → pays → auteur → titre.
// La place n° est recalculée à chaque fois : elle repart de 1 à chaque nouveau pays d'un genre,
// comme dans ses feuilles « livres … par genre et pays ».

const { cle, comparerTexte } = require('./texte');

// Les 3 listes, comme ses 3 feuilles : papier ; papier et numériques ; tout (avec la liste d'envies).
const FILTRES = {
  papier: ['papier'],
  papiernum: ['papier', 'numerique'],
  tout: ['papier', 'numerique', 'envie'],
};
const NOMS_FILTRES = Object.keys(FILTRES);

// « - » (pas d'auteur) d'abord, puis « anonyme », puis les auteurs de A à Z : c'est son ordre.
function rangSpecial(auteur) {
  const k = cle(auteur);
  if (k === '') return 0;
  if (k === 'anonyme') return 1;
  return 2;
}

// Chez un même auteur, ses titres suivent SON ordre (ordreTitre, repris de ses listes) ;
// à défaut, l'ordre alphabétique.
function comparerAuteurTitre(a, b) {
  return rangSpecial(a.auteur) - rangSpecial(b.auteur)
    || comparerTexte(a.auteur, b.auteur)
    || (a.ordreTitre != null && b.ordreTitre != null ? a.ordreTitre - b.ordreTitre : 0)
    || comparerTexte(a.titre, b.titre)
    || a.id - b.id;
}

// La liste « Par auteur (A à Z) » : chez un même auteur, les titres de A à Z.
// SON ordre des titres (ordreTitre) sert à l'étagère, genre par genre et pays par pays ; dans une liste
// par auteur, il mélangerait les genres (les 115 livres sans auteur « - » semblaient en désordre).
function comparerParAuteur(a, b) {
  return rangSpecial(a.auteur) - rangSpecial(b.auteur)
    || comparerTexte(a.auteur, b.auteur)
    || comparerTexte(a.titre, b.titre)
    || a.id - b.id;
}

// rangs : { genre: Map(id → ordre), pays: Map(id → { zone: ordre de la zone, ordre }) }
function comparateurClassement(rangs) {
  const g = id => rangs.genre.get(id) ?? Number.MAX_SAFE_INTEGER;
  const z = id => rangs.pays.get(id)?.zone ?? Number.MAX_SAFE_INTEGER;
  const p = id => rangs.pays.get(id)?.ordre ?? Number.MAX_SAFE_INTEGER;
  return (a, b) => g(a.genreId) - g(b.genreId)
    || z(a.paysId) - z(b.paysId)
    || p(a.paysId) - p(b.paysId)
    || comparerAuteurTitre(a, b);
}

// Trie les livres (une copie) et calcule, pour chacun, sa place n° dans chacune des 3 listes
// (null quand il n'est pas dans cette liste) : livre.n = { papier, papiernum, tout }.
function classer(livres, rangs) {
  const tries = [...livres].sort(comparateurClassement(rangs));
  for (const f of NOMS_FILTRES) {
    const types = FILTRES[f];
    let section = null;
    let n = 0;
    for (const l of tries) {
      if (!l.n) l.n = {};
      if (!types.includes(l.type)) { l.n[f] = null; continue; }
      const s = l.genreId + '|' + l.paysId;
      if (s !== section) { section = s; n = 0; }
      l.n[f] = ++n;
    }
  }
  return tries;
}

module.exports = { FILTRES, NOMS_FILTRES, classer, comparateurClassement, comparerAuteurTitre, comparerParAuteur, rangSpecial };
