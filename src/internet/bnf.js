'use strict';
// Le catalogue de la BnF (étape 9) : https://catalogue.bnf.fr/api/SRU, notices UNIMARC, sans clé, Licence Ouverte
// (citer « BnF » et la date). Tout ce qui lit la BnF est ici : si elle change son format, c'est le seul fichier à revoir.
//
// Ce qu'on garde d'une notice (UNIMARC) :
//   010 $a ISBN · 101 $a langue · 200 $a titre · 210/214 $c éditeur, $d année · 215 $a pages, $d hauteur
//   225 $a collection, $v numéro · 330 $a résumé · 700/701 les auteurs ($4 070 : auteur ; 100 : auteur adapté)

const T = require('./texte');
const { t: trad } = require('../interface/langue');

const SRU = 'https://catalogue.bnf.fr/api/SRU';
const MAX = 200;

/** L'adresse de la demande : le titre et l'auteur seulement (rien d'autre n'est envoyé). */
function adresse(titre, auteur) {
  const mots = T.motsDuTitre(titre);
  const nom = T.auteurInconnu(auteur) ? '' : T.nomDeFamille(auteur);
  let q = `bib.title all "${mots.join(' ')}"`;
  if (nom) q += ` and bib.author all "${nom}"`;
  q += ' and bib.doctype any "a" and bib.language any "fre"';
  return `${SRU}?version=1.2&operation=searchRetrieve&query=${encodeURIComponent(q)}&recordSchema=unimarcXchange&maximumRecords=${MAX}`;
}

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decoder = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (t, e) => {
  if (e[0] === '#') {
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  }
  return ENTITES[e.toLowerCase()] ?? t;
});

function champs(notice, tag) {
  const res = [];
  const re = new RegExp(`<mxc:datafield tag="${tag}"[^>]*>([\\s\\S]*?)</mxc:datafield>`, 'g');
  for (const m of notice.matchAll(re)) {
    const sf = {};
    for (const s of m[1].matchAll(/<mxc:subfield code="([^"])">([\s\S]*?)<\/mxc:subfield>/g)) {
      if (!(s[1] in sf)) sf[s[1]] = T.nettoyer(decoder(s[2]), 4000);
    }
    res.push(sf);
  }
  return res;
}

// « 1 volume/191 pages », « 1 vol. (227 p.) », « XIII-242 p. » → 191, 227, 242
function lirePages(texte) {
  const t = String(texte ?? '');
  const m = [...t.matchAll(/(\d{2,4})\s*(?:pages|p\.|p\b)/g)].map(x => Number(x[1]));
  return m.length ? Math.max(...m) : null;
}
// « 18 cm », « 21 x 30 cm » → 18, 30 (la hauteur est le plus grand nombre)
function lireHauteur(texte) {
  const m = String(texte ?? '').match(/(\d{1,2})(?:\s*x\s*(\d{1,2}))?\s*cm/);
  if (!m) return null;
  return Math.max(Number(m[1]), Number(m[2] || 0));
}
const lireAnnee = t => { const m = String(t ?? '').match(/(1[5-9]\d\d|20\d\d)/); return m ? Number(m[1]) : null; };
const nettoyerEditeur = t => String(t ?? '').replace(/^(éd\.|éditions?)\s+/i, '').replace(/[\s\-–:;,/]+$/, '').trim();

/** Les éditions lues dans la réponse de la BnF, telles quelles. */
function lireNotices(xml) {
  const total = Number((String(xml).match(/<srw:numberOfRecords>(\d+)/) || [])[1] || 0);
  const notices = String(xml).split('<mxc:record ').slice(1).map(n => {
    const ark = (n.match(/id="(ark:\/12148\/[a-z0-9]+)"/i) || [])[1] || null;
    const titre = champs(n, '200')[0] || {};
    const pub = champs(n, '214')[0] || champs(n, '210')[0] || {};
    const coll = champs(n, '225')[0] || {};
    const desc = champs(n, '215')[0] || {};
    const isbn = (champs(n, '010')[0] || {}).a || '';
    const resume = (champs(n, '330')[0] || {}).a || '';
    const langue = (champs(n, '101')[0] || {}).a || '';
    const auteurs = ['700', '701', '702'].flatMap(t => champs(n, t)).map(a => ({ nom: a.a || '', prenom: a.b || '', role: a['4'] || '' }));
    return {
      ark,
      titre: [titre.a, titre.e].filter(Boolean).join(' : ').replace(/\s+'/g, "'"),
      editeur: nettoyerEditeur(pub.c),
      annee: lireAnnee(pub.d),
      collection: (coll.a || '').replace(/^collection\s+/i, '').trim(),
      numero: (coll.v || '').replace(/^\s*(n°|no\.?|n\.)\s*/i, '').trim(), // « n°1 » → « 1 » (l'écran ajoute « n° »)
      pages: lirePages(desc.a),
      hauteurCm: lireHauteur(desc.d),
      // Une bande dessinée tirée du livre : tout en images, ou illustrée et grande (un album)
      illustre: /tout en ill|bandes? dessinées?/i.test(`${desc.a} ${desc.c} ${resume}`)
        || (/ill\./.test(desc.c || '') && (lireHauteur(desc.d) || 0) >= 26),
      isbn: isbn.replace(/[^0-9Xx-]/g, ''),
      resume,
      langue,
      auteurs,
    };
  });
  return { total, notices };
}

/**
 * Les éditions de CE livre : en français, le même titre, son auteur comme auteur (pas une adaptation : BD, livre
 * audio, livre d'un autre). Puis la sienne en tête, d'après sa case « Édition » (collection, numéro, année).
 */
function sesEditions(notices, livre) {
  const nom = T.auteurInconnu(livre.auteur) ? '' : T.nomDeFamille(livre.auteur);
  const motsNom = nom.split(' ').filter(Boolean);
  const estLui = a => motsNom.length && motsNom.every(m => T.norm(`${a.nom} ${a.prenom}`).split(' ').includes(m));
  const gardees = notices.filter(n => {
    if (n.langue && !/fre/.test(n.langue)) return false;
    if (!T.memeTitre(n.titre, livre.titre)) return false;
    if (!nom) return true;
    const auteursPrincipaux = n.auteurs.filter(a => a.role === '070' || a.role === '');
    if (!auteursPrincipaux.some(estLui)) return false;         // un autre auteur, ou une adaptation de son livre
    if (n.illustre) return false;                                // une bande dessinée tirée du livre
    return true;
  });
  const e = T.lireEdition(livre.edition);
  const sienne = ` ${T.norm(livre.edition)} `;
  for (const n of gardees) {
    let points = 0;
    const raisons = [];
    const texte = T.norm(`${n.editeur} ${n.collection}`);
    // La collection ou l'éditeur dans sa case (« 10/18 », « folio », « gallimard »)
    const coll = T.norm(n.collection);
    if ((coll && sienne.includes(` ${coll} `)) || e.mots.some(m => texte.split(' ').includes(m))) { points += 2; raisons.push(trad('même collection')); }
    if (n.numero && e.nombres.includes(T.norm(n.numero).replace(/^[a-z]+\s*/, ''))) { points += 3; raisons.push(trad('même numéro')); }
    if (e.annee && n.annee === e.annee) { points += 2; raisons.push(trad('même année')); }
    n.points = points;
    n.raisons = raisons;
  }
  gardees.sort((a, b) => b.points - a.points || (b.annee || 0) - (a.annee || 0));
  // « C'est sûrement la vôtre » : seulement si elle se détache (collection et numéro, ou collection et année)
  if (gardees.length && gardees[0].points >= 4 && (gardees.length === 1 || gardees[0].points > gardees[1].points)) gardees[0].probable = true;
  return gardees;
}

module.exports = { adresse, lireNotices, sesEditions, lirePages, lireHauteur };
