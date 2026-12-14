'use strict';
// Petits outils de texte pour Internet (étape 9) : comparer des titres, préparer ce qu'on demande, reconnaître son
// édition, savoir si un texte est en français, et le nettoyer (tout ce qui vient d'Internet est du texte, rien d'autre).

const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’'`´]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const ARTICLES = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'the', 'a', 'an']);
const sansArticle = s => { const m = norm(s).split(' '); while (m.length > 1 && ARTICLES.has(m[0])) m.shift(); return m.join(' '); };

// « Pedigree – 10/1948 » → « Pedigree » ; « Germinal – 13 » → « Germinal » (ses titres ont souvent une date ou un n°)
function titrePrincipal(titre) {
  return String(titre ?? '').split(/\s[–—]\s/)[0].trim();
}
// Un livre : sans son n° de tome (« Les misérables - tome I » → « Les misérables ») : le tome n'est pas dans le titre de la
// plupart des notices de la BnF, et le demander écartait presque toutes les éditions. (Pas pour les films : « Kill Bill vol. 2 ».)
function titreDuLivre(titre) {
  return titrePrincipal(titre).replace(/[\s,.:;–—-]+(tome|t\.|vol\.|volume)\s*(\d+|[ivxlc]+)\b.*$/i, '').trim();
}

// Les mots du titre à envoyer (les 8 premiers mots utiles)
function motsDuTitre(titre) {
  return norm(titreDuLivre(titre)).split(' ').filter(m => m && !(m.length === 1 && /[a-z]/.test(m))).slice(0, 8);
}

// « CAMUS Albert » → « camus » ; « SAINT EXUPERY Antoine de » → « saint exupery » ; « UDERZO Albert & GOSCINNY René » → « uderzo »
function nomDeFamille(auteur) {
  const premier = String(auteur ?? '').split(/\s*&\s*|\s+et\s+/)[0];
  const mots = premier.split(/\s+/).filter(Boolean);
  const nom = [];
  for (const m of mots) {
    if (m === m.toUpperCase() && /[A-ZÀ-Ý]/.test(m)) nom.push(m); else break;
  }
  return norm((nom.length ? nom : mots.slice(0, 1)).join(' '));
}
const auteurInconnu = a => !String(a ?? '').trim() || /^(-|anonyme|collectif|inconnu)$/i.test(String(a).trim());

// Les titres sont-ils ceux du même livre ?
function memeTitre(a, b) {
  const x = sansArticle(titrePrincipal(a));
  const y = sansArticle(titrePrincipal(b));
  if (!x || !y) return false;
  return x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `);
}

// Sa case « Édition » : « gallimard - folio - 5981 – décembre 2015 » → { annee: 2015, nombres: ['5981'], mots: [...] }
function lireEdition(edition) {
  const e = norm(edition);
  const annees = (e.match(/\b(1[89]\d\d|20\d\d)\b/g) || []).map(Number);
  const nombres = (e.match(/\b[a-z]?\d{1,5}\b/g) || []).filter(n => !/^(1[89]\d\d|20\d\d)$/.test(n)).map(n => n.replace(/^[a-z]/, ''));
  // Un nombre qui ressemble à une année sans être la dernière date est peut-être son numéro (« poche - 2025 - juillet 2005 »)
  for (const a of annees.slice(0, -1)) nombres.push(String(a));
  const VIDES = new Set(['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre', 'de', 'des', 'du', 'la', 'le', 'les', 'l', 'd', 'et', 'collection', 'coll', 'n', 'no', 'numerique', 'edition', 'editions', 'ed']);
  const mots = e.split(' ').filter(m => m.length > 1 && !/^\d+$/.test(m) && !VIDES.has(m));
  return { annee: annees.length ? annees[annees.length - 1] : null, nombres, mots };
}

// Est-ce du français ? (des petits mots très courants : assez sûr sur quelques phrases)
const FR = new Set(['le', 'la', 'les', 'de', 'des', 'du', 'et', 'est', 'un', 'une', 'dans', 'qui', 'que', 'pour', 'il', 'elle', 'sur', 'au', 'aux', 'son', 'sa', 'ses', 'par', 'ne', 'pas', 'avec', 'mais', 'ce', 'cette', 'sont', 'plus']);
const EN = new Set(['the', 'and', 'of', 'is', 'to', 'in', 'that', 'with', 'his', 'her', 'he', 'she', 'for', 'was', 'on', 'as', 'by', 'are', 'this', 'from', 'an', 'it', 'be', 'at', 'who']);
// La langue des sources (Wikipédia, Wikidata) : celle du logiciel, sans la région (« pt-BR » → « pt »)
const langueSources = () => { try { return require('../interface/langue').langue().split('-')[0].toLowerCase(); } catch { return 'fr'; } };
// Le code d'Open Library pour une langue (MARC 21)
const MARC = { fr: 'fre', en: 'eng', de: 'ger', es: 'spa', it: 'ita', pt: 'por', nl: 'dut', sv: 'swe', da: 'dan', no: 'nor', fi: 'fin', pl: 'pol', cs: 'cze', ru: 'rus', ja: 'jpn', zh: 'chi' };
const codeOpenLibrary = (langue = langueSources()) => MARC[langue] || null;
// Un texte est-il dans la langue du logiciel ? (le français et l'anglais se reconnaissent ; les autres : on ne sait pas)
function dansLaLangue(texte, langue = langueSources()) {
  if (langue === 'fr') return enFrancais(texte);
  const mots = String(texte ?? '').toLowerCase().split(/[^a-zà-ÿ]+/).filter(Boolean);
  let fr = 0;
  let en = 0;
  for (const m of mots) { if (FR.has(m)) fr++; if (EN.has(m)) en++; }
  if (langue === 'en') return en >= 3 && en > fr * 1.5;
  return false;
}
function enFrancais(texte) {
  const mots = String(texte ?? '').toLowerCase().split(/[^a-zà-ÿ]+/).filter(Boolean);
  let fr = 0;
  let en = 0;
  for (const m of mots) { if (FR.has(m)) fr++; if (EN.has(m)) en++; }
  return fr >= 3 && fr > en * 1.5;
}

// Un texte d'Internet : sans caractères de contrôle, les espaces remis d'aplomb, et pas trop long. Le reste est
// gardé tel quel : c'est du texte, que l'écran affiche toujours comme du texte (un « <script> » reste des lettres).
function nettoyer(texte, max = 10000) {
  return String(texte ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n')
    .trim().slice(0, max);
}

module.exports = { norm, sansArticle, titrePrincipal, titreDuLivre, motsDuTitre, nomDeFamille, auteurInconnu, memeTitre, lireEdition, enFrancais, dansLaLangue, langueSources, codeOpenLibrary, nettoyer };
