'use strict';
// Open Library (étape 9) : https://openlibrary.org, sans clé, une demande par seconde, pas de collecte en masse.
// Sert quand la BnF ne trouve rien (ses éditions), et pour une description, seulement si elle est en français.

const T = require('./texte');

const SITE = 'https://openlibrary.org';

function adresseRecherche(titre, auteur) {
  const p = new URLSearchParams({ title: T.motsDuTitre(titre).join(' '), fields: 'key,title,author_name,first_publish_year,edition_count', limit: '10' });
  if (!T.auteurInconnu(auteur)) p.set('author', T.nomDeFamille(auteur));
  return `${SITE}/search.json?${p}`;
}

/** L'œuvre qui correspond à son livre (même titre, même auteur), ou null. */
function choisirOeuvre(reponse, livre) {
  const nom = T.auteurInconnu(livre.auteur) ? '' : T.nomDeFamille(livre.auteur);
  const docs = Array.isArray(reponse && reponse.docs) ? reponse.docs : [];
  const bon = docs.filter(d => typeof d.key === 'string' && /^\/works\/OL\d+W$/.test(d.key) && T.memeTitre(d.title, livre.titre)
    && (!nom || (d.author_name || []).some(a => nom.split(' ').every(m => T.norm(a).split(' ').includes(m)))));
  bon.sort((a, b) => (b.edition_count || 0) - (a.edition_count || 0));
  return bon[0] || null;
}

const adresseOeuvre = cle => `${SITE}${cle}.json`;
const adresseEditions = cle => `${SITE}${cle}/editions.json?limit=50`;

/** La description de l'œuvre, si elle est en français. */
function lireDescription(oeuvre) {
  const d = oeuvre && oeuvre.description;
  const texte = T.nettoyer(typeof d === 'string' ? d : d && typeof d.value === 'string' ? d.value : '');
  // Les descriptions finissent souvent par des liens ou des sources entre tirets : on les enlève
  const propre = texte.split(/\n-{3,}|\n\[\d+\]|\nSource\s*:/i)[0]
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')      // les liens [texte](adresse) : le texte seul
    .replace(/(\*\*|\*|__)(\S[^*_]*?)\1/g, '$2')  // la mise en forme *italique*, **gras**
    .trim();
  return propre && T.dansLaLangue(propre) ? propre : '';
}

/** Les éditions en français, au même format que celles de la BnF. */
function lireEditions(reponse) {
  const entrees = Array.isArray(reponse && reponse.entries) ? reponse.entries : [];
  const code = `/languages/${T.codeOpenLibrary() || 'fre'}`;
  return entrees.filter(e => (e.languages || []).some(l => l && l.key === code)).map(e => {
    const dims = String(e.physical_dimensions || '');
    const cm = dims.match(/([\d.]+)\s*x\s*([\d.]+)(?:\s*x\s*[\d.]+)?\s*(centimeters|cm)/i);
    const annee = String(e.publish_date || '').match(/(1[5-9]\d\d|20\d\d)/);
    const serie = Array.isArray(e.series) ? T.nettoyer(e.series[0] || '', 200) : '';
    return {
      ark: null,
      cle: typeof e.key === 'string' ? e.key : null,
      titre: T.nettoyer(e.title, 400),
      editeur: T.nettoyer((e.publishers || [])[0] || '', 200),
      annee: annee ? Number(annee[1]) : null,
      collection: serie.replace(/\s*;?\s*\d+\s*$/, ''),
      numero: (serie.match(/(\d+)\s*$/) || [])[1] || '',
      pages: Number.isInteger(e.number_of_pages) && e.number_of_pages > 0 && e.number_of_pages < 10000 ? e.number_of_pages : null,
      hauteurCm: cm ? Math.round(Math.max(Number(cm[1]), Number(cm[2]))) : null,
      isbn: T.nettoyer((e.isbn_13 || e.isbn_10 || [])[0] || '', 20),
      resume: '',
      langue: 'fre',
      auteurs: [],
    };
  });
}

module.exports = { SITE, adresseRecherche, choisirOeuvre, adresseOeuvre, adresseEditions, lireDescription, lireEditions };
