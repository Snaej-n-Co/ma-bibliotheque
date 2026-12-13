'use strict';
// La fiche de l'auteur enrichie (étape 10), dans « Fiches des auteurs » :
//   - la première fois : « Chercher qui est cet auteur sur Internet » ; plusieurs personnes du même nom : elle choisit ;
//   - « Voici ce qui sera gardé » : qui il est, ce qu'il a écrit, et ses dates et lieux pour les cases vides (à cocher) ;
//   - ensuite, sans Internet : « Qui est-il ? » et « Ce qu'il a écrit » (ce qu'elle a, « Seulement celles que je n'ai
//     pas », « + Liste d'envies »), avec les sources, « Mettre à jour » et « Effacer les infos d'Internet ».
// Les messages s'affichent DANS ce bloc (ou sous la ligne d'une œuvre) : la page ne remonte jamais tout en haut,
// elle garde sa place dans une longue liste (testeur, 10/12/2026). Tout ce qui vient d'Internet est du texte (esc).

(function () {
  const { esc, nbFr, appeler, sourceInternet } = MB;
  const champ = id => document.getElementById(id);
  const PREMIERES = 40;

  let auteur = null;   // la fiche ouverte ({ id, nom, sexe, … })
  let infos = null;    // ce qui est gardé ({ relie, … })
  let etape = 'repos'; // 'repos', 'attente', 'choix', 'proposition', 'effacer'
  let personnes = null;
  let proposition = null;
  let filtre = 'toutes';
  let toutes = false;
  let occupe = false;
  let message = null;         // { html, attention } : en haut du bloc
  let messageLigne = null;    // { i, html } : sous la ligne d'une œuvre
  const ajoutes = new Map();  // livreId → n° de l'œuvre (« + Liste d'envies »), pour « Défaire » sous la même ligne
  const zone = () => champ('fiche-auteur-internet');
  const anonyme = nom => /^(-|anonyme|inconnu)$/i.test(String(nom || '').trim()) || /\bcollectif\b/i.test(String(nom || '')) || !String(nom || '').trim();
  const elle = () => auteur && auteur.sexe === 'F';
  const QUI = () => (elle() ? MB.th('Qui est-elle ?') : MB.th('Qui est-il ?'));
  const ECRIT = () => (elle() ? MB.th('Ce qu\'elle a écrit') : MB.th('Ce qu\'il a écrit'));
  // « Ce qu'il a écrit : 12 œuvres » (pour du HTML)
  const ECRIT_OEUVRES = n => (elle()
    ? MB.tnh(n, 'Ce qu\'elle a écrit : {n} œuvre', 'Ce qu\'elle a écrit : {n} œuvres')
    : MB.tnh(n, 'Ce qu\'il a écrit : {n} œuvre', 'Ce qu\'il a écrit : {n} œuvres'));
  const dateFr = iso => (iso ? String(iso).split('-').reverse().join('/') : '');

  async function ouvrir(f) {
    auteur = f;
    etape = 'repos';
    personnes = null;
    proposition = null;
    filtre = 'toutes';
    toutes = false;
    message = null;
    messageLigne = null;
    await relire();
  }

  async function relire() {
    if (!auteur) return;
    const r = await appeler('auteurInternetLire', auteur.id);
    infos = r.erreur ? { relie: false } : r;
    await rendre();
  }

  // Redessiner sans que la page bouge (la liste peut faire des milliers de points de haut)
  async function surPlace(faire) {
    const y = window.scrollY;
    await faire();
    window.scrollTo({ top: y });
  }

  function htmlMessage() {
    if (!message) return '';
    return `<div class="message${message.attention ? ' attention' : ''}" role="status" tabindex="-1" id="ai-message">${message.html}
      <div class="boutons"><button type="button" data-action="ai-fermer-message">${MB.th('Fermer ce message')}</button></div></div>`;
  }
  function montrerMessage(m) {
    message = m;
    messageLigne = null;
  }

  // ---------------------------------------------------------------- l'écran
  async function rendre() {
    const z = zone();
    if (!auteur || anonyme(auteur.nom)) { z.innerHTML = ''; return; }
    if (etape === 'attente') return;
    if (etape === 'choix') { rendreChoix(); return; }
    if (etape === 'proposition') { rendreProposition(); return; }
    const e = await MB.internet.etat();
    const bouton = (action, texte, cls = '') => `<button type="button" class="${cls}" data-action="${action}"${e.possible ? '' : ' disabled'}>${texte}</button>`;
    if (!infos || !infos.relie) {
      z.innerHTML = `<h3 class="sous-titre-ecran" id="ai-titre" tabindex="-1">${QUI()} ${ECRIT()}</h3>
        ${htmlMessage()}
        <p class="aide">${MB.th('La Bibliothèque nationale de France peut dire qui est cet auteur et la liste de ce qu\'il a écrit, avec ce que vous en avez. Seul son nom est envoyé.')}</p>
        <div class="actions-form">${bouton('ai-chercher', MB.th('Chercher qui est cet auteur sur Internet'))}</div>
        ${e.possible ? '' : `<p class="aide">${esc(e.texte)}</p>`}`;
      return;
    }
    const o = infos.oeuvres;
    const chezVous = o.filter(x => x.livreId).length;
    const manquent = o.length - chezVous;
    const visibles = filtre === 'manquent' ? o.filter(x => !x.livreId || ajoutes.has(x.livreId)) : o;
    const montrees = toutes ? visibles : visibles.slice(0, PREMIERES);
    z.innerHTML = `<h3 class="sous-titre-ecran" id="ai-titre" tabindex="-1">${QUI()}</h3>
      ${htmlMessage()}
      ${infos.bioBnf ? `<p>${esc(infos.bioBnf)}</p><div class="source-internet">${MB.th('Source : catalogue de la Bibliothèque nationale de France (Licence Ouverte), consulté le {date}.', { date: esc(dateFr(infos.le)) })}</div>` : ''}
      ${infos.bioWiki ? `<p class="bio-wiki">${esc(infos.bioWiki)}</p>${sourceInternet(infos.bioWikiSource)}` : ''}
      <h3 class="sous-titre-ecran">${ECRIT_OEUVRES(o.length)}</h3>
      <p>${chezVous ? MB.th('Vous en avez {n}.', { n: nbFr(chezVous) }) : MB.th('Vous n\'en avez aucune pour l\'instant.')} ${MB.th('La liste vient de la BnF et de Wikidata : elle peut être incomplète, ou contenir des textes courts (une chanson, une préface).')}</p>
      <div class="choix" role="group" aria-label="${MB.th('Quelles œuvres montrer')}">
        <button type="button" class="petit" data-action="ai-filtre" data-val="toutes" aria-pressed="${filtre === 'toutes'}">${MB.th('Toutes')}</button>
        <button type="button" class="petit" data-action="ai-filtre" data-val="manquent" aria-pressed="${filtre === 'manquent'}">${MB.th('Seulement celles que je n\'ai pas ({n})', { n: nbFr(manquent) })}</button>
      </div>
      ${montrees.length ? `<ul class="oeuvres">${montrees.map(x => `<li id="ai-oeuvre-${x.i}"${x.livreId ? ' class="chez-vous"' : ''}>
        <span class="annee">${x.annee ? esc(String(x.annee)) : '—'}</span>
        <span class="titre-oeuvre">${esc(x.titre)}</span>
        <span class="statut">${statut(x)}</span></li>${messageLigne && messageLigne.i === x.i ? `<li class="message-oeuvre" role="status" tabindex="-1" id="ai-message-ligne">${messageLigne.html}</li>` : ''}`).join('')}</ul>`
        : `<p class="vide-feuille">${MB.th('Vous les avez toutes.')}</p>`}
      ${visibles.length > PREMIERES ? `<div class="actions-form">${toutes
        ? `<button type="button" data-action="ai-moins">${MB.th('Réduire la liste')}</button>`
        : `<button type="button" data-action="ai-toutes">${MB.th('Voir les {n} autres', { n: nbFr(visibles.length - montrees.length) })}</button>`}</div>` : ''}
      <div class="source-internet">${MB.th('Source : data.bnf.fr (BnF, Licence Ouverte) et Wikidata, consultés le {date}. Les infos sont gardées sur l\'ordinateur : la fiche s\'affiche ensuite même sans Internet.', { date: esc(dateFr(infos.le)) })}</div>
      <div class="actions-form">
        ${bouton('ai-mettre-a-jour', MB.th('Mettre à jour'))}
        <button type="button" data-action="ai-effacer">${MB.th('Effacer les infos d\'Internet…')}</button>
      </div>
      ${etape === 'effacer' ? `<div class="confirmation" role="alertdialog" aria-labelledby="ai-question-effacer">
        <p id="ai-question-effacer">${MB.th('Effacer ce qui a été trouvé sur Internet pour cet auteur ? Ses cases à vous (ses dates, ses lieux) restent. « ↶ Défaire » pourra tout remettre.')}</p>
        <button type="button" class="danger plein" data-action="ai-effacer-oui">${MB.th('Oui, effacer')}</button>
        <button type="button" data-action="ai-effacer-non">${MB.th('Non, garder')}</button></div>` : ''}
      ${e.possible ? '' : `<p class="aide">${esc(e.texte)}</p>`}`;
  }

  // « papier · n° 430 », « numérique », « liste d'envies », ou « pas chez vous » avec « + Liste d'envies »
  function statut(x) {
    if (!x.livreId) {
      return `<span class="doux">${MB.th('pas chez vous')}</span> <button type="button" class="petit vert" data-action="ai-envie" data-i="${x.i}" aria-label="${MB.th('Ajouter « {titre} » à ma liste d\'envies', { titre: esc(x.titre) })}">${MB.th('+ Liste d\'envies')}</button>`;
    }
    const l = MB.app.livre(x.livreId);
    if (x.type === 'papier') return `<span class="badge papier">${l && l.n && l.n.papier ? MB.th('papier · n° {n}', { n: nbFr(l.n.papier) }) : MB.th('papier')}</span>`;
    if (x.type === 'numerique') return `<span class="badge numerique">${MB.th('numérique')}</span>`;
    return `<span class="badge envie">${MB.th('liste d\'envies')}</span>`;
  }

  function rendreChoix() {
    const p = personnes;
    if (!p.personnes.length) {
      zone().innerHTML = `<h3 class="sous-titre-ecran" id="ai-titre" tabindex="-1">${QUI()}</h3>
        <div class="message attention"><p>${MB.th('La Bibliothèque nationale de France ne connaît personne au nom de « {nom} ».', { nom: esc(p.demande) })}</p>
        <p>${MB.th('Vérifiez l\'orthographe de son nom (le NOM en majuscules, puis le prénom), ou essayez plus tard.')}</p></div>
        <div class="actions-form"><button type="button" data-action="ai-annuler">${MB.th('D\'accord')}</button></div>`;
      champ('ai-titre').focus();
      return;
    }
    const plusieurs = p.personnes.length > 1;
    zone().innerHTML = `<h3 class="sous-titre-ecran" id="ai-titre" tabindex="-1">${QUI()} ${plusieurs ? MB.th('Laquelle de ces personnes est votre auteur ?') : MB.th('Est-ce la bonne personne ?')}</h3>
      <p>${MB.th('On a demandé à la Bibliothèque nationale de France : « {nom} ».', { nom: esc(p.demande) })} ${MB.th('Rien d\'autre n\'est envoyé.')}${plusieurs ? ` ${MB.th('La BnF connaît {n} personnes de ce nom : regardez les dates et le métier.', { n: nbFr(p.personnes.length) })}` : ''}</p>
      <ol class="editions">${p.personnes.map(x => `<li class="${x.probable ? 'probable' : ''}"><div>
        <strong>${esc([x.prenom, x.nom].filter(Boolean).join(' '))}</strong>${x.naissance || x.deces ? ` (${esc([x.naissance, x.deces].join(' – '))})` : ''}
        ${x.note ? `<br>${esc(x.note)}` : ''}${x.lieuNaissance ? `<br><span class="doux">${MB.th('Naissance : {lieu}', { lieu: esc(x.lieuNaissance) })}</span>` : ''}
        ${x.probable && plusieurs ? `<p class="sienne">${MB.th('C\'est sûrement la bonne personne : même prénom, et un écrivain.')}</p>` : ''}</div>
        <button type="button" class="${x.probable ? 'principal' : ''}" data-action="ai-lui" data-i="${x.i}">${MB.th('C\'est la bonne personne')}</button></li>`).join('')}</ol>
      <div class="actions-form"><button type="button" data-action="ai-annuler">${plusieurs ? MB.th('Aucune n\'est mon auteur') : MB.th('Ce n\'est pas la bonne personne')}</button></div>
      <div class="source-internet">${MB.th('Source : catalogue de la Bibliothèque nationale de France (Licence Ouverte).')}</div>`;
    champ('ai-titre').focus();
  }

  function rendreProposition() {
    const p = proposition;
    const chezVous = p.oeuvres.filter(x => x.livreId).length;
    // Les boutons en haut aussi : en bas, le bouton « ↶ Défaire » fixé à l'écran pouvait les cacher (testeur)
    const boutons = `<div class="actions-form"><button type="button" class="principal" data-action="ai-garder">${MB.th('Garder ces infos')}</button> <button type="button" data-action="ai-annuler">${MB.th('Ne rien changer')}</button></div>`;
    zone().innerHTML = `<h3 class="sous-titre-ecran" id="ai-titre" tabindex="-1">${p.misAJour ? MB.th('Voici les infos à jour') : MB.th('Voici ce qui sera gardé sur sa fiche')}</h3>
      <p>${MB.th('Les cases que vous avez déjà remplies <strong>ne changent pas</strong>.')}</p>
      ${boutons}
      <h4>${QUI()}</h4>
      <p><strong>${esc(p.qui.nom)}</strong>${p.qui.dates ? ` (${esc(p.qui.dates)})` : ''}${p.qui.note ? ` : ${esc(p.qui.note)}` : ''}</p>
      ${p.qui.wiki ? `<p class="bio-wiki">${esc(p.qui.wiki)}</p>${sourceInternet(p.qui.wikiSource)}` : `<p class="doux">${MB.th('Wikipédia n\'a pas d\'article sur cet auteur.')}</p>`}
      ${p.cases.length ? `<h4>${MB.th('Ses dates et ses lieux (vos cases vides)')}</h4>
        <ul class="cases-auteur">${p.cases.map(c => `<li><label class="case"><input type="checkbox" data-case="${esc(c.cle)}" checked> ${esc(c.nom)} : <strong>${esc(c.valeur)}</strong></label></li>`).join('')}</ul>` : ''}
      <h4>${chezVous ? MB.th('{oeuvres}, dont {n} chez vous', { oeuvres: ECRIT_OEUVRES(p.oeuvres.length), n: nbFr(chezVous) }) : ECRIT_OEUVRES(p.oeuvres.length)}</h4>
      ${p.oeuvres.length ? `<p class="doux">${p.oeuvres.slice(0, 8).map(x => esc(`${x.titre}${x.annee ? ` (${x.annee})` : ''}`)).join(' · ')}${p.oeuvres.length > 8 ? ' …' : ''}</p>` : ''}
      <div class="source-internet">${MB.th('Sources : catalogue de la Bibliothèque nationale de France et data.bnf.fr (Licence Ouverte), Wikidata, consultés le {date}.', { date: esc(dateFr(p.le)) })}</div>
      ${boutons}`;
    champ('ai-titre').scrollIntoView({ block: 'start' });
    champ('ai-titre').focus({ preventScroll: true });
  }

  function attente(texte) {
    etape = 'attente';
    zone().innerHTML = `<h3 class="sous-titre-ecran" id="ai-titre">${QUI()}</h3><p class="attente" role="status">${esc(texte)}</p>`;
  }
  async function erreur(texte) {
    etape = 'repos';
    montrerMessage({ html: `<p><strong>${esc(texte)}</strong></p>`, attention: true });
    await rendre();
    allerAuMessage();
  }
  // Le message du bloc : visible, avec le focus (sans remonter toute la page)
  function allerAuMessage() {
    const m = champ('ai-message');
    if (!m) return;
    m.scrollIntoView({ block: 'nearest' });
    m.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- les actions
  async function agir(b) {
    if (occupe) return;
    occupe = true;
    MB.fiches.montrerMessage(null); // un ancien message en haut de la page n'a plus de sens
    try {
      switch (b.dataset.action) {
        case 'ai-chercher': {
          message = null;
          attente(MB.t('Je demande à la Bibliothèque nationale de France… (quelques secondes)'));
          const r = await appeler('auteurInternetChercher', auteur.id);
          if (r.erreur) { await erreur(r.erreur); return; }
          personnes = r;
          etape = 'choix';
          rendreChoix();
          break;
        }
        case 'ai-lui':
        case 'ai-mettre-a-jour': {
          message = null;
          attente(elle() ? MB.t('Je cherche qui elle est et ce qu\'elle a écrit… (de 2 à 20 secondes)') : MB.t('Je cherche qui il est et ce qu\'il a écrit… (de 2 à 20 secondes)'));
          const r = await appeler('auteurInternetProposer', auteur.id, b.dataset.action === 'ai-lui' ? Number(b.dataset.i) : null);
          if (r.erreur) { await erreur(r.erreur); return; }
          proposition = r;
          etape = 'proposition';
          rendreProposition();
          break;
        }
        case 'ai-garder': {
          // Elle voit que ça travaille
          for (const x of zone().querySelectorAll('[data-action="ai-garder"]')) { x.disabled = true; x.textContent = MB.t('Je garde…'); }
          const cases = [...new Set([...zone().querySelectorAll('input[data-case]')].filter(x => x.checked).map(x => x.dataset.case))];
          const r = await appeler('auteurInternetGarder', auteur.id, { cases });
          if (r.erreur) { await erreur(r.erreur); return; }
          MB.app.majDefaire(r.defaire);
          etape = 'repos';
          // Ses cases ont peut-être changé : la fiche est relue, sans remonter la page
          await surPlace(() => MB.fiches.relire());
          let garde;
          if (r.cases) {
            garde = elle()
              ? MB.tnh(r.cases, '<strong>✓ C\'est gardé : qui elle est et ce qu\'elle a écrit, et {n} case de sa fiche.</strong> « ↶ Défaire » les enlève.',
                '<strong>✓ C\'est gardé : qui elle est et ce qu\'elle a écrit, et {n} cases de sa fiche.</strong> « ↶ Défaire » les enlève.')
              : MB.tnh(r.cases, '<strong>✓ C\'est gardé : qui il est et ce qu\'il a écrit, et {n} case de sa fiche.</strong> « ↶ Défaire » les enlève.',
                '<strong>✓ C\'est gardé : qui il est et ce qu\'il a écrit, et {n} cases de sa fiche.</strong> « ↶ Défaire » les enlève.');
          } else {
            garde = elle()
              ? MB.th('<strong>✓ C\'est gardé : qui elle est et ce qu\'elle a écrit.</strong> « ↶ Défaire » les enlève.')
              : MB.th('<strong>✓ C\'est gardé : qui il est et ce qu\'il a écrit.</strong> « ↶ Défaire » les enlève.');
          }
          montrerMessage({ html: `<p>${garde}</p>` });
          await rendre();
          champ('ai-titre').scrollIntoView({ block: 'start' });
          allerAuMessage();
          break;
        }
        case 'ai-annuler':
          etape = 'repos';
          montrerMessage({ html: `<p>${MB.th('D\'accord : rien n\'a été gardé.')}</p>` });
          await rendre();
          allerAuMessage();
          break;
        case 'ai-fermer-message':
          message = null;
          await surPlace(rendre);
          champ('ai-titre').focus({ preventScroll: true });
          break;
        case 'ai-effacer':
          etape = 'effacer';
          await surPlace(rendre);
          // La question au milieu de l'écran : le bouton « ↶ Défaire » fixé en bas ne la cache pas
          zone().querySelector('.confirmation').scrollIntoView({ block: 'center' });
          zone().querySelector('[data-action="ai-effacer-non"]').focus({ preventScroll: true });
          break;
        case 'ai-effacer-non':
          etape = 'repos';
          await surPlace(rendre);
          zone().querySelector('[data-action="ai-effacer"]').focus({ preventScroll: true });
          break;
        case 'ai-effacer-oui': {
          etape = 'repos';
          const r = await appeler('auteurInternetEffacer', auteur.id);
          if (r.erreur) { await erreur(r.erreur); return; }
          MB.app.majDefaire(r.defaire);
          montrerMessage({ html: `<p>${MB.th('Les infos d\'Internet de cet auteur sont effacées (ses cases à vous restent). « ↶ Défaire » les remet.')}</p>` });
          await relire();
          champ('ai-titre').scrollIntoView({ block: 'start' });
          allerAuMessage();
          break;
        }
        case 'ai-filtre':
          filtre = b.dataset.val;
          toutes = false;
          messageLigne = null;
          await surPlace(rendre);
          zone().querySelector(`[data-action="ai-filtre"][data-val="${filtre}"]`).focus({ preventScroll: true });
          break;
        case 'ai-toutes':
        case 'ai-moins':
          toutes = b.dataset.action === 'ai-toutes';
          await surPlace(rendre);
          if (!toutes) {
            // La liste raccourcie : on reste près du bouton « Voir les … autres » (à la fin de la liste courte)
            const v = zone().querySelector('[data-action="ai-toutes"]');
            if (v) { v.scrollIntoView({ block: 'center' }); v.focus({ preventScroll: true }); }
          }
          break;
        case 'ai-envie': {
          const i = Number(b.dataset.i);
          const titre = infos.oeuvres[i] ? infos.oeuvres[i].titre : '';
          const r = await appeler('auteurEnvie', auteur.id, i);
          if (r.erreur) { messageLigne = { i, html: `<strong>${esc(r.erreur)}</strong>` }; await surPlace(rendre); return; }
          ajoutes.set(r.id, i);
          await MB.app.recharger();
          MB.app.majDefaire(r.defaire);
          // Le message sous la ligne de l'œuvre : la page ne bouge pas (elle peut en ajouter dix à la suite)
          await surPlace(async () => {
            const r2 = await appeler('auteurInternetLire', auteur.id);
            if (!r2.erreur) infos = r2;
            messageLigne = { i, html: MB.th('✓ « {titre} » est sur votre liste d\'envies, rangé avec ses autres livres. « ↶ Défaire » l\'enlève.', { titre: esc(titre) }) };
            message = null;
            await rendre();
            MB.fiches.rendreLivres();
          });
          const m = champ('ai-message-ligne');
          if (m) m.focus({ preventScroll: true });
          break;
        }
        default:
      }
    } finally {
      occupe = false;
    }
  }

  /** Après « ↶ Défaire » sur cet écran : le message sous la ligne de l'œuvre, sans bouger la page. Vrai si c'est fait.
   *  html : la phrase de « Défaire », déjà prête (ses titres sont déjà échappés). */
  async function apresDefaire(r, html) {
    if (!auteur || !r || r.action !== 'ajout' || !ajoutes.has(r.livreId) || !zone().querySelector('ul.oeuvres')) return false;
    const i = ajoutes.get(r.livreId);
    ajoutes.delete(r.livreId);
    await surPlace(async () => {
      const r2 = await appeler('auteurInternetLire', auteur.id);
      if (!r2.erreur) infos = r2;
      messageLigne = { i, html };
      message = null;
      await rendre();
      MB.fiches.rendreLivres();
    });
    const m = champ('ai-message-ligne');
    if (m) m.focus({ preventScroll: true });
    return true;
  }

  zone().addEventListener('click', e => {
    const b = e.target.closest('button[data-action^="ai-"]');
    if (b && !b.disabled) agir(b);
  });
  zone().addEventListener('keydown', e => {
    if (e.key === 'Escape' && etape === 'effacer') {
      etape = 'repos';
      surPlace(rendre).then(() => zone().querySelector('[data-action="ai-effacer"]').focus({ preventScroll: true }));
    }
  });
  window.addEventListener('online', () => { if (etape === 'repos' && MB.app.ecran() === 'fiches') surPlace(rendre); });
  window.addEventListener('offline', () => { if (etape === 'repos' && MB.app.ecran() === 'fiches') surPlace(rendre); });

  MB.auteurInternet = { ouvrir, relire, apresDefaire };
})();
