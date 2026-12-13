'use strict';
// Wikipédia en français (étape 9) : le début de l'article d'une œuvre connue (« de quoi ça parle », pas une 4e).
// Licence CC BY-SA : on cite « Wikipédia », la licence, et on garde le lien vers l'article ; « extrait » si raccourci.
// Une seule demande (recherche + début des articles), au plus une toutes les 6 secondes.

const T = require('./texte');

const API = () => `https://${T.langueSources()}.wikipedia.org/w/api.php`;
const MAX_PHRASES = 6;

function adresse(titre, auteur) {
  const q = [T.titrePrincipal(titre), T.auteurInconnu(auteur) ? '' : T.nomDeFamille(auteur)].filter(Boolean).join(' ');
  const p = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrsearch: q, gsrlimit: '5', gsrnamespace: '0',
    prop: 'extracts|info|pageprops', exintro: '1', explaintext: '1', exlimit: '5', inprop: 'url', ppprop: 'disambiguation',
  });
  return `${API()}?${p}`;
}

// Garder les premières phrases d'un texte
function phrases(texte, n) {
  const morceaux = String(texte).match(/[^.!?…]+[.!?…]+(\s|$)|[^.!?…]+$/g) || [];
  const garde = morceaux.slice(0, n).join('').trim();
  return { texte: garde, raccourci: morceaux.length > n };
}

// Est-ce l'article d'un livre ? La première phrase le dit (« … est un roman », « … est un film ») : le premier de
// ces mots qui apparaît décide. Ni l'un ni l'autre : on ne sait pas, on ne propose rien (ajouté le 10/12/2026 :
// « Un heureux événement » donnait le film tiré du roman).
const LIVRE = /\b(roman|romans|livre|livres|recueil|essai|nouvelle|nouvelles|bande dessinee|bandes dessinees|manga|conte|contes|recit|ouvrage|oeuvre|poeme|poemes|poesie|piece de theatre|autobiographie|biographie|memoires|saga|trilogie|tome|feuilleton litteraire|livre jeu|album de bande dessinee|serie de romans|cycle romanesque)\b/;
const AUTRE = /\b(film|films|telefilm|serie televisee|serie d animation|web serie|serie de films|feuilleton televise|jeu video|jeu de societe|chanson|single|album studio|album musical|album live|opera|ballet|comedie musicale|emission|spectacle|groupe de musique|documentaire)\b/;
function parleDUnLivre(extrait) {
  const premiere = T.norm(String(extrait).split(/(?<=[.!?])\s/)[0] || '');
  const l = premiere.match(LIVRE);
  const a = premiere.match(AUTRE);
  if (!l) return false;
  return !a || l.index < a.index;
}

/** L'article de l'œuvre : même titre (sans « (roman) »), qui parle de son auteur, et d'un livre (pas d'un film) ; ou null. */
function choisirArticle(reponse, livre) {
  const pages = (reponse && reponse.query && Array.isArray(reponse.query.pages)) ? [...reponse.query.pages] : [];
  pages.sort((a, b) => (a.index || 0) - (b.index || 0));
  const nom = T.auteurInconnu(livre.auteur) ? '' : T.nomDeFamille(livre.auteur);
  for (const p of pages) {
    if (!p || typeof p.title !== 'string' || (p.pageprops && 'disambiguation' in p.pageprops)) continue;
    const titre = p.title.replace(/\s*\([^)]*\)\s*$/, '');
    if (!T.memeTitre(titre, livre.titre)) continue;
    const extrait = T.nettoyer(p.extract || '', 20000);
    if (!extrait || (nom && !nom.split(' ').every(m => T.norm(extrait).split(' ').includes(m)))) continue;
    if (!parleDUnLivre(extrait)) continue; // un film, une série, une chanson… tirés du livre
    const { texte, raccourci } = phrases(extrait.split('\n').filter(Boolean).join(' '), MAX_PHRASES);
    const lien = typeof p.fullurl === 'string' && new RegExp(`^https://${T.langueSources()}\\.wikipedia\\.org/wiki/`).test(p.fullurl) ? p.fullurl : `https://${T.langueSources()}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`;
    return { titre: T.nettoyer(p.title, 300), texte, raccourci, lien };
  }
  return null;
}

module.exports = { adresse, choisirArticle, parleDUnLivre };
