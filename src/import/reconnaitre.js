'use strict';
// Reconnaître un genre ou un pays d'après la façon dont elle l'écrit dans son tableur,
// grâce aux « autres noms » gardés dans la base (venus de correspondances.txt).

const { cle } = require('../logique/texte');

function index(db, table) {
  const m = new Map();
  for (const r of db.prepare(`SELECT id, nom, autres_noms FROM ${table}`).all()) {
    // « - » donne une clé vide : c'est voulu (un livre sans pays va dans « sans nationalité »).
    for (const n of [r.nom, ...r.autres_noms.split('|')]) if (n) m.set(cle(n), r.id);
  }
  return m;
}

function creerReconnaissance(db) {
  const genres = index(db, 'genres');
  const pays = index(db, 'pays');
  const zones = index(db, 'zones');
  return {
    genre: nom => genres.get(cle(nom)) ?? null,
    zone: nom => zones.get(cle(nom)) ?? null,
    // Le pays de rangement d'après sa colonne « ORIGINE AUTEUR ».
    // Plusieurs pays (« Belgique – France ») : le premier nommé, comme dans ses listes.
    pays(origine) {
      const o = String(origine ?? '');
      if (pays.has(cle(o))) return { id: pays.get(cle(o)), plusieurs: false };
      const premier = o.split(/\s+[-–—]\s+|\s*\/\s*/)[0];
      if (premier !== o && pays.has(cle(premier))) return { id: pays.get(cle(premier)), plusieurs: true };
      return null;
    },
  };
}

module.exports = { creerReconnaissance };
