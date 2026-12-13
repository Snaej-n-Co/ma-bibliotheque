'use strict';
// Tout ce que la liste affiche : son classement et ses livres, déjà triés, avec leur place n°.

const { classer, comparerParAuteur } = require('./classement');

function lireClassement(db) {
  const genres = db.prepare('SELECT id, nom, ordre FROM genres ORDER BY ordre').all();
  const zones = db.prepare('SELECT id, nom, ordre FROM zones ORDER BY ordre').all();
  const pays = db.prepare(`SELECT p.id, p.nom, p.ordre, p.zone_id AS zoneId FROM pays p
                           JOIN zones z ON z.id = p.zone_id ORDER BY z.ordre, p.ordre`).all();
  const ordreZone = new Map(zones.map(z => [z.id, z.ordre]));
  const rangs = {
    genre: new Map(genres.map(g => [g.id, g.ordre])),
    pays: new Map(pays.map(p => [p.id, { zone: ordreZone.get(p.zoneId), ordre: p.ordre }])),
  };
  return { genres, zones, pays, rangs };
}

function lireCatalogue(db) {
  const { genres, zones, pays, rangs } = lireClassement(db);
  const livres = db.prepare(`
    SELECT l.id, a.nom AS auteur, a.id AS auteurId, a.sexe, l.titre, l.edition, l.type, l.date_achat AS dateAchat,
           l.genre_id AS genreId, l.pays_id AS paysId, l.ordre_titre AS ordreTitre
    FROM livres l JOIN auteurs a ON a.id = l.auteur_id`).all();
  const tries = classer(livres, rangs);
  // L'ordre de la liste « par auteur » (A à Z), donné par un numéro pour que l'écran n'ait rien à trier.
  [...tries].sort(comparerParAuteur).forEach((l, i) => { l.rangAuteur = i; });
  return { genres, zones, pays, livres: tries };
}

function compterParType(db) {
  const c = { papier: 0, numerique: 0, envie: 0 };
  for (const r of db.prepare('SELECT type, COUNT(*) AS n FROM livres GROUP BY type').all()) c[r.type] = r.n;
  return c;
}

module.exports = { lireCatalogue, lireClassement, compterParType };
