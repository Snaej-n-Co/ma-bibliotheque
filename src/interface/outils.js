'use strict';
// Petits outils de l'écran, partagés par la liste (app.js) et le formulaire (formulaire.js).

window.MB = (function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Les nombres et les dates suivent la langue choisie (langue.js, dates.js) ; en français, comme avant.
  const nbFr = n => window.MBLangue.nombre(n);
  const pl = (n, un, plusieurs) => `${nbFr(n)} ${n > 1 ? plusieurs : un}`;
  const D = window.MBDates;
  const p2 = n => String(n).padStart(2, '0');
  const dateFr = iso => D.dateLongue(iso);
  const isoDuJour = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const aujourdhui = () => isoDuJour(new Date());
  // « Aujourd'hui, 14 h 05 », « Hier, 18 h 41 », « lundi 7 décembre 2026, 17 h 15 »
  const quandFr = iso => D.quand(iso, 'phrase');
  // « d'aujourd'hui, 14 h 05 », « d'hier, 18 h 41 », « du lundi 7 décembre 2026, 17 h 15 »
  const quandDu = iso => D.quand(iso, 'du');

  // Un titre trop long, raccourci avec « … »
  const court = (t, n = 60) => { const s = String(t ?? ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

  // Pour comparer et chercher sans tenir compte des accents ni des majuscules (« emile zola » trouve « ZOLA Émile »).
  const normCar = c => {
    if (c === 'œ' || c === 'Œ') return 'oe';
    if (c === 'æ' || c === 'Æ') return 'ae';
    if ('’\'`´'.includes(c)) return ' ';
    if (c === '–' || c === '—') return '-';
    return c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  };
  const norm = s => Array.from(String(s ?? ''), normCar).join('').replace(/\s+/g, ' ').trim();

  // Surligner les mots cherchés dans un texte (en gardant ses accents).
  function surligner(texte, mots) {
    const t = String(texte ?? '');
    if (!mots.length) return esc(t);
    let normalise = '';
    const origine = []; // pour chaque caractère normalisé, sa position dans le texte
    let pos = 0;
    for (const c of t) {
      for (const x of normCar(c)) { normalise += x; origine.push(pos); }
      pos += c.length;
    }
    const marque = new Array(t.length).fill(false);
    for (const m of mots) {
      let i = normalise.indexOf(m);
      while (i >= 0 && m) {
        const fin = i + m.length < origine.length ? origine[i + m.length] : t.length;
        for (let k = origine[i]; k < fin; k++) marque[k] = true;
        i = normalise.indexOf(m, i + m.length);
      }
    }
    let h = '';
    let dedans = false;
    for (let k = 0; k < t.length; k++) {
      if (marque[k] && !dedans) { h += '<mark>'; dedans = true; }
      if (!marque[k] && dedans) { h += '</mark>'; dedans = false; }
      h += esc(t[k]);
    }
    return dedans ? h + '</mark>' : h;
  }

  // Les libellés des cases de prix : « Prix (en euros) » en français avec l'euro ; sinon avec le symbole de la monnaie
  function libelleMonnaie(sorte) {
    const L = window.MBLangue;
    const euro = L.langue() === 'fr' && L.monnaie() === 'EUR';
    if (sorte === 'ce-livre') return euro ? t('Prix de ce livre (en euros)') : t('Prix de ce livre ({monnaie})', { monnaie: L.symboleMonnaie() });
    if (sorte === 'pile') return euro ? t('Prix d\'un livre (en euros, facultatif)') : t('Prix d\'un livre ({monnaie}, facultatif)', { monnaie: L.symboleMonnaie() });
    return euro ? t('Prix (en euros)') : t('Prix ({monnaie})', { monnaie: L.symboleMonnaie() });
  }

  // Le prix : « 3,50 » (ou « 3.50 », « 3 € ») ↔ 350 centimes
  function lirePrix(texte) {
    const t = String(texte ?? '').replace(/€/g, '').replace(/\s/g, '').replace(',', '.');
    if (!t) return { ok: true, centimes: null };
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return { ok: false };
    return { ok: true, centimes: Math.round(Number(t) * 100) };
  }
  const prixEnTexte = c => (c == null ? '' : (c / 100).toLocaleString(window.MBLangue.locale(), { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2, useGrouping: false }));

  // La période d'après l'année de première édition : 1947 → « 20e »
  function siecle(annee) {
    const m = String(annee ?? '').match(/\d{3,4}/);
    if (!m || /av/i.test(annee)) return '';
    return D.ordinal(Math.ceil(Number(m[0]) / 100));
  }

  /**
   * La phrase « où il se range » : p = { type, n, genre, pays, auteur, avant, apres },
   * avant et apres = { titre, auteur, n } (n seulement pour un livre papier).
   */
  function phrasePlace(p) {
    const chemin = `${esc(p.genre)} › ${esc(p.pays)} › ${esc(p.auteur)}`;
    const v = x => (x.n
      ? th('« {titre} » ({auteur}, n° {n})', { titre: esc(court(x.titre, 70)), auteur: esc(x.auteur), n: nbFr(x.n) })
      : th('« {titre} » ({auteur})', { titre: esc(court(x.titre, 70)), auteur: esc(x.auteur) }));
    // Les voisins : un morceau de la phrase, choisi selon le cas (la phrase entière est plus bas)
    let voisins;
    if (p.avant && p.apres) voisins = th('entre {avant} et {apres}', { avant: v(p.avant), apres: v(p.apres) });
    else if (p.avant) voisins = th('juste après {avant}, le dernier de ce pays', { avant: v(p.avant) });
    else if (p.apres) voisins = th('le premier de ce pays, juste avant {apres}', { apres: v(p.apres) });
    else voisins = th('le seul livre de ce pays dans ce genre');
    if (p.type === 'papier') return th('Place <strong>n° {n}</strong> sur l\'étagère : {chemin}, {voisins}.', { n: nbFr(p.n), chemin, voisins });
    return p.type === 'numerique'
      ? th('Livre numérique : il n\'a pas de place sur l\'étagère. Il est classé dans {chemin}, {voisins}.', { chemin, voisins })
      : th('Livre à acheter : il n\'a pas encore de place sur l\'étagère. Il est classé dans {chemin}, {voisins}.', { chemin, voisins });
  }

  /**
   * L'étiquette de place, comme celle collée au dos des livres d'une bibliothèque : le n° sur l'étagère,
   * le genre et le pays, puis le livre entre ses voisins (refonte du 10/12/2026).
   * p : comme pour phrasePlace ; titre : le titre de ce livre. La phrase entière reste pour les lecteurs d'écran.
   */
  function etiquettePlace(p, titre) {
    const nomCourt = a => {
      const [nom, ...prenoms] = String(a ?? '').split(' ');
      return prenoms.length ? `${nom} ${prenoms.map(x => (x[0] ? `${x[0]}.` : '')).join(' ')}` : nom;
    };
    const ligne = (x, classe = '') => `<li${classe ? ` class="${classe}"` : ''}><span class="n">${x.n ? nbFr(x.n) : ''}</span>`
      + `<span class="t"><span class="qui">${esc(nomCourt(x.auteur))}</span> ${esc(court(x.titre, 60))}</span></li>`;
    const numero = p.type === 'papier'
      ? `<span class="num-cote"><small>${th('n°')}</small><b>${nbFr(p.n)}</b></span>`
      : `<span class="num-cote sans-place"><b>${p.type === 'numerique' ? th('Numérique') : th('À acheter')}</b><small>${th('pas sur l\'étagère')}</small></span>`;
    const rayon = [
      p.avant ? ligne(p.avant) : '',
      ligne({ n: p.type === 'papier' ? p.n : null, auteur: p.auteur, titre }, 'ce-livre'),
      p.apres ? ligne(p.apres) : '',
    ].join('');
    return `<div class="etiquette-place" aria-hidden="true"><div class="cote">${numero}`
      + `<span class="ou"><b>${esc(p.genre)}</b><span>${esc(p.pays)}</span></span></div>`
      + `<ol class="rayon">${rayon}</ol></div><p class="sr">${phrasePlace(p)}</p>`;
  }

  // Appeler le logiciel. Une erreur imprévue devient un message simple : { erreur: "…" }.
  async function appeler(nom, ...args) {
    try {
      return await window.biblio.appeler(nom, ...args);
    } catch (e) {
      console.error(e);
      return {
        erreur: t('Un problème est survenu : rien n\'a été changé. Réessayez ; si cela recommence, fermez Ma bibliothèque puis rouvrez-la, et demandez de l\'aide si besoin.'),
      };
    }
  }

  // Un titre très long (un recueil avec toutes ses nouvelles et leurs auteurs, jusqu'à 684 caractères) :
  // montré sur 3 lignes, avec « Voir tout le titre ». Pendant une recherche, il est montré en entier,
  // pour qu'elle voie le mot trouvé. Le titre complet reste tel quel dans la base et dans l'export.
  // Avec id : le titre est un lien vers la fiche du livre (étape 7).
  // Changé le 10/12/2026 (testeur, étape 7) : pendant une recherche aussi, un très long titre tient sur 3 lignes,
  // sinon un seul recueil remplissait l'écran. Si le mot trouvé est plus loin, les 3 lignes commencent un peu avant lui.
  const TITRE_LONG = 140;
  // Ce qui tient sûrement dans les 3 lignes, même en A++ sur un petit écran dans « Par auteur » (environ 12 caractères par ligne)
  const TITRE_VISIBLE = 25;
  function premiereTrouvaille(texte, mots) {
    let normalise = '';
    const origine = [];
    let pos = 0;
    for (const c of texte) {
      for (const x of normCar(c)) { normalise += x; origine.push(pos); }
      pos += c.length;
    }
    let premiere = -1;
    for (const m of mots) {
      const i = m ? normalise.indexOf(m) : -1;
      if (i >= 0 && (premiere < 0 || origine[i] < premiere)) premiere = origine[i];
    }
    return premiere;
  }
  function titreAffiche(titre, mots = [], id = null) {
    const t = String(titre ?? '');
    const long = t.length > TITRE_LONG;
    let texte = surligner(t, mots);
    if (long) {
      const pos = mots.length ? premiereTrouvaille(t, mots) : -1;
      if (pos > TITRE_VISIBLE) {
        const espace = t.lastIndexOf(' ', pos - 8); // le mot d'avant, pour qu'elle voie le mot trouvé dès la 1re ligne
        const depart = espace < 0 ? Math.max(0, pos - 8) : espace + 1;
        texte = `<span class="titre-coupe">… ${surligner(t.slice(depart), mots)}</span><span class="titre-entier" hidden>${texte}</span>`;
      } else {
        texte = `<span class="titre-coupe">${texte}</span>`;
      }
    }
    // (ici, t est le titre : les textes passent par th, qui les échappe)
    const lien = id != null
      ? `<button type="button" class="lien titre-livre" data-action="fiche" data-id="${Number(id)}" title="${th('Voir la fiche du livre')}">${texte}</button>`
      : texte;
    if (!long) return lien;
    return `${lien} <button type="button" class="lien voir-tout" data-action="voir-titre" aria-expanded="false">${th('Voir tout le titre')}</button>`;
  }
  // Le bouton « Voir tout le titre » / « Réduire le titre »
  function basculerTitre(bouton) {
    const ouvert = bouton.getAttribute('aria-expanded') !== 'true';
    const avant = bouton.previousElementSibling;
    const dans = avant && (avant.matches('.titre-coupe, .titre-entier') ? avant.parentElement : avant);
    const coupe = dans && dans.querySelector('.titre-coupe');
    const entier = dans && dans.querySelector('.titre-entier');
    if (entier) { entier.hidden = !ouvert; if (coupe) coupe.hidden = ouvert; } else if (coupe) coupe.classList.toggle('ouvert', ouvert);
    bouton.setAttribute('aria-expanded', String(ouvert));
    bouton.textContent = ouvert ? t('Réduire le titre') : t('Voir tout le titre');
  }

  // La source d'une info d'Internet : la phrase sans la longue adresse, qui reste à portée (« Voir l'adresse »)
  // prefixe : du texte simple (déjà traduit), échappé ici
  function sourceInternet(phrase, prefixe = t('Source')) {
    const m = String(phrase ?? '').match(/,\s*(https?:\/\/[^\s,]+)/);
    const texte = (m ? String(phrase).replace(m[0], '') : String(phrase ?? '')).replace(/\.$/, '');
    return `<div class="source-internet">${th('{prefixe} : {texte}.', { prefixe: esc(prefixe), texte: esc(texte) })}${m ? ` <details class="adresse-source"><summary>${th('Voir l\'adresse')}</summary>${esc(m[1])}</details>` : ''}</div>`;
  }

  // Les langues (langue.js) : MB.t, MB.th, MB.tn, MB.tnh
  const { t, th, tn, tnh, prix } = window.MBLangue;
  return { t, th, tn, tnh, prix, libelleMonnaie, $, esc, nbFr, pl, dateFr, aujourdhui, quandFr, quandDu, court, norm, normCar, surligner, titreAffiche, basculerTitre,
    lirePrix, prixEnTexte, siecle, phrasePlace, etiquettePlace, appeler, sourceInternet };
})();
