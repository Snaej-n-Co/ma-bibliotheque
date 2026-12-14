'use strict';
// Ne jamais rien perdre : les sauvegardes et le retour à une sauvegarde.
//   - Faites par SQLite (jamais une copie du fichier ouvert), toujours sur cet ordinateur (« Sauvegardes »,
//     à côté de la base), et aussi dans le dossier qu'elle a choisi (OneDrive, Google Drive, une clé USB).
//   - À la fermeture du logiciel, une fois par jour, avant un import, avant une mise à jour, avant un retour
//     en arrière, et quand elle le demande. On garde les 30 dernières de chaque dossier.
//   - Revenir à une sauvegarde remplace ses livres, son classement et l'historique par ceux de la sauvegarde,
//     après avoir sauvegardé l'état actuel. Ses réglages (taille du texte, dossier choisi) ne changent pas.

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrer, sauvegarder } = require('./base');
const { ErreurSaisie } = require('./livres');
const { t } = require('../interface/langue');

const GARDER = 30;
const SOUS_DOSSIER = 'Ma bibliothèque (sauvegardes)'; // dans le dossier qu'elle a choisi
const NOM = /^bibliotheque_(\d{4})-(\d{2})-(\d{2})_(\d{2})h(\d{2})-(\d{2})_([a-z-]+)\.sqlite$/;
// (le texte de chaque raison : une fonction, pour être dit dans la langue du moment)
const RAISONS = {
  fermeture: () => t('à la fermeture'), quotidienne: () => t('celle du jour'), manuelle: () => t('demandée'),
  'avant-import': () => t('avant un import'), 'avant-restauration': () => t('avant un retour en arrière'), 'avant-mise-a-jour': () => t('avant une mise à jour'),
  'avant-resumes': () => t('avant de reprendre vos 4e de couverture'),
};
// Ce qui est remplacé par un retour en arrière : du plus « enfant » au plus « parent » (pour effacer dans cet ordre)
// (feuille_protege et formats : les protège-livres, depuis l'étape 8)
const TABLES = ['historique', 'feuille_protege', 'livres', 'formats', 'auteurs', 'pays', 'zones', 'genres', 'albums', 'genres_musique', 'films'];

const dossierLocal = chemin => path.join(path.dirname(chemin), 'Sauvegardes');

function lireReglage(db, cle) {
  return db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(cle)?.valeur ?? null;
}
function ecrireReglage(db, cle, valeur) {
  if (valeur == null) db.prepare('DELETE FROM reglages WHERE cle = ?').run(cle);
  else db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur').run(cle, valeur);
}

// Le dossier qu'elle a choisi (ou null), et celui où vont les sauvegardes à l'intérieur
const dossierChoisi = db => lireReglage(db, 'dossierSauvegarde');
const dossierDansChoisi = db => (dossierChoisi(db) ? path.join(dossierChoisi(db), SOUS_DOSSIER) : null);

function choisirDossier(db, dossier) {
  if (typeof dossier !== 'string' || !path.isAbsolute(dossier)) throw new ErreurSaisie(t('Ce dossier est introuvable.'));
  if (!fs.existsSync(dossier) || !fs.statSync(dossier).isDirectory()) throw new ErreurSaisie(t('Ce dossier est introuvable.'));
  ecrireReglage(db, 'dossierSauvegarde', dossier);
}

// Les sauvegardes d'un dossier, de la plus récente à la plus ancienne (seulement les nôtres)
function fichiersDe(dossier) {
  if (!dossier || !fs.existsSync(dossier)) return [];
  return fs.readdirSync(dossier).filter(n => NOM.test(n)).sort().reverse();
}

// On garde les 30 dernières ; on ne touche jamais à un autre fichier
function faireLeMenage(dossier) {
  for (const n of fichiersDe(dossier).slice(GARDER)) fs.rmSync(path.join(dossier, n), { force: true });
}

function quandDe(nom) {
  const m = NOM.exec(nom);
  if (!m) return null;
  const [, a, mo, j, h, mi, s] = m.map(Number);
  return new Date(a, mo - 1, j, h, mi, s).toISOString();
}

/**
 * Faire une sauvegarde sur cet ordinateur, puis la copier dans le dossier choisi s'il y en a un.
 * Renvoie { nom, quand, raison, dossier: true/false/null, erreurDossier } (dossier null : aucun dossier choisi).
 */
async function sauvegarderPartout(db, raison, chemin) {
  if (!RAISONS[raison]) throw new Error(`Raison de sauvegarde inconnue : ${raison}`);
  const fichier = await sauvegarder(db, raison, chemin);
  const nom = path.basename(fichier);
  faireLeMenage(dossierLocal(chemin));
  const res = { nom, quand: quandDe(nom) || new Date().toISOString(), raison, dossier: null, erreurDossier: null };
  const cible = dossierDansChoisi(db);
  if (cible) {
    try {
      fs.mkdirSync(cible, { recursive: true });
      fs.copyFileSync(fichier, path.join(cible, nom));
      faireLeMenage(cible);
      res.dossier = true;
    } catch {
      res.dossier = false;
      res.erreurDossier = t('Le dossier « {dossier} » n\'était pas disponible (une clé USB débranchée ?) : cette sauvegarde est seulement sur cet ordinateur.',
        { dossier: dossierChoisi(db) });
    }
  }
  ecrireReglage(db, 'derniereSauvegarde', JSON.stringify(res));
  return res;
}

const memeJour = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function derniereSauvegarde(db, chemin) {
  try {
    const d = JSON.parse(lireReglage(db, 'derniereSauvegarde') || 'null');
    if (d && d.quand) return d;
  } catch { /* illisible : on regarde les fichiers */ }
  const n = fichiersDe(dossierLocal(chemin))[0];
  return n ? { nom: n, quand: quandDe(n), raison: NOM.exec(n)[7], dossier: null, erreurDossier: null } : null;
}

/** La sauvegarde du jour, si elle n'est pas encore faite. Renvoie la sauvegarde faite, ou null. */
async function sauvegarderSiBesoin(db, chemin, maintenant = new Date()) {
  const d = derniereSauvegarde(db, chemin);
  if (d && memeJour(new Date(d.quand), maintenant)) return null;
  return sauvegarderPartout(db, 'quotidienne', chemin);
}

/** Pour la ligne du haut et l'écran « Sauvegardes ». */
function etat(db, chemin) {
  return { derniere: derniereSauvegarde(db, chemin), dossier: dossierChoisi(db), sousDossier: SOUS_DOSSIER };
}

// Combien de livres dans une sauvegarde (null si elle est illisible)
function compter(fichier) {
  let copie = null;
  try {
    copie = new DatabaseSync(fichier, { readOnly: true });
    return copie.prepare('SELECT COUNT(*) AS n FROM livres').get().n;
  } catch {
    return null;
  } finally {
    try { copie?.close(); } catch { /* déjà fermée */ }
  }
}

/** Les sauvegardes, sur cet ordinateur et dans le dossier choisi, de la plus récente à la plus ancienne. */
function liste(db, chemin) {
  const vues = new Map();
  for (const [ou, dossier] of [['local', dossierLocal(chemin)], ['dossier', dossierDansChoisi(db)]]) {
    for (const nom of fichiersDe(dossier)) {
      if (vues.has(nom)) { vues.get(nom).aussiDansDossier = true; continue; }
      const m = NOM.exec(nom);
      vues.set(nom, { nom, ou, quand: quandDe(nom), raison: m[7], texteRaison: RAISONS[m[7]] ? RAISONS[m[7]]() : '', livres: compter(path.join(dossier, nom)) });
    }
  }
  return [...vues.values()].sort((a, b) => (a.nom < b.nom ? 1 : -1));
}

function fichierDe(db, chemin, { nom, ou } = {}) {
  if (typeof nom !== 'string' || !NOM.test(nom)) throw new ErreurSaisie(t('Cette sauvegarde est introuvable.'));
  const dossier = ou === 'dossier' ? dossierDansChoisi(db) : dossierLocal(chemin);
  const fichier = dossier && path.join(dossier, nom);
  if (!fichier || !fs.existsSync(fichier)) throw new ErreurSaisie(t('Cette sauvegarde est introuvable : la clé USB est peut-être débranchée.'));
  return fichier;
}

/**
 * Revenir à une sauvegarde. D'abord une sauvegarde de maintenant (au cas où), puis ses livres, son classement
 * et l'historique sont remplacés par ceux de la sauvegarde, en une seule fois.
 * Renvoie { avant: nombre de livres avant, apres: nombre de livres après, sauvegardeAvant: son nom }.
 */
async function restaurer(db, chemin, choix) {
  const source = fichierDe(db, chemin, choix);
  // Une copie de travail, mise à jour si elle vient d'une version plus ancienne du logiciel
  const travail = path.join(path.dirname(chemin), `retour-en-arriere-${Date.now()}.sqlite`);
  fs.copyFileSync(source, travail);
  const effacerTravail = () => { for (const f of [travail, `${travail}-wal`, `${travail}-shm`, `${travail}-journal`]) fs.rmSync(f, { force: true }); };
  let copie = null;
  let lisible = true;
  try {
    copie = new DatabaseSync(travail);
    migrer(copie);
    copie.prepare('SELECT COUNT(*) AS n FROM livres').get();
  } catch {
    lisible = false;
  } finally {
    try { copie?.close(); } catch { /* déjà fermée */ }
  }
  if (!lisible) {
    effacerTravail();
    throw new ErreurSaisie(t('Cette sauvegarde est illisible : choisissez-en une autre.'));
  }
  try {
    const quand = quandDe(path.basename(source));
    return await remplacerPar(db, chemin, travail, {
      raison: 'avant-restauration',
      historique: { action: 'restauration', resume: t('Retour à la sauvegarde du {date}', { date: dateLisible(quand) }) },
    });
  } finally {
    effacerTravail();
  }
}

/**
 * Remplacer ses livres, ses auteurs, son classement et l'historique par ceux d'une autre base (une sauvegarde,
 * ou son tableur importé dans une base de travail), en une seule fois. Une sauvegarde de l'état actuel est faite
 * avant, s'il y a quelque chose à garder. Ses réglages restent ; les brouillons sont oubliés.
 * @param travail     le fichier de l'autre base (déjà mise à jour par les migrations)
 * @param raison      la raison de la sauvegarde faite avant (« avant-restauration », « avant-import »)
 * @param historique  { action, resume } : une ligne ajoutée à l'historique, ou rien
 */
// garder : des tables à ne pas remplacer (« Reprendre mon tableur » garde ses formats de livres)
async function remplacerPar(db, chemin, travail, { raison, historique = null, garder = [] }) {
  const tables = TABLES.filter(t => !garder.includes(t));
  const avant = db.prepare('SELECT COUNT(*) AS n FROM livres').get().n;
  const aGarder = avant > 0 || db.prepare('SELECT COUNT(*) AS n FROM genres').get().n > 0;
  const sauvegardeAvant = aGarder ? await sauvegarderPartout(db, raison, chemin) : null;
  db.prepare('ATTACH DATABASE ? AS s').run(travail);
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('PRAGMA defer_foreign_keys = ON');
      for (const t of tables) db.exec(`DELETE FROM main.${t}`);
      for (const t of [...tables].reverse()) db.exec(`INSERT INTO main.${t} SELECT * FROM s.${t}`);
      // Les brouillons parlaient de l'état d'avant : on les oublie
      db.exec("DELETE FROM main.reglages WHERE cle LIKE 'brouillon-%'");
      if (historique) {
        db.prepare('INSERT INTO historique (quand, action, resume) VALUES (?, ?, ?)')
          .run(new Date().toISOString(), historique.action, historique.resume);
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  } finally {
    db.exec('DETACH DATABASE s');
  }
  const apres = db.prepare('SELECT COUNT(*) AS n FROM livres').get().n;
  return { avant, apres, sauvegardeAvant: sauvegardeAvant ? sauvegardeAvant.nom : null };
}

// « 7 décembre 2026 à 17 h 15 » (dans la langue choisie)
const dateLisible = iso => require('../interface/dates').dateHeure(new Date(iso));

module.exports = {
  GARDER, SOUS_DOSSIER, RAISONS, dossierLocal, sauvegarderPartout, sauvegarderSiBesoin, etat, liste, restaurer, remplacerPar, choisirDossier, dateLisible,
};
