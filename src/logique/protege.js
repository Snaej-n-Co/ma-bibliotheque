'use strict';
// Les protège-livres (étape 8).
//   - Ses formats de livres (Réglages) : nom, hauteur, largeur, épaisseur habituelle, et les mots qui les reconnaissent
//     dans l'édition. Le premier format de la liste dont un mot est dans l'édition gagne. Tout se défait.
//   - Sur chaque livre : le format qu'elle a choisi et l'épaisseur qu'elle a mesurée (gardés pour la prochaine fois,
//     et défaisables), et la date de son dernier protège-livre imprimé.
//   - La feuille : les livres à protéger, avec les retouches de chacun (texte de la tranche, sens de l'écriture…).
//     Tout se défait (l'action « feuille » de l'historique) : ajouter, retirer, vider, retoucher, « imprimés ».
//   - Les réglages d'impression : papier, bord blanc, sens de l'écriture par défaut, replis, plis, résumé au dos ;
//     et Internet (« Oui, quand je clique » ou « Jamais » : pour l'étape 9), dans le même écran « Réglages ».
// Le dessin à l'échelle est fait par l'écran (src/interface/dessin-protege.js).

const L = require('./livres');
const { formatParHauteur, formatLePlusProche } = require('../interface/dessin-protege');
const { t, tn } = require('../interface/langue');

const { ErreurSaisie, enTransaction, noter } = L;
const REGLAGES = {
  papier: ['A4 et A3', 'A4', 'A3'],
  sens: ['bas-haut', 'haut-bas', 'horizontal'],
  replis: ['oui', 'non'],
  plis: ['reperes', 'pointilles', 'rien'],
  resume: ['oui', 'non'],
  marge: Array.from({ length: 16 }, (_, i) => String(i)),
  internet: ['oui', 'non'],
};
const DEFAUTS = { papier: 'A4 et A3', sens: 'bas-haut', replis: 'oui', plis: 'reperes', resume: 'oui', marge: '5', internet: 'oui' };
const CLE = k => (k === 'internet' ? 'internet' : `protege-${k}`); // son nom dans la table des réglages
const SENS = REGLAGES.sens;
const LIMITES = { hauteur: [60, 450], largeur: [40, 350], epaisseur: [1, 90] };
const maintenant = () => new Date().toISOString();

// ---------------------------------------------------------------- les réglages d'impression
function lireReglages(db) {
  const r = { ...DEFAUTS };
  const lire = db.prepare('SELECT valeur FROM reglages WHERE cle = ?');
  for (const k of Object.keys(REGLAGES)) {
    const v = lire.get(CLE(k));
    if (v && REGLAGES[k].includes(v.valeur)) r[k] = v.valeur;
  }
  return r;
}

function changerReglage(db, cle, valeur) {
  if (!REGLAGES[cle] || !REGLAGES[cle].includes(String(valeur))) throw new ErreurSaisie(t('Ce réglage n\'est pas possible.'));
  db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur')
    .run(CLE(cle), String(valeur));
  return lireReglages(db);
}

// ---------------------------------------------------------------- le format deviné d'après l'édition
const normEdition = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
const echapper = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * Deviner le format de beaucoup de livres d'un coup (« Le saviez-vous ? ») : les mots de ses formats sont préparés
 * une seule fois. Renvoie une fonction : édition → { id, mot } (le mot tel qu'elle l'a écrit), ou null.
 */
function devineurDeFormat(formats) {
  const regles = [];
  for (const f of formats) {
    for (const brut of String(f.mots || '').split(',')) {
      const mot = normEdition(brut);
      if (mot) regles.push({ id: f.id, mot: brut.trim(), re: new RegExp(`(^|[^a-z0-9])${echapper(mot)}($|[^a-z0-9])`) });
    }
  }
  return edition => {
    const e = normEdition(edition);
    const r = e ? regles.find(x => x.re.test(e)) : null;
    return r ? { id: r.id, mot: r.mot } : null;
  };
}

/** Le premier format dont un mot est dans l'édition : { id, mot } (le mot tel qu'elle l'a écrit), ou null. */
function formatDevine(formats, edition) {
  return devineurDeFormat(formats)(edition);
}

// ---------------------------------------------------------------- lire
const lireFormats = db => db.prepare('SELECT id, nom, hauteur, largeur, epaisseur, mots, ordre FROM formats ORDER BY ordre, id')
  .all().map(f => ({ ...f }));

function lireRetouches(texte) {
  try {
    const r = JSON.parse(texte || '{}');
    return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
  } catch {
    return {};
  }
}

/** Tout ce qu'il faut à l'écran « Protège-livres » et aux réglages. */
function lire(db) {
  const formats = lireFormats(db);
  const devine = devineurDeFormat(formats);
  const feuille = db.prepare(`SELECT f.livre_id AS livreId, f.retouches, l.titre, a.nom AS auteur, l.edition, l.type, l.resume,
      l.format_id AS formatId, l.epaisseur_mm AS epaisseur, l.protege_imprime_le AS imprimeLe, l.pages, l.hauteur_cm AS hauteurCm,
      l.resume_source AS resumeSource
    FROM feuille_protege f JOIN livres l ON l.id = f.livre_id JOIN auteurs a ON a.id = l.auteur_id
    ORDER BY f.ordre, f.id`).all().map(x => ({
    ...x,
    // Un format choisi puis supprimé : le livre revient au format deviné
    formatId: formats.some(f => f.id === x.formatId) ? x.formatId : null,
    devine: devine(x.edition),
    retouches: lireRetouches(x.retouches),
  }));
  return { formats, reglages: lireReglages(db), feuille };
}

/** Pour la fiche d'un livre : son format (choisi ou deviné), son épaisseur, et s'il est sur la feuille. */
function pourLeLivre(db, livreId) {
  const l = L.ligne(db, L.idOuErreur(livreId));
  if (!l) throw new ErreurSaisie(t('Ce livre est introuvable : il a peut-être été supprimé.'));
  const formats = lireFormats(db);
  const choisi = formats.find(f => f.id === l.format_id) || null;
  const parHauteur = !choisi && l.hauteur_cm ? formatParHauteur(formats, l.hauteur_cm * 10) : null;
  const devine = !choisi && !parHauteur ? formatDevine(formats, l.edition) : null;
  const format = choisi || parHauteur || (devine && formats.find(f => f.id === devine.id)) || null;
  return {
    format: format ? format.nom : null, deviné: !!devine, motDevine: devine ? devine.mot : null, parHauteur: parHauteur ? l.hauteur_cm : null,
    // Aucun de ses formats n'a la hauteur trouvée : le plus proche, pour le dire (sans le choisir)
    hauteurSansFormat: !format && l.hauteur_cm ? { hauteurCm: l.hauteur_cm, proche: (formatLePlusProche(formats, l.hauteur_cm * 10) || {}).nom || null } : null,
    surLaFeuille: !!db.prepare('SELECT 1 FROM feuille_protege WHERE livre_id = ?').get(l.id), imprimeLe: l.protege_imprime_le,
  };
}

// ---------------------------------------------------------------- la feuille (tout se défait : action « feuille »)
const ligneFeuille = (db, livreId) => {
  const r = db.prepare('SELECT * FROM feuille_protege WHERE livre_id = ?').get(livreId);
  return r ? { ...r } : null;
};
const titreLivre = (db, id) => db.prepare('SELECT titre FROM livres WHERE id = ?').get(id)?.titre ?? '';
const lesTitres = (db, ids) => (ids.length === 1 ? titreLivre(db, ids[0]) : tn(ids.length, '{n} livre', '{n} livres'));
const enLignes = rows => rows.map(ligne => ({ table: 'feuille_protege', ligne }));

function ajouter(db, livreIds) {
  const ids = (Array.isArray(livreIds) ? livreIds : [livreIds]).map(Number).filter(n => Number.isInteger(n) && n > 0);
  if (!ids.length || ids.length > 500) throw new ErreurSaisie(t('Aucun livre à ajouter.'));
  return enTransaction(db, () => {
    let ordre = db.prepare('SELECT COALESCE(MAX(ordre), 0) AS o FROM feuille_protege').get().o;
    const creees = [];
    const ajoutes = [];
    let deja = 0;
    for (const id of new Set(ids)) {
      if (!db.prepare('SELECT 1 FROM livres WHERE id = ?').get(id)) continue;
      if (ligneFeuille(db, id)) { deja++; continue; }
      ordre += 10;
      creees.push({ table: 'feuille_protege', id: Number(db.prepare('INSERT INTO feuille_protege (livre_id, ordre) VALUES (?, ?)').run(id, ordre).lastInsertRowid) });
      ajoutes.push(id);
    }
    deja += ids.length - new Set(ids).size;
    if (ajoutes.length) {
      const titre = lesTitres(db, ajoutes);
      const resume = ajoutes.length > 1 ? t('Protège-livres : {titre} ajoutés à la feuille', { titre })
        : t('Protège-livres : « {titre} » ajouté à la feuille', { titre });
      noter(db, 'feuille', resume,
        { lignes: [] }, { creees, titre, livreId: ajoutes[0] });
    }
    return { ajoutes: ajoutes.length, deja };
  });
}

// Retirer un livre, ou tous (vider) : « Défaire » les remet, avec leurs retouches
function retirer(db, livreId) {
  const id = L.idOuErreur(livreId);
  return enTransaction(db, () => {
    const f = ligneFeuille(db, id);
    if (!f) return { retires: 0 };
    db.prepare('DELETE FROM feuille_protege WHERE id = ?').run(f.id);
    const titre = titreLivre(db, id);
    noter(db, 'feuille', t('Protège-livres : « {titre} » retiré de la feuille', { titre }), { lignes: enLignes([f]) }, { titre, livreId: id });
    return { retires: 1 };
  });
}

function vider(db) {
  return enTransaction(db, () => {
    const rows = db.prepare('SELECT * FROM feuille_protege ORDER BY ordre').all().map(r => ({ ...r }));
    if (!rows.length) return { retires: 0 };
    db.prepare('DELETE FROM feuille_protege').run();
    noter(db, 'feuille', tn(rows.length, 'Protège-livres : la feuille est vidée ({n} livre)', 'Protège-livres : la feuille est vidée ({n} livres)'),
      { lignes: enLignes(rows) }, { titre: lesTitres(db, rows.map(r => r.livre_id)), livreId: null });
    return { retires: rows.length };
  });
}

// Les retouches d'un protège-livre (null : comme au départ)
const RETOUCHES = {
  sens: v => (v === null || SENS.includes(v) ? v : undefined),
  texteTranche: v => (v === null || (typeof v === 'string' && v.length <= 200) ? v : undefined),
  titre: v => (v === null || (typeof v === 'string' && v.length <= 400) ? v : undefined),
  auteur: v => (v === null || (typeof v === 'string' && v.length <= 200) ? v : undefined),
  delta: v => (v === null || (Number.isInteger(v) && v >= -8 && v <= 8) ? v : undefined),
  avecResume: v => (v === null || typeof v === 'boolean' ? v : undefined),
  papier: v => (v === null || v === 'A4' || v === 'A3' ? v : undefined),
  mode: v => (v === null || v === 'protege' || v === 'etiquette' ? v : undefined),
  // Le texte du dos, raccourci pour ce protège-livre (étape 18 ter) ; le résumé de la fiche ne change pas
  resumeDos: v => (v === null || (typeof v === 'string' && v.length <= 15000) ? v : undefined),
};

// Plusieurs retouches du même protège-livre, à la suite et en moins de 10 minutes : une seule ligne de l'historique
function retoucher(db, livreId, changements) {
  const id = L.idOuErreur(livreId);
  if (!changements || typeof changements !== 'object') throw new ErreurSaisie(t('Rien à changer.'));
  return enTransaction(db, () => {
    const f = ligneFeuille(db, id);
    if (!f) throw new ErreurSaisie(t('Ce livre n\'est plus sur la feuille.'));
    const r = lireRetouches(f.retouches);
    for (const [k, v] of Object.entries(changements)) {
      if (!RETOUCHES[k]) throw new ErreurSaisie(t('Cette retouche n\'est pas possible.'));
      const ok = RETOUCHES[k](v);
      if (ok === undefined) throw new ErreurSaisie(t('Cette retouche n\'est pas possible.'));
      if (ok === null) delete r[k]; else r[k] = ok;
    }
    const texte = JSON.stringify(r);
    if (texte === JSON.stringify(lireRetouches(f.retouches))) return { livreId: id, retouches: r, change: false };
    db.prepare('UPDATE feuille_protege SET retouches = ? WHERE id = ?').run(texte, f.id);
    const titre = titreLivre(db, id);
    const h = db.prepare('SELECT * FROM historique WHERE defait = 0 ORDER BY id DESC LIMIT 1').get();
    const precedent = h && h.action === 'feuille' ? JSON.parse(h.apres || 'null') : null;
    if (precedent && precedent.retouche === id && Date.now() - Date.parse(h.quand) < L.REGROUPER_MS) {
      db.prepare('UPDATE historique SET quand = ? WHERE id = ?').run(maintenant(), h.id);
    } else {
      noter(db, 'feuille', t('Protège-livre retouché : « {titre} »', { titre }), { lignes: enLignes([f]) }, { titre, livreId: id, retouche: id });
    }
    return { livreId: id, retouches: r, change: true };
  });
}

// Après l'impression (elle dit que c'est bien sorti) : la date sur chaque livre, et la feuille vidée de ces livres
function marquerImprimes(db, livreIds) {
  const ids = (Array.isArray(livreIds) ? livreIds : []).map(Number).filter(n => Number.isInteger(n) && n > 0);
  const jour = L.aujourdhui();
  return enTransaction(db, () => {
    const lignes = [];
    const faits = [];
    for (const id of new Set(ids)) {
      const l = db.prepare('SELECT id, protege_imprime_le FROM livres WHERE id = ?').get(id);
      if (!l) continue;
      const f = ligneFeuille(db, id);
      lignes.push({ table: 'livres', ligne: { ...l } });
      if (f) lignes.push({ table: 'feuille_protege', ligne: f });
      db.prepare('UPDATE livres SET protege_imprime_le = ? WHERE id = ?').run(jour, id);
      db.prepare('DELETE FROM feuille_protege WHERE livre_id = ?').run(id);
      faits.push(id);
    }
    if (faits.length) {
      const titre = lesTitres(db, faits);
      const resume = faits.length > 1 ? t('Protège-livres imprimés : {titre}', { titre }) : t('Protège-livres imprimés : « {titre} »', { titre });
      noter(db, 'feuille', resume, { lignes }, { titre, livreId: faits[0] });
    }
    return { marques: faits.length, le: jour };
  });
}

// ---------------------------------------------------------------- le format et l'épaisseur d'un livre (défaisables)
/** changements = { formatId } (null : deviné) et/ou { epaisseur } (null : celle du format). */
function changerLivre(db, livreId, changements) {
  const id = L.idOuErreur(livreId);
  const c = changements && typeof changements === 'object' ? changements : {};
  const cols = {};
  if (Object.hasOwn(c, 'formatId')) {
    if (c.formatId !== null && !db.prepare('SELECT 1 FROM formats WHERE id = ?').get(Number(c.formatId))) {
      throw new ErreurSaisie(t('Ce format n\'existe plus.'));
    }
    cols.format_id = c.formatId === null ? null : Number(c.formatId);
  }
  if (Object.hasOwn(c, 'epaisseur')) {
    const e = c.epaisseur === null ? null : Number(c.epaisseur);
    if (e !== null && (!Number.isInteger(e) || e < LIMITES.epaisseur[0] || e > LIMITES.epaisseur[1])) {
      throw new ErreurSaisie(t('L\'épaisseur doit être entre {min} et {max} mm.', { min: LIMITES.epaisseur[0], max: LIMITES.epaisseur[1] }));
    }
    cols.epaisseur_mm = e;
  }
  if (!Object.keys(cols).length) throw new ErreurSaisie(t('Rien à changer.'));
  return enTransaction(db, () => {
    const avant = L.ligne(db, id);
    if (!avant) throw new ErreurSaisie(t('Ce livre est introuvable : il a peut-être été supprimé.'));
    if (Object.entries(cols).every(([k, v]) => avant[k] === v)) return { livreId: id, change: false };
    db.prepare(`UPDATE livres SET ${Object.keys(cols).map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(cols), id);
    const apres = L.ligne(db, id);
    const nom = L.nomAuteur(db, avant.auteur_id);
    // Plusieurs clics à la suite (− / + sur l'épaisseur) se défont en une fois
    const h = db.prepare('SELECT * FROM historique WHERE defait = 0 ORDER BY id DESC LIMIT 1').get();
    const precedent = h && h.action === 'protege' ? JSON.parse(h.apres || 'null') : null;
    if (precedent && precedent.livre && precedent.livre.id === id && Date.now() - Date.parse(h.quand) < L.REGROUPER_MS) {
      db.prepare('UPDATE historique SET quand = ?, apres = ? WHERE id = ?').run(maintenant(), JSON.stringify({ livre: apres, auteur: nom }), h.id);
    } else {
      noter(db, 'protege', t('Protège-livre : « {titre} » (format ou épaisseur)', { titre: avant.titre }), { livre: avant }, { livre: apres, auteur: nom });
    }
    return { livreId: id, change: true };
  });
}

// ---------------------------------------------------------------- ses formats (Réglages), défaisables
function verifierFormat(d) {
  if (!d || typeof d !== 'object') throw new ErreurSaisie(t('Ce format est illisible.'));
  const nom = L.texte(d.nom, 40, t('Le nom du format'));
  if (!nom) throw new ErreurSaisie(t('Donnez un nom au format.'));
  const v = { nom };
  for (const k of ['hauteur', 'largeur', 'epaisseur']) {
    const n = Number(d[k]);
    const [min, max] = LIMITES[k];
    if (!Number.isInteger(n) || n < min || n > max) {
      throw new ErreurSaisie(k === 'hauteur' ? t('La hauteur doit être entre {min} et {max} mm.', { min, max })
        : k === 'largeur' ? t('La largeur doit être entre {min} et {max} mm.', { min, max })
          : t('L\'épaisseur doit être entre {min} et {max} mm.', { min, max }));
    }
    v[k] = n;
  }
  v.mots = L.texte(d.mots, 2000, t('Les mots qui le reconnaissent'));
  return v;
}
const ligneFormat = (db, id) => {
  const f = db.prepare('SELECT * FROM formats WHERE id = ?').get(id);
  return f ? { ...f } : null;
};

function ajouterFormat(db, d) {
  const v = verifierFormat(d);
  return enTransaction(db, () => {
    const ordre = db.prepare('SELECT COALESCE(MAX(ordre), 0) AS o FROM formats').get().o + 10;
    const id = Number(db.prepare('INSERT INTO formats (nom, hauteur, largeur, epaisseur, mots, ordre) VALUES (?, ?, ?, ?, ?, ?)')
      .run(v.nom, v.hauteur, v.largeur, v.epaisseur, v.mots, ordre).lastInsertRowid);
    noter(db, 'formats', t('Format ajouté : « {nom} »', { nom: v.nom }), { lignes: [] }, { creees: [{ table: 'formats', id }], titre: v.nom });
    return { id };
  });
}

function modifierFormat(db, id, d) {
  const v = verifierFormat(d);
  return enTransaction(db, () => {
    const avant = ligneFormat(db, L.idOuErreur(id));
    if (!avant) throw new ErreurSaisie(t('Ce format n\'existe plus.'));
    if (['nom', 'hauteur', 'largeur', 'epaisseur', 'mots'].every(k => avant[k] === v[k])) return { id: avant.id, change: false };
    db.prepare('UPDATE formats SET nom = ?, hauteur = ?, largeur = ?, epaisseur = ?, mots = ? WHERE id = ?')
      .run(v.nom, v.hauteur, v.largeur, v.epaisseur, v.mots, avant.id);
    noter(db, 'formats', t('Format modifié : « {nom} »', { nom: v.nom }), { lignes: [{ table: 'formats', ligne: avant }] }, { titre: v.nom });
    return { id: avant.id, change: true };
  });
}

function deplacerFormat(db, id, sens) {
  if (sens !== 'monter' && sens !== 'descendre') throw new ErreurSaisie(t('Ce déplacement n\'est pas possible.'));
  return enTransaction(db, () => {
    const formats = lireFormats(db);
    const i = formats.findIndex(f => f.id === Number(id));
    const j = sens === 'monter' ? i - 1 : i + 1;
    if (i < 0) throw new ErreurSaisie(t('Ce format n\'existe plus.'));
    if (j < 0 || j >= formats.length) return { change: false };
    const a = ligneFormat(db, formats[i].id);
    const b = ligneFormat(db, formats[j].id);
    // Des ordres distincts, puis on les échange
    db.prepare('UPDATE formats SET ordre = ? WHERE id = ?').run(b.ordre === a.ordre ? a.ordre + (sens === 'monter' ? -1 : 1) : b.ordre, a.id);
    db.prepare('UPDATE formats SET ordre = ? WHERE id = ?').run(a.ordre, b.id);
    noter(db, 'formats', sens === 'monter' ? t('Format « {nom} » monté', { nom: a.nom }) : t('Format « {nom} » descendu', { nom: a.nom }),
      { lignes: [{ table: 'formats', ligne: a }, { table: 'formats', ligne: b }] }, { titre: a.nom });
    return { change: true };
  });
}

function supprimerFormat(db, id) {
  return enTransaction(db, () => {
    const f = ligneFormat(db, L.idOuErreur(id));
    if (!f) throw new ErreurSaisie(t('Ce format n\'existe plus.'));
    // Les livres qui avaient ce format choisi reviennent au format deviné (et « Défaire » le leur rend)
    const livres = db.prepare('SELECT * FROM livres WHERE format_id = ?').all(f.id).map(l => ({ table: 'livres', ligne: { ...l } }));
    db.prepare('UPDATE livres SET format_id = NULL WHERE format_id = ?').run(f.id);
    db.prepare('DELETE FROM formats WHERE id = ?').run(f.id);
    noter(db, 'formats', t('Format supprimé : « {nom} »', { nom: f.nom }), { lignes: [{ table: 'formats', ligne: f }, ...livres] }, { titre: f.nom });
    return { livres: livres.length };
  });
}

module.exports = {
  formatParHauteur, formatLePlusProche,
  REGLAGES, DEFAUTS, lire, lireReglages, changerReglage, formatDevine, devineurDeFormat, pourLeLivre,
  ajouter, retirer, vider, retoucher, marquerImprimes, changerLivre,
  ajouterFormat, modifierFormat, deplacerFormat, supprimerFormat,
};
