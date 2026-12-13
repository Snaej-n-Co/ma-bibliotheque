'use strict';
// Ouvrir la base SQLite et la mettre à jour (migrations).

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync, backup } = require('node:sqlite');
const MIGRATIONS = require('./migrations');
const { t } = require('../interface/langue');

const NOM_DOSSIER = 'Ma bibliothèque';
const NOM_BASE = 'bibliotheque.sqlite';

// %APPDATA%\Ma bibliothèque\bibliotheque.sqlite, sauf si on en donne une autre
// (variable MA_BIBLIO_BASE : pour les tests et l'aperçu, qui travaillent sur une copie).
function cheminBase() {
  if (process.env.MA_BIBLIO_BASE) return path.resolve(process.env.MA_BIBLIO_BASE);
  const appdata = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return path.join(appdata, NOM_DOSSIER, NOM_BASE);
}

function ouvrirSansMigrer(chemin) {
  if (chemin !== ':memory:') fs.mkdirSync(path.dirname(chemin), { recursive: true });
  const db = new DatabaseSync(chemin);
  // synchronous = FULL : chaque action est vraiment écrite sur le disque dès « Ranger »,
  // même en cas de coupure de courant juste après.
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
  return db;
}

function ouvrirBase(chemin = cheminBase()) {
  const db = ouvrirSansMigrer(chemin);
  migrer(db);
  return db;
}

/**
 * Ouvrir sa base pour le logiciel : si une nouvelle version du logiciel doit changer sa structure
 * (des migrations à jouer), une sauvegarde est faite AVANT, au cas où.
 */
async function ouvrirBaseAvecSauvegarde(chemin = cheminBase()) {
  const existait = chemin !== ':memory:' && fs.existsSync(chemin);
  const db = ouvrirSansMigrer(chemin);
  const derniere = MIGRATIONS[MIGRATIONS.length - 1].numero;
  const actuelle = versionBase(db);
  if (existait && actuelle > 0 && actuelle < derniere) await sauvegarder(db, 'avant-mise-a-jour', chemin);
  migrer(db);
  return db;
}

function versionBase(db) {
  return db.prepare('PRAGMA user_version').get().user_version;
}

function migrer(db) {
  const actuelle = versionBase(db);
  const derniere = MIGRATIONS[MIGRATIONS.length - 1].numero;
  if (actuelle > derniere) {
    throw new Error(t('Cette base vient d\'une version plus récente du logiciel (structure n° {n}). Installez la dernière version.', { n: actuelle }));
  }
  for (const m of MIGRATIONS) {
    if (m.numero <= actuelle) continue;
    db.exec('BEGIN');
    try {
      db.exec(m.sql);
      db.exec(`PRAGMA user_version = ${m.numero}`);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
}

// Une sauvegarde faite par SQLite lui-même (jamais une copie du fichier ouvert).
// Elle va dans « Sauvegardes » à côté de la base. Renvoie le chemin du fichier créé.
async function sauvegarder(db, raison, chemin = cheminBase()) {
  const dossier = path.join(path.dirname(chemin), 'Sauvegardes');
  fs.mkdirSync(dossier, { recursive: true });
  const d = new Date();
  const p2 = n => String(n).padStart(2, '0');
  const horodatage = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}h${p2(d.getMinutes())}-${p2(d.getSeconds())}`;
  const fichier = path.join(dossier, `bibliotheque_${horodatage}_${raison}.sqlite`);
  await backup(db, fichier);
  // La copie devient un fichier tout seul (sans journal à côté) : on peut la relire, la copier, l'emporter.
  const copie = new DatabaseSync(fichier);
  copie.exec('PRAGMA journal_mode = DELETE;');
  copie.close();
  return fichier;
}

module.exports = { ouvrirBase, ouvrirBaseAvecSauvegarde, cheminBase, versionBase, migrer, sauvegarder, NOM_DOSSIER };
