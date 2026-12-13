'use strict';
// « Chercher les infos sur Internet » (étape 9), depuis la fiche d'un livre :
//   1. ses éditions (la BnF, puis Open Library), la sienne en tête : « C'est la mienne » ;
//   2. « avant / après » : ce qui sera ajouté (l'éditeur, les pages, la hauteur, l'ISBN, et un résumé s'il manque),
//      avec la source ; elle peut décocher ; « Garder ces infos » ou « Ne rien changer ».
// Tout ce qui vient d'Internet est affiché comme du texte (esc). La page ne renvoie que des choix.

(function () {
  const { esc, nbFr, appeler, sourceInternet } = MB;
  const champ = id => document.getElementById(id);
  const PREMIERES = 8; // les éditions montrées d'abord

  let livre = null;      // la fiche d'où elle vient
  let resultat = null;   // les éditions trouvées
  let proposition = null;
  let toutes = false;
  let occupe = false;

  // ---------------------------------------------------------------- l'état d'Internet (pour la fiche du livre)
  async function etat() {
    const e = await appeler('internetEtat');
    if (e.erreur) return { possible: false, texte: '' };
    if (!e.possible) return { possible: false, texte: MB.t('La recherche sur Internet n\'est pas possible ici.') };
    if (!e.actif) return { possible: false, texte: MB.t('Internet est coupé dans les Réglages (« Internet : jamais »).') };
    if (!navigator.onLine) return { possible: false, texte: MB.t('Pas d\'Internet pour le moment. Tout le reste marche. Réessayez plus tard.') };
    return { possible: true, texte: '' };
  }

  // ---------------------------------------------------------------- 1. chercher
  async function ouvrir(l) {
    if (occupe) return;
    livre = l;
    resultat = null;
    proposition = null;
    toutes = false;
    champ('internet-titre').textContent = MB.t('Chercher les infos de « {titre} » sur Internet', { titre: l.titre });
    champ('message-internet').innerHTML = '';
    champ('internet-contenu').innerHTML = `<p class="attente" role="status">${MB.th('Je demande à la Bibliothèque nationale de France… (quelques secondes)')}</p>`;
    MB.app.montrerEcran('internet');
    window.scrollTo({ top: 0 });
    champ('internet-titre').focus({ preventScroll: true });
    occupe = true;
    try {
      const r = await appeler('internetChercher', l.id);
      if (r.erreur) { montrerErreur(r.erreur, true); return; }
      resultat = r;
      rendreEditions();
    } finally {
      occupe = false;
    }
  }

  function phraseEdition(e) {
    const qui = [e.editeur, e.annee].filter(Boolean).join(', ') || MB.t('Éditeur inconnu');
    const coll = e.collection ? `, ${e.numero
      ? MB.th('collection {collection} n° {numero}', { collection: esc(e.collection), numero: esc(e.numero) })
      : MB.th('collection {collection}', { collection: esc(e.collection) })}` : '';
    const mesures = [e.pages && MB.t('{n} pages', { n: nbFr(e.pages) }), e.hauteurCm && `${e.hauteurCm} cm`].filter(Boolean).join(' · ');
    return `<strong>${esc(qui)}</strong>${coll}${mesures ? ` · ${esc(mesures)}` : ''}`;
  }

  function rendreEditions() {
    const r = resultat;
    const source = MB.t('La Bibliothèque nationale de France ne connaît pas ce livre ; Open Library, une bibliothèque en ligne, le connaît.');
    // Ce qui a été envoyé : le titre, et l'auteur s'il est connu
    const envoye = { titre: esc(r.demande.titre), auteur: r.demande.auteur ? esc(r.demande.auteur.toUpperCase()) : '' };
    let aQui;
    if (r.source === 'openlibrary') {
      aQui = r.demande.auteur ? MB.th('On a demandé : titre « {titre} », auteur « {auteur} ».', envoye) : MB.th('On a demandé : titre « {titre} ».', envoye);
    } else {
      aQui = r.demande.auteur
        ? MB.th('On a demandé à la Bibliothèque nationale de France : titre « {titre} », auteur « {auteur} ».', envoye)
        : MB.th('On a demandé à la Bibliothèque nationale de France : titre « {titre} ».', envoye);
    }
    const demande = `${aQui} ${MB.th('Rien d\'autre n\'est envoyé.')}`;
    if (!r.editions.length) {
      champ('internet-contenu').innerHTML = `<p>${demande}</p>
        <div class="message attention"><p>${MB.th('<strong>Aucune édition de ce livre n\'a été trouvée</strong>, ni à la Bibliothèque nationale de France, ni sur Open Library.')}</p>
        <p>${MB.th('On peut encore chercher seulement un résumé (sur Wikipédia, par exemple).')}</p></div>
        <div class="actions-form"><button type="button" class="principal" data-action="aucune">${MB.th('Chercher seulement un résumé')}</button>
        <button type="button" data-action="revenir">${MB.th('Revenir à la fiche du livre')}</button></div>`;
      champ('internet-contenu').querySelector('[data-action="aucune"]').focus();
      return;
    }
    const montrees = toutes ? r.editions : r.editions.slice(0, PREMIERES);
    const reste = r.editions.length - montrees.length;
    champ('internet-contenu').innerHTML = `
      ${r.source === 'openlibrary' ? `<p>${esc(source)}</p>` : ''}
      <p>${demande}</p>
      <h3>${MB.th('Laquelle est votre édition ?')}</h3>
      <p>${livre.edition ? MB.th('Votre fiche dit : « {edition} ».', { edition: esc(livre.edition) }) : MB.th('Votre fiche ne dit pas l\'édition : regardez la couverture et la première page du livre.')}</p>
      <ol class="editions">${montrees.map(e => `<li class="${e.probable ? 'probable' : ''}">
        <div>${phraseEdition(e)}
          ${e.probable ? `<p class="sienne">${MB.th('C\'est sûrement la vôtre : {raisons}.', { raisons: esc(e.raisons.join(', ')) })}</p>` : ''}</div>
        <button type="button" class="${e.probable ? 'principal' : ''}" data-action="mienne" data-i="${e.i}" aria-label="${MB.th('C\'est la mienne : {edition}', { edition: esc([e.editeur, e.annee, e.collection, e.numero].filter(Boolean).join(' ')) })}">${MB.th('C\'est la mienne')}</button></li>`).join('')}</ol>
      <p class="doux">${reste
        ? MB.tnh(r.editions.length, '{n} édition de ce livre ({montrees} montrées).', '{n} éditions de ce livre ({montrees} montrées).', { montrees: nbFr(montrees.length) })
        : MB.tnh(r.editions.length, '{n} édition de ce livre.', '{n} éditions de ce livre.')}</p>
      <div class="actions-form">
        ${reste ? `<button type="button" data-action="toutes">${MB.tnh(reste, 'Voir l\'autre', 'Voir les {n} autres')}</button>` : ''}
        <button type="button" data-action="aucune">${MB.th('Aucune n\'est la mienne : chercher seulement le résumé du livre')}</button>
      </div>
      <p class="source-internet">${r.source === 'openlibrary' ? MB.th('Source : Open Library (openlibrary.org).') : MB.th('Source : catalogue de la Bibliothèque nationale de France (données libres, Licence Ouverte).')} ${MB.th('Une demande par seconde au plus.')}</p>`;
  }

  // ---------------------------------------------------------------- 2. avant / après
  async function proposer(index) {
    if (occupe) return;
    occupe = true;
    champ('message-internet').innerHTML = '';
    champ('internet-contenu').innerHTML = `<p class="attente" role="status">${MB.th('Je prépare ce qui sera ajouté, et je cherche un résumé… (quelques secondes)')}</p>`;
    try {
      const p = await appeler('internetProposer', livre.id, index);
      if (p.erreur) { montrerErreur(p.erreur, false); return; }
      proposition = p;
      rendreProposition();
    } finally {
      occupe = false;
    }
  }

  function valeur(v, suffixe = '') {
    return v === null || v === undefined || v === '' ? '<span class="doux">—</span>' : `${esc(String(v))}${suffixe}`;
  }

  function rendreProposition() {
    const p = proposition;
    champ('internet-titre').textContent = MB.t('Voici ce qui sera ajouté à la fiche de « {titre} »', { titre: livre.titre });
    const lignes = p.apres ? [
      [MB.t('Éditeur'), [p.avant.editeur, p.avant.anneeEdition].filter(Boolean).join(', '), [p.apres.editeur, p.apres.anneeEdition].filter(Boolean).join(', ')],
      [MB.t('Collection'), p.avant.collection, p.apres.collection],
      [MB.t('Pages, hauteur'), [p.avant.pages && MB.t('{n} pages', { n: nbFr(p.avant.pages) }), p.avant.hauteurCm && `${p.avant.hauteurCm} cm`].filter(Boolean).join(' · '),
        [p.apres.pages && MB.t('{n} pages', { n: nbFr(p.apres.pages) }), p.apres.hauteurCm && `${p.apres.hauteurCm} cm`].filter(Boolean).join(' · ')],
      [MB.t('ISBN (le numéro du livre)'), p.avant.isbn, p.apres.isbn],
    ] : [];
    let resume;
    if (p.aDejaUnResume) {
      resume = `<p>${MB.th('Vous avez déjà un résumé : <strong>il ne change pas</strong>.')}</p>`;
    } else if (p.resume) {
      const quoi = {
        edition: MB.th('C\'est le résumé de votre édition (la 4e de couverture), donné par la Bibliothèque nationale de France.'),
        'autre-edition': MB.th('Votre édition n\'a pas de résumé à la Bibliothèque nationale de France. Voici {detail} : il parle du même livre.', { detail: esc(p.resume.source.detail) }),
        openlibrary: MB.th('Ce n\'est pas forcément la 4e de couverture : c\'est la description du livre sur Open Library, une bibliothèque en ligne.'),
        wikipedia: MB.th('Ce n\'est pas la 4e de couverture : c\'est le début de l\'article de Wikipédia sur ce livre (de quoi il parle).'),
      }[p.resume.type];
      resume = `<p>${quoi}</p>
        <blockquote class="resume-trouve">${esc(p.resume.texte)}</blockquote>
        ${sourceInternet(p.resume.phrase)}
        <label class="case"><input type="checkbox" id="internet-garder-resume" checked> ${MB.th('Garder ce résumé')}</label>`;
    } else {
      resume = `<p>${MB.th('Aucun résumé n\'a été trouvé pour ce livre. Vous pouvez le recopier vous-même dans la fiche du livre.')}</p>`;
    }
    champ('internet-contenu').innerHTML = `
      <p>${MB.th('Vos cases à vous (titre, auteur, édition, genre, pays) <strong>ne changent pas</strong>. On ajoute seulement les infos de l\'édition, et un résumé s\'il manque.')}</p>
      ${p.apres ? `<table class="avant-apres"><caption class="sr">${MB.th('Ce qui change dans la fiche')}</caption>
        <thead><tr><th scope="col">${MB.th('Case')}</th><th scope="col">${MB.th('Aujourd\'hui')}</th><th scope="col">${MB.th('Après')}</th></tr></thead>
        <tbody>${lignes.map(([nom, a, b]) => `<tr><th scope="row">${esc(nom)}</th><td>${valeur(a)}</td><td>${valeur(b)}</td></tr>`).join('')}
        ${p.format ? `<tr><th scope="row">${MB.th('Format du protège-livre')}</th><td colspan="2">${MB.th('{format}, d\'après sa hauteur ({hauteur} cm)', { format: esc(p.format), hauteur: esc(String(p.apres.hauteurCm)) })}</td></tr>` : ''}
        ${p.formatProche ? `<tr><th scope="row">${MB.th('Format du protège-livre')}</th><td colspan="2">${MB.th('Aucun de vos formats ne fait {hauteur} cm de haut. Le plus proche est « {nom} » ({hauteurProche} cm) : vous le choisirez dans l\'onglet « Protège-livres », après l\'avoir mesuré.', { hauteur: esc(String(p.apres.hauteurCm)), nom: esc(p.formatProche.nom), hauteurProche: esc(String(p.formatProche.hauteur / 10).replace('.', ',')) })}</td></tr>` : ''}</tbody></table>
        <label class="case"><input type="checkbox" id="internet-garder-edition" checked> ${MB.th('Garder les infos de cette édition')}</label>
        <p class="source-internet">${p.sourceInfos === 'Open Library'
          ? MB.th('Source : Open Library, consulté le {date}.', { date: esc(p.le.split('-').reverse().join('/')) })
          : MB.th('Source : catalogue de la Bibliothèque nationale de France (Licence Ouverte), consulté le {date}.', { date: esc(p.le.split('-').reverse().join('/')) })}</p>`
        : `<p>${MB.th('Vous n\'avez pas choisi d\'édition : seules les infos du livre (le résumé) peuvent être ajoutées.')}</p>`}
      <h3>${MB.th('Le résumé')}</h3>
      ${resume}
      <div class="actions-form">
        <button type="button" class="principal" data-action="garder"${!p.apres && !(p.resume && !p.aDejaUnResume) ? ' disabled' : ''}>${MB.th('Garder ces infos')}</button>
        <button type="button" data-action="revenir">${MB.th('Ne rien changer')}</button>
        ${resultat && resultat.editions.length ? `<button type="button" class="lien" data-action="editions">${MB.th('← Revenir aux éditions')}</button>` : ''}
      </div>`;
    window.scrollTo({ top: 0 });
    champ('internet-titre').focus({ preventScroll: true });
  }

  async function garder() {
    if (occupe) return;
    const choix = {
      edition: !!(champ('internet-garder-edition') && champ('internet-garder-edition').checked),
      resume: !!(champ('internet-garder-resume') && champ('internet-garder-resume').checked),
    };
    if (!choix.edition && !choix.resume) { revenir(); return; }
    occupe = true;
    try {
      const r = await appeler('internetGarder', livre.id, choix);
      if (r.erreur) { montrerErreur(r.erreur, false); return; }
      MB.app.majDefaire(r.defaire);
      // Ce qui est gardé (r.change : au moins l'un des deux)
      let garde;
      if (r.edition && r.resume) garde = MB.th('<strong>✓ C\'est gardé : les infos de l\'édition et le résumé.</strong> Leur source est notée sous chacun. « ↶ Défaire » les enlève.');
      else if (r.edition) garde = MB.th('<strong>✓ C\'est gardé : les infos de l\'édition.</strong> Sa source est notée dessous. « ↶ Défaire » l\'enlève.');
      else garde = MB.th('<strong>✓ C\'est gardé : le résumé.</strong> Sa source est notée dessous. « ↶ Défaire » l\'enlève.');
      await MB.ficheLivre.ouvrir(livre.id, { html: r.change
        ? `<p>${garde}</p>`
        : `<p>${MB.th('Rien n\'a changé.')}</p>` });
    } finally {
      occupe = false;
    }
  }

  function montrerErreur(texte, auDebut) {
    champ('internet-contenu').innerHTML = `<div class="message attention" role="alert"><p><strong>${esc(texte)}</strong></p>
      <div class="boutons"><button type="button" data-action="${auDebut ? 'reessayer' : 'editions'}">${MB.th('Réessayer')}</button>
      <button type="button" data-action="revenir">${MB.th('Revenir à la fiche du livre')}</button></div></div>`;
    champ('internet-contenu').querySelector('button').focus();
  }

  function revenir() {
    if (livre) MB.ficheLivre.ouvrir(livre.id); else MB.app.revenirALaListe();
  }

  // ---------------------------------------------------------------- les événements
  champ('internet-revenir').addEventListener('click', revenir);
  champ('vue-internet').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b || b.disabled) return;
    switch (b.dataset.action) {
      case 'mienne': proposer(Number(b.dataset.i)); break;
      case 'aucune': proposer(null); break;
      case 'toutes': {
        toutes = true;
        rendreEditions();
        const items = champ('internet-contenu').querySelectorAll('.editions li button');
        if (items[PREMIERES]) items[PREMIERES].focus();
        break;
      }
      case 'editions':
        if (resultat && resultat.editions.length) {
          champ('internet-titre').textContent = MB.t('Chercher les infos de « {titre} » sur Internet', { titre: livre.titre });
          rendreEditions();
          champ('internet-titre').focus();
        } else ouvrir(livre);
        break;
      case 'reessayer': ouvrir(livre); break;
      case 'garder': garder(); break;
      case 'revenir': revenir(); break;
      default:
    }
  });
  champ('vue-internet').addEventListener('keydown', e => {
    if (e.key === 'Escape' && !occupe) { e.preventDefault(); revenir(); }
  });

  MB.internet = { ouvrir, etat, livreId: () => (livre ? livre.id : null) };
})();
