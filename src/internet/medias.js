'use strict';
// Les infos d'un film ou d'un album sur Internet (étape 17, docs/cadrage/12-films-musique.md).
//   Un film  : Wikidata (les films de ce titre, puis la durée, le genre, le scénariste, le compositeur, les récompenses,
//              le livre dont il est adapté), le début de l'article Wikipédia en français (le résumé), l'affiche donnée par
//              l'article Wikipédia en anglais (Wikipédia en français n'a pas d'affiches).
//   Un album : MusicBrainz (les albums de ce titre et de cet artiste, puis une de leurs éditions : ses morceaux et leur
//              durée, le label), la jaquette chez Cover Art Archive.
// Ce qui est envoyé : le titre et le réalisateur, ou l'artiste et le titre ; rien d'autre. Tout ce qui revient est du
// texte (nettoyé), sauf la jaquette : des octets d'image, refaits ensuite par src/logique/images.js.

const T = require('./texte');
const { t: trad } = require('../interface/langue');

const SPARQL = 'https://query.wikidata.org/sparql';
// Wikipédia dans la langue du logiciel (« fr » : comme avant les langues)
const WIKI_FR = () => `https://${T.langueSources()}.wikipedia.org/w/api.php`;
const WIKI_EN = 'https://en.wikipedia.org/w/api.php';
const MUSICBRAINZ = 'https://musicbrainz.org/ws/2';
const MAX_CANDIDATS = 8;
const MAX_PHRASES = 6;

const valeur = (b, k) => (b && b[k] && typeof b[k].value === 'string' ? b[k].value : '');
const liste = (texte, max = 12) => [...new Set(String(texte || '').split('|').map(x => T.nettoyer(x, 200)).filter(Boolean))].slice(0, max);
const annee = t => { const m = String(t || '').match(/^(\d{4})/); return m ? Number(m[1]) : null; };

// ================================================================ un film
// Un texte dans une requête SPARQL : sans guillemets ni retours à la ligne
const litteral = t => String(t ?? '').replace(/["\\\n\r]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * 1. Les films (Wikidata) dont le titre ressemble, en une seule demande au service de requêtes (les limites de l'API de
 * Wikimédia sont de 10 demandes par minute sans adresse e-mail : on les garde pour le résumé et l'affiche).
 * Pour chacun de ses titres (le sien, l'original), 2 recherches : sur le nom, rangée par notoriété (« DUMBO » : le film
 * de 1941 avant les autres) ; et dans tout le texte des éléments qui ont un réalisateur. Ne restent que les films :
 * un réalisateur, ou noté film, film d'animation, long métrage. Leur nom (en français, ou dans la langue « mul », le nom
 * commun à toutes les langues que Wikidata utilise de plus en plus, ou en anglais), leur année, leurs réalisateurs.
 */
function adresseRechercheFilms(titres) {
  const branches = titres.filter(Boolean).slice(0, 2).map(t => litteral(T.titrePrincipal(t))).filter(Boolean).flatMap(t => [
    `{ SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "www.wikidata.org"; wikibase:api "EntitySearch"; mwapi:search "${t}"; mwapi:language "${T.langueSources()}"; wikibase:limit 12 . ?f wikibase:apiOutputItem mwapi:item . } }`,
    `{ SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "www.wikidata.org"; wikibase:api "Search"; mwapi:srsearch "${t} haswbstatement:P57"; wikibase:limit 12 . ?nom wikibase:apiOutput mwapi:title . } BIND(IRI(CONCAT(STR(wd:), ?nom)) AS ?f) }`,
  ]);
  const lw = T.langueSources();
  const q = `SELECT ?f ?fr ?mul ?en (MIN(?a) AS ?annee) (GROUP_CONCAT(DISTINCT ?real; separator="|") AS ?reals) WHERE {
    ${branches.join(' UNION ')}
    FILTER EXISTS { { ?f wdt:P57 [] } UNION { ?f wdt:P31 ?t VALUES ?t { wd:Q11424 wd:Q202866 wd:Q24869 wd:Q29168811 wd:Q17517379 wd:Q506240 } } }
    OPTIONAL { ?f rdfs:label ?fr FILTER(LANG(?fr) = "${lw}") }
    OPTIONAL { ?f rdfs:label ?mul FILTER(LANG(?mul) = "mul") }
    OPTIONAL { ?f rdfs:label ?en FILTER(LANG(?en) = "en") }
    OPTIONAL { ?f wdt:P577 ?d BIND(YEAR(?d) AS ?a) }
    OPTIONAL { ?f wdt:P57 ?r . ?r rdfs:label ?real FILTER(LANG(?real) IN ("${lw}", "mul", "en")) }
  } GROUP BY ?f ?fr ?mul ?en`;
  return `${SPARQL}?format=json&query=${encodeURIComponent(q)}`;
}

// Le nom de famille d'un de ses réalisateurs se retrouve-t-il dans ceux de Wikidata ?
const memeRealisateur = (siens, reals) => siens.some(r => {
  const nom = T.norm(r.nom);
  return nom && reals.some(x => ` ${T.norm(x)} `.includes(` ${nom} `));
});

/** Les films trouvés, le plus probable en tête ; film : { titre, titreOriginal, annee, realisateurs: [{ prenom, nom }] }. */
function lireCandidatsFilms(json, film) {
  const lignes = json && json.results && Array.isArray(json.results.bindings) ? json.results.bindings : [];
  const vus = new Map();
  for (const b of lignes) {
    const id = valeur(b, 'f').split('/').pop();
    if (!/^Q\d+$/.test(id) || vus.has(id)) continue;
    const fr = T.nettoyer(valeur(b, 'fr') || valeur(b, 'mul'), 300);
    const en = T.nettoyer(valeur(b, 'en'), 300);
    const reals = liste(valeur(b, 'reals'), 6);
    const a = Number(valeur(b, 'annee')) || null;
    const titres = [film.titre, film.titreOriginal].filter(Boolean);
    const memeTitre = titres.some(t => (fr && T.memeTitre(fr, t)) || (en && T.memeTitre(en, t)));
    const real = (film.realisateurs || []).length ? memeRealisateur(film.realisateurs, reals) : null;
    const an = film.annee && a ? Math.abs(film.annee - a) <= 1 : null;
    const score = (memeTitre ? 4 : 0) + (real ? 3 : 0) + (an ? 2 : 0) - (real === false ? 2 : 0) - (an === false ? 1 : 0);
    vus.set(id, {
      wikidata: id, titre: fr || en, titreAnglais: fr && en && T.norm(en) !== T.norm(fr) ? en : '', annee: a, realisateurs: reals,
      probable: memeTitre && real !== false && an !== false && (real || an || (!film.annee && !(film.realisateurs || []).length)),
      score,
    });
  }
  return [...vus.values()].filter(c => c.titre).sort((x, y) => y.score - x.score || (x.annee ?? 9999) - (y.annee ?? 9999)).slice(0, MAX_CANDIDATS);
}

/** 3. Le film choisi : sa durée, ses genres, ses scénaristes, ses compositeurs, ses récompenses, le livre dont il est tiré. */
function adresseDetailsFilm(id) {
  const lw = T.langueSources();
  const q = `SELECT (MIN(?d) AS ?duree) (SAMPLE(?frwiki) AS ?fr) (SAMPLE(?enwiki) AS ?en)
    (GROUP_CONCAT(DISTINCT ?genre; separator="|") AS ?genres) (GROUP_CONCAT(DISTINCT ?scen; separator="|") AS ?scens)
    (GROUP_CONCAT(DISTINCT ?comp; separator="|") AS ?comps) (GROUP_CONCAT(DISTINCT ?prix; separator="|") AS ?prixs)
    (SAMPLE(?livre) AS ?livreTitre) (SAMPLE(?auteur) AS ?livreAuteur) WHERE {
    BIND(wd:${id} AS ?f)
    OPTIONAL { ?f p:P2047/psv:P2047 [ wikibase:quantityAmount ?d ; wikibase:quantityUnit wd:Q7727 ] } # en minutes seulement
    OPTIONAL { ?frw schema:about ?f ; schema:isPartOf <https://${lw}.wikipedia.org/> ; schema:name ?frwiki }
    OPTIONAL { ?enw schema:about ?f ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?enwiki }
    OPTIONAL { ?f wdt:P136 ?g . ?g rdfs:label ?genre FILTER(LANG(?genre) IN ("${lw}", "mul")) }
    OPTIONAL { ?f wdt:P58 ?s . ?s rdfs:label ?scen FILTER(LANG(?scen) IN ("${lw}", "mul")) }
    OPTIONAL { ?f wdt:P86 ?c . ?c rdfs:label ?comp FILTER(LANG(?comp) IN ("${lw}", "mul")) }
    OPTIONAL { ?f wdt:P166 ?p . ?p rdfs:label ?prix FILTER(LANG(?prix) IN ("${lw}", "mul")) }
    OPTIONAL { ?f wdt:P144 ?b . ?b rdfs:label ?livre FILTER(LANG(?livre) IN ("${lw}", "mul"))
               OPTIONAL { ?b wdt:P50 ?au . ?au rdfs:label ?auteur FILTER(LANG(?auteur) IN ("${lw}", "mul")) } }
  }`;
  return `${SPARQL}?format=json&query=${encodeURIComponent(q)}`;
}

// Les genres de Wikidata, en mots simples : « film ou téléfilm d'aventure » → « aventure » ; sans les genres en anglais
// (« buddy movie ») ; 4 au plus
function genresSimples(genres) {
  const vus = new Set();
  return genres
    .map(g => g.replace(/^(film|téléfilm)( et téléfilm| ou téléfilm)?\s*(de |d'|d’|du |des |à |au )?/i, '').trim())
    .filter(g => g.length > 2 && !/(movie|film)/i.test(g) && !vus.has(g.toLowerCase()) && vus.add(g.toLowerCase()))
    .slice(0, 4);
}

function lireDetailsFilm(json) {
  const b = json && json.results && Array.isArray(json.results.bindings) ? json.results.bindings[0] : null;
  if (!b) return null;
  const duree = Math.round(Number(valeur(b, 'duree')));
  const livre = T.nettoyer(valeur(b, 'livreTitre'), 300);
  return {
    duree: duree >= 5 && duree <= 400 ? duree : null,
    genres: genresSimples(liste(valeur(b, 'genres'), 12)),
    scenaristes: liste(valeur(b, 'scens'), 5),
    compositeurs: liste(valeur(b, 'comps'), 5),
    recompenses: liste(valeur(b, 'prixs'), 8),
    adapteDe: livre ? { titre: livre, auteur: T.nettoyer(valeur(b, 'livreAuteur'), 200) } : null,
    articleFr: T.nettoyer(valeur(b, 'fr'), 300),
    articleEn: T.nettoyer(valeur(b, 'en'), 300),
  };
}

/** 4. Le résumé : le début de l'article Wikipédia en français (licence CC BY-SA, la source est citée). */
function adresseResumeFilm(article) {
  const p = new URLSearchParams({ action: 'query', prop: 'extracts|info', exintro: '1', explaintext: '1', inprop: 'url', redirects: '1', titles: article, format: 'json', formatversion: '2' });
  return `${WIKI_FR()}?${p}`;
}
function lireResumeFilm(json) {
  const p = json && json.query && Array.isArray(json.query.pages) ? json.query.pages[0] : null;
  if (!p || p.missing || typeof p.extract !== 'string') return null;
  const texte = T.nettoyer(p.extract, 20000).split('\n').filter(Boolean).join(' ');
  const morceaux = texte.match(/[^.!?…]+[.!?…]+(\s|$)|[^.!?…]+$/g) || [];
  const garde = morceaux.slice(0, MAX_PHRASES).join('').trim();
  if (garde.length < 40) return null;
  const lien = typeof p.fullurl === 'string' && new RegExp(`^https://${T.langueSources()}\\.wikipedia\\.org/wiki/`).test(p.fullurl) ? p.fullurl : `https://${T.langueSources()}.wikipedia.org/wiki/${encodeURIComponent(String(p.title || '').replace(/ /g, '_'))}`;
  return { texte: garde, raccourci: morceaux.length > MAX_PHRASES, titre: T.nettoyer(p.title, 300), lien };
}

/** 5. L'affiche : l'image de l'article Wikipédia en anglais (400 pixels de haut). */
function adresseAffiche(article) {
  const p = new URLSearchParams({ action: 'query', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '400', pilicense: 'any', redirects: '1', titles: article, format: 'json', formatversion: '2' });
  return `${WIKI_EN}?${p}`;
}
function lireAffiche(json) {
  const p = json && json.query && Array.isArray(json.query.pages) ? json.query.pages[0] : null;
  const u = p && p.thumbnail && typeof p.thumbnail.source === 'string' ? p.thumbnail.source : '';
  return /^https:\/\/upload\.wikimedia\.org\//.test(u) ? u : null; // seulement les images de Wikipédia
}

// ================================================================ un album
const SORTES = { // lus au moment de s'en servir (dans la langue choisie à ce moment-là)
  get Live() { return trad('album en public'); },
  get Compilation() { return trad('compilation'); },
  get Soundtrack() { return trad('musique de film'); },
};
function sorteAlbum(g) {
  const secondaires = Array.isArray(g['secondary-types']) ? g['secondary-types'] : [];
  for (const s of ['Live', 'Compilation', 'Soundtrack']) if (secondaires.includes(s)) return SORTES[s];
  const p = g['primary-type'];
  return p === 'Single' ? trad('single (45 tours)') : p === 'EP' ? trad('maxi (EP)') : p === 'Album' ? trad('album') : p ? T.nettoyer(p, 40).toLowerCase() : '';
}
// Les mots qui ont un sens pour la recherche de MusicBrainz sont retirés de ce qu'elle a tapé
const pourRecherche = s => String(s || '').replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();

/** 1. Les albums de ce titre et de cet artiste. */
function adresseRechercheAlbum(artiste, titre) {
  const q = `releasegroup:"${pourRecherche(titre)}"${artiste ? ` AND artist:"${pourRecherche(artiste)}"` : ''}`;
  return `${MUSICBRAINZ}/release-group/?query=${encodeURIComponent(q)}&fmt=json&limit=${MAX_CANDIDATS}`;
}
const nomArtiste = credit => (Array.isArray(credit) ? credit.map(a => `${a && a.name ? a.name : ''}${a && a.joinphrase ? a.joinphrase : ''}`).join('') : '');

/** Les albums trouvés, le plus probable en tête ; album : { artiste, titre }. */
function lireCandidatsAlbums(json, album) {
  const groupes = json && Array.isArray(json['release-groups']) ? json['release-groups'] : [];
  return groupes.filter(g => g && typeof g.id === 'string' && /^[0-9a-f-]{36}$/.test(g.id)).map((g, i) => {
    const titre = T.nettoyer(g.title, 300);
    const artiste = T.nettoyer(nomArtiste(g['artist-credit']), 200);
    const memeArtiste = !album.artiste || T.norm(artiste).includes(T.norm(album.artiste)) || T.norm(album.artiste).includes(T.norm(artiste));
    return {
      mbid: g.id, titre, artiste, annee: annee(g['first-release-date']), sorte: sorteAlbum(g), ordre: i,
      probable: T.memeTitre(titre, album.titre) && memeArtiste && Number(g.score) >= 80,
    };
  }).sort((a, b) => b.probable - a.probable || a.ordre - b.ordre).slice(0, MAX_CANDIDATS);
}

/** 2. Les éditions de l'album choisi, avec leurs morceaux et leur label. */
const adresseEditions = mbid => `${MUSICBRAINZ}/release?release-group=${encodeURIComponent(mbid)}&inc=recordings+labels+media&fmt=json&limit=15`;

/**
 * Une de ses éditions : officielle, avec le même nombre de morceaux que les siens si elle les a notés ; pour un CD de
 * coffret (« CD 3 »), le 3e disque. Renvoie { morceaux: [{ titre, duree (s) }], label } ou null.
 */
function lireEdition(json, album) {
  const editions = json && Array.isArray(json.releases) ? json.releases.filter(r => r && Array.isArray(r.media) && r.media.length) : [];
  if (!editions.length) return null;
  const n = (album.morceaux || []).length;
  const disque = album.disque || null;
  const disqueDe = r => (disque && r.media[disque - 1] ? r.media[disque - 1]
    : (n && r.media.find(m => Array.isArray(m.tracks) && m.tracks.length === n)) || r.media[0]);
  const note = r => (r.status === 'Official' ? 2 : 0) + (n && (disqueDe(r).tracks || []).length === n ? 3 : 0);
  const choisie = [...editions].sort((a, b) => note(b) - note(a) || String(a.date || '9999').localeCompare(String(b.date || '9999')))[0];
  const morceaux = (disqueDe(choisie).tracks || []).slice(0, 200).map(t => {
    const ms = Number(t.length || (t.recording && t.recording.length));
    return { titre: T.nettoyer(t.title || (t.recording && t.recording.title), 300), duree: ms > 0 ? Math.round(ms / 1000) : null };
  }).filter(m => m.titre);
  const label = (choisie['label-info'] || []).map(l => l && l.label && l.label.name).find(Boolean);
  return { morceaux, label: label ? T.nettoyer(label, 120) : '' };
}

/** 3. La jaquette (Cover Art Archive), 250 pixels. */
const adresseJaquette = mbid => `https://coverartarchive.org/release-group/${encodeURIComponent(mbid)}/front-250`;

module.exports = {
  adresseRechercheFilms, lireCandidatsFilms, adresseDetailsFilm, lireDetailsFilm,
  adresseResumeFilm, lireResumeFilm, adresseAffiche, lireAffiche,
  adresseRechercheAlbum, lireCandidatsAlbums, adresseEditions, lireEdition, adresseJaquette, sorteAlbum,
};
