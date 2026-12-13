'use strict';
// « Mon classement » : ajouter, renommer, monter, descendre ou supprimer un genre, une zone ou un pays, et
// changer un pays de zone. Chaque changement est écrit tout de suite, et se défait avec « Défaire ».
// La place n° sur l'étagère ne change pas : elle repart de 1 à chaque pays d'un genre. Seul l'ordre des
// genres, des zones ou des pays dans la liste change.

const { ErreurSaisie, enTransaction, noter, texte } = require('./livres');
const { cle } = require('./texte');
const { t: trad } = require('../interface/langue'); // trad : ce fichier a déjà des « t » (les tables)

const TABLES = { genre: 'genres', zone: 'zones', pays: 'pays' };
// Les lignes de l'historique « ajouté » et « supprimé » : une phrase entière par sorte (pour les traduire)
const AJOUTE = {
  genre: n => trad('Classement : le genre « {nom} » ajouté', { nom: n }),
  zone: n => trad('Classement : la zone « {nom} » ajouté', { nom: n }),
  pays: (n, zone) => trad('Classement : le pays « {nom} » ajouté (zone {zone})', { nom: n, zone }),
};
const SUPPRIME = {
  genre: n => trad('Classement : le genre « {nom} » supprimé', { nom: n }),
  zone: n => trad('Classement : la zone « {nom} » supprimé', { nom: n }),
  pays: n => trad('Classement : le pays « {nom} » supprimé', { nom: n }),
};

function table(sorte) {
  const t = TABLES[sorte];
  if (!t) throw new ErreurSaisie(trad('Cette partie du classement est inconnue.'));
  return t;
}
const entier = v => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
const copie = l => ({ ...l });

function ligneOuErreur(db, sorte, id) {
  const l = entier(id) && db.prepare(`SELECT * FROM ${table(sorte)} WHERE id = ?`).get(entier(id));
  if (!l) throw new ErreurSaisie(trad('Introuvable : il a peut-être été supprimé.'));
  return copie(l);
}

// Ceux qui se rangent ensemble : tous les genres, toutes les zones, ou les pays d'une même zone
function freres(db, sorte, zoneId) {
  if (sorte === 'pays') return db.prepare('SELECT * FROM pays WHERE zone_id = ? ORDER BY ordre, id').all(zoneId).map(copie);
  return db.prepare(`SELECT * FROM ${table(sorte)} ORDER BY ordre, id`).all().map(copie);
}

// Écrire l'ordre 10, 20, 30… dans l'ordre donné
function numeroter(db, sorte, liste) {
  const maj = db.prepare(`UPDATE ${table(sorte)} SET ordre = ? WHERE id = ?`);
  liste.forEach((x, k) => maj.run((k + 1) * 10, x.id));
}

function verifierNom(db, sorte, nom, sauf = null) {
  const n = texte(nom, 80, trad('Le nom'));
  if (!n) throw new ErreurSaisie(trad('Écrivez un nom.'));
  const autre = db.prepare(`SELECT id, nom FROM ${table(sorte)}`).all().find(x => x.id !== sauf && cle(x.nom) === cle(n));
  if (autre) throw new ErreurSaisie(trad('« {nom} » existe déjà.', { nom: autre.nom }));
  return n;
}

const lignes = (sorte, liste) => liste.map(ligne => ({ table: table(sorte), ligne }));

/** Renommer. L'ancien nom reste reconnu (pour un futur import de son tableur). */
function renommer(db, sorte, id, nom) {
  return enTransaction(db, () => {
    const avant = ligneOuErreur(db, sorte, id);
    const n = verifierNom(db, sorte, nom, avant.id);
    if (n === avant.nom) return { inchange: true, nom: n };
    const autres = [...new Set([...String(avant.autres_noms || '').split('|').filter(Boolean), avant.nom])].join('|');
    db.prepare(`UPDATE ${table(sorte)} SET nom = ?, autres_noms = ? WHERE id = ?`).run(n, autres, avant.id);
    noter(db, 'classement', trad('Classement : « {ancien} » renommé « {nom} »', { ancien: avant.nom, nom: n }), { lignes: lignes(sorte, [avant]) }, { titre: n });
    return { nom: n, ancien: avant.nom };
  });
}

/** Monter (sens -1) ou descendre (sens +1) d'une place. */
function deplacer(db, sorte, id, sens) {
  return enTransaction(db, () => {
    const l = ligneOuErreur(db, sorte, id);
    const liste = freres(db, sorte, l.zone_id);
    const i = liste.findIndex(x => x.id === l.id);
    const j = i + (Number(sens) < 0 ? -1 : 1);
    if (j < 0) throw new ErreurSaisie(trad('« {nom} » est déjà le premier.', { nom: l.nom }));
    if (j >= liste.length) throw new ErreurSaisie(trad('« {nom} » est déjà le dernier.', { nom: l.nom }));
    const avant = liste.map(copie);
    const autre = liste[j];
    [liste[i], liste[j]] = [liste[j], liste[i]];
    numeroter(db, sorte, liste);
    const resume = j < i ? trad('Classement : « {nom} » monte, avant « {autre} »', { nom: l.nom, autre: autre.nom })
      : trad('Classement : « {nom} » descend, après « {autre} »', { nom: l.nom, autre: autre.nom });
    noter(db, 'classement', resume, { lignes: lignes(sorte, avant) }, { titre: l.nom });
    return { nom: l.nom, autre: autre.nom, monte: j < i };
  });
}

/**
 * Ajouter un genre, une zone ou un pays. apresId : il se place juste après celui-ci ; 0 : en premier ;
 * rien : à la fin. Un pays a besoin de sa zone (zoneId).
 */
function ajouter(db, sorte, { nom, apresId = null, zoneId = null } = {}) {
  return enTransaction(db, () => {
    const t = table(sorte);
    const n = verifierNom(db, sorte, nom);
    let zone = null;
    if (sorte === 'pays') {
      zone = entier(zoneId) && db.prepare('SELECT * FROM zones WHERE id = ?').get(entier(zoneId));
      if (!zone) throw new ErreurSaisie(trad('Choisissez la zone de ce pays.'));
    }
    const liste = freres(db, sorte, zone?.id);
    const avant = liste.map(copie);
    const id = Number(sorte === 'pays'
      ? db.prepare('INSERT INTO pays (nom, zone_id, ordre, autres_noms) VALUES (?, ?, 0, \'\')').run(n, zone.id).lastInsertRowid
      : db.prepare(`INSERT INTO ${t} (nom, ordre, autres_noms) VALUES (?, 0, '')`).run(n).lastInsertRowid);
    const nouvelle = { id };
    const i = apresId == null || apresId === '' ? liste.length - 1 : Number(apresId) === 0 ? -1 : liste.findIndex(x => x.id === Number(apresId));
    if (apresId != null && apresId !== '' && Number(apresId) !== 0 && i < 0) throw new ErreurSaisie(trad('Choisissez où le placer.'));
    liste.splice(i + 1, 0, nouvelle);
    numeroter(db, sorte, liste);
    noter(db, 'classement', AJOUTE[sorte](n, zone?.nom), // (un pays a toujours sa zone)
      { lignes: lignes(sorte, avant) }, { titre: n, creees: [{ table: t, id }] });
    return { id, nom: n };
  });
}

/** Supprimer : seulement s'il est vide (aucun livre ; pour une zone, aucun pays). */
function supprimer(db, sorte, id) {
  return enTransaction(db, () => {
    const l = ligneOuErreur(db, sorte, id);
    if (sorte === 'genre' && db.prepare('SELECT COUNT(*) AS n FROM livres WHERE genre_id = ?').get(l.id).n) {
      throw new ErreurSaisie(trad('« {nom} » contient des livres : on ne peut pas le supprimer, seulement le renommer.', { nom: l.nom }));
    }
    if (sorte === 'pays' && db.prepare('SELECT COUNT(*) AS n FROM livres WHERE pays_id = ?').get(l.id).n) {
      throw new ErreurSaisie(trad('« {nom} » contient des livres : on ne peut pas le supprimer, seulement le renommer.', { nom: l.nom }));
    }
    if (sorte === 'zone' && db.prepare('SELECT COUNT(*) AS n FROM pays WHERE zone_id = ?').get(l.id).n) {
      throw new ErreurSaisie(trad('La zone « {nom} » contient des pays : déplacez-les ou supprimez-les d\'abord.', { nom: l.nom }));
    }
    const avant = [{ table: table(sorte), ligne: l }];
    // Les auteurs rangés par défaut dans ce pays n'ont plus de pays proposé
    if (sorte === 'pays') {
      for (const a of db.prepare('SELECT * FROM auteurs WHERE pays_id = ?').all(l.id)) avant.push({ table: 'auteurs', ligne: copie(a) });
      db.prepare('UPDATE auteurs SET pays_id = NULL WHERE pays_id = ?').run(l.id);
    }
    db.prepare(`DELETE FROM ${table(sorte)} WHERE id = ?`).run(l.id);
    noter(db, 'classement', SUPPRIME[sorte](l.nom), { lignes: avant }, { titre: l.nom });
    return { nom: l.nom };
  });
}

/** Changer un pays de zone : il se range à la fin de sa nouvelle zone. */
function changerZone(db, paysId, zoneId) {
  return enTransaction(db, () => {
    const p = ligneOuErreur(db, 'pays', paysId);
    const z = entier(zoneId) && db.prepare('SELECT * FROM zones WHERE id = ?').get(entier(zoneId));
    if (!z) throw new ErreurSaisie(trad('Choisissez une zone.'));
    if (z.id === p.zone_id) return { inchange: true };
    const max = db.prepare('SELECT MAX(ordre) AS m FROM pays WHERE zone_id = ?').get(z.id).m ?? 0;
    db.prepare('UPDATE pays SET zone_id = ?, ordre = ? WHERE id = ?').run(z.id, max + 10, p.id);
    noter(db, 'classement', trad('Classement : « {nom} » passe dans la zone « {zone} »', { nom: p.nom, zone: z.nom }), { lignes: lignes('pays', [p]) }, { titre: p.nom });
    return { nom: p.nom, zone: z.nom };
  });
}

module.exports = { renommer, deplacer, ajouter, supprimer, changerZone };
