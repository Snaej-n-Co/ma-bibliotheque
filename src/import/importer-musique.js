'use strict';
// Importer sa feuille « musique » (étape 14, docs/cadrage/12-films-musique.md) : ses albums, avec leurs morceaux.
// Ses colonnes : GENRE, NOM (l'artiste), SUPPORT, ALBUM, puis TITRE 1, TITRE 2… (ses morceaux, jusqu'à 26).
// Tout est gardé comme elle l'a écrit (ses MAJUSCULES, « CD 3 » pour un disque d'un coffret) ; « - » = sans titre.
// Ses genres gardent l'ordre de sa feuille (« HARD », « ROCK », « JAZZ », « FRANCE »…) ; chez un même artiste,
// ses albums gardent l'ordre de ses lignes.

const { feuille, plage, cellule, texteCellule } = require('./feuilles');
const { t: trad } = require('../interface/langue');

const NOM_FEUILLE = 'musique';
const SANS = /^-+$/; // « - » : rien (un album sans titre, un genre non précisé)

/**
 * Appelé par importerOds, dans la même transaction que ses livres. Renvoie le rapport de la musique.
 */
function importerMusique(db, classeur, maintenant) {
  const rapport = { feuille: false, albums: 0, morceaux: 0, sansTitre: 0, genres: [], supports: new Map(), lignesVides: 0 };
  const ws = feuille(classeur, NOM_FEUILLE, false);
  if (!ws) return rapport;
  rapport.feuille = true;
  const insGenre = db.prepare('INSERT INTO genres_musique (nom, ordre) VALUES (?, ?)');
  const insAlbum = db.prepare(`INSERT INTO albums (genre_id, artiste, titre, support, morceaux, ordre, cree_le, modifie_le)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const genres = new Map();
  const r = plage(ws);
  for (let ligne = 1; ligne <= r.e.r; ligne++) {
    const t = c => texteCellule(cellule(ws, ligne, c));
    const artiste = t(1);
    const titreBrut = t(3);
    const morceaux = [];
    for (let c = 4; c <= r.e.c; c++) {
      const m = t(c);
      if (m && !SANS.test(m)) morceaux.push({ titre: m, duree: null });
    }
    if (!artiste && !titreBrut && !morceaux.length) { rapport.lignesVides++; continue; }
    const genre = SANS.test(t(0)) ? '' : t(0);
    if (!genres.has(genre)) {
      genres.set(genre, Number(insGenre.run(genre, (genres.size + 1) * 10).lastInsertRowid));
      rapport.genres.push(genre);
    }
    const titre = SANS.test(titreBrut) ? '' : titreBrut;
    const support = t(2);
    insAlbum.run(genres.get(genre), SANS.test(artiste) ? '' : artiste, titre, support, JSON.stringify(morceaux), ligne, maintenant, maintenant);
    rapport.albums++;
    rapport.morceaux += morceaux.length;
    if (!titre) rapport.sansTitre++;
    const s = support || trad('(vide)');
    rapport.supports.set(s, (rapport.supports.get(s) || 0) + 1);
  }
  return rapport;
}

module.exports = { importerMusique, NOM_FEUILLE };
