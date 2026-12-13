'use strict';
// Sa musique (étape 14, docs/cadrage/12-films-musique.md) : ses albums, rangés comme dans sa feuille « musique » :
// ses genres dans son ordre → l'artiste de A à Z → ses albums dans l'ordre de ses lignes. Pas de place n°.

const { comparerTexte } = require('./texte');

const lireMorceaux = texte => {
  try {
    const m = JSON.parse(texte || '[]');
    return Array.isArray(m) ? m.filter(x => x && typeof x.titre === 'string').map(x => ({ titre: x.titre, duree: Number.isFinite(x.duree) ? x.duree : null })) : [];
  } catch {
    return [];
  }
};

// « CD 3 » : le 3e disque d'un coffret ; sinon null
const disqueDe = support => { const m = String(support || '').match(/^\s*CD\s*(\d+)\s*$/i); return m ? Number(m[1]) : null; };

/** Tout ce qu'il faut pour afficher « Ma musique » : ses genres (dans son ordre) et ses albums, déjà rangés. */
function lire(db) {
  const genres = db.prepare('SELECT id, nom, ordre FROM genres_musique ORDER BY ordre, id').all().map(g => ({ ...g }));
  const ordreGenre = new Map(genres.map((g, i) => [g.id, i]));
  const albums = db.prepare(`SELECT id, genre_id AS genreId, artiste, titre, support, morceaux, type, ordre,
                                    annee, sorte, label, (image IS NOT NULL) AS aImage
                             FROM albums`).all()
    .map(a => ({ ...a, morceaux: lireMorceaux(a.morceaux), disque: disqueDe(a.support), aImage: !!a.aImage }))
    .sort((a, b) => (ordreGenre.get(a.genreId) ?? 1e9) - (ordreGenre.get(b.genreId) ?? 1e9)
      || comparerTexte(a.artiste, b.artiste) || (a.ordre ?? 1e9) - (b.ordre ?? 1e9) || a.id - b.id);
  return { genres, albums };
}

/** La fiche détaillée d'un album. */
function lireUn(db, id) {
  const a = db.prepare(`SELECT a.id, a.genre_id AS genreId, g.nom AS genre, a.artiste, a.titre, a.support, a.morceaux, a.type,
                               a.date_achat AS dateAchat, a.notes, a.annee, a.sorte, a.label, a.infos_source AS infosSource,
                               a.image_source AS imageSource, (a.image IS NOT NULL) AS aImage
                        FROM albums a LEFT JOIN genres_musique g ON g.id = a.genre_id WHERE a.id = ?`).get(Number(id));
  return a ? { ...a, morceaux: lireMorceaux(a.morceaux), disque: disqueDe(a.support), aImage: !!a.aImage } : null;
}

const compter = db => db.prepare('SELECT COUNT(*) AS n FROM albums').get().n;

module.exports = { lire, lireUn, compter, lireMorceaux, disqueDe };
