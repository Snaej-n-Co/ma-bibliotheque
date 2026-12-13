'use strict';
// Lire les feuilles de son tableur (.ods) avec SheetJS.

const XLSX = require('xlsx');
const { cle, nettoyer } = require('../logique/texte');
const { t } = require('../interface/langue');

// Les feuilles utiles, retrouvées même si elle change une majuscule ou un accent dans leur nom.
const FEUILLES = {
  livres: 'biblio idéale alpha',
  auteurs: 'auteurs alpha',
  recap: { papier: 'récap livres papier', papiernum: 'récap livres papier et numérisés', tout: 'récap idéale' },
  listes: {
    papier: 'livres papier par genre et pays',
    papiernum: 'livres papier et numérisés par genre et pays',
    tout: 'biblio idéale par genre et pays',
  },
};

function lireClasseur(fichier) {
  // SheetJS signale dans la console des formats de nombres qu'il ne connaît pas : sans importance ici.
  const avertir = console.error;
  console.error = (...args) => { if (!/number format may be incorrect/i.test(String(args[0]))) avertir(...args); };
  try {
    return XLSX.readFile(fichier, { cellDates: true, cellStyles: false, cellFormula: false });
  } finally {
    console.error = avertir;
  }
}

function feuille(classeur, nom, obligatoire = true) {
  const vrai = classeur.SheetNames.find(n => cle(n) === cle(nom));
  if (!vrai) {
    if (obligatoire) throw new Error(t('La feuille « {nom} » est introuvable dans ce fichier.', { nom }));
    return null;
  }
  return classeur.Sheets[vrai];
}

const plage = ws => XLSX.utils.decode_range(ws['!ref'] || 'A1:A1');

// Le contenu d'une cellule : { v: valeur, w: texte affiché, t: type }, ou null.
function cellule(ws, r, c) {
  return ws[XLSX.utils.encode_cell({ r, c })] || null;
}

// Le texte affiché d'une cellule, sur une ligne (un retour à la ligne devient « / »).
const texteCellule = c => (c ? nettoyer(String(c.w ?? c.v ?? '').replace(/\s*\n\s*/g, ' / ')) : '');

// Pour retrouver un même livre d'une feuille à l'autre (seules les lettres et les chiffres comptent).
const cleLivre = (auteur, titre) => cle(auteur || '-') + '\u0000' + cle(titre);

// Une liste numérotée « … par genre et pays » : n°, genre (colonne B), auteur, titre, origine (colonne E).
function lireListe(ws) {
  const lignes = [];
  for (let r = 1; r <= plage(ws).e.r; r++) {
    const num = cellule(ws, r, 0);
    if (!num || typeof num.v !== 'number') continue;
    lignes.push({
      n: num.v, genre: texteCellule(cellule(ws, r, 1)), auteur: texteCellule(cellule(ws, r, 2)) || '-',
      titre: texteCellule(cellule(ws, r, 3)), origine: texteCellule(cellule(ws, r, 4)), ligne: r + 1,
    });
  }
  return lignes;
}

module.exports = { FEUILLES, lireClasseur, feuille, plage, cellule, texteCellule, cleLivre, lireListe };
