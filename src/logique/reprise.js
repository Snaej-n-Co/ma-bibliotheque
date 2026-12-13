'use strict';
// Reprendre son tableur (.ods) dans le logiciel :
//   - au premier lancement chez elle, avec son fichier de départ (la copie du 9 décembre 2026, livrée avec le logiciel) ;
//   - plus tard, avec « Reprendre mon tableur à jour » (elle a pu ajouter des livres dans son tableur depuis).
// Le tableur est d'abord importé dans une base de travail, à côté de la base (dans un processus à part, pour que
// la fenêtre ne se fige pas) ; ensuite seulement, ses livres, son classement et l'historique sont remplacés par
// ceux-là, en une seule fois, après une sauvegarde. Son tableur n'est jamais modifié : il est seulement lu.
// Ce qui n'est pas reconnu (un nouveau genre, un nouveau pays) n'est jamais perdu : le livre va « à classer ».

const fs = require('node:fs');
const path = require('node:path');
const { ouvrirBase } = require('./base');
const sauvegardes = require('./sauvegardes');
const { ErreurSaisie } = require('./livres');
const { t } = require('../interface/langue');

const effacer = f => { for (const x of [f, `${f}-wal`, `${f}-shm`, `${f}-journal`]) fs.rmSync(x, { force: true }); };
const DOSSIER_RAPPORTS = 'Rapports d\'import';

// Importer le tableur dans une base de travail toute neuve. Synchrone : appelé dans le processus d'import
// (src/main/processus-import.js), ou directement par l'aperçu et les tests. Renvoie le résumé de l'import.
function importerDansTravail(fichier, travail) {
  const { importerEtControler } = require('../import'); // SheetJS, chargé seulement quand on en a besoin
  effacer(travail);
  const db = ouvrirBase(travail);
  try {
    return resumer(importerEtControler(db, fichier));
  } finally {
    db.close();
  }
}

// Ce qu'on dit d'un import : ce qui a été lu, la comparaison avec ses feuilles « récap », ce qui est « à classer ».
function resumer(res) {
  const r = res.rapport;
  const liste = m => [...m.entries()].map(([nom, n]) => ({ nom, n })).sort((a, b) => b.n - a.n);
  const recaps = Object.entries(res.recaps).filter(([, c]) => !c.absente)
    .map(([filtre, c]) => ({ filtre, totalElle: c.totalElle, totalNous: c.totalNous, ecarts: c.ecarts.length, confirmes: c.confirmesParListe ?? 0 }));
  return {
    fichier: r.fichier,
    livres: r.livres.lus,
    albums: r.musique ? r.musique.albums : 0,
    films: r.films ? r.films.films + r.films.animation : 0,
    parType: { ...r.livres.parType },
    recaps,
    genresInconnus: liste(r.genres.inconnus),
    paysInconnus: liste(r.pays.inconnus),
    typesInconnus: liste(r.types.inconnus),
    texte: res.texte,
  };
}

// Ce qui serait remplacé par son tableur : ce qu'elle a fait dans le logiciel depuis le dernier import (et pas défait).
function changementsDepuisImport(db) {
  const dernier = db.prepare("SELECT MAX(id) AS id FROM historique WHERE action = 'import'").get().id || 0;
  const lignes = db.prepare(`SELECT action, COUNT(*) AS n FROM historique
                             WHERE id > ? AND defait = 0 AND action NOT IN ('import', 'restauration') GROUP BY action`).all(dernier);
  let total = 0;
  let ajouts = 0;
  for (const l of lignes) {
    total += l.n;
    if (l.action === 'ajout') ajouts += l.n;
  }
  // Les titres des livres ajoutés (les 3 derniers), pour qu'elle sache de quoi on parle
  const titres = [];
  for (const h of db.prepare("SELECT apres FROM historique WHERE id > ? AND defait = 0 AND action = 'ajout' ORDER BY id DESC LIMIT 3").all(dernier)) {
    try {
      const t = JSON.parse(h.apres || 'null');
      const titre = t && (t.livre ? t.livre.titre : t.titre);
      if (titre) titres.push(titre);
    } catch { /* ligne illisible : sans titre */ }
  }
  return { total, ajouts, titres };
}

// Les livres « à classer » (genre ou pays inconnus), pour les nommer : les 5 premiers, et combien en tout
function livresAClasser(db) {
  const sql = `FROM livres l JOIN auteurs a ON a.id = l.auteur_id JOIN genres g ON g.id = l.genre_id
               JOIN pays p ON p.id = l.pays_id JOIN zones z ON z.id = p.zone_id
               WHERE g.nom = 'à classer' OR z.nom = 'À classer'`;
  return {
    total: db.prepare(`SELECT COUNT(*) AS n ${sql}`).get().n,
    livres: db.prepare(`SELECT l.id, l.titre, a.nom AS auteur ${sql} ORDER BY l.id LIMIT 5`).all().map(x => ({ ...x })),
  };
}

/**
 * Remplacer sa bibliothèque par son tableur.
 * @param chemin        le fichier de la base
 * @param fichier       son tableur (.ods)
 * @param lancerImport  async (fichier, travail) → résumé : l'import dans la base de travail (par défaut, ici même)
 * Renvoie le résumé de l'import, avec { avant, apres, sauvegardeAvant, rapport }.
 */
async function remplacerParTableur(db, chemin, fichier, lancerImport = async (f, t) => importerDansTravail(f, t)) {
  if (!fichier || !fs.existsSync(fichier)) throw new ErreurSaisie(t('Ce tableur est introuvable. Vérifiez que la clé USB est bien branchée, puis recommencez.'));
  // Une base de travail laissée par une lecture interrompue (la fenêtre fermée en plein milieu) : on l'efface
  try {
    for (const n of fs.readdirSync(path.dirname(chemin))) {
      if (n.startsWith('tableur-en-cours-')) fs.rmSync(path.join(path.dirname(chemin), n), { force: true });
    }
  } catch { /* le dossier n'existe pas encore */ }
  const travail = path.join(path.dirname(chemin), `tableur-en-cours-${Date.now()}.sqlite`);
  try {
    let resume;
    try {
      resume = await lancerImport(fichier, travail);
    } catch (e) {
      throw new ErreurSaisie(t('Ce tableur n\'a pas pu être lu, et rien n\'a changé ici. {erreur}', { erreur: e.message || '' }).trim());
    }
    if (!resume || !resume.livres) throw new ErreurSaisie(t('Ce tableur ne contient aucun livre : rien n\'a changé ici.'));
    // Ses formats de livres (Réglages) ne viennent pas de son tableur : on les garde
    const r = await sauvegardes.remplacerPar(db, chemin, travail, { raison: 'avant-import', garder: ['formats'] });
    const rapport = ecrireRapport(chemin, resume.texte);
    const { texte, ...sansTexte } = resume;
    return { ...sansTexte, avant: r.avant, apres: r.apres, sauvegardeAvant: r.sauvegardeAvant, rapport, aClasser: livresAClasser(db) };
  } finally {
    effacer(travail);
  }
}

// Le rapport complet de l'import, pour toi (à côté de la base, dans « Rapports d'import »)
function ecrireRapport(chemin, texte) {
  if (!texte) return null;
  try {
    const dossier = path.join(path.dirname(chemin), DOSSIER_RAPPORTS);
    fs.mkdirSync(dossier, { recursive: true });
    const d = new Date();
    const p2 = n => String(n).padStart(2, '0');
    const nom = `rapport_${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}h${p2(d.getMinutes())}-${p2(d.getSeconds())}.md`;
    fs.writeFileSync(path.join(dossier, nom), texte, 'utf8');
    return nom;
  } catch {
    return null; // le rapport est un plus : son absence ne doit rien empêcher
  }
}

const estVide = db => db.prepare('SELECT COUNT(*) AS n FROM livres').get().n === 0
  && db.prepare('SELECT COUNT(*) AS n FROM genres').get().n === 0;

module.exports = { importerDansTravail, resumer, changementsDepuisImport, livresAClasser, remplacerParTableur, estVide, DOSSIER_RAPPORTS };
