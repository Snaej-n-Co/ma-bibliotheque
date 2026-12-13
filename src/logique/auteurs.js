'use strict';
// La fiche d'un auteur : son nom (comme dans ses listes), son nom complet ou ses pseudonymes, ses dates et
// lieux, sa nationalité, son pays de rangement (proposé pour ses nouveaux livres) et s'il est un homme, une
// femme, ou anonyme / collectif. Changer son pays peut aussi déplacer ses livres. Tout se défait.

const { ErreurSaisie, enTransaction, noter, texte } = require('./livres');
const { cle, pourRecherche, comparerTexte } = require('./texte');
const { t, tn } = require('../interface/langue');

const SEXES = ['', 'H', 'F', 'O'];
const entier = v => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

/** Chercher des auteurs (tous, même ceux qui n'ont pas encore de livre). */
function chercher(db, q) {
  const mots = pourRecherche(q).split(' ').filter(Boolean);
  if (!mots.length || mots.join('').length < 2) return [];
  return db.prepare(`SELECT a.id, a.nom, a.nom_complet AS nomComplet, a.pays_id AS paysId,
      (SELECT COUNT(*) FROM livres l WHERE l.auteur_id = a.id) AS nb FROM auteurs a`).all()
    .map(a => ({ ...a, cherche: pourRecherche(`${a.nom} ${a.nomComplet}`) }))
    .filter(a => mots.every(m => a.cherche.includes(m)))
    .sort((a, b) => (b.cherche.startsWith(mots[0]) - a.cherche.startsWith(mots[0])) || (b.nb - a.nb) || comparerTexte(a.nom, b.nom))
    .slice(0, 40)
    .map(({ cherche, ...a }) => a);
}

function ligne(db, id) {
  const a = entier(id) && db.prepare('SELECT * FROM auteurs WHERE id = ?').get(entier(id));
  if (!a) throw new ErreurSaisie(t('Cet auteur est introuvable.'));
  return { ...a };
}

/** Toute la fiche, et le nombre de ses livres par pays (pour dire ce qui bougera). */
function lire(db, id) {
  const a = ligne(db, id);
  const parPays = db.prepare('SELECT pays_id AS paysId, COUNT(*) AS n FROM livres WHERE auteur_id = ? GROUP BY pays_id').all(a.id).map(x => ({ ...x }));
  return {
    id: a.id, nom: a.nom, nomComplet: a.nom_complet, paysId: a.pays_id, sexe: a.sexe, naissance: a.naissance,
    lieuNaissance: a.lieu_naissance, deces: a.deces, lieuDeces: a.lieu_deces, nationalite: a.nationalite,
    nbLivres: parPays.reduce((s, x) => s + x.n, 0), parPays,
  };
}

/**
 * Modifier la fiche. options.deplacerLivres : ses livres rangés dans son ancien pays vont dans le nouveau
 * (ceux qu'elle avait rangés ailleurs, par exemple « Belgique – France », ne bougent pas).
 * Renvoie { nom, deplaces, inchange }.
 */
function modifier(db, id, d, { deplacerLivres = false } = {}) {
  if (!d || typeof d !== 'object') throw new ErreurSaisie(t('La fiche est illisible.'));
  return enTransaction(db, () => {
    const avant = ligne(db, id);
    const v = {
      nom: texte(d.nom, 200, t('Le nom')),
      nom_complet: texte(d.nomComplet, 300, t('Le nom complet')),
      naissance: texte(d.naissance, 60, t('La naissance')),
      lieu_naissance: texte(d.lieuNaissance, 120, t('Le lieu de naissance')),
      deces: texte(d.deces, 60, t('Le décès')),
      lieu_deces: texte(d.lieuDeces, 120, t('Le lieu de décès')),
      nationalite: texte(d.nationalite, 120, t('La nationalité')),
      pays_id: d.paysId == null || d.paysId === '' ? null : entier(d.paysId),
      sexe: SEXES.includes(d.sexe) ? d.sexe : '',
    };
    if (!v.nom) throw new ErreurSaisie(t('Écrivez le nom de l\'auteur.'));
    if (d.paysId != null && d.paysId !== '' && (!v.pays_id || !db.prepare('SELECT 1 FROM pays WHERE id = ?').get(v.pays_id))) {
      throw new ErreurSaisie(t('Ce pays est introuvable.'));
    }
    const autre = db.prepare('SELECT id, nom FROM auteurs WHERE id != ?').all(avant.id).find(x => cle(x.nom) === cle(v.nom) && x.nom !== '-');
    if (autre) throw new ErreurSaisie(t('Un autre auteur s\'appelle déjà « {nom} ».', { nom: autre.nom }));
    const pareil = Object.keys(v).every(k => (v[k] ?? null) === (avant[k] ?? null));
    if (pareil) return { nom: avant.nom, deplaces: 0, inchange: true };

    const lignes = [{ table: 'auteurs', ligne: avant }];
    let deplaces = 0;
    if (deplacerLivres && v.pays_id && v.pays_id !== avant.pays_id && avant.pays_id) {
      const nomPays = db.prepare('SELECT nom FROM pays WHERE id = ?').get(v.pays_id).nom;
      const livres = db.prepare('SELECT * FROM livres WHERE auteur_id = ? AND pays_id = ?').all(avant.id, avant.pays_id);
      for (const l of livres) lignes.push({ table: 'livres', ligne: { ...l } });
      db.prepare('UPDATE livres SET pays_id = ?, origine = ?, modifie_le = ? WHERE auteur_id = ? AND pays_id = ?')
        .run(v.pays_id, nomPays, new Date().toISOString(), avant.id, avant.pays_id);
      deplaces = livres.length;
    }
    db.prepare(`UPDATE auteurs SET nom = ?, nom_complet = ?, naissance = ?, lieu_naissance = ?, deces = ?, lieu_deces = ?,
        nationalite = ?, pays_id = ?, sexe = ? WHERE id = ?`)
      .run(v.nom, v.nom_complet, v.naissance, v.lieu_naissance, v.deces, v.lieu_deces, v.nationalite, v.pays_id, v.sexe, avant.id);
    const resume = deplaces
      ? tn(deplaces, 'Fiche de l\'auteur : {nom} ({n} livre rangé dans son nouveau pays)', 'Fiche de l\'auteur : {nom} ({n} livres rangés dans son nouveau pays)', { nom: v.nom })
      : t('Fiche de l\'auteur : {nom}', { nom: v.nom });
    noter(db, 'auteur', resume, { lignes }, { titre: v.nom });
    return { nom: v.nom, deplaces, inchange: false };
  });
}

module.exports = { chercher, lire, modifier };
