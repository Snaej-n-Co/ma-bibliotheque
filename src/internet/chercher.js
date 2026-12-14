'use strict';
// Chercher les infos d'un livre sur Internet (étape 9), seulement quand elle clique.
//   1. Les éditions : la BnF d'abord (titre + auteur) ; si elle ne trouve rien, Open Library. La sienne en tête.
//   2. Le résumé, dans cet ordre, toujours montré avant d'être gardé :
//      le résumé de la BnF de SON édition ; sinon celui d'une autre édition du même livre (en le disant) ;
//      sinon la description d'Open Library, si elle est en français ; sinon le début de l'article Wikipédia.
// Ce qui est envoyé : le titre et l'auteur, jamais rien d'autre.

const bnf = require('./bnf');
const ol = require('./open-library');
const wikipedia = require('./wikipedia');
const T = require('./texte');
const { ErreurInternet } = require('./transport');
const { t } = require('../interface/langue');

/** Les éditions de son livre. */
// Les notices de la BnF, par paquets de 50 (4 demandes au plus). Tant qu'aucune édition ne correspond à TOUT ce que dit
// sa case « Édition » (collection, numéro, année : une « Nathan poche » de 2005 n'arrête pas la recherche d'un « Livre
// de poche n° 2025 » de 2005) : d'abord les éditions de son année (une petite demande : la BnF met les plus récentes en
// premier, et un classique en a des centaines), puis les paquets suivants. Si une demande suivante ne vient pas, on
// garde ce qui est arrivé. (Les points : voir bnf.sesEditions.)
async function editionsBnf(transport, livre) {
  const premier = bnf.lireNotices(await transport.obtenir(bnf.adresse(livre.titre, livre.auteur)));
  let notices = premier.notices;
  const e = T.lireEdition(livre.edition);
  const parfaite = (e.mots.length ? 2 : 0) + (e.nombres.length ? 3 : 0) + (e.annee ? 2 : 0);
  const trouvee = () => (bnf.sesEditions(notices, livre)[0]?.points || 0) >= parfaite;
  const ajouter = suite => {
    const deja = new Set(notices.map(n => n.ark).filter(Boolean));
    notices = notices.concat(suite.filter(n => !n.ark || !deja.has(n.ark)));
  };
  const suites = [];
  if (parfaite && premier.total > notices.length) {
    if (e.annee) suites.push({ annee: e.annee });
    for (let paquet = 1; suites.length < bnf.PAQUETS_MAX - 1 && paquet * bnf.PAQUET < premier.total; paquet++) suites.push({ debut: paquet * bnf.PAQUET + 1 });
  }
  for (const s of suites) {
    if (trouvee()) break;
    try {
      const suite = bnf.lireNotices(await transport.obtenir(bnf.adresse(livre.titre, livre.auteur, s)));
      if (!suite.notices.length && s.debut) break;
      ajouter(suite.notices);
    } catch (err) {
      if (!(err instanceof ErreurInternet)) throw err;
      break;
    }
  }
  return { total: premier.total, notices };
}

async function chercherEditions(transport, livre) {
  const demande = { titre: T.titreDuLivre(livre.titre), auteur: T.auteurInconnu(livre.auteur) ? '' : T.nomDeFamille(livre.auteur) };
  let erreur = null;
  // La BnF : pour le logiciel en français seulement (ses notices et ses résumés sont en français)
  if (T.langueSources() === 'fr') {
    try {
      const { total, notices } = await editionsBnf(transport, livre);
      const editions = bnf.sesEditions(notices, livre);
      if (editions.length) return { source: 'bnf', editions, total, demande };
    } catch (e) {
      if (!(e instanceof ErreurInternet)) throw e;
      erreur = e;
    }
  }
  // Open Library, si la BnF ne trouve rien (ou ne répond pas)
  try {
    const oeuvre = ol.choisirOeuvre(await transport.obtenirJson(ol.adresseRecherche(livre.titre, livre.auteur)), livre);
    if (oeuvre) {
      const editions = bnf.sesEditions(ol.lireEditions(await transport.obtenirJson(ol.adresseEditions(oeuvre.key))).map(e => ({ ...e, auteurs: [] })), { ...livre, auteur: '' });
      return { source: 'openlibrary', editions, total: editions.length, demande, oeuvre: oeuvre.key };
    }
    if (!erreur) return { source: null, editions: [], total: 0, demande, oeuvre: null }; // Open Library ne la connaît pas non plus
  } catch (e) {
    if (!(e instanceof ErreurInternet)) throw e;
    erreur = erreur || e;
  }
  if (erreur && erreur.raison !== 'introuvable') throw erreur;
  return { source: null, editions: [], total: 0, demande };
}

const dateDuJour = () => new Date().toISOString().slice(0, 10);

/**
 * Le résumé proposé. choisie : l'édition qu'elle a choisie (ou null : « aucune n'est la mienne »).
 * Rend { texte, type, source: { nom, detail, lien, licence }, raccourci } ou null.
 */
async function chercherResume(transport, livre, recherche, choisie) {
  // 1. Son édition (BnF)
  if (choisie && choisie.resume && recherche.source === 'bnf') {
    return { texte: choisie.resume, type: 'edition', source: { nom: 'BnF', detail: t('le résumé de votre édition'), lien: choisie.ark ? `https://catalogue.bnf.fr/${choisie.ark}` : '', licence: t('Licence Ouverte') } };
  }
  // 2. Une autre édition du même livre (la plus récente)
  if (recherche.source === 'bnf') {
    const autre = recherche.editions.filter(e => e.resume && e !== choisie).sort((a, b) => (b.annee || 0) - (a.annee || 0))[0];
    if (autre) {
      const quelle = [autre.editeur, autre.collection, autre.annee].filter(Boolean).join(', ');
      return { texte: autre.resume, type: 'autre-edition', source: { nom: 'BnF', detail: t('le résumé d\'une autre édition du même livre ({edition})', { edition: quelle }), lien: autre.ark ? `https://catalogue.bnf.fr/${autre.ark}` : '', licence: t('Licence Ouverte') } };
    }
  }
  // 3. Open Library, en français seulement
  try {
    let cle = recherche.oeuvre || null;
    if (!cle && recherche.oeuvre !== null) { // null : Open Library a déjà dit qu'elle ne la connaît pas
      const oeuvre = ol.choisirOeuvre(await transport.obtenirJson(ol.adresseRecherche(livre.titre, livre.auteur)), livre);
      cle = oeuvre ? oeuvre.key : null;
    }
    if (cle) {
      const texte = ol.lireDescription(await transport.obtenirJson(ol.adresseOeuvre(cle)));
      if (texte) return { texte, type: 'openlibrary', source: { nom: 'Open Library', detail: t('la description de l\'œuvre'), lien: `${ol.SITE}${cle}`, licence: '' } };
    }
  } catch (e) {
    if (!(e instanceof ErreurInternet)) throw e;
  }
  // 4. Wikipédia : « de quoi ça parle »
  try {
    const article = wikipedia.choisirArticle(await transport.obtenirJson(wikipedia.adresse(livre.titre, livre.auteur)), livre);
    if (article) {
      return { texte: article.texte, type: 'wikipedia', raccourci: article.raccourci,
        source: { nom: 'Wikipédia', detail: article.raccourci ? t('extrait du début de l\'article « {titre} »', { titre: article.titre }) : t('le début de l\'article « {titre} »', { titre: article.titre }), lien: article.lien, licence: 'CC BY-SA' } };
    }
  } catch (e) {
    if (!(e instanceof ErreurInternet)) throw e;
  }
  return null;
}

/** La phrase de source gardée avec le résumé : « Wikipédia, extrait du début de l'article « L'Étranger » (licence CC BY-SA), https://…, consulté le 10/12/2026 ». */
function phraseSource(source, le = dateDuJour()) {
  const [a, m, j] = le.split('-').map(Number);
  const debut = `${source.nom}, ${source.detail}${source.licence ? ` (${source.licence === 'CC BY-SA' ? t('licence CC BY-SA') : source.licence})` : ''}${source.lien ? `, ${source.lien}` : ''}`;
  return t('{source}, consulté le {date}', { source: debut, date: new Intl.DateTimeFormat(require('../interface/langue').locale(), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(a, m - 1, j)) });
}

module.exports = { chercherEditions, chercherResume, phraseSource, dateDuJour };
