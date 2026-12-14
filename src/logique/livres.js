'use strict';
// Ajouter, modifier, supprimer un livre, « Je l'ai acheté », et tout défaire.
// Chaque action est écrite tout de suite dans la base (une seule transaction), avec une ligne d'historique
// qui garde l'état d'avant et d'après. « Défaire » remet l'état d'avant, en partant de la plus récente.

const { cle, comparerTexte, nettoyer } = require('./texte');
const { comparerAuteurTitre } = require('./classement');
const { t: trad } = require('../interface/langue'); // trad : ce fichier a déjà des « t » (titres, textes)

const TYPES = ['papier', 'numerique', 'envie'];
const SEXES = ['', 'H', 'F', 'O'];
// Une pile de livres : toutes ses actions portent le même « groupe » dans l'historique (« pile- » et un nombre).
const GROUPE = /^pile-\d{10,16}$/;
// « classement » (Mon classement) et « auteur » (la fiche d'un auteur) se défont en remettant les lignes d'avant.
// « formats » (ses formats de livres) et « protege » (le format ou l'épaisseur d'un livre) : étape 8 ;
// « internet » (les infos d'une édition trouvées sur Internet, gardées ou effacées) : étape 9
// « feuille » : la feuille des protège-livres (ajouter, retirer, vider, retoucher, imprimés)
// « media » : un album ou un film (ajouté, modifié, supprimé, acheté : étape 16, media.js)
const DEFAISABLES = new Set(['ajout', 'modification', 'suppression', 'achat', 'classement', 'auteur', 'fiche', 'formats', 'protege', 'feuille', 'internet', 'media', '4e', '4e-choix']);
const TABLES_DEFAISABLES = new Set(['genres', 'zones', 'pays', 'auteurs', 'livres', 'formats', 'feuille_protege']);
// Les colonnes d'un livre, gardées telles quelles dans l'historique pour pouvoir les remettre.
// (Une ligne d'historique plus ancienne peut ne pas avoir les dernières colonnes : on remet seulement celles qu'elle a.)
const COLONNES = ['id', 'auteur_id', 'titre', 'edition', 'genre_id', 'genre_detail', 'pays_id', 'origine', 'type',
  'date_achat', 'prix_centimes', 'premiere_edition', 'periode', 'ordre_titre', 'cree_le', 'modifie_le',
  'resume', 'resume_source', 'notes', 'format_id', 'epaisseur_mm', 'protege_imprime_le',
  'editeur', 'annee_edition', 'collection', 'isbn', 'pages', 'hauteur_cm', 'ark_bnf', 'infos_source'];
// La fiche du livre : ce qu'elle écrit elle-même (en gardant ses retours à la ligne)
// (nom : une fonction, pour être dit dans la langue du moment)
const FICHE = { resume: { max: 15000, nom: () => trad('Le résumé'), dire: 'le résumé' }, notes: { max: 5000, nom: () => trad('Vos notes'), dire: 'vos notes' } };
// Plusieurs retouches d'une même case, à la suite et en moins de 10 minutes, se défont en une fois
const REGROUPER_MS = 10 * 60 * 1000;
const ECART_MIN = 1e-6; // en dessous, il n'y a plus de place entre deux titres : on renumérote
const PRIX_MAX = 100000000; // 1 million d'euros, en centimes

// Une erreur à montrer telle quelle (en français simple) : rien n'a été changé.
// « champ » (facultatif) : la case à corriger, pour que l'écran y mette le message, dans toutes les langues.
class ErreurSaisie extends Error {
  constructor(message, champ) {
    super(message);
    if (champ) this.champ = champ;
  }
}

const p2 = n => String(n).padStart(2, '0');
const maintenant = () => new Date().toISOString();
function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

function enTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// ---------------------------------------------------------------- contrôler ce qui arrive de l'écran

const entier = v => ((typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v))) && Number.isInteger(Number(v)) && Number(v) > 0
  ? Number(v) : null);

function texte(v, max, nom, champ) {
  if (v != null && typeof v !== 'string' && typeof v !== 'number') throw new ErreurSaisie(trad('{nom} est illisible.', { nom }), champ);
  const t = nettoyer(v);
  if (t.length > max) throw new ErreurSaisie(trad('{nom} est trop long ({max} caractères au plus).', { nom, max }), champ);
  return t;
}

function dateValide(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [a, m, j] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  return a >= 1800 && a <= 2200 && d.getUTCMonth() === m - 1 && d.getUTCDate() === j;
}

function groupeOuErreur(g) {
  if (g == null || g === '') return null;
  if (typeof g !== 'string' || !GROUPE.test(g)) throw new ErreurSaisie(trad('Cette pile de livres est illisible.'));
  return g;
}

function idOuErreur(id) {
  const n = entier(id);
  if (!n) throw new ErreurSaisie(trad('Ce livre est introuvable.'));
  return n;
}

/** Les données d'un livre, contrôlées et nettoyées. Lance une ErreurSaisie si quelque chose ne va pas. */
function verifier(db, d) {
  if (!d || typeof d !== 'object') throw new ErreurSaisie(trad('La fiche du livre est illisible.'));
  const v = {
    auteur: texte(d.auteur, 200, trad('Le nom de l\'auteur')),
    titre: texte(d.titre, 500, trad('Le titre')),
    genreId: entier(d.genreId),
    paysId: entier(d.paysId),
    type: TYPES.includes(d.type) ? d.type : null,
    edition: texte(d.edition, 300, trad('L\'édition')),
    premiereEdition: texte(d.premiereEdition, 60, trad('La première édition')),
    periode: texte(d.periode, 60, trad('La période')),
    sexe: SEXES.includes(d.sexe) ? d.sexe : '',
    dateAchat: null,
    prix: null,
  };
  const manque = [];
  if (!v.auteur) manque.push(trad('le nom de l\'auteur'));
  if (!v.titre) manque.push(trad('le titre'));
  if (!v.genreId || !db.prepare('SELECT 1 FROM genres WHERE id = ?').get(v.genreId)) manque.push(trad('le genre'));
  if (!v.paysId || !db.prepare('SELECT 1 FROM pays WHERE id = ?').get(v.paysId)) manque.push(trad('le pays'));
  if (!v.type) manque.push(trad('le type (papier, numérique ou à acheter)'));
  // (la liste est assemblée ici : ce qui manque, séparé par des virgules)
  if (manque.length) throw new ErreurSaisie(trad('Il manque {liste}.', { liste: manque.join(', ') }));
  if (v.type !== 'envie') {
    if (d.dateAchat) {
      if (!dateValide(d.dateAchat)) throw new ErreurSaisie(trad('La date d\'achat n\'est pas une vraie date.'));
      v.dateAchat = d.dateAchat;
    }
    if (d.prix != null && d.prix !== '') {
      const p = Number(d.prix);
      if (!Number.isInteger(p) || p < 0 || p > PRIX_MAX) throw new ErreurSaisie(trad('Le prix doit être un nombre, par exemple 3,50.'));
      v.prix = p;
    }
  }
  if (v.type === 'numerique' && !v.edition) v.edition = 'numérique'; // comme dans son fichier
  return v;
}

// ---------------------------------------------------------------- les auteurs

/**
 * L'auteur qui porte ce nom, écrit exactement pareil ou à des accents, majuscules et signes près
 * (« vian boris » trouve « VIAN Boris »). null si c'est un nouvel auteur.
 */
function trouverAuteur(db, nom) {
  const exact = db.prepare('SELECT id, nom, pays_id AS paysId, sexe FROM auteurs WHERE nom = ?').get(nom);
  if (exact) return exact;
  const k = cle(nom);
  if (!k) return db.prepare('SELECT id, nom, pays_id AS paysId, sexe FROM auteurs WHERE nom = \'-\'').get() || null;
  const candidats = db.prepare(`SELECT a.id, a.nom, a.pays_id AS paysId, a.sexe,
      (SELECT COUNT(*) FROM livres l WHERE l.auteur_id = a.id) AS nb FROM auteurs a`).all()
    .filter(a => cle(a.nom) === k)
    .sort((a, b) => b.nb - a.nb);
  if (!candidats.length) return null;
  const { nb, ...auteur } = candidats[0];
  return auteur;
}

// ---------------------------------------------------------------- l'ordre de ses titres chez un auteur

const parOrdre = (a, b) => (a.ordreTitre ?? 0) - (b.ordreTitre ?? 0) || comparerTexte(a.titre, b.titre) || a.id - b.id;

/**
 * L'ordre d'un nouveau titre parmi ceux du même auteur rangés au même endroit (même genre, même pays).
 * Ses titres suivent SON ordre, pas toujours alphabétique : on ne le bouscule pas. Le nouveau titre se
 * met juste avant le premier qui vient après lui dans l'ordre alphabétique (à la fin s'il n'y en a pas).
 * Quand il n'y a plus de place entre deux titres (très rare), ces titres sont renumérotés 10, 20, 30… :
 * « renumerotes » dit lesquels, pour pouvoir le défaire.
 */
function ordrePour(db, { auteurId, titre, genreId, paysId, idExclu = null }) {
  if (auteurId == null) return { ordre: 10, renumerotes: [] };
  const freres = db.prepare(`SELECT id, titre, ordre_titre AS ordreTitre FROM livres
                             WHERE auteur_id = ? AND genre_id = ? AND pays_id = ? AND id IS NOT ?`)
    .all(auteurId, genreId, paysId, idExclu).sort(parOrdre);
  if (!freres.length) {
    const max = db.prepare('SELECT MAX(ordre_titre) AS m FROM livres WHERE auteur_id = ? AND id IS NOT ?').get(auteurId, idExclu).m;
    return { ordre: (max ?? 0) + 10, renumerotes: [] };
  }
  const i = freres.findIndex(f => comparerTexte(f.titre, titre) > 0);
  if (i < 0) return { ordre: (freres[freres.length - 1].ordreTitre ?? 0) + 10, renumerotes: [] };
  const apres = freres[i].ordreTitre ?? 0;
  const avant = i > 0 ? (freres[i - 1].ordreTitre ?? 0) : apres - 20;
  if (apres - avant > ECART_MIN) return { ordre: (avant + apres) / 2, renumerotes: [] };
  const renumerotes = freres.map((f, j) => ({ id: f.id, ancien: f.ordreTitre, nouveau: (j < i ? j + 1 : j + 2) * 10 }));
  return { ordre: (i + 1) * 10, renumerotes };
}

function renumeroter(db, renumerotes, sens = 'nouveau') {
  const maj = db.prepare('UPDATE livres SET ordre_titre = ? WHERE id = ?');
  for (const r of renumerotes) maj.run(r[sens], r.id);
}

// ---------------------------------------------------------------- lire un livre

function ligne(db, id) {
  return db.prepare(`SELECT ${COLONNES.join(', ')} FROM livres WHERE id = ?`).get(id) || null;
}

function nomAuteur(db, auteurId) {
  return db.prepare('SELECT nom FROM auteurs WHERE id = ?').get(auteurId)?.nom ?? '';
}

/** Toute la fiche d'un livre : pour le formulaire « Modifier », et pour la fiche du livre. */
function lireLivre(db, id) {
  const l = db.prepare(`SELECT l.id, a.nom AS auteur, a.id AS auteurId, a.sexe, l.titre, l.edition, l.genre_id AS genreId, l.pays_id AS paysId,
      l.type, l.date_achat AS dateAchat, l.prix_centimes AS prix, l.premiere_edition AS premiereEdition, l.periode,
      l.genre_detail AS genreDetail, l.origine, l.resume, l.resume_source AS resumeSource, l.notes,
      l.editeur, l.annee_edition AS anneeEdition, l.collection, l.isbn, l.pages, l.hauteur_cm AS hauteurCm,
      l.ark_bnf AS arkBnf, l.infos_source AS infosSource
    FROM livres l JOIN auteurs a ON a.id = l.auteur_id WHERE l.id = ?`).get(idOuErreur(id));
  if (!l) throw new ErreurSaisie(trad('Ce livre est introuvable : il a peut-être été supprimé.'));
  return { ...l };
}

// ---------------------------------------------------------------- où il va se ranger (avant de valider)

/**
 * La place qu'aurait ce livre, sans rien enregistrer : sa place n° sur l'étagère (livre papier)
 * et ses voisins, dans son genre et son pays. Pour une modification, idExclu = le livre modifié.
 * Renvoie { complet: false } tant que l'auteur, le titre, le genre et le pays ne sont pas tous remplis.
 */
function apercuPlace(db, d, idExclu = null) {
  if (!d || typeof d !== 'object') return { complet: false };
  const nom = nettoyer(d.auteur);
  const titre = nettoyer(d.titre);
  const genreId = entier(d.genreId);
  const paysId = entier(d.paysId);
  const type = TYPES.includes(d.type) ? d.type : 'papier';
  idExclu = entier(idExclu);
  if (!nom || !titre || !genreId || !paysId) return { complet: false };

  const auteur = trouverAuteur(db, nom);
  const existant = idExclu ? ligne(db, idExclu) : null;
  let ordre;
  let renumerotes = [];
  if (existant && auteur && existant.auteur_id === auteur.id && existant.genre_id === genreId && existant.pays_id === paysId) {
    ordre = existant.ordre_titre;
  } else {
    ({ ordre, renumerotes } = ordrePour(db, { auteurId: auteur?.id ?? null, titre, genreId, paysId, idExclu }));
  }
  const nouveauxOrdres = new Map(renumerotes.map(r => [r.id, r.nouveau]));
  const section = db.prepare(`SELECT l.id, a.nom AS auteur, l.titre, l.type, l.ordre_titre AS ordreTitre
      FROM livres l JOIN auteurs a ON a.id = l.auteur_id
      WHERE l.genre_id = ? AND l.pays_id = ? AND l.id IS NOT ?`).all(genreId, paysId, idExclu)
    .filter(l => type !== 'papier' || l.type === 'papier') // un livre papier : ses voisins sur l'étagère
    .map(l => ({ ...l, ordreTitre: nouveauxOrdres.get(l.id) ?? l.ordreTitre }))
    .sort(comparerAuteurTitre);
  const candidat = { id: idExclu ?? Number.MAX_SAFE_INTEGER, auteur: auteur?.nom ?? nom, titre, ordreTitre: ordre };
  let i = section.findIndex(x => comparerAuteurTitre(candidat, x) < 0);
  if (i < 0) i = section.length;
  const voisin = (l, n) => (l ? { auteur: l.auteur, titre: l.titre, n: type === 'papier' ? n : null } : null);
  return {
    complet: true,
    type,
    n: type === 'papier' ? i + 1 : null,
    avant: voisin(section[i - 1], i),
    apres: voisin(section[i], i + 2),
    genreId,
    paysId,
    auteur: candidat.auteur,
    auteurConnu: !!auteur,
  };
}

// ---------------------------------------------------------------- l'historique

function noter(db, action, resume, avant, apres, groupe = null) {
  db.prepare('INSERT INTO historique (quand, action, resume, groupe, avant, apres) VALUES (?, ?, ?, ?, ?, ?)')
    .run(maintenant(), action, resume, groupe, avant ? JSON.stringify(avant) : null, apres ? JSON.stringify(apres) : null);
}

const RESUMES = {
  ajout: (t, a) => trad('Ajout : « {titre} » ({auteur})', { titre: t, auteur: a }),
  modification: (t, a) => trad('Modification : « {titre} » ({auteur})', { titre: t, auteur: a }),
  suppression: (t, a) => trad('Suppression : « {titre} » ({auteur})', { titre: t, auteur: a }),
  achat: t => trad('Acheté : « {titre} » (de la liste d\'envies à l\'étagère)', { titre: t }),
  fiche: (t, champ) => (champ === 'resume' ? trad('Résumé : « {titre} »', { titre: t }) : trad('Notes : « {titre} »', { titre: t })),
};

// Un texte de plusieurs lignes (le résumé, ses notes) : les retours à la ligne sont gardés, le reste est nettoyé
function texteLong(v, max, nom, champ) {
  if (v != null && typeof v !== 'string') throw new ErreurSaisie(trad('{nom} est illisible.', { nom }), champ);
  const t = String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .split('\n').map(l => l.replace(/[ \t]+/g, ' ').trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (t.length > max) throw new ErreurSaisie(trad('{nom} est trop long ({max} caractères au plus).', { nom, max }), champ);
  return t;
}

/**
 * Garder le résumé ou les notes d'un livre (la fiche du livre), tout de suite.
 * champs = { resume } ou { notes }. Les retouches d'une même case, à la suite, se défont en une fois ;
 * options.nouvelleVisite : la 1re retouche depuis qu'elle a ouvert la fiche (elle ne s'ajoute pas aux précédentes).
 * Renvoie { id, resume, notes, change } (change : false si rien n'a changé).
 */
function changerFiche(db, id, champs, options = {}) {
  id = idOuErreur(id);
  const cles = champs && typeof champs === 'object' ? Object.keys(champs).filter(k => Object.hasOwn(FICHE, k)) : [];
  if (cles.length !== 1) throw new ErreurSaisie(trad('Rien à garder.'));
  const champ = cles[0];
  const valeur = texteLong(champs[champ], FICHE[champ].max, FICHE[champ].nom());
  return enTransaction(db, () => {
    const avant = ligne(db, id);
    if (!avant) throw new ErreurSaisie(trad('Ce livre est introuvable : il a peut-être été supprimé.'));
    if (avant[champ] === valeur) return { id, resume: avant.resume, notes: avant.notes, change: false };
    // Écrit par elle : le résumé n'a plus de source d'Internet
    const source = champ === 'resume' ? '' : avant.resume_source;
    db.prepare(`UPDATE livres SET ${champ} = ?, resume_source = ?, modifie_le = ? WHERE id = ?`).run(valeur, source, maintenant(), id);
    const apres = ligne(db, id);
    const nom = nomAuteur(db, avant.auteur_id);
    const h = db.prepare('SELECT * FROM historique WHERE defait = 0 ORDER BY id DESC LIMIT 1').get();
    const precedent = h && h.action === 'fiche' ? lireJson(h.apres) : null;
    if (!(options && options.nouvelleVisite) && precedent && precedent.livre && precedent.livre.id === id && precedent.champ === champ
      && Date.now() - Date.parse(h.quand) < REGROUPER_MS) {
      db.prepare('UPDATE historique SET quand = ?, apres = ? WHERE id = ?').run(maintenant(), JSON.stringify({ livre: apres, auteur: nom, champ }), h.id);
    } else {
      noter(db, 'fiche', RESUMES.fiche(avant.titre, champ), { livre: avant }, { livre: apres, auteur: nom, champ });
    }
    return { id, resume: apres.resume, notes: apres.notes, change: true };
  });
}

// ---------------------------------------------------------------- les actions

function ecrireLivre(db, v, { auteurId, ordre, id = null, origine, genreDetail, creeLe }) {
  const valeurs = [auteurId, v.titre, v.edition, v.genreId, genreDetail, v.paysId, origine, v.type, v.dateAchat, v.prix,
    v.premiereEdition, v.periode, ordre];
  if (id == null) {
    return Number(db.prepare(`INSERT INTO livres (auteur_id, titre, edition, genre_id, genre_detail, pays_id, origine, type,
        date_achat, prix_centimes, premiere_edition, periode, ordre_titre, cree_le, modifie_le)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(...valeurs, creeLe, maintenant()).lastInsertRowid);
  }
  db.prepare(`UPDATE livres SET auteur_id = ?, titre = ?, edition = ?, genre_id = ?, genre_detail = ?, pays_id = ?, origine = ?,
      type = ?, date_achat = ?, prix_centimes = ?, premiere_edition = ?, periode = ?, ordre_titre = ?, modifie_le = ?
    WHERE id = ?`).run(...valeurs, maintenant(), id);
  return id;
}

// L'auteur de ce livre : celui qui existe déjà, ou un nouveau (rangé par défaut dans le pays de ce livre).
function auteurPour(db, v) {
  const a = trouverAuteur(db, v.auteur);
  if (a) return { auteurId: a.id, nom: a.nom, auteurCree: null };
  const id = Number(db.prepare('INSERT INTO auteurs (nom, pays_id, sexe) VALUES (?, ?, ?)').run(v.auteur, v.paysId, v.sexe).lastInsertRowid);
  return { auteurId: id, nom: v.auteur, auteurCree: id };
}

const nomPays = (db, id) => db.prepare('SELECT nom FROM pays WHERE id = ?').get(id).nom;

/** Ajouter un livre (options.groupe : la pile dont il fait partie). Renvoie { id, titre, auteur }. */
function ajouter(db, donnees, options = {}) {
  const v = verifier(db, donnees);
  const groupe = groupeOuErreur(options && options.groupe);
  return enTransaction(db, () => {
    const { auteurId, nom, auteurCree } = auteurPour(db, v);
    const { ordre, renumerotes } = ordrePour(db, { auteurId, titre: v.titre, genreId: v.genreId, paysId: v.paysId });
    renumeroter(db, renumerotes);
    const id = ecrireLivre(db, v, { auteurId, ordre, origine: nomPays(db, v.paysId), genreDetail: '', creeLe: maintenant() });
    noter(db, 'ajout', RESUMES.ajout(v.titre, nom), renumerotes.length ? { renumerotes } : null,
      { livre: ligne(db, id), auteur: nom, auteurCree }, groupe);
    return { id, titre: v.titre, auteur: nom };
  });
}

/** Modifier un livre. Renvoie { id, titre, auteur, inchange }. */
function modifier(db, id, donnees) {
  id = idOuErreur(id);
  const v = verifier(db, donnees);
  return enTransaction(db, () => {
    const avant = ligne(db, id);
    if (!avant) throw new ErreurSaisie(trad('Ce livre est introuvable : il a peut-être été supprimé.'));
    const { auteurId, nom, auteurCree } = auteurPour(db, v);
    // Même auteur, même genre, même pays : il garde sa place parmi ses titres (même si le titre est corrigé).
    let ordre = avant.ordre_titre;
    let renumerotes = [];
    if (auteurId !== avant.auteur_id || v.genreId !== avant.genre_id || v.paysId !== avant.pays_id) {
      ({ ordre, renumerotes } = ordrePour(db, { auteurId, titre: v.titre, genreId: v.genreId, paysId: v.paysId, idExclu: id }));
      renumeroter(db, renumerotes);
    }
    // Son genre précis et son « origine » d'origine sont gardés tant que le genre et le pays ne changent pas.
    const genreDetail = v.genreId === avant.genre_id ? avant.genre_detail : '';
    const origine = v.paysId === avant.pays_id ? avant.origine : nomPays(db, v.paysId);
    const pareil = !auteurCree && auteurId === avant.auteur_id && v.titre === avant.titre && v.edition === avant.edition
      && v.genreId === avant.genre_id && v.paysId === avant.pays_id && v.type === avant.type && v.dateAchat === avant.date_achat
      && v.prix === avant.prix_centimes && v.premiereEdition === avant.premiere_edition && v.periode === avant.periode;
    if (pareil) return { id, titre: v.titre, auteur: nom, inchange: true };
    ecrireLivre(db, v, { auteurId, ordre, id, origine, genreDetail });
    noter(db, 'modification', RESUMES.modification(v.titre, nom), { livre: avant, renumerotes },
      { livre: ligne(db, id), auteur: nom, auteurCree });
    return { id, titre: v.titre, auteur: nom, inchange: false };
  });
}

/** Supprimer un livre (on peut le remettre avec « Défaire »). */
function supprimer(db, id) {
  id = idOuErreur(id);
  return enTransaction(db, () => {
    const avant = ligne(db, id);
    if (!avant) throw new ErreurSaisie(trad('Ce livre est introuvable : il a peut-être déjà été supprimé.'));
    const nom = nomAuteur(db, avant.auteur_id);
    db.prepare('DELETE FROM livres WHERE id = ?').run(id);
    noter(db, 'suppression', RESUMES.suppression(avant.titre, nom), { livre: avant, auteur: nom }, null);
    return { id, titre: avant.titre, auteur: nom };
  });
}

/**
 * « Je l'ai acheté » : un livre de la liste d'envies passe sur l'étagère (livre papier, acheté aujourd'hui).
 * details (facultatif, depuis le formulaire) : { edition, dateAchat, prix } déjà tapés pour ce livre, et
 * type : « numerique » pour un livre numérique (une pile de livres numériques). groupe : sa pile.
 */
function marquerAchete(db, id, details = null, groupe = null) {
  id = idOuErreur(id);
  groupe = groupeOuErreur(groupe);
  const d = details && typeof details === 'object' ? details : {};
  const type = d.type === 'numerique' ? 'numerique' : 'papier';
  const edition = texte(d.edition, 300, trad('L\'édition'));
  if (d.dateAchat && !dateValide(d.dateAchat)) throw new ErreurSaisie(trad('La date d\'achat n\'est pas une vraie date.'));
  let prix = null;
  if (d.prix != null && d.prix !== '') {
    prix = Number(d.prix);
    if (!Number.isInteger(prix) || prix < 0 || prix > PRIX_MAX) throw new ErreurSaisie(trad('Le prix doit être un nombre, par exemple 3,50.'));
  }
  return enTransaction(db, () => {
    const avant = ligne(db, id);
    if (!avant) throw new ErreurSaisie(trad('Ce livre est introuvable : il a peut-être été supprimé.'));
    if (avant.type !== 'envie') throw new ErreurSaisie(trad('Ce livre n\'est pas sur la liste d\'envies.'));
    db.prepare('UPDATE livres SET type = ?, date_achat = ?, edition = ?, prix_centimes = ?, modifie_le = ? WHERE id = ?')
      .run(type, d.dateAchat || avant.date_achat || aujourdhui(), edition || avant.edition || (type === 'numerique' ? 'numérique' : ''),
        prix ?? avant.prix_centimes, maintenant(), id);
    const nom = nomAuteur(db, avant.auteur_id);
    const apres = ligne(db, id);
    noter(db, 'achat', RESUMES.achat(avant.titre), { livre: avant }, { livre: apres, auteur: nom }, groupe);
    return { id, titre: avant.titre, auteur: nom, aCompleter: !apres.edition || apres.prix_centimes == null };
  });
}

// ---------------------------------------------------------------- défaire

const lireJson = t => (t ? JSON.parse(t) : null);

// La dernière action pas encore défaite. Si c'est l'import (ou rien), il n'y a rien à défaire.
function derniere(db) {
  const h = db.prepare('SELECT * FROM historique WHERE defait = 0 ORDER BY id DESC LIMIT 1').get();
  return h && DEFAISABLES.has(h.action) ? h : null;
}

function titreDe(h) {
  const avant = lireJson(h.avant);
  const apres = lireJson(h.apres);
  if (['classement', 'auteur', 'formats'].includes(h.action)) return { titre: apres?.titre ?? '', livreId: null, auteur: '' };
  if (h.action === 'feuille') return { titre: apres?.titre ?? '', livreId: apres?.livreId ?? null, auteur: '' };
  if (h.action === '4e' || h.action === '4e-choix') return { titre: apres?.titre ?? '', livreId: null, auteur: '' }; // ses 4e de couverture (fiches-4e.js)
  if (h.action === 'media') return { titre: apres?.titre ?? '', livreId: null, auteur: '', sorte: apres?.sorte ?? null, mediaId: apres?.id ?? null, quoi: apres?.quoi ?? null };
  const livre = apres?.livre || avant?.livre;
  return { titre: livre?.titre ?? '', livreId: livre?.id ?? null, auteur: apres?.auteur || avant?.auteur || '' };
}

// Ce que « Défaire » défait en une fois : la dernière action, et si elle fait partie d'une pile, les actions de
// cette pile qui la précèdent sans interruption (on ne saute jamais par-dessus une autre action).
function lotADefaire(db, h) {
  if (!h.groupe) return [h];
  const lot = [];
  for (const x of db.prepare('SELECT * FROM historique WHERE defait = 0 AND id <= ? ORDER BY id DESC').iterate(h.id)) {
    if (x.groupe !== h.groupe) break;
    lot.push(x);
  }
  return lot;
}

/** Ce que ferait le bouton « Défaire » (null s'il n'y a rien à défaire). nb > 1 : toute une pile. */
function etatDefaire(db) {
  const h = derniere(db);
  if (!h) return null;
  return { action: h.action, resume: h.resume, ...titreDe(h), nb: lotADefaire(db, h).length, groupe: h.groupe ?? null };
}

function remettreLivre(db, l) {
  const cols = COLONNES.filter(c => c !== 'id' && Object.hasOwn(l, c));
  db.prepare(`UPDATE livres SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ?`).run(...cols.map(c => l[c]), l.id);
}

function retirerAuteurCree(db, auteurId) {
  if (!auteurId) return;
  const n = db.prepare('SELECT COUNT(*) AS n FROM livres WHERE auteur_id = ?').get(auteurId).n;
  if (n === 0) db.prepare('DELETE FROM auteurs WHERE id = ?').run(auteurId);
}

// Remettre des lignes comme avant (une action de « Mon classement » ou de la fiche d'un auteur) :
// avant.lignes = [{ table, ligne }] telles qu'elles étaient ; apres.creees = [{ table, id }] à retirer.
function remettreLignes(db, avant, apres) {
  db.exec('PRAGMA defer_foreign_keys = ON');
  for (const { table, id } of apres?.creees || []) {
    if (!TABLES_DEFAISABLES.has(table)) throw new Error(`Table inconnue : ${table}`);
    db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
  }
  for (const { table, ligne: l } of avant?.lignes || []) {
    if (!TABLES_DEFAISABLES.has(table)) throw new Error(`Table inconnue : ${table}`);
    const cols = Object.keys(l);
    const existe = db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(l.id);
    if (existe) {
      db.prepare(`UPDATE ${table} SET ${cols.filter(c => c !== 'id').map(c => `${c} = ?`).join(', ')} WHERE id = ?`)
        .run(...cols.filter(c => c !== 'id').map(c => l[c]), l.id);
    } else {
      db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...cols.map(c => l[c]));
    }
  }
}

function annulerUne(db, h) {
  const avant = lireJson(h.avant);
  const apres = lireJson(h.apres);
  const impossible = () => new ErreurSaisie(trad('Cette action ne peut plus être défaite : le livre a changé depuis.'));
  switch (h.action) {
    case 'classement':
    case 'auteur':
    case 'formats':
    case 'feuille':
      remettreLignes(db, avant, apres);
      break;
    case 'media': // un album ou un film (media.js, chargé ici seulement : il a besoin de ce fichier)
      require('./media').annuler(db, avant, apres);
      break;
    case '4e': // ses 4e de couverture, reprises de ses fichiers (fiches-4e.js) : tous les résumés d'avant
    case '4e-choix': // une fiche de « À vérifier » : son choix, et les résumés écrits
      require('./fiches-4e').annuler(db, avant);
      break;
    case 'ajout':
      if (!ligne(db, apres.livre.id)) throw impossible();
      db.prepare('DELETE FROM livres WHERE id = ?').run(apres.livre.id);
      break;
    case 'modification':
    case 'achat':
    case 'fiche':
    case 'protege':
    case 'internet':
      if (!ligne(db, avant.livre.id)) throw impossible();
      remettreLivre(db, avant.livre);
      break;
    case 'suppression': {
      if (ligne(db, avant.livre.id)) throw impossible();
      const cols = COLONNES.filter(c => Object.hasOwn(avant.livre, c));
      db.prepare(`INSERT INTO livres (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
        .run(...cols.map(c => avant.livre[c]));
      break;
    }
    default:
      throw new ErreurSaisie(trad('Cette action ne peut pas être défaite.'));
  }
  if (avant?.renumerotes?.length) renumeroter(db, avant.renumerotes, 'ancien');
  retirerAuteurCree(db, apres?.auteurCree);
  db.prepare('UPDATE historique SET defait = 1 WHERE id = ?').run(h.id);
}

/**
 * Défaire la dernière action, et toute sa pile si elle en faisait partie (options.unSeul : seulement le dernier
 * livre de la pile, pendant qu'on la tape encore).
 * Renvoie { action, titre, auteur, livreId, existe, nb } ; existe = le livre est (de nouveau) dans la liste.
 */
function defaire(db, options = {}) {
  return enTransaction(db, () => {
    const h = derniere(db);
    if (!h) throw new ErreurSaisie(trad('Il n\'y a plus rien à défaire.'));
    const lot = options && options.unSeul ? [h] : lotADefaire(db, h);
    for (const x of lot) annulerUne(db, x);
    const t = titreDe(h);
    const existe = h.action === 'media' ? require('./media').existe(db, t.sorte, t.mediaId) : t.livreId != null && !!ligne(db, t.livreId);
    return { action: h.action, ...t, existe, nb: lot.length };
  });
}

/** Les dernières actions, de la plus récente à la plus ancienne. */
function historique(db, combien = 50) {
  const d = derniere(db);
  const nb = d ? lotADefaire(db, d).length : 0;
  return db.prepare('SELECT id, quand, action, resume, groupe, defait FROM historique ORDER BY id DESC LIMIT ?').all(combien)
    .map(h => ({ ...h, defait: !!h.defait, peutDefaire: !!d && h.id === d.id, nb: !!d && h.id === d.id ? nb : 0 }));
}

module.exports = {
  ErreurSaisie, TYPES, verifier, trouverAuteur, ordrePour, lireLivre, apercuPlace, enTransaction, noter, texte,
  ajouter, modifier, supprimer, marquerAchete, defaire, etatDefaire, historique, aujourdhui, changerFiche, texteLong,
  ligne, nomAuteur, idOuErreur, REGROUPER_MS, dateValide,
};
