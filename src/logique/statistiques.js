'use strict';
// « Mes statistiques » (étape 13, docs/cadrage/11-statistiques.md) : ses chiffres, recalculés à chaque fois
// sur sa base. Rien n'est enregistré : après un ajout ou un « Défaire », ils sont justes.
//
// Ce qui est compté :
//  - sa collection = ses livres papier et numériques ; la liste d'envies (« à acheter ») est comptée à part ;
//  - les euros = les livres PAPIER dont le prix est noté (ses numériques sont presque tous à 0 €) ;
//  - un panier = les livres papier achetés le même jour (une sortie, une pile), dont le prix est noté ;
//  - pour une année : les livres achetés cette année-là, d'après la date d'achat notée.
// La liste d'envies n'a pas de prix : on ne devine aucun total en euros.

const { ErreurSaisie } = require('./livres');
const { comparerTexte } = require('./texte');
const { t } = require('../interface/langue');

const PREMIERS = 5; // les 5 premiers genres, zones et auteurs ; le reste est réuni dans « les autres »
const ACHETE = "l.type <> 'envie'";
const DATE = "l.date_achat IS NOT NULL AND l.date_achat <> ''";
const AVEC_PRIX = "l.type = 'papier' AND l.prix_centimes IS NOT NULL";
const COLLECTIF = "COALESCE(a.sexe, '') = 'O'"; // plusieurs auteurs, ou aucun auteur nommé (« - »)

function lireAnnee(annee) {
  if (annee === null || annee === undefined || annee === '') return null;
  const a = Number(annee);
  if (!Number.isInteger(a) || a < 1900 || a > 2200) throw new ErreurSaisie(t("Cette année n'est pas possible."));
  return a;
}

// La médiane : la moitié des prix sont au-dessous, la moitié au-dessus (plus juste que la moyenne quand elle chine)
function mediane(valeurs) {
  if (!valeurs.length) return null;
  const m = Math.floor(valeurs.length / 2);
  return valeurs.length % 2 ? valeurs[m] : Math.round((valeurs[m - 1] + valeurs[m]) / 2);
}

// Les premiers, puis « les autres » réunis : { premiers: [{ nom, n }], autres: { n, nb } | null }
function premiersEtAutres(lignes) {
  const premiers = lignes.slice(0, PREMIERS).map(r => ({ id: r.id, nom: r.nom, n: r.n }));
  const reste = lignes.slice(PREMIERS);
  return { premiers, autres: reste.length ? { n: reste.reduce((s, r) => s + r.n, 0), nb: reste.length } : null };
}

/**
 * annee : null pour toute sa bibliothèque, ou une année (les livres achetés cette année-là).
 */
function calculer(db, anneeDemandee = null) {
  const annee = lireAnnee(anneeDemandee);
  // La période, en plus de chaque condition : rien, ou « acheté cette année-là »
  const periode = annee == null ? '' : ` AND ${DATE} AND l.date_achat LIKE ?`;
  const p = annee == null ? [] : [`${annee}-%`];
  const tous = (sql, ...autres) => db.prepare(sql).all(...p, ...autres).map(r => ({ ...r }));
  const un = (sql, ...autres) => ({ ...db.prepare(sql).get(...p, ...autres) });

  // Ses livres : papier, numériques ; et ce qu'il reste à acheter (toujours aujourd'hui)
  const types = { papier: 0, numerique: 0 };
  for (const r of tous(`SELECT l.type, COUNT(*) AS n FROM livres l WHERE ${ACHETE}${periode} GROUP BY l.type`)) types[r.type] = r.n;
  const aAcheter = db.prepare("SELECT COUNT(*) AS n FROM livres WHERE type = 'envie'").get().n;

  // Les euros : les livres papier dont le prix est noté
  const argent = un(`SELECT COUNT(*) AS livres, COALESCE(SUM(l.prix_centimes), 0) AS centimes,
                            COALESCE(SUM(l.prix_centimes = 0), 0) AS gratuits
                     FROM livres l WHERE ${AVEC_PRIX}${periode}`);
  const prix = tous(`SELECT l.prix_centimes AS c FROM livres l WHERE ${AVEC_PRIX}${periode} ORDER BY c`).map(r => r.c);
  const sansPrix = un(`SELECT COUNT(*) AS n FROM livres l WHERE l.type = 'papier' AND l.prix_centimes IS NULL${periode}`).n;
  const sansDate = annee == null
    ? db.prepare(`SELECT COUNT(*) AS n FROM livres l WHERE l.type = 'papier' AND NOT (${DATE})`).get().n : 0;

  // Le panier : les livres papier achetés le même jour (avec leur prix)
  const panier = un(`SELECT COUNT(*) AS jours, AVG(n) AS livres, AVG(t) AS centimes FROM (
                       SELECT COUNT(*) AS n, SUM(l.prix_centimes) AS t FROM livres l
                       WHERE ${AVEC_PRIX} AND ${DATE}${periode} GROUP BY l.date_achat)`);

  // Ses achats dans le temps : par année (toute sa bibliothèque) ; par mois (une année)
  // (papier et avecPrix : pour dire « numériques » ou « prix non noté » plutôt qu'un vide quand il n'y a pas d'euros)
  const CHIFFRES = `COUNT(*) AS livres, COALESCE(SUM(CASE WHEN ${AVEC_PRIX} THEN l.prix_centimes END), 0) AS centimes,
                    COALESCE(SUM(l.type = 'papier'), 0) AS papier, COALESCE(SUM(CASE WHEN ${AVEC_PRIX} THEN 1 ELSE 0 END), 0) AS avecPrix`;
  const VIDE = { livres: 0, centimes: 0, papier: 0, avecPrix: 0 };
  const parAn = db.prepare(`SELECT CAST(substr(l.date_achat, 1, 4) AS INTEGER) AS annee, ${CHIFFRES}
                            FROM livres l WHERE ${ACHETE} AND ${DATE} GROUP BY annee ORDER BY annee DESC`).all().map(r => ({ ...r }));
  const annees = parAn.map(r => r.annee); // pour choisir une année : celles où elle a noté des achats
  let parAnnee = null;
  let parMois = null;
  if (annee == null) {
    // Toutes les années, de la plus récente à la plus ancienne ; une année sans achat noté est dite
    parAnnee = [];
    const connues = new Map(parAn.map(r => [r.annee, r]));
    if (parAn.length) {
      for (let a = parAn[0].annee; a >= parAn[parAn.length - 1].annee; a--) {
        parAnnee.push(connues.get(a) || { annee: a, ...VIDE });
      }
    }
  } else {
    const mois = new Map(tous(`SELECT CAST(substr(l.date_achat, 6, 2) AS INTEGER) AS mois, ${CHIFFRES}
                               FROM livres l WHERE ${ACHETE}${periode} GROUP BY mois`).map(r => [r.mois, r]));
    parMois = Array.from({ length: 12 }, (_, i) => mois.get(i + 1) || { mois: i + 1, ...VIDE });
  }

  // Ses genres et ses zones (dans l'ordre de son classement quand deux font jeu égal)
  const genres = premiersEtAutres(tous(`SELECT g.id, g.nom, COUNT(*) AS n FROM livres l JOIN genres g ON g.id = l.genre_id
                                        WHERE ${ACHETE}${periode} GROUP BY g.id ORDER BY n DESC, g.ordre`));
  const zones = premiersEtAutres(tous(`SELECT z.id, z.nom, COUNT(*) AS n FROM livres l JOIN pays pa ON pa.id = l.pays_id
                                       JOIN zones z ON z.id = pa.zone_id
                                       WHERE ${ACHETE}${periode} GROUP BY z.id ORDER BY n DESC, z.ordre`));

  // Ses auteurs les plus présents (sans les ouvrages collectifs), à égalité de A à Z
  const parAuteur = tous(`SELECT a.id, a.nom, COUNT(*) AS n FROM livres l JOIN auteurs a ON a.id = l.auteur_id
                          WHERE ${ACHETE}${periode} AND NOT ${COLLECTIF} GROUP BY a.id`)
    .sort((x, y) => y.n - x.n || comparerTexte(x.nom, y.nom) || x.id - y.id);
  const sexes = { F: 0, H: 0, autres: 0 };
  for (const r of tous(`SELECT COALESCE(a.sexe, '') AS s, COUNT(*) AS n FROM livres l JOIN auteurs a ON a.id = l.auteur_id
                        WHERE ${ACHETE}${periode} GROUP BY s`)) {
    if (r.s === 'F' || r.s === 'H') sexes[r.s] = r.n; else sexes.autres += r.n;
  }

  // Quelques curiosités
  const plusCher = argent.livres ? un(`SELECT l.id, l.titre, a.nom AS auteur, l.prix_centimes AS centimes
                                       FROM livres l JOIN auteurs a ON a.id = l.auteur_id
                                       WHERE ${AVEC_PRIX}${periode} ORDER BY l.prix_centimes DESC, l.id LIMIT 1`) : null;
  const premierAchat = annee == null
    ? db.prepare(`SELECT MIN(l.date_achat) AS d FROM livres l WHERE ${ACHETE} AND ${DATE}`).get().d : null;

  return {
    annee,
    annees,
    collection: { total: types.papier + types.numerique, papier: types.papier, numerique: types.numerique },
    aAcheter,
    depense: { centimes: argent.centimes, livres: argent.livres, sansPrix, sansDate },
    panier: panier.jours ? { jours: panier.jours, livres: panier.livres, centimes: panier.centimes } : null,
    prixMoyen: argent.livres ? argent.centimes / argent.livres : null,
    prixMedian: mediane(prix),
    gratuits: argent.gratuits,
    parAnnee,
    parMois,
    genres,
    zones,
    auteurs: parAuteur.slice(0, PREMIERS).map(r => ({ id: r.id, nom: r.nom, n: r.n })),
    nbAuteurs: parAuteur.length,
    sexes,
    plusCher: plusCher && plusCher.id ? plusCher : null,
    premierAchat,
  };
}

module.exports = { calculer };
