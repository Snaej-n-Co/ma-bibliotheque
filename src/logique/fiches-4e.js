'use strict';
// Ses 4e de couverture (version 1.2) : elle les écrit dans LibreOffice, par exemple un fichier par genre
// (« POLICIER FRANCE.odt »…), une fiche par livre : une ligne « AUTEUR Prénom / titre » (surlignée en jaune, ou non),
// puis le texte. Au-dessus, le pays (surligné en bleu, ou en capitales). Le logiciel lit ses fichiers (sans jamais les
// modifier), retrouve chaque livre, et met le texte dans la case « Résumé » (étape 7).
//
// Les règles :
//   - un résumé qu'elle a écrit ou retouché dans le logiciel n'est JAMAIS remplacé (sa source est vide) ;
//   - un résumé venu de ses fichiers, pas retouché depuis, est mis à jour si son texte a changé dans son fichier ;
//   - un résumé trouvé sur Internet est remplacé par le sien seulement si elle le dit ;
//   - une fiche « presque sûre » n'est jamais rangée toute seule (étape 18 bis : « À vérifier ») ;
//   - une sauvegarde avant (api.js), tout s'écrit en une fois, et tout se défait en une fois (action « 4e »).
//
// Ce qui est retenu (dans la table « reglages », clé « fiches-4e » ; pas de migration) :
//   { livres: { id: empreinte du texte écrit }, choix: { clé de la fiche: id du livre | 'laisse' } }
// Une empreinte qui ne correspond plus au résumé du livre veut dire qu'il a changé depuis : ce n'est plus « son fichier ».

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { paragraphes } = require('./odt');
const L = require('./livres');
const { t, tn } = require('../interface/langue');

const CLE = 'fiches-4e';
const CLE_DOSSIER = 'fiches-4e-dossier';
const CLE_PASSEES = 'fiches-4e-passees'; // « Passer (la revoir plus tard) » : ces fiches reviennent à la fin de la liste
const SEUIL_SUR = 0.85;     // la ressemblance des titres à partir de laquelle le livre est trouvé tout seul
const SEUIL_DOUTE = 0.6;    // en dessous : pas retrouvé ; entre les deux : « à vérifier »
const FICHIERS_MAX = 3000;  // un dossier trop vaste (tout le disque) : on s'arrête
const TAILLE_FICHIER_MAX = 50 * 1024 * 1024;
const PROFONDEUR_MAX = 8;
const MAX_RESUME = 15000;  // la taille de la case « Résumé » (livres.js) : au-delà, le texte est coupé par « … »
const borner = texte => (texte.length > MAX_RESUME ? `${texte.slice(0, MAX_RESUME - 2)} …` : texte);

// Les couleurs de surlignage de LibreOffice : le jaune des fiches, le bleu des pays (les plus courantes)
const JAUNES = new Set(['#ffff6d', '#ffff00', '#ffffa6', '#ffffe0', '#ffffd7', '#fffacd', '#fafad2']);
const BLEUS = new Set(['#dee6ef', '#b4c7dc', '#b0e0e6', '#add8e6', '#b0c4de', '#afeeee', '#87ceeb']);

// ---------------------------------------------------------------- reconnaître les fiches
const MAJ = /\p{Lu}/u;
/** Une ligne « AUTEUR Prénom / titre » ? (jaune : la ligne est surlignée en jaune) */
function estEntete(ligne, jaune) {
  if (!ligne || ligne.length > 200) return false;
  const m = /^(?:Mme |M\. )?(\p{Lu}[\p{Lu}.'’-]+)([^/]{0,70})\/\s*\S/u.exec(ligne);
  if (m && [...m[1]].filter(c => MAJ.test(c)).length >= 2) return true;
  if (jaune && ligne.includes(' / ')) return true;
  if (jaune && /^(?:Mme |M\. )?\p{Lu}{2}[\p{Lu}'’-]*(?![\p{L}\p{N}_])/u.test(ligne)) return true;
  return false;
}

const unir = s => String(s).replace(/\s+/g, ' ').trim();
// « _POLICIER FRANCE » → « POLICIER FRANCE »
const nomLisible = rel => rel.split('/').map(x => x.replace(/\.odt$/i, '').replace(/^_+/, '').trim()).filter(Boolean);

/** Les fiches d'un fichier : [{ fichier, nomFichier, section, entete, texte }] ; rel : son chemin dans le dossier. */
function fichesDuFichier(octets, rel) {
  const noms = nomLisible(rel);
  const fiches = [];
  let section = null;
  let fiche = null;
  for (const p of paragraphes(octets)) {
    const lignes = p.texte.split('\n');
    const premiere = unir(lignes[0]);
    const tout = unir(p.texte);
    const jaune = JAUNES.has(p.fond);
    if (p.titre || BLEUS.has(p.fond) || (jaune && tout.length < 200 && /^[\p{Lu}'’ -]+$/u.test(tout))) {
      section = tout;
      fiche = null;
      continue;
    }
    if (estEntete(premiere, jaune)) {
      fiche = { fichier: rel, nomFichier: noms[noms.length - 1] || rel, chemin: noms.join(' › '), section, entete: premiere, lignes: [] };
      fiches.push(fiche);
      const reste = lignes.slice(1).join('\n').trim();
      if (reste) fiche.lignes.push(reste);
      continue;
    }
    if (fiche) fiche.lignes.push(p.texte.trim()); // un texte avant la première fiche (le titre du fichier) est laissé
  }
  return fiches.map(({ lignes, ...f }) => ({ ...f, texte: lignes.join('\n').trim() }));
}

/** Les .odt d'un dossier (et de ses sous-dossiers), dans l'ordre : [{ chemin, rel }]. */
function listerOdt(dossier) {
  const r = [];
  const visiter = (d, profondeur) => {
    if (profondeur > PROFONDEUR_MAX || r.length >= FICHIERS_MAX) return;
    let entrees;
    try { entrees = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    entrees.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    for (const e of entrees) {
      if (r.length >= FICHIERS_MAX) return;
      if (e.name.startsWith('.') || e.name.startsWith('~')) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) visiter(p, profondeur + 1);
      else if (e.isFile() && /\.odt$/i.test(e.name)) r.push({ chemin: p, rel: path.relative(dossier, p).split(path.sep).join('/') });
    }
  };
  visiter(dossier, 0);
  return r;
}

/**
 * Lire tout un dossier, sans figer la fenêtre (une pause entre deux fichiers).
 * avancement({ lus, total }) ; renvoie { fichiers, fiches, illisibles: [nom] }.
 */
async function lireDossier(dossier, { avancement } = {}) {
  const liste = listerOdt(dossier);
  const fiches = [];
  const illisibles = [];
  let lus = 0;
  for (const f of liste) {
    if (avancement) avancement({ lus, total: liste.length });
    await new Promise(r => setImmediate(r));
    try {
      if (fs.statSync(f.chemin).size > TAILLE_FICHIER_MAX) throw new Error('trop gros');
      fiches.push(...fichesDuFichier(fs.readFileSync(f.chemin), f.rel));
    } catch {
      illisibles.push(nomLisible(f.rel).join(' › '));
    }
    lus++;
  }
  if (avancement) avancement({ lus, total: liste.length });
  return { fichiers: liste.length, fiches, illisibles };
}

// ---------------------------------------------------------------- retrouver les livres
const norm = s => String(s ?? '').replace(/[œŒ]/g, 'oe').replace(/[æÆ]/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// « AUTEUR Prénom / titre » → [auteur, titre] (le premier séparateur : « / », « : », « – » ou « - »)
function couper(entete) {
  const m = /^(.*?)\s*(?:\/|:| – | - )\s*(.*)$/.exec(entete);
  if (m) return [m[1], m[2]];
  const m2 = /^((?:Mme |M\. )?[\p{Lu}'’ -]{2,}(?: \p{Lu}[\p{Ll}'’-]+)*)\s+(.*)$/u.exec(entete);
  return m2 ? [m2[1], m2[2]] : [entete, ''];
}

// La ressemblance de deux textes, de 0 à 1 : 2 × (les lettres en commun, par blocs) / (les deux longueurs), comme
// difflib.SequenceMatcher de Python (Ratcliff et Obershelp), avec lequel les seuils ont été mesurés.
function ressemblance(a, b) {
  if (!a.length && !b.length) return 1;
  const positions = new Map();
  for (let j = 0; j < b.length; j++) {
    if (!positions.has(b[j])) positions.set(b[j], []);
    positions.get(b[j]).push(j);
  }
  let total = 0;
  const pile = [[0, a.length, 0, b.length]];
  while (pile.length) {
    const [alo, ahi, blo, bhi] = pile.pop();
    let bi = alo;
    let bj = blo;
    let bk = 0;
    let longueurs = new Map();
    for (let i = alo; i < ahi; i++) {
      const nouvelles = new Map();
      for (const j of positions.get(a[i]) || []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (longueurs.get(j - 1) || 0) + 1;
        nouvelles.set(j, k);
        if (k > bk) { bi = i - k + 1; bj = j - k + 1; bk = k; }
      }
      longueurs = nouvelles;
    }
    if (bk) {
      total += bk;
      if (alo < bi && blo < bj) pile.push([alo, bi, blo, bj]);
      if (bi + bk < ahi && bj + bk < bhi) pile.push([bi + bk, ahi, bj + bk, bhi]);
    }
  }
  return (2 * total) / (a.length + b.length);
}

/** Ce qu'il faut pour retrouver les livres : les auteurs (nom simplifié → ids) et leurs livres. */
function index(db) {
  const auteurs = new Map();
  for (const a of db.prepare('SELECT id, nom FROM auteurs').all()) {
    const n = norm(a.nom);
    if (!n) continue;
    if (!auteurs.has(n)) auteurs.set(n, []);
    auteurs.get(n).push(a.id);
  }
  const livres = new Map();
  for (const l of db.prepare(`SELECT l.id, l.auteur_id AS auteurId, l.titre, a.nom AS auteur, p.nom AS pays
                              FROM livres l JOIN auteurs a ON a.id = l.auteur_id JOIN pays p ON p.id = l.pays_id`).all()) {
    if (!livres.has(l.auteurId)) livres.set(l.auteurId, []);
    livres.get(l.auteurId).push({ ...l, n: norm(l.titre) });
  }
  return { auteurs, livres, noms: [...auteurs.keys()] };
}

/** Le livre d'une fiche : { statut: 'trouve' | 'douteux' | 'introuvable', livre, score, raison }. */
function retrouver(ix, fiche) {
  const [a, titre] = couper(fiche.entete);
  const na = norm(a);
  let ids = ix.auteurs.get(na);
  if (!ids && na) {
    // Le nom seul, ou avec un prénom écrit autrement : un seul auteur possible
    const premier = na.split(' ')[0];
    const candidats = ix.noms.filter(k => k.split(' ')[0] === premier && (!na.includes(' ') || k.startsWith(na) || na.startsWith(k)));
    if (candidats.length === 1) ids = ix.auteurs.get(candidats[0]);
  }
  if (!ids) return { statut: 'introuvable', raison: 'auteur', livre: null, score: 0 };
  const nt = norm(titre);
  const section = norm(fiche.section);
  let meilleur = null;
  let score = 0;
  if (nt) {
    for (const id of ids) {
      for (const l of ix.livres.get(id) || []) {
        let s;
        if (l.n === nt) s = 1;
        else if (l.n.startsWith(nt) || nt.startsWith(l.n)) s = 0.95;
        else s = ressemblance(nt, l.n);
        // À égalité, le livre rangé dans le pays de la fiche
        if (s > score || (s === score && meilleur && section && norm(l.pays) === section && norm(meilleur.pays) !== section)) { score = s; meilleur = l; }
      }
    }
  }
  if (meilleur && score >= SEUIL_SUR) return { statut: 'trouve', livre: meilleur, score, auteurIds: ids };
  if (meilleur && score >= SEUIL_DOUTE) return { statut: 'douteux', livre: meilleur, score, auteurIds: ids };
  return { statut: 'introuvable', raison: 'titre', livre: null, score, auteurIds: ids };
}

// ---------------------------------------------------------------- ce qui est retenu
const empreinte = texte => crypto.createHash('sha1').update(unir(texte), 'utf8').digest('hex').slice(0, 16);
const cleFiche = f => `${f.fichier}|${norm(f.entete)}`;

function lireRetenu(db) {
  try {
    const v = db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(CLE)?.valeur;
    const o = v ? JSON.parse(v) : null;
    if (o && typeof o === 'object') return { livres: o.livres && typeof o.livres === 'object' ? o.livres : {}, choix: o.choix && typeof o.choix === 'object' ? o.choix : {} };
  } catch { /* abîmé : on repart de rien (rien n'est perdu : les résumés sont dans les livres) */ }
  return { livres: {}, choix: {} };
}
function ecrireRetenu(db, valeur) {
  if (valeur == null) db.prepare('DELETE FROM reglages WHERE cle = ?').run(CLE);
  else db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur').run(CLE, valeur);
}

/** Le résumé de ce livre vient-il de ses fichiers, sans avoir été retouché depuis ? (l : une ligne de la table livres) */
function estDuFichier(db, l, retenu = lireRetenu(db)) {
  return !!(l && l.resume_source && String(l.resume || '').trim() && retenu.livres[l.id] === empreinte(l.resume));
}

/** Combien de résumés viennent de ses fichiers (pour la question de « Reprendre mon tableur à jour »). */
function combien(db) {
  const retenu = lireRetenu(db);
  const ids = Object.keys(retenu.livres);
  if (!ids.length) return 0;
  let n = 0;
  const lire = db.prepare('SELECT id, resume, resume_source FROM livres WHERE id = ?');
  for (const id of ids) if (estDuFichier(db, lire.get(Number(id)), retenu)) n++;
  return n;
}

// ---------------------------------------------------------------- ce qui va se passer
/** Chaque fiche et le livre retrouvé (le plus long à calculer : gardé tant qu'on ne relit pas ses fichiers). */
function apparier(db, lecture) {
  const ix = index(db);
  return lecture.fiches.map(fiche => ({ fiche, cle: cleFiche(fiche), r: retrouver(ix, fiche) }));
}

// Le choix qu'elle a fait pour une fiche (étape 18 bis) : 'laisse', ou ses livres (un, ou plusieurs : des tomes)
const livresChoisis = (db, choix) => [...new Set([].concat(choix).map(Number))].filter(id => Number.isInteger(id) && id > 0 && L.ligne(db, id));

/**
 * Pour chaque livre retrouvé, ce qui va se passer ; les fiches douteuses et pas retrouvées, à part.
 * paires : apparier(db, lecture), qu'on peut réutiliser ; seulement : préparer seulement ces livres (un choix de « À vérifier »).
 * Renvoie { aEcrire: [{ livreId, texte, fiche, action }], compteurs, douteux: [...], introuvables: [...], ... }.
 */
function analyser(db, lecture, paires = apparier(db, lecture), { seulement = null } = {}) {
  const retenu = lireRetenu(db);
  const parLivre = new Map();
  const livresVus = new Set();
  const douteux = [];
  const introuvables = [];
  let sansTexte = 0;
  let laissees = 0;
  let avecLivre = 0; // les fiches avec un texte qui vont dans un livre (plusieurs peuvent aller au même livre)
  let plusieurs = 0; // les fiches qu'elle a mises dans plusieurs livres (des tomes)
  const ajouter = (id, fiche) => {
    avecLivre++;
    livresVus.add(id);
    if (seulement && !seulement.has(id)) return;
    if (!parLivre.has(id)) parLivre.set(id, []);
    parLivre.get(id).push(fiche);
  };
  for (const { fiche, cle, r } of paires) {
    // Ce qu'elle a déjà dit pour cette fiche (étape 18 bis : « À vérifier ») passe avant ce que le logiciel a trouvé
    const choix = retenu.choix[cle];
    if (choix === 'laisse') { laissees++; continue; }
    const ids = choix != null ? livresChoisis(db, choix) : [];
    if (ids.length) {
      if (!fiche.texte) { sansTexte++; continue; }
      if (ids.length > 1) plusieurs++;
      for (const id of ids) ajouter(id, fiche);
      continue;
    }
    if (!fiche.texte) { sansTexte++; continue; } // (avant le reste : une fiche sans texte n'est pas « à vérifier »)
    if (r.statut === 'douteux') { douteux.push({ fiche, livre: r.livre }); continue; }
    if (r.statut === 'introuvable') { introuvables.push({ fiche, raison: r.raison }); continue; }
    ajouter(r.livre.id, fiche);
  }
  const compteurs = { nouveaux: 0, majs: 0, identiques: 0, siens: 0, internet: 0 };
  const aEcrire = [];
  const lire = db.prepare('SELECT id, titre, resume, resume_source FROM livres WHERE id = ?');
  for (const [livreId, fiches] of parLivre) {
    // Plusieurs fiches pour un même livre (un recueil) : bout à bout, coupées à la taille de la case « Résumé »
    const texte = borner(fiches.map(f => f.texte).join('\n'));
    const l = lire.get(livreId);
    const actuel = String(l.resume || '').trim();
    let action;
    if (!actuel) action = 'nouveau';
    else if (unir(actuel) === unir(texte)) action = 'identique';
    else if (!l.resume_source) action = 'sien';           // écrit (ou retouché) par elle : jamais remplacé
    else if (estDuFichier(db, l, retenu)) action = 'maj';  // venu de son fichier, et son fichier a changé
    else action = 'internet';                              // trouvé sur Internet : seulement si elle le dit
    compteurs[{ nouveau: 'nouveaux', maj: 'majs', identique: 'identiques', sien: 'siens', internet: 'internet' }[action]]++;
    if (['nouveau', 'maj', 'internet'].includes(action)) aEcrire.push({ livreId, titre: l.titre, texte, fiche: fiches[0], action });
  }
  return {
    fichiers: lecture.fichiers, fiches: lecture.fiches.length, illisibles: lecture.illisibles,
    aEcrire, compteurs, douteux, introuvables, sansTexte, laissees, plusieurs,
    // Les fiches qui complètent une autre fiche du même livre (un recueil, des tomes) : pour que les chiffres tombent juste
    fusionnees: avecLivre - livresVus.size,
  };
}

// ---------------------------------------------------------------- écrire, défaire
const dateFr = iso => iso.slice(0, 10).split('-').reverse().join('/');

// Écrire des lignes de analyser() ; retenu est mis à jour (les empreintes). Renvoie { avant, n }.
function ecrireLignes(db, lignes, retenu, quand) {
  const lire = db.prepare('SELECT id, resume, resume_source FROM livres WHERE id = ?');
  const changer = db.prepare('UPDATE livres SET resume = ?, resume_source = ?, modifie_le = ? WHERE id = ?');
  const avant = [];
  const n = { ajoutes: 0, majs: 0, internet: 0 };
  for (const e of lignes) {
    const l = lire.get(e.livreId);
    if (!l) continue;
    const { texte } = e; // déjà coupé à la taille de la case (analyser)
    avant.push({ id: l.id, resume: l.resume, resume_source: l.resume_source });
    changer.run(texte, t('votre fichier « {fichier} », repris le {date}', { fichier: e.fiche.nomFichier, date: dateFr(quand) }), quand, l.id);
    retenu.livres[l.id] = empreinte(texte);
    n[{ nouveau: 'ajoutes', maj: 'majs', internet: 'internet' }[e.action]]++;
  }
  return { avant, n };
}
const retenuBrut = db => db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(CLE)?.valeur ?? null;

/** Écrire les résumés, en une seule fois ; une seule action « 4e » dans l'historique. */
function ecrire(db, analyse, { remplacerInternet = false } = {}) {
  const choisis = analyse.aEcrire.filter(e => e.action !== 'internet' || remplacerInternet);
  if (!choisis.length) return { ajoutes: 0, majs: 0, internet: 0 };
  const quand = new Date().toISOString();
  return L.enTransaction(db, () => {
    const retenuAvant = retenuBrut(db);
    const retenu = lireRetenu(db);
    const { avant, n } = ecrireLignes(db, choisis, retenu, quand);
    ecrireRetenu(db, JSON.stringify(retenu));
    const total = n.ajoutes + n.majs + n.internet;
    L.noter(db, '4e', tn(total, 'Vos 4e de couverture reprises : {n} résumé', 'Vos 4e de couverture reprises : {n} résumés'),
      { livres: avant, retenu: retenuAvant }, { titre: tn(total, '{n} résumé', '{n} résumés'), n: total });
    return n;
  });
}

/**
 * « À vérifier » (étape 18 bis) : ce qu'elle dit d'une fiche. valeur : 'laisse', ou les livres de cette fiche (des ids ;
 * plusieurs pour des tomes). Le texte va tout de suite dans ces livres, sauf dans un résumé qu'elle a écrit elle-même ;
 * un résumé d'Internet est remplacé (c'est elle qui a choisi). Une action « 4e-choix » dans l'historique, défaisable.
 * Renvoie { ecrits, gardes: [titres des livres dont son résumé est gardé], titres, laisse }.
 */
function choisir(db, lecture, paires, cle, valeur) {
  const paire = paires.find(p => p.cle === cle);
  if (!paire) throw new L.ErreurSaisie(t('Cette fiche n\'est plus dans vos fichiers : relisez-les.'));
  const laisse = valeur === 'laisse';
  const ids = laisse ? [] : livresChoisis(db, valeur).slice(0, 20);
  if (!laisse && !ids.length) throw new L.ErreurSaisie(t('Cochez d\'abord le livre de cette fiche, ou cherchez-le.'));
  const quand = new Date().toISOString();
  return L.enTransaction(db, () => {
    const retenuAvant = retenuBrut(db);
    const retenu = lireRetenu(db);
    retenu.choix[cle] = laisse ? 'laisse' : ids;
    ecrireRetenu(db, JSON.stringify(retenu));
    const passees = lirePassees(db);
    if (passees.includes(cle)) ecrirePassees(db, passees.filter(c => c !== cle));
    let avant = [];
    let ecrits = 0;
    const gardes = [];
    const titres = ids.map(id => L.ligne(db, id).titre);
    if (ids.length) {
      const a = analyser(db, lecture, paires, { seulement: new Set(ids) });
      const res = ecrireLignes(db, a.aEcrire, retenu, quand);
      avant = res.avant;
      ecrits = avant.length;
      ecrireRetenu(db, JSON.stringify(retenu));
      const ecritsIds = new Set(a.aEcrire.map(e => e.livreId));
      for (const id of ids) {
        const l = L.ligne(db, id);
        if (!ecritsIds.has(id) && String(l.resume || '').trim() && !l.resume_source) gardes.push(l.titre);
      }
    }
    L.noter(db, '4e-choix', laisse ? t('Fiche laissée de côté : « {fiche} »', { fiche: paire.fiche.entete })
      : t('Fiche rangée : « {fiche} » → {livres}', { fiche: paire.fiche.entete, livres: titres.map(x => `« ${x} »`).join(', ') }),
    { livres: avant, retenu: retenuAvant }, { titre: paire.fiche.entete });
    return { ecrits, gardes, titres, laisse };
  });
}

/** « Défaire » l'action « 4e » ou « 4e-choix » : les résumés d'avant, et ce qui était retenu avant. */
function annuler(db, avant) {
  const remettre = db.prepare('UPDATE livres SET resume = ?, resume_source = ? WHERE id = ?');
  for (const l of avant.livres || []) remettre.run(l.resume ?? '', l.resume_source ?? '', l.id);
  ecrireRetenu(db, avant.retenu ?? null);
}

// ---------------------------------------------------------------- « À vérifier » (étape 18 bis)
// Un livre, pour l'écran : son titre, son auteur, où il est rangé ; s'il a déjà un résumé, et d'où il vient
function lecteurLivres(db) {
  const retenu = lireRetenu(db);
  const lire = db.prepare(`SELECT l.id, l.titre, a.nom AS auteur, l.type, g.nom AS genre, p.nom AS pays, l.resume, l.resume_source
                           FROM livres l JOIN auteurs a ON a.id = l.auteur_id JOIN genres g ON g.id = l.genre_id JOIN pays p ON p.id = l.pays_id
                           WHERE l.id = ?`);
  return id => {
    const l = lire.get(id);
    if (!l) return null;
    const resume = !String(l.resume || '').trim() ? null : !l.resume_source ? 'sien' : estDuFichier(db, l, retenu) ? 'fichier' : 'internet';
    return { id: l.id, titre: l.titre, auteur: l.auteur, type: l.type, ou: `${l.genre} › ${l.pays}`, resume };
  };
}

// Les fiches qu'elle a passées, dans l'ordre où elle les a passées
function lirePassees(db) {
  try {
    const v = JSON.parse(db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(CLE_PASSEES)?.valeur || '[]');
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
function ecrirePassees(db, liste) {
  db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur')
    .run(CLE_PASSEES, JSON.stringify(liste.slice(-2000)));
}
/** « Passer » : la fiche va à la fin de la liste (elle reviendra après les autres). */
function passer(db, cle) {
  ecrirePassees(db, [...lirePassees(db).filter(c => c !== cle), String(cle)]);
}

/**
 * Les fiches à vérifier, dans l'ordre de ses fichiers : d'abord ce que le logiciel propose (douteux), puis les fiches
 * pas retrouvées, puis celles qu'elle a passées. Pour chacune : le début du texte, le livre proposé, et les autres
 * livres de cet auteur (des tomes).
 */
function aVerifier(db, paires) {
  const retenu = lireRetenu(db);
  const passees = lirePassees(db);
  const rangPassee = new Map(passees.map((c, i) => [c, i]));
  const ix = index(db);
  const info = lecteurLivres(db);
  const douteux = [];
  const introuvables = [];
  for (const { fiche, cle, r } of paires) {
    if (retenu.choix[cle] != null || r.statut === 'trouve' || !fiche.texte) continue;
    const [, titre] = couper(fiche.entete);
    const nt = norm(titre);
    // Les autres livres de cet auteur, les plus proches d'abord : quand un livre est proposé, seulement les proches
    // (les autres tomes) ; sinon, tous (jusqu'à 12)
    const autres = (r.auteurIds || []).flatMap(id => ix.livres.get(id) || [])
      .filter(l => !r.livre || l.id !== r.livre.id)
      .map(l => ({ l, s: nt ? ressemblance(nt, l.n) : 0 }))
      .filter(x => !r.livre || x.s >= 0.5)
      .sort((a, b) => b.s - a.s || a.l.titre.localeCompare(b.l.titre, 'fr'))
      .slice(0, r.livre ? 6 : 12)
      .map(x => info(x.l.id));
    const item = {
      cle, chemin: fiche.chemin, entete: fiche.entete, debut: fiche.texte.length > 300 ? `${fiche.texte.slice(0, 300).trim()} …` : fiche.texte,
      passee: rangPassee.has(cle),
      statut: r.statut, raison: r.raison || null, propose: r.livre ? info(r.livre.id) : null, autres, cherche: titre || fiche.entete,
    };
    (r.statut === 'douteux' ? douteux : introuvables).push(item);
  }
  const choix = Object.values(retenu.choix);
  // Les fiches passées à la fin, dans l'ordre où elle les a passées
  const liste = [...douteux, ...introuvables];
  const enAttente = liste.filter(x => !x.passee);
  const passeesIci = liste.filter(x => x.passee).sort((a, b) => rangPassee.get(a.cle) - rangPassee.get(b.cle));
  return {
    liste: [...enAttente, ...passeesIci], douteux: douteux.length, passees: passeesIci.length,
    faites: choix.filter(c => c !== 'laisse').length, laissees: choix.filter(c => c === 'laisse').length,
  };
}

/** « Chercher un autre livre » : ses livres dont l'auteur et le titre contiennent tous ces mots (30 au plus). */
function chercherLivres(db, texte) {
  const mots = norm(texte).split(' ').filter(m => m.length > 1).slice(0, 8);
  if (!mots.length) return [];
  const info = lecteurLivres(db);
  const ids = [];
  for (const l of db.prepare('SELECT l.id, l.titre, a.nom AS auteur FROM livres l JOIN auteurs a ON a.id = l.auteur_id ORDER BY a.nom, l.titre').iterate()) {
    const n = ` ${norm(l.auteur)} ${norm(l.titre)} `;
    if (mots.every(m => n.includes(m))) ids.push(l.id);
    if (ids.length >= 30) break;
  }
  return ids.map(info);
}

// ---------------------------------------------------------------- le rapport (un fichier, à côté de la base)
function rapport(analyse, dossier) {
  const c = analyse.compteurs;
  const lignes = [
    `# ${t('Vos 4e de couverture : le rapport')}`, '',
    t('Dossier : {dossier}', { dossier }), '',
    `- ${tn(analyse.fichiers, '{n} fichier lu', '{n} fichiers lus')}, ${tn(analyse.fiches, '{n} fiche', '{n} fiches')}`,
    `- ${tn(c.nouveaux, '{n} résumé à ajouter', '{n} résumés à ajouter')}`,
    `- ${tn(c.majs, '{n} résumé à mettre à jour', '{n} résumés à mettre à jour')}`,
    `- ${tn(c.identiques, '{n} résumé déjà à jour', '{n} résumés déjà à jour')}`,
    `- ${tn(c.siens, '{n} résumé écrit par vous dans le logiciel : gardé', '{n} résumés écrits par vous dans le logiciel : gardés')}`,
    `- ${tn(c.internet, '{n} résumé trouvé sur Internet', '{n} résumés trouvés sur Internet')}`,
    `- ${tn(analyse.sansTexte, '{n} fiche sans texte', '{n} fiches sans texte')}`,
    `- ${tn(analyse.fusionnees, '{n} fiche mise bout à bout avec une autre fiche du même livre', '{n} fiches mises bout à bout avec une autre fiche du même livre')}`,
  ];
  if (analyse.illisibles.length) lignes.push('', `## ${t('Les fichiers qui n\'ont pas pu être lus')}`, '', ...analyse.illisibles.map(n => `- ${n}`));
  lignes.push('', `## ${t('À vérifier ({n}) : la fiche, puis le livre trouvé', { n: analyse.douteux.length })}`, '');
  for (const d of analyse.douteux) lignes.push(`- ${d.fiche.chemin} : « ${d.fiche.entete} » → « ${d.livre.titre} » (${d.livre.auteur})`);
  lignes.push('', `## ${t('Pas retrouvées ({n})', { n: analyse.introuvables.length })}`, '');
  for (const d of analyse.introuvables) {
    lignes.push(`- ${d.fiche.chemin} : « ${d.fiche.entete} » ${d.raison === 'auteur' ? t('(auteur pas reconnu)') : t('(titre pas reconnu)')}`);
  }
  return `${lignes.join('\n')}\n`;
}

// ---------------------------------------------------------------- pour api.js
/**
 * Les fonctions de l'écran. env : { choisirDossier4e, montrerFichier } ; chemin() : le fichier de la base ;
 * sauvegarder(raison) : une sauvegarde avant d'écrire.
 */
function creerFiches4e(db, env, { chemin, avecFichier, sauvegarder }) {
  let analyse = null;    // ce qui a été lu, en attente de « Oui » : il ne vient jamais de l'écran
  let dossierLu = null;
  let avancement = null;
  let enCours = false;
  let dernierRapport = null;
  let memoire = null;    // la dernière lecture de ses fichiers et les livres retrouvés, pour « À vérifier »
  const dossierRetenu = () => db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(CLE_DOSSIER)?.valeur || null;

  const ecrireRapport = texte => {
    if (!avecFichier()) return null;
    try {
      const d = path.join(path.dirname(chemin()), require('./reprise').DOSSIER_RAPPORTS);
      fs.mkdirSync(d, { recursive: true });
      const q = new Date();
      const p2 = n => String(n).padStart(2, '0');
      const nom = `4e-de-couverture_${q.getFullYear()}-${p2(q.getMonth() + 1)}-${p2(q.getDate())}_${p2(q.getHours())}h${p2(q.getMinutes())}-${p2(q.getSeconds())}.md`;
      fs.writeFileSync(path.join(d, nom), texte, 'utf8');
      dernierRapport = path.join(d, nom);
      return nom;
    } catch {
      return null;
    }
  };

  return {
    fiches4eEtat: () => ({ dossier: dossierRetenu(), avancement, enCours, resumes: combien(db) }),

    // Lire ses fichiers (autre : choisir un autre dossier), puis dire ce qui va se passer. Rien n'est écrit.
    async fiches4eLire(autre) {
      if (enCours) return { erreur: t('Vos fichiers sont déjà en train d\'être lus : patientez un instant.') };
      let dossier = autre ? null : dossierRetenu();
      if (dossier && !fs.existsSync(dossier)) return { erreur: t('Le dossier « {dossier} » est introuvable : choisissez-le de nouveau avec « Choisir un autre dossier… ».', { dossier }), introuvable: true };
      if (!dossier) {
        if (!env.choisirDossier4e) return { erreur: t('Choisir un dossier n\'est pas possible ici.') };
        dossier = await env.choisirDossier4e();
        if (!dossier) return { annule: true };
      }
      enCours = true;
      analyse = null;
      try {
        const lecture = await lireDossier(dossier, { avancement: a => { avancement = a; } });
        if (!lecture.fichiers) return { erreur: t('Ce dossier ne contient aucun fichier LibreOffice (.odt). Choisissez le dossier qui contient vos fichiers de 4e de couverture.'), dossier };
        if (!lecture.fiches.length) return { erreur: t('Aucune fiche « AUTEUR Prénom / titre » n\'a été trouvée dans ce dossier. Est-ce bien celui de vos 4e de couverture ?'), dossier };
        db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur').run(CLE_DOSSIER, dossier);
        const paires = apparier(db, lecture);
        memoire = { dossier, lecture, paires };
        analyse = analyser(db, lecture, paires);
        dossierLu = dossier;
        const nomRapport = analyse.douteux.length || analyse.introuvables.length || analyse.illisibles.length ? ecrireRapport(rapport(analyse, dossier)) : null;
        return {
          dossier, fichiers: analyse.fichiers, fiches: analyse.fiches, illisibles: analyse.illisibles, ...analyse.compteurs,
          douteux: analyse.douteux.length, introuvables: analyse.introuvables.length, sansTexte: analyse.sansTexte,
          fusionnees: analyse.fusionnees, laissees: analyse.laissees, plusieurs: analyse.plusieurs, rapport: nomRapport,
        };
      } finally {
        enCours = false;
        avancement = null;
      }
    },

    // « Oui, reprendre mes 4e de couverture » : une sauvegarde, puis tout en une fois
    async fiches4eEcrire(options) {
      if (!analyse) return { erreur: t('Lisez d\'abord vos fichiers.') };
      const a = analyse;
      analyse = null;
      const remplacerInternet = !!(options && options.remplacerInternet);
      if (!a.aEcrire.some(e => e.action !== 'internet' || remplacerInternet)) return { ajoutes: 0, majs: 0, internet: 0, defaire: L.etatDefaire(db) };
      if (avecFichier()) await sauvegarder('avant-resumes');
      const n = ecrire(db, a, { remplacerInternet });
      return { ...n, dossier: dossierLu, defaire: L.etatDefaire(db) };
    },

    // « À vérifier » (étape 18 bis) : les fiches presque sûres, puis celles pas retrouvées. Ses fichiers sont relus
    // s'ils ne l'ont pas été depuis le lancement (le dossier retenu).
    async fiches4eAVerifier() {
      if (!memoire) {
        if (enCours) return { erreur: t('Vos fichiers sont déjà en train d\'être lus : patientez un instant.') };
        const dossier = dossierRetenu();
        if (!dossier) return { erreur: t('Reprenez d\'abord vos 4e de couverture.') };
        if (!fs.existsSync(dossier)) return { erreur: t('Le dossier « {dossier} » est introuvable : choisissez-le de nouveau avec « Choisir un autre dossier… ».', { dossier }) };
        enCours = true;
        try {
          const lecture = await lireDossier(dossier, { avancement: a => { avancement = a; } });
          memoire = { dossier, lecture, paires: apparier(db, lecture) };
        } finally {
          enCours = false;
          avancement = null;
        }
      }
      return aVerifier(db, memoire.paires);
    },
    // Ce qu'elle dit d'une fiche : ses livres (des ids), ou « laisse »
    fiches4eChoisir(cle, valeur) {
      if (!memoire) return { erreur: t('Lisez d\'abord vos fichiers.') };
      const v = valeur === 'laisse' ? 'laisse' : Array.isArray(valeur) ? valeur : [valeur];
      try {
        return { ...choisir(db, memoire.lecture, memoire.paires, String(cle), v), defaire: L.etatDefaire(db) };
      } catch (e) {
        if (e instanceof L.ErreurSaisie) return { erreur: e.message };
        throw e;
      }
    },
    fiches4eChercherLivres: texte => chercherLivres(db, String(texte ?? '').slice(0, 200)),
    // « Passer (la revoir plus tard) » : la fiche va à la fin de la liste
    fiches4ePasser(cle) {
      if (!memoire || !memoire.paires.some(p => p.cle === String(cle))) return { erreur: t('Cette fiche n\'est plus dans vos fichiers : relisez-les.') };
      passer(db, String(cle));
      return { ok: true };
    },

    fiches4eMontrerRapport() {
      if (!dernierRapport || !env.montrerFichier) return { erreur: t('Aucun rapport à montrer.') };
      env.montrerFichier(dernierRapport);
      return { ok: true };
    },
  };
}

module.exports = {
  creerFiches4e, lireDossier, fichesDuFichier, estEntete, couper, ressemblance, norm, retrouver, index, apparier, analyser, ecrire, annuler,
  choisir, aVerifier, chercherLivres, cleFiche, passer,
  estDuFichier, combien, rapport, empreinte, lireRetenu, CLE, MAX_RESUME,
};
