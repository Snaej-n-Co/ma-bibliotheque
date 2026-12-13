'use strict';
// Remplir une bibliothèque vide à partir de données déjà rangées (pas d'un tableur) :
// la bibliothèque d'exemple (tests, aperçu) et, plus tard, le modèle de tableur (étape P4).
//
// Les données :
//   genres         : ['Romans', 'Policiers', …]                         dans l'ordre du classement
//   zones          : [{ nom: 'Europe', pays: ['France', …] }, …]        dans l'ordre du classement
//   auteurs        : [{ nom: 'HUGO Victor', pays, sexe, naissance, lieuNaissance, deces, lieuDeces }]  (facultatif)
//   livres         : [{ auteur, titre, genre, pays, type, dateAchat, prix, edition, resume, notes }]
//                    type : 'papier', 'numerique' ou 'envie' ; prix en euros ; dateAchat : AAAA-MM-JJ
//   genresMusique  : ['Classique', …]                                    (facultatif : l'ordre d'apparition sinon)
//   albums         : [{ genre, artiste, titre, support, morceaux: ['…'], type, dateAchat, prix, annee }]
//   films          : [{ sorte, groupe, realisateurs: [{ prenom, nom }], titre, titreOriginal, annee,
//                       origineRealisateur, origineFilm, acteurs: [{ nom, role }], type, dateAchat }]

const { cle } = require('../logique/texte');
const { t, tn } = require('../interface/langue');

const centimes = prix => (prix === undefined || prix === null || prix === '' ? null : Math.round(Number(prix) * 100));

function remplirBase(db, d, { nomFichier = 'exemple', maintenant = new Date().toISOString(), resume = null } = {}) {
  if (db.prepare('SELECT COUNT(*) AS n FROM livres').get().n > 0
    || db.prepare('SELECT COUNT(*) AS n FROM genres').get().n > 0) {
    throw new Error(t('La bibliothèque n\'est pas vide : elle se remplit seulement quand elle est vide.'));
  }
  const rapport = { livres: 0, parType: { papier: 0, numerique: 0, envie: 0 }, auteurs: 0, albums: 0, films: 0 };
  const ins = {
    genre: db.prepare('INSERT INTO genres (nom, ordre) VALUES (?, ?)'),
    zone: db.prepare('INSERT INTO zones (nom, ordre) VALUES (?, ?)'),
    pays: db.prepare('INSERT INTO pays (nom, zone_id, ordre) VALUES (?, ?, ?)'),
    auteur: db.prepare(`INSERT INTO auteurs (nom, pays_id, sexe, naissance, lieu_naissance, deces, lieu_deces)
                        VALUES (?, ?, ?, ?, ?, ?, ?)`),
    livre: db.prepare(`INSERT INTO livres (auteur_id, titre, edition, genre_id, pays_id, origine, type, date_achat, prix_centimes,
                         resume, notes, cree_le, modifie_le)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    genreMusique: db.prepare('INSERT INTO genres_musique (nom, ordre) VALUES (?, ?)'),
    album: db.prepare(`INSERT INTO albums (genre_id, artiste, titre, support, morceaux, type, date_achat, prix_centimes, annee, ordre,
                         cree_le, modifie_le)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    film: db.prepare(`INSERT INTO films (sorte, groupe, realisateurs, titre, titre_original, annee, origine_realisateur, origine_film,
                        acteurs, type, date_achat, ordre, cree_le, modifie_le)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    historique: db.prepare('INSERT INTO historique (quand, action, resume) VALUES (?, ?, ?)'),
  };
  const ids = { genres: new Map(), pays: new Map(), auteurs: new Map(), genresMusique: new Map() };
  const trouver = (carte, nom, quoi) => {
    const id = carte.get(cle(nom));
    if (!id) throw new Error(quoi === 'Genre' ? t('Genre inconnu : « {nom} ».', { nom }) : t('Pays inconnu : « {nom} ».', { nom }));
    return id;
  };

  db.exec('BEGIN');
  try {
    (d.genres || []).forEach((nom, i) => ids.genres.set(cle(nom), Number(ins.genre.run(nom, (i + 1) * 10).lastInsertRowid)));
    (d.zones || []).forEach((z, i) => {
      const zoneId = Number(ins.zone.run(z.nom, (i + 1) * 10).lastInsertRowid);
      z.pays.forEach((p, j) => ids.pays.set(cle(p), Number(ins.pays.run(p, zoneId, (j + 1) * 10).lastInsertRowid)));
    });

    const fiches = new Map((d.auteurs || []).map(a => [cle(a.nom), a]));
    const auteurPour = (nom, paysLivre) => {
      const k = cle(nom);
      if (ids.auteurs.has(k)) return ids.auteurs.get(k);
      const a = fiches.get(k) || {};
      const paysId = trouver(ids.pays, a.pays || paysLivre, 'Pays');
      const id = Number(ins.auteur.run(a.nom || nom, paysId, a.sexe || '', a.naissance || '', a.lieuNaissance || '',
        a.deces || '', a.lieuDeces || '').lastInsertRowid);
      ids.auteurs.set(k, id);
      rapport.auteurs++;
      return id;
    };

    for (const l of d.livres || []) {
      const type = l.type || 'papier';
      ins.livre.run(auteurPour(l.auteur, l.pays), l.titre, l.edition || '', trouver(ids.genres, l.genre, 'Genre'),
        trouver(ids.pays, l.pays, 'Pays'), l.pays, type, l.dateAchat || null, centimes(l.prix), l.resume || '', l.notes || '',
        maintenant, maintenant);
      rapport.livres++;
      rapport.parType[type]++;
    }

    (d.genresMusique || []).forEach((nom, i) => ids.genresMusique.set(cle(nom), Number(ins.genreMusique.run(nom, (i + 1) * 10).lastInsertRowid)));
    (d.albums || []).forEach((a, i) => {
      const k = cle(a.genre || '');
      if (!ids.genresMusique.has(k)) ids.genresMusique.set(k, Number(ins.genreMusique.run(a.genre || '', (ids.genresMusique.size + 1) * 10).lastInsertRowid));
      ins.album.run(ids.genresMusique.get(k), a.artiste || '', a.titre || '', a.support || '',
        JSON.stringify((a.morceaux || []).map(titre => ({ titre, duree: null }))), a.type || 'possede', a.dateAchat || null,
        centimes(a.prix), a.annee || null, i + 1, maintenant, maintenant);
      rapport.albums++;
    });

    (d.films || []).forEach((f, i) => {
      ins.film.run(f.sorte || 'film', f.groupe || '', JSON.stringify(f.realisateurs || []), f.titre, f.titreOriginal || '',
        f.annee || null, f.origineRealisateur || '', f.origineFilm || '', JSON.stringify(f.acteurs || []), f.type || 'possede',
        f.dateAchat || null, i + 1, maintenant, maintenant);
      rapport.films++;
    });

    const contenu = [tn(rapport.livres, '{n} livre', '{n} livres')];
    if (rapport.albums) contenu.push(tn(rapport.albums, '{n} album', '{n} albums'));
    if (rapport.films) contenu.push(tn(rapport.films, '{n} film', '{n} films'));
    ins.historique.run(maintenant, 'import', resume || t('Import de « {fichier} » : {contenu}.', { fichier: nomFichier, contenu: contenu.join(', ') }));
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return rapport;
}

module.exports = { remplirBase };
