'use strict';
// Le rapport de dépannage : un fichier texte rangé dans ses Documents, qu'elle (ou sa fille) t'envoie elle-même
// quand quelque chose ne va pas. Rien n'est envoyé tout seul. Il dit ce qu'il faut pour comprendre un souci sans
// être sur place : la version, la base, les sauvegardes, les dernières actions et le journal des erreurs.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { versionBase } = require('./base');
const sauvegardes = require('./sauvegardes');
const journal = require('./journal');
const { DOSSIER_RAPPORTS } = require('./reprise');
const { t } = require('../interface/langue');

const p2 = n => String(n).padStart(2, '0');
const dateFichier = d => `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()} ${p2(d.getHours())}h${p2(d.getMinutes())}`;

function preparer(db, chemin, { documents, version = '?' }) {
  const n = sql => db.prepare(sql).get().n;
  const L = [];
  const maintenant = new Date();
  L.push(t('Ma bibliothèque — rapport de dépannage'));
  L.push(t('Préparé le {date}', { date: sauvegardes.dateLisible(maintenant.toISOString()) }));
  L.push('');
  L.push(t('Version du logiciel : {version}', { version }));
  L.push(t('Windows : {systeme} ({version}), {architecture}', { systeme: os.version ? os.version() : os.type(), version: os.release(), architecture: os.arch() }));
  L.push(t('Structure de la base : n° {n}', { n: versionBase(db) }));
  let taille = '?';
  try { taille = t('{n} Mo', { n: (fs.statSync(chemin).size / 1024 / 1024).toFixed(1) }); } catch { /* */ }
  L.push(t('Base : {chemin} ({taille})', { chemin, taille }));
  L.push('');
  L.push(t('Livres : {livres} (papier {papier}, numériques {numeriques}, à acheter {envies})', {
    livres: n('SELECT COUNT(*) AS n FROM livres'), papier: n("SELECT COUNT(*) AS n FROM livres WHERE type = 'papier'"),
    numeriques: n("SELECT COUNT(*) AS n FROM livres WHERE type = 'numerique'"), envies: n("SELECT COUNT(*) AS n FROM livres WHERE type = 'envie'"),
  }));
  L.push(t('Auteurs : {auteurs} · genres : {genres} · zones : {zones} · pays : {pays}', {
    auteurs: n('SELECT COUNT(*) AS n FROM auteurs'), genres: n('SELECT COUNT(*) AS n FROM genres'),
    zones: n('SELECT COUNT(*) AS n FROM zones'), pays: n('SELECT COUNT(*) AS n FROM pays'),
  }));
  const aClasser = n("SELECT COUNT(*) AS n FROM livres l JOIN genres g ON g.id = l.genre_id WHERE g.nom = 'à classer'")
    + n("SELECT COUNT(*) AS n FROM livres l JOIN pays p ON p.id = l.pays_id JOIN zones z ON z.id = p.zone_id WHERE z.nom = 'À classer'");
  L.push(t('Livres « à classer » (genre ou pays) : {n}', { n: aClasser }));
  L.push('');
  try {
    const e = sauvegardes.etat(db, chemin);
    L.push(e.dossier ? t('Dossier des sauvegardes choisi : {dossier}', { dossier: e.dossier }) : t('Dossier des sauvegardes choisi : aucun'));
    const d = e.derniere;
    const ou = d && d.dossier === false ? t('{quand} (seulement sur cet ordinateur)', { quand: d.quand }) : d && d.quand;
    L.push(d ? t('Dernière sauvegarde : {quand}', { quand: `${ou}${d.erreurDossier ? ` — ${d.erreurDossier}` : ''}` }) : t('Dernière sauvegarde : aucune'));
    const l = sauvegardes.liste(db, chemin).slice(0, 8);
    for (const s of l) L.push(`  · ${s.nom} (${s.ou})`);
  } catch (err) {
    L.push(t('Sauvegardes : illisibles ({erreur})', { erreur: err.message }));
  }
  L.push('');
  L.push(t('Dernières actions :'));
  const actions = db.prepare('SELECT quand, action, resume, defait FROM historique ORDER BY id DESC LIMIT 25').all();
  for (const a of actions) L.push(`  · ${a.quand}  ${a.action}${a.defait ? ` ${t('(défaite)')}` : ''} — ${a.resume}`);
  L.push('');
  try {
    const rapports = fs.readdirSync(path.join(path.dirname(chemin), DOSSIER_RAPPORTS)).sort().slice(-3);
    L.push(rapports.length ? t('Derniers rapports d\'import : {rapports}', { rapports: rapports.join(', ') }) : t('Derniers rapports d\'import : aucun'));
  } catch {
    L.push(t('Derniers rapports d\'import : aucun'));
  }
  L.push('');
  const erreurs = journal.lire(chemin, 100);
  L.push(erreurs.length ? t('Journal des erreurs ({n} dernières lignes) :', { n: erreurs.length }) : t('Journal des erreurs (vide) :'));
  for (const e of erreurs) L.push(`  ${e}`);
  L.push('');

  fs.mkdirSync(documents, { recursive: true });
  const base = t('Ma bibliothèque - rapport de dépannage {date}', { date: dateFichier(maintenant) });
  let nom = `${base}.txt`;
  for (let i = 2; fs.existsSync(path.join(documents, nom)); i++) nom = `${base} (${i}).txt`;
  const fichier = path.join(documents, nom);
  fs.writeFileSync(fichier, L.join('\r\n'), 'utf8');
  return { nom, fichier };
}

module.exports = { preparer };
