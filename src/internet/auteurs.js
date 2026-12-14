'use strict';
// La fiche de l'auteur enrichie (étape 10) : « Qui est-il ? » et « Ce qu'il a écrit ».
//   1. Qui est-ce ? Le catalogue de la BnF (notices d'autorité « personne », UNIMARC), qui ignore les accents :
//      « ABECASSIS Eliette » trouve « Abécassis, Éliette ». Plusieurs personnes du même nom : elle choisit.
//      On garde : ses dates (103), sa nationalité (102), une ligne sur lui (300), ses lieux (301, 302).
//   2. Ce qu'il a écrit : data.bnf.fr (les « œuvres » de la BnF, en français) et Wikidata (les auteurs étrangers,
//      plus complets), reliés par l'identifiant BnF de l'auteur, que Wikidata connaît ; les titres en double fusionnés.
//   3. Qui est-il, en quelques phrases : le début de son article Wikipédia (celui que Wikidata indique).
// Licences : BnF et data.bnf.fr : Licence Ouverte (citer la source et la date) ; Wikidata : CC0 ;
// Wikipédia : CC BY-SA (citer, garder le lien).

const T = require('./texte');

const SRU = 'https://catalogue.bnf.fr/api/SRU';
const DATA_BNF = 'https://data.bnf.fr/sparql';
const WIKIDATA = 'https://query.wikidata.org/sparql';
const WIKIPEDIA = () => `https://${T.langueSources()}.wikipedia.org/w/api.php`; // dans la langue du logiciel
const MAX_OEUVRES = 300;

// « VIAN Boris » → { nom: 'vian', prenom: 'boris' } ; « SAINT EXUPERY Antoine de » → { nom: 'saint exupery', prenom: 'antoine' }
function nomEtPrenom(auteur) {
  const premier = String(auteur ?? '').split(/\s*&\s*|\s+et\s+/)[0];
  const mots = premier.split(/\s+/).filter(Boolean);
  const nom = [];
  let i = 0;
  while (i < mots.length && mots[i] === mots[i].toUpperCase() && /[A-ZÀ-Ý]/.test(mots[i])) nom.push(mots[i++]);
  // « DUMAS Alexandre père » : « père » et « fils » ne vont pas dans la demande, mais aident à choisir
  const reste = mots.slice(i).filter(m => !/^(de|du|des|d'|von|van|le|la)$/i.test(m));
  const rang = reste.map(m => T.norm(m)).find(m => /^(pere|fils|aine|cadet|junior|jr|senior|sr)$/.test(m)) || '';
  const prenom = reste.filter(m => !/^(père|pere|fils|aîné|aine|cadet|junior|jr\.?|senior|sr\.?)$/i.test(m)).join(' ');
  return { nom: T.norm(nom.length ? nom.join(' ') : mots[0] || ''), prenom: T.norm(prenom), cadet: /^(fils|cadet|junior|jr)$/.test(rang) };
}

/** 1. Les personnes de ce nom au catalogue de la BnF. « precise » : le nom puis le prénom, l'un après l'autre
 *  (« Hugo, Victor ») ; sinon, tous les mots, dans n'importe quel ordre. */
function adressePersonnes(auteur, { precise = false } = {}) {
  const { nom, prenom } = nomEtPrenom(auteur);
  const q = `aut.accesspoint ${precise ? 'adj' : 'all'} "${[nom, prenom].filter(Boolean).join(' ')}" and aut.type any "PEP"`;
  return `${SRU}?version=1.2&operation=searchRetrieve&query=${encodeURIComponent(q)}&recordSchema=unimarcXchange&maximumRecords=20`;
}

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decoder = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (t, e) => {
  if (e[0] === '#') {
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  }
  return ENTITES[e.toLowerCase()] ?? t;
});
// Toutes les valeurs de chaque sous-champ : { a: ['Villers-Cotterêts', 'France'], b: [...] }
function champTous(notice, tag) {
  const m = notice.match(new RegExp(`<mxc:datafield tag="${tag}"[^>]*>([\\s\\S]*?)</mxc:datafield>`));
  const sf = {};
  if (!m) return sf;
  for (const s of m[1].matchAll(/<mxc:subfield code="([^"])">([\s\S]*?)<\/mxc:subfield>/g)) (sf[s[1]] = sf[s[1]] || []).push(T.nettoyer(decoder(s[2]), 2000));
  return sf;
}
function champ(notice, tag) {
  const m = notice.match(new RegExp(`<mxc:datafield tag="${tag}"[^>]*>([\\s\\S]*?)</mxc:datafield>`));
  if (!m) return {};
  const sf = {};
  for (const s of m[1].matchAll(/<mxc:subfield code="([^"])">([\s\S]*?)<\/mxc:subfield>/g)) if (!(s[1] in sf)) sf[s[1]] = T.nettoyer(decoder(s[2]), 2000);
  return sf;
}

// « 19200310 » → « 10/03/1920 » ; « 1920.... » → « 1920 »
function dateLisible(t) {
  const m = String(t ?? '').match(/^(-?\d{4})(\d\d|\.\.)?(\d\d|\.\.)?/);
  if (!m) return '';
  if (m[2] && m[3] && !m[2].includes('.') && !m[3].includes('.') && m[2] !== '00' && m[3] !== '00') return `${m[3]}/${m[2]}/${m[1]}`;
  return m[1];
}
const PAYS = { FR: 'France', BE: 'Belgique', CH: 'Suisse', CA: 'Canada', US: 'États-Unis', GB: 'Royaume-Uni', DE: 'Allemagne', IT: 'Italie',
  ES: 'Espagne', PT: 'Portugal', IE: 'Irlande', NL: 'Pays-Bas', SE: 'Suède', NO: 'Norvège', DK: 'Danemark', FI: 'Finlande', IS: 'Islande',
  RU: 'Russie', PL: 'Pologne', CZ: 'Tchéquie', AT: 'Autriche', HU: 'Hongrie', GR: 'Grèce', TR: 'Turquie', IL: 'Israël', JP: 'Japon',
  CN: 'Chine', IN: 'Inde', AR: 'Argentine', BR: 'Brésil', CL: 'Chili', CO: 'Colombie', MX: 'Mexique', PE: 'Pérou', DZ: 'Algérie',
  MA: 'Maroc', TN: 'Tunisie', SN: 'Sénégal', EG: 'Égypte', LB: 'Liban', AU: 'Australie', NZ: 'Nouvelle-Zélande', ZA: 'Afrique du Sud',
  RO: 'Roumanie', UA: 'Ukraine', YU: 'Yougoslavie', HR: 'Croatie', RS: 'Serbie', CU: 'Cuba', HT: 'Haïti', LU: 'Luxembourg', MC: 'Monaco' };

/** Les personnes, en deux temps : d'abord la demande précise, car la BnF classe mal les réponses (avec « tous les mots »,
 *  le vrai Victor Hugo arrivait 32e, après 31 « Víctor Hugo » d'Amérique du Sud, et il n'en lit que 20) ; si elle ne
 *  trouve personne (un nom écrit autrement), ou pas la personne déjà reliée (ark), la demande large. */
async function chercherPersonnes(transport, auteur, { ark = null } = {}) {
  const precise = lirePersonnes(await transport.obtenir(adressePersonnes(auteur, { precise: true })), auteur);
  if (precise.length && (!ark || precise.some(x => x.ark === ark))) return precise;
  return lirePersonnes(await transport.obtenir(adressePersonnes(auteur)), auteur);
}

/** Les personnes trouvées : { ark, idBnf, nom, prenom, naissance, deces, lieuNaissance, lieuDeces, nationalite, note }. */
function lirePersonnes(xml, auteur) {
  const { nom, prenom, cadet } = nomEtPrenom(auteur);
  const personnes = String(xml).split('<mxc:record ').slice(1).map(n => {
    const ark = (n.match(/id="(ark:\/12148\/(cb[0-9a-z]+))"/i) || []);
    const p = champ(n, '200');
    const d = champ(n, '103');
    const [nai, dec] = String(d.a || '').trim().split(/\s+/);
    const pays = String(champ(n, '102').a || '').toUpperCase();
    const lieux = champTous(n, '301');           // $a : la naissance (et son pays), $b : le décès
    const metiers = champTous(n, '343').a || []; // « Romancier », « Dramaturge »
    const note = metiers.length ? metiers.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(', ')
      : (champ(n, '300').a || '').replace(/\s+-\s+/g, ' ').trim();
    return {
      ark: ark[1] || null, idBnf: ark[2] ? ark[2].slice(2) : null,
      nom: p.a || '', prenom: p.b || '', dates: p.f || '',
      naissance: dateLisible(nai), deces: dateLisible(dec),
      lieuNaissance: (lieux.a || []).join(', '), lieuDeces: (lieux.b || []).join(', '),
      nationalite: PAYS[pays] || '', note,
    };
  }).filter(x => x.ark && x.nom);
  // Le même nom (sans les accents) ; puis le même prénom en tête
  const memeNom = personnes.filter(x => T.norm(x.nom) === nom || T.norm(x.nom).replace(/ /g, '') === nom.replace(/ /g, ''));
  const liste = memeNom.length ? memeNom : personnes;
  const ECRIVAIN = /\b(ecrivain|ecrivaine|romancier|romanciere|poete|poetesse|dramaturge|auteur|autrice|essayiste|nouvelliste|scenariste|dessinateur|dessinatrice|conteur|conteuse|homme de lettres|femme de lettres|biographe)\b/;
  for (const x of liste) {
    x.memePrenom = !!prenom && T.norm(x.prenom).startsWith(prenom.split(' ')[0]);
    x.ecrivain = ECRIVAIN.test(T.norm(x.note));
  }
  // Le même prénom d'abord, puis les écrivains, puis les plus anciens (ses livres sont souvent anciens) ;
  // « fils » : parmi les écrivains du même prénom, le plus ancien passe en 2e (Dumas fils après Dumas père)
  const an = x => Number(String(x.naissance).slice(-4)) || 9999;
  liste.sort((a, b) => (b.memePrenom - a.memePrenom) || (b.ecrivain - a.ecrivain) || (an(a) - an(b)));
  if (cadet && liste.length > 1 && liste[0].memePrenom && liste[0].ecrivain && liste[1].memePrenom && liste[1].ecrivain) {
    [liste[0], liste[1]] = [liste[1], liste[0]];
  }
  return liste;
}

/** 2a. Ses œuvres à la BnF (data.bnf.fr). */
function adresseOeuvresBnf(ark) {
  const q = `PREFIX dcterms: <http://purl.org/dc/terms/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT DISTINCT ?oeuvre ?titre ?date WHERE {
  ?oeuvre dcterms:creator <http://data.bnf.fr/${ark}#about> ;
          a <http://rdvocab.info/uri/schema/FRBRentitiesRDA/Work> ;
          rdfs:label ?titre .
  OPTIONAL { ?oeuvre dcterms:date ?date }
} LIMIT ${MAX_OEUVRES}`;
  return `${DATA_BNF}?query=${encodeURIComponent(q)}&format=${encodeURIComponent('application/sparql-results+json')}`;
}

/** 2b. Ses œuvres et son article Wikipédia (Wikidata), par son identifiant BnF. */
function adresseWikidata(idBnf) {
  const lw = T.langueSources();
  const q = `SELECT ?auteur ?article ?oeuvre ?titre ?date WHERE {
  ?auteur wdt:P268 "${String(idBnf).replace(/[^0-9a-z]/gi, '')}" .
  OPTIONAL { ?article schema:about ?auteur ; schema:isPartOf <https://${lw}.wikipedia.org/> . }
  OPTIONAL {
    ?oeuvre wdt:P50 ?auteur .
    FILTER NOT EXISTS { ?oeuvre wdt:P31 wd:Q3331189 }
    ?oeuvre rdfs:label ?titre . FILTER(lang(?titre) = "${lw}")
    OPTIONAL { ?oeuvre wdt:P577 ?date }
  }
} LIMIT ${MAX_OEUVRES}`;
  return `${WIKIDATA}?query=${encodeURIComponent(q)}&format=json`;
}

const valeur = b => (b && typeof b.value === 'string' ? b.value : '');
const annee = t => { const m = String(t).match(/(-?\d{4})/); return m ? Number(m[1]) : null; };
// « J'irai cracher sur vos tombes (roman) » → « J'irai cracher sur vos tombes » ; « [Le déserteur] » → « Le déserteur »
// « Impressions de voyage/01 » → « Impressions de voyage » (les tomes d'une même œuvre ne comptent qu'une fois)
const titreOeuvre = t => T.nettoyer(String(t).replace(/^\[(.*)\]$/, '$1').replace(/\s*\((roman|nouvelle|recueil|pièce|poème|essai)\)\s*$/i, '')
  .replace(/\s*\/\s*\d{1,3}\s*$/, ''), 300);

/** Les œuvres, fusionnées : [{ titre, annee, sources: ['BnF'|'Wikidata'] }], de la plus ancienne à la plus récente. */
function fusionnerOeuvres(bnf, wikidata) {
  const parTitre = new Map();
  const ajouter = (titre, an, source) => {
    const t = titreOeuvre(titre);
    if (!t || /^Q\d+$/.test(t)) return;
    const k = T.sansArticle(t);
    if (!k) return;
    const x = parTitre.get(k);
    if (!x) { parTitre.set(k, { titre: t, annee: an, sources: [source] }); return; }
    if (an && (!x.annee || an < x.annee)) x.annee = an;
    if (!x.sources.includes(source)) x.sources.push(source);
  };
  for (const b of (bnf && bnf.results && bnf.results.bindings) || []) ajouter(valeur(b.titre), annee(valeur(b.date)), 'BnF');
  for (const b of (wikidata && wikidata.results && wikidata.results.bindings) || []) if (b.titre) ajouter(valeur(b.titre), annee(valeur(b.date)), 'Wikidata');
  return [...parTitre.values()].sort((a, b) => (a.annee ?? 9999) - (b.annee ?? 9999) || a.titre.localeCompare(b.titre, 'fr')).slice(0, MAX_OEUVRES);
}

/** L'article Wikipédia indiqué par Wikidata, et l'identifiant Wikidata. */
function lireWikidata(reponse) {
  const b = (reponse && reponse.results && reponse.results.bindings) || [];
  const qid = (valeur(b[0] && b[0].auteur).match(/Q\d+$/) || [])[0] || '';
  const article = b.map(x => valeur(x.article)).find(u => /^https:\/\/fr\.wikipedia\.org\/wiki\//.test(u)) || '';
  return { qid, article };
}

/** 3. Le début de son article Wikipédia (3 phrases). */
function adresseWikipedia(article) {
  const titre = decodeURIComponent(article.replace(/^https:\/\/fr\.wikipedia\.org\/wiki\//, '')).replace(/_/g, ' ');
  const p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: titre, prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '3', redirects: '1' });
  return `${WIKIPEDIA()}?${p}`;
}
function lireWikipedia(reponse) {
  const p = reponse && reponse.query && Array.isArray(reponse.query.pages) ? reponse.query.pages[0] : null;
  if (!p || p.missing || typeof p.extract !== 'string') return null;
  const texte = T.nettoyer(p.extract.split('\n').filter(Boolean).join(' '), 2000);
  return texte ? { titre: T.nettoyer(p.title, 300), texte } : null;
}

module.exports = {
  nomEtPrenom, adressePersonnes, chercherPersonnes, lirePersonnes, adresseOeuvresBnf, adresseWikidata, fusionnerOeuvres, lireWikidata,
  adresseWikipedia, lireWikipedia, dateLisible, titreOeuvre,
};
