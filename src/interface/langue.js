// Les langues du logiciel : le même petit moteur pour l'écran (chargé avant outils.js) et pour la logique
// (require('../interface/langue')).
//
// Le texte français écrit dans le code EST la clé : MB.t('Mes livres') donne « Mes livres » en français,
// et « My books » si le fichier de langue anglais dit "Mes livres": "My books". Un texte qui manque dans
// un fichier de langue s'affiche dans la langue de secours (l'anglais), puis en français.
//
//   t(texte, valeurs)              texte simple (pour textContent, title, aria-label, les messages de la logique)
//   th(texte, valeurs)             pour du HTML : le texte traduit est échappé ; seules <b>, <i>, <strong>, <em>,
//                                  <br> et les entités (&nbsp;…) restent. Les valeurs {x} sont insérées telles quelles :
//                                  c'est le code qui les prépare (déjà échappées).
//   tn(n, un, plusieurs, valeurs)  un pluriel : en français, « plusieurs » quand n > 1 (0 et 1 : « un ») ;
//   tnh(n, un, plusieurs, valeurs) dans un fichier de langue : "un|plusieurs": { "one": "…", "other": "…" }.
//                                  {n} est le nombre écrit à la façon de la langue (« 1 234 »).
// Les variables s'écrivent {nom} ; elles ne se traduisent pas.
(function (racine) {
  'use strict';
  let code = 'fr';
  let dico = null;      // la langue choisie (sauf le français : le texte est déjà là)
  let secours = null;   // l'anglais, pour ce qui manque
  const manquants = new Set();

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const BALISES = /&lt;(\/?)(b|i|strong|em|br)\s*\/?&gt;/g;
  const ENTITES = /&amp;(#\d+|#x[0-9a-f]+|[a-z]+);/gi;

  const locale = () => (code === 'fr' ? 'fr-FR' : code);
  let monnaie = 'EUR'; // la monnaie des prix (« Réglages ») : un code ISO (EUR, USD, GBP, CHF…)

  // Un prix (en centimes) avec sa monnaie : « 12,50 € », « $12.50 », « 12,50 CHF ».
  //   mode 'auto' : les centimes seulement s'il y en a ; 'centimes' : toujours ; 'arrondi' : jamais.
  function prix(centimes, { mode = 'auto' } = {}) {
    if (centimes == null || centimes === '') return '';
    const c = Number(centimes);
    const dec = mode === 'centimes' ? 2 : mode === 'arrondi' ? 0 : (Math.round(c) % 100 ? 2 : 0);
    const v = mode === 'arrondi' ? Math.round(c / 100) : Math.round(c) / 100;
    if (code === 'fr' && monnaie === 'EUR') return `${v.toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })} €`;
    try {
      return new Intl.NumberFormat(locale(), { style: 'currency', currency: monnaie, minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v);
    } catch {
      return `${v.toLocaleString(locale(), { minimumFractionDigits: dec, maximumFractionDigits: dec })} ${monnaie}`;
    }
  }
  // Le symbole seul (« € », « $ ») : pour le format des cellules de l'export
  function symboleMonnaie() {
    try {
      const p = new Intl.NumberFormat(locale(), { style: 'currency', currency: monnaie }).formatToParts(1).find(x => x.type === 'currency');
      return p ? p.value : monnaie;
    } catch { return monnaie; }
  }
  const definirMonnaie = m => { monnaie = /^[A-Z]{3}$/.test(String(m || '')) ? m : 'EUR'; };
  const nombre = n => Number(n).toLocaleString(locale());

  function remplacer(modele, valeurs) {
    if (!valeurs) return modele;
    return modele.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(valeurs, k) ? String(valeurs[k] ?? '') : m));
  }

  function traduire(source) {
    if (!dico) return source;
    const v = dico[source];
    if (typeof v === 'string' && v) return v;
    manquants.add(source);
    const s = secours && secours[source];
    return typeof s === 'string' && s ? s : source;
  }

  function choisirForme(n, un, plusieurs) {
    const source = `${un}|${plusieurs}`;
    const formes = [dico && dico[source], secours && secours[source]].find(v => v && typeof v === 'object');
    if (dico && !(dico[source] && typeof dico[source] === 'object')) manquants.add(source);
    if (!formes) return n > 1 ? plusieurs : un;
    const lang = formes === (dico && dico[source]) ? locale() : 'en';
    let categorie = 'other';
    try { categorie = new Intl.PluralRules(lang).select(Number(n)); } catch { /* langue inconnue */ }
    return formes[categorie] || formes.other || (n > 1 ? plusieurs : un);
  }

  // Pour du HTML : < > & et " sont échappés (l'apostrophe reste telle quelle : les attributs du logiciel sont entre "…")
  const escHtml = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const html = texte => escHtml(texte).replace(BALISES, '<$1$2>').replace(ENTITES, '&$1;');

  const t = (texte, valeurs) => remplacer(traduire(texte), valeurs);
  const th = (texte, valeurs) => remplacer(html(traduire(texte)), valeurs);
  const tn = (n, un, plusieurs, valeurs) => remplacer(choisirForme(n, un, plusieurs), { n: nombre(n), ...valeurs });
  const tnh = (n, un, plusieurs, valeurs) => remplacer(html(choisirForme(n, un, plusieurs)), { n: nombre(n), ...valeurs });

  // Choisir la langue : son code (« en », « pt-BR ») et son dictionnaire ; le français n'en a pas besoin.
  function definir(nouveau, dictionnaire = null, dictionnaireSecours = null) {
    code = nouveau || 'fr';
    dico = code === 'fr' ? null : (dictionnaire || {});
    secours = code === 'fr' ? null : dictionnaireSecours;
    manquants.clear();
  }

  // Les textes écrits dans la page (index.html) : traduits une fois, au lancement, quand la langue n'est pas le français.
  // Les mêmes morceaux que ceux que lit `node outils/langue.js` : le texte entre deux balises, et les attributs
  // title, aria-label, placeholder, alt. Un élément marqué translate="no" n'est pas traduit.
  const unir = s => s.replace(/\s+/g, ' ').trim();
  function traduirePage(racine) {
    if (!dico || typeof document === 'undefined') return;
    const base = racine || document.body;
    const marcheur = document.createTreeWalker(base, 4 /* NodeFilter.SHOW_TEXT */);
    const noeuds = [];
    while (marcheur.nextNode()) noeuds.push(marcheur.currentNode);
    for (const n of noeuds) {
      const parent = n.parentElement;
      if (!parent || parent.closest('script, style, [translate="no"]')) continue;
      const brut = n.nodeValue;
      const cle = unir(brut);
      if (!cle || !/\p{L}/u.test(cle)) continue;
      const traduit = traduire(cle);
      if (traduit !== cle) n.nodeValue = brut.slice(0, brut.length - brut.trimStart().length) + traduit + brut.slice(brut.trimEnd().length);
    }
    for (const el of base.querySelectorAll('[title], [aria-label], [placeholder], [alt]')) {
      if (el.closest('[translate="no"]')) continue;
      for (const a of ['title', 'aria-label', 'placeholder', 'alt']) {
        const v = el.getAttribute(a);
        if (!v || !/\p{L}/u.test(v)) continue;
        const traduit = traduire(unir(v));
        if (traduit !== unir(v)) el.setAttribute(a, traduit);
      }
    }
    document.documentElement.lang = code;
  }

  const api = { t, th, tn, tnh, definir, nombre, locale, traduirePage, prix, symboleMonnaie, definirMonnaie, monnaie: () => monnaie, langue: () => code, manquants: () => [...manquants], echapper: esc };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else racine.MBLangue = api;
})(typeof window !== 'undefined' ? window : globalThis);
