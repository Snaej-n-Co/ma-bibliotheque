'use strict';
// La fiche de l'auteur enrichie (étape 10), du côté du logiciel :
//   1. chercher : les personnes de ce nom à la BnF ; elle choisit « C'est lui » une seule fois ;
//   2. proposer : qui il est (une ligne de la BnF, le début de son article Wikipédia), ce qu'il a écrit (data.bnf.fr
//      et Wikidata), et ses dates et lieux SEULEMENT pour les cases vides de sa fiche ;
//   3. garder : ce qu'elle a laissé coché (case par case) ; tout se défait (« auteur » dans l'historique) ;
//   4. « Mettre à jour » (sans choisir de nouveau) et « Effacer les infos d'Internet » ;
//   5. « + Liste d'envies » sur une œuvre qu'elle n'a pas : un livre sur sa liste d'envies, rangé à sa place.
// La page ne renvoie que des choix (un numéro, des cases), jamais un texte à garder (sauf le titre d'une œuvre
// trouvée, repris de la liste gardée dans la base).

const L = require('./livres');
const P = require('./protege');
const A = require('../internet/auteurs');
const T = require('../internet/texte');
const { ErreurInternet } = require('../internet/transport');
const { dateDuJour } = require('../internet/chercher');
const { t } = require('../interface/langue');

const { ErreurSaisie, enTransaction, noter } = L;
// Le nom de chaque case (traduit au moment où on le lit : la langue peut changer)
const CASES = {
  get naissance() { return t('Naissance'); },
  get lieu_naissance() { return t('Lieu de naissance'); },
  get deces() { return t('Décès'); },
  get lieu_deces() { return t('Lieu de décès'); },
  get nationalite() { return t('Nationalité'); },
};
const DEPUIS_LA_BNF = { naissance: 'naissance', lieu_naissance: 'lieuNaissance', deces: 'deces', lieu_deces: 'lieuDeces', nationalite: 'nationalite' };

const ligneAuteur = (db, id) => {
  const a = db.prepare('SELECT * FROM auteurs WHERE id = ?').get(L.idOuErreur(id));
  if (!a) throw new ErreurSaisie(t('Cet auteur est introuvable.'));
  return { ...a };
};
const lireJson = t => { try { const x = JSON.parse(t || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
const dateFr = iso => (iso ? iso.split('-').reverse().join('/') : '');

/** Ce qu'il a écrit, et ce qu'elle en a : [{ i, titre, annee, livreId, type }] */
function oeuvresEtSesLivres(db, a) {
  // Ses recueils listent leurs textes avec « – » (« Blues pour un chat noir – … – Les chiens, le désir et la mort ») :
  // chaque morceau compte. Un livre papier passe avant un numérique, puis la liste d'envies.
  const RANG = { papier: 0, numerique: 1, envie: 2 };
  const livres = db.prepare('SELECT id, titre, type FROM livres WHERE auteur_id = ?').all(a.id)
    .map(l => ({ ...l, morceaux: String(l.titre).split(/\s[–—]\s/).filter(Boolean) }))
    .sort((x, y) => RANG[x.type] - RANG[y.type]);
  return lireJson(a.oeuvres).map((o, i) => {
    const l = livres.find(x => x.morceaux.some(m => T.memeTitre(m, o.titre)));
    return { i, titre: o.titre, annee: o.annee ?? null, livreId: l ? l.id : null, type: l ? l.type : null };
  });
}

/** Les infos d'Internet de la fiche (pour l'écran). */
function lire(db, auteurId) {
  const a = ligneAuteur(db, auteurId);
  if (!a.ark_bnf) return { relie: false };
  return {
    relie: true, ark: a.ark_bnf, wikidata: a.wikidata, bioBnf: a.bio_bnf, bioWiki: a.bio_wiki, bioWikiSource: a.bio_wiki_source,
    le: a.infos_le, oeuvres: oeuvresEtSesLivres(db, a),
  };
}

function creerAuteursInternet(db, transport) {
  let personnes = null;    // { auteurId, liste }
  let proposition = null;  // { auteurId, valeurs, cases }

  function verifierInternet() {
    if (!transport) throw new ErreurSaisie(t('Internet n\'est pas possible ici.'));
    if (P.lireReglages(db).internet === 'non') throw new ErreurSaisie(t('Internet est coupé dans les Réglages (« Internet : jamais »).'));
  }
  async function enInternet(faire) {
    try {
      return await faire();
    } catch (e) {
      if (e instanceof ErreurInternet) throw new ErreurSaisie(e.raison === 'hors-ligne' ? t('Pas de réponse d\'Internet. Vérifiez qu\'Internet marche, puis réessayez. Tout le reste du logiciel marche.') : e.message);
      throw e;
    }
  }

  /** 1. Les personnes de ce nom. */
  async function chercher(auteurId) {
    verifierInternet();
    const a = ligneAuteur(db, auteurId);
    if (T.auteurInconnu(a.nom)) throw new ErreurSaisie(t('Cet auteur est anonyme ou un collectif : il n\'y a personne à chercher.'));
    const liste = await enInternet(async () => A.lirePersonnes(await transport.obtenir(A.adressePersonnes(a.nom)), a.nom));
    personnes = { auteurId: a.id, liste };
    proposition = null;
    return {
      auteurId: a.id, demande: a.nom.split(/\s*&\s*|\s+et\s+/)[0], // son nom, comme dans ses listes (le premier, s'ils sont deux)
      personnes: liste.slice(0, 20).map((p, i) => ({ i, nom: p.nom, prenom: p.prenom, naissance: p.naissance, deces: p.deces,
        lieuNaissance: p.lieuNaissance, nationalite: p.nationalite, note: p.note, probable: i === 0 && p.memePrenom && p.ecrivain })),
    };
  }

  // Qui il est et ce qu'il a écrit, pour une personne de la BnF
  async function completer(p) {
    const [bnf, wd] = await Promise.all([
      transport.obtenirJson(A.adresseOeuvresBnf(p.ark)).catch(e => { if (e instanceof ErreurInternet) return null; throw e; }),
      p.idBnf ? transport.obtenirJson(A.adresseWikidata(p.idBnf)).catch(e => { if (e instanceof ErreurInternet) return null; throw e; }) : null,
    ]);
    if (!bnf && !wd) throw new ErreurInternet(t('Pas de réponse d\'Internet. Réessayez plus tard.'), 'hors-ligne');
    const { qid, article } = A.lireWikidata(wd);
    let wiki = null;
    if (article) {
      try {
        wiki = A.lireWikipedia(await transport.obtenirJson(A.adresseWikipedia(article)));
      } catch (e) {
        if (!(e instanceof ErreurInternet)) throw e;
      }
    }
    return { oeuvres: A.fusionnerOeuvres(bnf, wd), qid, article, wiki };
  }

  /** 2. Ce qui sera gardé, pour la personne choisie (index), ou pour celle déjà reliée (« Mettre à jour » : null). */
  async function proposer(auteurId, index) {
    verifierInternet();
    const a = ligneAuteur(db, auteurId);
    let p;
    if (index === null) {
      if (!a.ark_bnf) throw new ErreurSaisie(t('Cherchez d\'abord qui est cet auteur.'));
      // « Mettre à jour » : la même personne, relue à la BnF
      const liste = await enInternet(async () => A.lirePersonnes(await transport.obtenir(A.adressePersonnes(a.nom)), a.nom));
      p = liste.find(x => x.ark === a.ark_bnf);
      if (!p) throw new ErreurSaisie(t('La BnF ne trouve plus cet auteur sous ce nom. Vous pouvez effacer ses infos d\'Internet et le chercher de nouveau.'));
    } else {
      if (!personnes || personnes.auteurId !== a.id) throw new ErreurSaisie(t('La recherche est périmée : cherchez de nouveau.'));
      p = personnes.liste[Number(index)];
      if (!p) throw new ErreurSaisie(t('Cette personne n\'est plus dans la liste.'));
    }
    const c = await enInternet(() => completer(p));
    const le = dateDuJour();
    // Ses cases vides seulement : jamais une date qu'elle a déjà écrite
    const cases = Object.entries(DEPUIS_LA_BNF)
      .filter(([col, k]) => !String(a[col] || '').trim() && String(p[k] || '').trim())
      .map(([col, k]) => ({ cle: col, nom: CASES[col], valeur: p[k] }));
    const bioWikiSource = c.wiki ? t('Wikipédia, début de l\'article « {titre} » (licence CC BY-SA), {lien}, consulté le {date}', { titre: c.wiki.titre, lien: c.article, date: dateFr(le) }) : '';
    proposition = {
      auteurId: a.id,
      valeurs: { ark_bnf: p.ark, wikidata: c.qid, bio_bnf: p.note || '', bio_wiki: c.wiki ? c.wiki.texte : '', bio_wiki_source: bioWikiSource,
        oeuvres: JSON.stringify(c.oeuvres.map(o => ({ titre: o.titre, annee: o.annee ?? null }))), infos_le: le },
      cases,
    };
    const apercu = { ...a, oeuvres: proposition.valeurs.oeuvres };
    return {
      auteurId: a.id, misAJour: index === null,
      qui: { nom: [p.prenom, p.nom].filter(Boolean).join(' '), dates: [p.naissance, p.deces].filter(Boolean).join(' – '), note: p.note,
        wiki: c.wiki ? c.wiki.texte : '', wikiSource: bioWikiSource },
      cases, oeuvres: oeuvresEtSesLivres(db, apercu), le,
    };
  }

  /** 3. Garder : les infos d'Internet, et seulement les cases qu'elle a cochées. */
  function garder(auteurId, choix) {
    const id = L.idOuErreur(auteurId);
    if (!proposition || proposition.auteurId !== id) throw new ErreurSaisie(t('Rien à garder : cherchez de nouveau.'));
    const cochees = new Set(Array.isArray(choix && choix.cases) ? choix.cases : []);
    const r = enTransaction(db, () => {
      const avant = ligneAuteur(db, id);
      const cols = { ...proposition.valeurs };
      for (const c of proposition.cases) if (cochees.has(c.cle) && !String(avant[c.cle] || '').trim()) cols[c.cle] = c.valeur;
      db.prepare(`UPDATE auteurs SET ${Object.keys(cols).map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(cols), id);
      noter(db, 'auteur', t('Fiche de l\'auteur : {nom} (infos d\'Internet gardées)', { nom: avant.nom }), { lignes: [{ table: 'auteurs', ligne: avant }] }, { titre: avant.nom });
      return { cases: proposition.cases.filter(c => cochees.has(c.cle)).length };
    });
    proposition = null;
    return { id, ...r };
  }

  return { chercher, proposer, garder };
}

/** 4. « Effacer les infos d'Internet » (ses cases à elle restent). */
function effacer(db, auteurId) {
  return enTransaction(db, () => {
    const avant = ligneAuteur(db, auteurId);
    if (!avant.ark_bnf) return { id: avant.id, change: false };
    db.prepare(`UPDATE auteurs SET ark_bnf = '', wikidata = '', bio_bnf = '', bio_wiki = '', bio_wiki_source = '', oeuvres = '', infos_le = '' WHERE id = ?`).run(avant.id);
    noter(db, 'auteur', t('Fiche de l\'auteur : {nom} (infos d\'Internet effacées)', { nom: avant.nom }), { lignes: [{ table: 'auteurs', ligne: avant }] }, { titre: avant.nom });
    return { id: avant.id, change: true };
  });
}

/** 5. « + Liste d'envies » : l'œuvre n° i de sa liste, sur sa liste d'envies, rangée avec ses autres livres. */
function ajouterEnvie(db, auteurId, index) {
  const a = ligneAuteur(db, auteurId);
  const o = oeuvresEtSesLivres(db, a)[Number(index)];
  if (!o) throw new ErreurSaisie(t('Cette œuvre n\'est plus dans la liste.'));
  if (o.livreId) throw new ErreurSaisie(t('Vous avez déjà ce livre.'));
  // Son genre le plus fréquent et son pays de rangement (sinon : le pays de ses livres, puis le premier)
  const genre = db.prepare('SELECT genre_id AS id FROM livres WHERE auteur_id = ? GROUP BY genre_id ORDER BY COUNT(*) DESC LIMIT 1').get(a.id)
    || db.prepare('SELECT id FROM genres ORDER BY ordre LIMIT 1').get();
  const pays = (a.pays_id && { id: a.pays_id })
    || db.prepare('SELECT pays_id AS id FROM livres WHERE auteur_id = ? GROUP BY pays_id ORDER BY COUNT(*) DESC LIMIT 1').get(a.id)
    || db.prepare('SELECT id FROM pays ORDER BY ordre LIMIT 1').get();
  if (!genre || !pays) throw new ErreurSaisie(t('Votre classement n\'a pas encore de genre ou de pays.'));
  return L.ajouter(db, { auteur: a.nom, titre: o.titre, genreId: genre.id, paysId: pays.id, type: 'envie', dateAchat: '' });
}

module.exports = { creerAuteursInternet, lire, effacer, ajouterEnvie, CASES };
