'use strict';
// Ajouter, modifier, supprimer un album ou un film, « Je l'ai acheté », et tout défaire (étape 16,
// docs/cadrage/12-films-musique.md). Comme pour ses livres : tout est écrit tout de suite (une seule transaction),
// avec une ligne d'historique (action « media ») qui garde la ligne d'avant et celle d'après ; « Défaire » remet
// celle d'avant (livres.js appelle annuler()). Sa jaquette fait partie de la ligne : elle revient aussi.

const { ErreurSaisie, enTransaction, noter, texte, texteLong, aujourdhui, dateValide } = require('./livres');
const { cle, nettoyer } = require('./texte');
const { enPrenom } = require('./films');
const { t: trad } = require('../interface/langue'); // trad : ce fichier a déjà des « t » (les tables)

const TABLES = { album: 'albums', film: 'films' };
const COLONNES = {
  albums: ['id', 'genre_id', 'artiste', 'titre', 'support', 'morceaux', 'type', 'date_achat', 'prix_centimes', 'notes', 'ordre',
    'annee', 'sorte', 'label', 'musicbrainz', 'infos_source', 'image_source', 'cree_le', 'modifie_le'],
  films: ['id', 'sorte', 'groupe', 'realisateurs', 'titre', 'titre_original', 'annee', 'origine_realisateur', 'origine_film', 'acteurs',
    'support', 'type', 'date_achat', 'notes', 'ordre', 'duree', 'genres', 'scenaristes', 'compositeurs', 'recompenses', 'resume',
    'resume_source', 'adapte_de', 'wikidata', 'infos_source', 'image_source', 'cree_le', 'modifie_le'],
};
const MAX_MORCEAUX = 200;
const MAX_ACTEURS = 40;
const maintenant = () => new Date().toISOString();

function table(sorte) {
  if (!Object.hasOwn(TABLES, sorte)) throw new ErreurSaisie(trad('Ce n\'est ni un album ni un film.'));
  return TABLES[sorte];
}
function idValide(id, sorte) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new ErreurSaisie(sorte === 'album' ? trad('Cet album est introuvable.') : trad('Ce film est introuvable.'));
  return n;
}

// Une ligne entière (pour l'historique), sa jaquette comprise (en base64, pour tenir dans le JSON)
function lireLigne(db, t, id) {
  const l = db.prepare(`SELECT ${COLONNES[t].join(', ')}, image FROM ${t} WHERE id = ?`).get(id);
  if (!l) return null;
  const { image, ...reste } = l;
  return { ...reste, imageB64: image ? Buffer.from(image).toString('base64') : null };
}
function ecrireLigne(db, t, l, nouvelle = false) {
  const cols = COLONNES[t].filter(c => Object.hasOwn(l, c));
  const valeurs = cols.map(c => l[c]);
  const image = l.imageB64 ? Buffer.from(l.imageB64, 'base64') : null;
  if (nouvelle) {
    db.prepare(`INSERT INTO ${t} (${cols.join(', ')}, image) VALUES (${cols.map(() => '?').join(', ')}, ?)`).run(...valeurs, image);
  } else {
    db.prepare(`UPDATE ${t} SET ${cols.filter(c => c !== 'id').map(c => `${c} = ?`).join(', ')}, image = ? WHERE id = ?`)
      .run(...valeurs.filter((v, i) => cols[i] !== 'id'), image, l.id);
  }
}

const date = v => {
  const t = texte(v, 10, trad('La date d\'achat'), 'dateAchat');
  if (!t) return null;
  // (comme pour ses livres : une vraie date, entre 1800 et 2200 ; le 01/01/2999 passait)
  if (!dateValide(t)) throw new ErreurSaisie(trad('La date d\'achat n\'est pas une vraie date.'), 'dateAchat');
  return t;
};
const typeDe = v => {
  if (v == null || v === '') return 'possede';
  if (!['possede', 'envie'].includes(v)) throw new ErreurSaisie(trad('Dites si vous l\'avez, ou si vous souhaitez l\'acheter.'));
  return v;
};
// Une liste : un tableau, ou un texte avec un élément par ligne
const lignes = v => (Array.isArray(v) ? v : String(v ?? '').split(/\r?\n/)).map(x => (typeof x === 'string' ? x : x && x.titre))
  .filter(x => typeof x === 'string').map(x => nettoyer(x)).filter(Boolean);

// ---------------------------------------------------------------- un album
function verifierAlbum(d) {
  if (!d || typeof d !== 'object') throw new ErreurSaisie(trad('Rien à ranger.'));
  const v = {
    artiste: texte(d.artiste, 200, trad('L\'artiste'), 'artiste'),
    titre: texte(d.titre, 300, trad('Le titre de l\'album'), 'titre'),
    support: texte(d.support, 40, trad('Le support'), 'support'),
    genreId: d.genreId == null || d.genreId === '' || d.genreId === 'nouveau' ? null : Number(d.genreId),
    nouveauGenre: texte(d.nouveauGenre, 60, trad('Le genre'), 'nouveauGenre').toUpperCase(),
    genreDemande: d.genreId === 'nouveau',
    morceaux: lignes(d.morceaux),
    type: typeDe(d.type),
    dateAchat: date(d.dateAchat),
    notes: texteLong(d.notes, 5000, trad('Vos notes'), 'notes'),
  };
  if (!v.artiste && !v.titre) throw new ErreurSaisie(trad('Il manque l\'artiste ou le titre de l\'album.'), 'artiste');
  if (v.genreDemande && !v.nouveauGenre) throw new ErreurSaisie(trad('Écrivez le nom du nouveau genre.'), 'nouveauGenre');
  if (d.genreId === '' && !v.nouveauGenre) throw new ErreurSaisie(trad('Choisissez le genre de l\'album.'), 'genreId');
  if (v.morceaux.length > MAX_MORCEAUX) throw new ErreurSaisie(trad('Il y a trop de morceaux ({max} au plus).', { max: MAX_MORCEAUX }), 'morceaux');
  if (v.morceaux.some(m => m.length > 300)) throw new ErreurSaisie(trad('Un titre de morceau est trop long (300 caractères au plus).'), 'morceaux');
  if (v.genreId != null && !Number.isInteger(v.genreId)) throw new ErreurSaisie(trad('Ce genre est introuvable.'), 'genreId');
  return v;
}

// Le genre : un des siens, ou un nouveau (ajouté à la fin de ses genres ; retiré si on défait)
function genrePour(db, v) {
  if (v.nouveauGenre) {
    const deja = db.prepare('SELECT id, nom FROM genres_musique').all().find(g => cle(g.nom) === cle(v.nouveauGenre));
    if (deja) return { id: deja.id, cree: null };
    const ordre = (db.prepare('SELECT MAX(ordre) AS m FROM genres_musique').get().m || 0) + 10;
    const id = Number(db.prepare('INSERT INTO genres_musique (nom, ordre) VALUES (?, ?)').run(v.nouveauGenre, ordre).lastInsertRowid);
    return { id, cree: id };
  }
  if (v.genreId == null) return { id: null, cree: null };
  if (!db.prepare('SELECT 1 FROM genres_musique WHERE id = ?').get(v.genreId)) throw new ErreurSaisie(trad('Ce genre est introuvable.'), 'genreId');
  return { id: v.genreId, cree: null };
}

// Un artiste déjà dans sa musique garde son écriture à elle (« jacques brel » → « JACQUES BREL »)
function artisteConnu(db, nom) {
  if (!nom) return nom;
  const deja = db.prepare('SELECT DISTINCT artiste FROM albums').all().find(a => cle(a.artiste) === cle(nom));
  return deja ? deja.artiste : nom;
}

// Un réalisateur déjà dans ses films garde son écriture (« Jean Pierre JEUNET », « Jean-Pierre JEUNET »)
function realisateursConnus(db, liste) {
  if (!liste.length) return liste;
  const connus = new Map();
  for (const f of db.prepare('SELECT realisateurs FROM films').all()) {
    try { for (const r of JSON.parse(f.realisateurs || '[]')) if (r && r.nom) connus.set(cle(`${r.prenom || ''} ${r.nom}`), { prenom: r.prenom || '', nom: r.nom }); } catch { /* illisible : ignoré */ }
  }
  return liste.map(r => connus.get(cle(`${r.prenom} ${r.nom}`)) || r);
}

// Garder la durée d'un morceau qu'elle n'a pas changé (Internet l'a peut-être trouvée)
function morceauxAvecDurees(nouveaux, anciens) {
  const duree = new Map();
  for (const m of anciens) if (m && m.duree != null && !duree.has(cle(m.titre))) duree.set(cle(m.titre), m.duree);
  return nouveaux.map(titre => ({ titre, duree: duree.get(cle(titre)) ?? null }));
}

// ---------------------------------------------------------------- un film
function verifierFilm(d) {
  if (!d || typeof d !== 'object') throw new ErreurSaisie(trad('Rien à ranger.'));
  const sorte = d.sorte === 'animation' ? 'animation' : 'film';
  const realisateurs = (Array.isArray(d.realisateurs) ? d.realisateurs : []).slice(0, 5)
    .map(r => ({ prenom: enPrenom(texte(r && r.prenom, 100, trad('Le prénom du réalisateur'), 'realisateurs')), nom: texte(r && r.nom, 100, trad('Le nom du réalisateur'), 'realisateurs').toUpperCase() }))
    .filter(r => r.prenom || r.nom);
  // Les acteurs : un tableau { nom, role }, ou un texte « Nom (rôle) », un par ligne
  const acteurs = (Array.isArray(d.acteurs) ? d.acteurs : lignes(d.acteurs).map(x => {
    const m = x.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    return m ? { nom: m[1], role: m[2] } : { nom: x, role: '' };
  })).map(a => ({ nom: texte(a && a.nom, 200, trad('Le nom d\'un acteur'), 'acteurs'), role: texte(a && a.role, 200, trad('Le rôle d\'un acteur'), 'acteurs') }))
    .filter(a => a.nom);
  if (acteurs.length > MAX_ACTEURS) throw new ErreurSaisie(trad('Il y a trop d\'acteurs ({max} au plus).', { max: MAX_ACTEURS }), 'acteurs');
  const anneeTexte = texte(d.annee, 4, trad('L\'année'), 'annee');
  const annee = anneeTexte ? Number(anneeTexte) : null;
  if (anneeTexte && (!/^\d{4}$/.test(anneeTexte) || annee < 1880 || annee > 2100)) throw new ErreurSaisie(trad('L\'année n\'est pas bonne : 4 chiffres, par exemple 1985.'), 'annee');
  const v = {
    sorte,
    groupe: sorte === 'animation' ? texte(d.groupe, 100, trad('Le groupe'), 'groupe') : '',
    realisateurs,
    titre: texte(d.titre, 300, trad('Le titre'), 'titre'),
    titreOriginal: texte(d.titreOriginal, 300, trad('Le titre original'), 'titreOriginal'),
    annee,
    origineRealisateur: texte(d.origineRealisateur, 80, trad('L\'origine du réalisateur'), 'origineRealisateur'),
    origineFilm: texte(d.origineFilm, 80, trad('L\'origine du film'), 'origineFilm'),
    acteurs,
    support: texte(d.support, 40, trad('Le support'), 'support'),
    type: typeDe(d.type),
    dateAchat: date(d.dateAchat),
    notes: texteLong(d.notes, 5000, trad('Vos notes'), 'notes'),
  };
  if (!v.titre) throw new ErreurSaisie(trad('Il manque le titre du film.'), 'titre');
  return v;
}

// ---------------------------------------------------------------- les doublons
function doublon(db, sorte, v, idExclu = null) {
  if (sorte === 'album') {
    if (!v.titre) return null;
    const meme = db.prepare('SELECT id, artiste, titre, support, type FROM albums WHERE id IS NOT ?').all(idExclu)
      .find(a => cle(a.titre) === cle(v.titre) && cle(a.artiste) === cle(v.artiste));
    return meme ? { id: meme.id, titre: meme.titre, artiste: meme.artiste, support: meme.support, envie: meme.type === 'envie' } : null;
  }
  const meme = db.prepare('SELECT id, titre, annee, type FROM films WHERE id IS NOT ?').all(idExclu)
    .find(f => cle(f.titre) === cle(v.titre) && (v.annee == null || f.annee == null || f.annee === v.annee));
  return meme ? { id: meme.id, titre: meme.titre, annee: meme.annee, envie: meme.type === 'envie' } : null;
}

const nomDe = (sorte, l) => (sorte === 'album' ? (l.titre || trad('Album sans titre')) : l.titre);
// « album de … » ou « film » : le même morceau pour toutes les lignes de l'historique ci-dessous (valeur {qui})
const qui = (sorte, l) => (sorte === 'album' ? trad('album de {artiste}', { artiste: l.artiste || trad('artiste inconnu') }) : trad('film'));
const vals = (s, l) => ({ titre: nomDe(s, l), qui: qui(s, l) });
const RESUMES = {
  ajout: (s, l) => trad('Ajout : « {titre} » ({qui})', vals(s, l)),
  modification: (s, l) => trad('Modification : « {titre} » ({qui})', vals(s, l)),
  suppression: (s, l) => trad('Suppression : « {titre} » ({qui})', vals(s, l)),
  achat: (s, l) => trad('Acheté : « {titre} » ({qui}, de la liste d\'envies à la collection)', vals(s, l)),
  // Étape 17 : Internet et les images
  internet: (s, l) => trad('Infos d\'Internet gardées : « {titre} » ({qui})', vals(s, l)),
  'internet-efface': (s, l) => trad('Infos d\'Internet effacées : « {titre} » ({qui})', vals(s, l)),
  image: (s, l) => (s === 'album' ? trad('Jaquette ajoutée : « {titre} » ({qui})', vals(s, l)) : trad('Affiche ajoutée : « {titre} » ({qui})', vals(s, l))),
  'image-effacee': (s, l) => (s === 'album' ? trad('Jaquette effacée : « {titre} » ({qui})', vals(s, l)) : trad('Affiche effacée : « {titre} » ({qui})', vals(s, l))),
};
const ecrireHistorique = (db, quoi, sorte, avant, apres, genreCree = null) => noter(db, 'media', RESUMES[quoi](sorte, apres || avant),
  { ligne: avant }, { ligne: apres, quoi, sorte, id: (apres || avant).id, titre: nomDe(sorte, apres || avant), genreCree });

// ---------------------------------------------------------------- ajouter, modifier, supprimer, acheter
/**
 * Ajouter un album ou un film. options.forcer : l'ajouter même s'il ressemble à un autre (« Vous l'avez déjà »).
 * Renvoie { id, titre } ; ou { doublon: { id, titre, detail } } sans rien écrire.
 */
function ajouter(db, sorte, d, options = {}) {
  const t = table(sorte);
  const v = sorte === 'album' ? verifierAlbum(d) : verifierFilm(d);
  if (sorte === 'album') v.artiste = artisteConnu(db, v.artiste); else v.realisateurs = realisateursConnus(db, v.realisateurs);
  const deja = doublon(db, sorte, v);
  if (deja && !(options && options.forcer)) return { doublon: deja };
  return enTransaction(db, () => {
    const quand = maintenant();
    let id;
    let genreCree = null;
    if (sorte === 'album') {
      const g = genrePour(db, v);
      genreCree = g.cree;
      id = Number(db.prepare(`INSERT INTO albums (genre_id, artiste, titre, support, morceaux, type, date_achat, notes, cree_le, modifie_le)
                              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(g.id, v.artiste, v.titre, v.support, JSON.stringify(v.morceaux.map(titre => ({ titre, duree: null }))), v.type, v.dateAchat, v.notes, quand, quand).lastInsertRowid);
    } else {
      id = Number(db.prepare(`INSERT INTO films (sorte, groupe, realisateurs, titre, titre_original, annee, origine_realisateur, origine_film,
                                acteurs, support, type, date_achat, notes, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(v.sorte, v.groupe, JSON.stringify(v.realisateurs), v.titre, v.titreOriginal, v.annee, v.origineRealisateur, v.origineFilm,
          JSON.stringify(v.acteurs), v.support, v.type, v.dateAchat, v.notes, quand, quand).lastInsertRowid);
      // Un film d'animation va à la fin de son groupe (ses lignes gardent leur ordre)
      if (v.sorte === 'animation') {
        const m = db.prepare("SELECT MAX(ordre) AS m FROM films WHERE sorte = 'animation' AND groupe = ?").get(v.groupe).m
          ?? db.prepare("SELECT MAX(ordre) AS m FROM films WHERE sorte = 'animation'").get().m ?? 20000;
        db.prepare('UPDATE films SET ordre = ? WHERE id = ?').run(m + 0.001, id);
      }
    }
    const apres = lireLigne(db, t, id);
    ecrireHistorique(db, 'ajout', sorte, null, apres, genreCree);
    return { id, titre: nomDe(sorte, apres) };
  });
}

/** Modifier un album ou un film (ce qu'elle a noté ; ce qui vient d'Internet ne bouge pas). */
function modifier(db, sorte, id, d) {
  const t = table(sorte);
  id = idValide(id, sorte);
  const v = sorte === 'album' ? verifierAlbum(d) : verifierFilm(d);
  if (sorte === 'album') v.artiste = artisteConnu(db, v.artiste); else v.realisateurs = realisateursConnus(db, v.realisateurs);
  return enTransaction(db, () => {
    const avant = lireLigne(db, t, id);
    if (!avant) throw new ErreurSaisie(sorte === 'album' ? trad('Cet album est introuvable.') : trad('Ce film est introuvable.'));
    let genreCree = null;
    if (sorte === 'album') {
      const g = genrePour(db, v);
      genreCree = g.cree;
      const morceaux = morceauxAvecDurees(v.morceaux, JSON.parse(avant.morceaux || '[]'));
      db.prepare(`UPDATE albums SET genre_id = ?, artiste = ?, titre = ?, support = ?, morceaux = ?, type = ?, date_achat = ?, notes = ?,
                  modifie_le = ? WHERE id = ?`)
        .run(g.id, v.artiste, v.titre, v.support, JSON.stringify(morceaux), v.type, v.dateAchat, v.notes, maintenant(), id);
    } else {
      db.prepare(`UPDATE films SET sorte = ?, groupe = ?, realisateurs = ?, titre = ?, titre_original = ?, annee = ?, origine_realisateur = ?,
                  origine_film = ?, acteurs = ?, support = ?, type = ?, date_achat = ?, notes = ?, modifie_le = ? WHERE id = ?`)
        .run(v.sorte, v.groupe, JSON.stringify(v.realisateurs), v.titre, v.titreOriginal, v.annee, v.origineRealisateur, v.origineFilm,
          JSON.stringify(v.acteurs), v.support, v.type, v.dateAchat, v.notes, maintenant(), id);
    }
    const apres = lireLigne(db, t, id);
    ecrireHistorique(db, 'modification', sorte, avant, apres, genreCree);
    return { id, titre: nomDe(sorte, apres) };
  });
}

function supprimer(db, sorte, id) {
  const t = table(sorte);
  id = idValide(id, sorte);
  return enTransaction(db, () => {
    const avant = lireLigne(db, t, id);
    if (!avant) throw new ErreurSaisie(sorte === 'album' ? trad('Cet album est introuvable.') : trad('Ce film est introuvable.'));
    db.prepare(`DELETE FROM ${t} WHERE id = ?`).run(id);
    ecrireHistorique(db, 'suppression', sorte, avant, null);
    return { id, titre: nomDe(sorte, avant) };
  });
}

/** « Je l'ai acheté » : de la liste d'envies à sa collection, avec la date d'aujourd'hui. */
function acheter(db, sorte, id) {
  const t = table(sorte);
  id = idValide(id, sorte);
  return enTransaction(db, () => {
    const avant = lireLigne(db, t, id);
    if (!avant) throw new ErreurSaisie(sorte === 'album' ? trad('Cet album est introuvable.') : trad('Ce film est introuvable.'));
    if (avant.type !== 'envie') throw new ErreurSaisie(trad('Vous l\'avez déjà.'));
    db.prepare(`UPDATE ${t} SET type = 'possede', date_achat = ?, modifie_le = ? WHERE id = ?`).run(aujourdhui(), maintenant(), id);
    const apres = lireLigne(db, t, id);
    ecrireHistorique(db, 'achat', sorte, avant, apres);
    return { id, titre: nomDe(sorte, apres) };
  });
}

/**
 * Changer un album ou un film d'un coup (étape 17 : ce qu'Internet ajoute, une image) : faire(avant) écrit dans la base ;
 * une ligne d'historique garde la ligne d'avant (jaquette comprise), pour « Défaire ». Rien n'est noté si rien n'a changé.
 */
function changer(db, sorte, id, quoi, faire) {
  const t = table(sorte);
  id = idValide(id, sorte);
  return enTransaction(db, () => {
    const avant = lireLigne(db, t, id);
    if (!avant) throw new ErreurSaisie(sorte === 'album' ? trad('Cet album est introuvable : il a peut-être été supprimé.') : trad('Ce film est introuvable : il a peut-être été supprimé.'));
    faire(avant);
    const apres = lireLigne(db, t, id);
    if (JSON.stringify(apres) === JSON.stringify(avant)) return { id, titre: nomDe(sorte, avant), change: false };
    ecrireHistorique(db, quoi, sorte, avant, apres);
    return { id, titre: nomDe(sorte, apres), change: true };
  });
}

// ---------------------------------------------------------------- défaire (appelé par livres.js, dans sa transaction)
function annuler(db, avant, apres) {
  const t = table(apres.sorte);
  const existe = id => !!db.prepare(`SELECT 1 FROM ${t} WHERE id = ?`).get(id);
  const impossible = () => new ErreurSaisie(trad('Cette action ne peut plus être défaite : il a changé depuis.'));
  if (!avant.ligne) { // un ajout
    if (!existe(apres.id)) throw impossible();
    db.prepare(`DELETE FROM ${t} WHERE id = ?`).run(apres.id);
  } else if (!apres.ligne) { // une suppression
    if (existe(avant.ligne.id)) throw impossible();
    ecrireLigne(db, t, avant.ligne, true);
  } else { // une modification, un achat
    if (!existe(avant.ligne.id)) throw impossible();
    ecrireLigne(db, t, avant.ligne);
  }
  // Un genre de musique créé pour cette action, et plus utilisé : retiré
  if (apres.genreCree && !db.prepare('SELECT 1 FROM albums WHERE genre_id = ?').get(apres.genreCree)) {
    db.prepare('DELETE FROM genres_musique WHERE id = ?').run(apres.genreCree);
  }
}

const existe = (db, sorte, id) => !!(Object.hasOwn(TABLES, sorte) && id && db.prepare(`SELECT 1 FROM ${TABLES[sorte]} WHERE id = ?`).get(id));

module.exports = { ajouter, modifier, supprimer, acheter, changer, annuler, existe, verifierAlbum, verifierFilm, lireLigne, ecrireLigne, COLONNES, TABLES };
