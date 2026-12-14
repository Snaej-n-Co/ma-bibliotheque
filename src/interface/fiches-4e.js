'use strict';
// « Sauvegardes » → « Vos 4e de couverture » (version 1.2) : ses fiches écrites dans LibreOffice viennent dans
// ses livres (la case « Résumé »). D'abord la lecture (rien n'est écrit), puis ce qui va se passer, en chiffres ;
// « Oui, reprendre mes 4e de couverture » : une sauvegarde, puis tout en une fois ; « ↶ Défaire » remet tout.
// On peut recommencer quand elle a écrit de nouvelles fiches : le dossier est retenu.

(function () {
  const { esc, nbFr, appeler } = MB;
  const champ = id => document.getElementById(id);
  let occupe = false;
  let minuterie = null;
  let dernier = null; // ce que la lecture a donné (pour la case « Internet »)

  const dossierLisible = d => String(d || '').split(/[\\/]/).filter(Boolean).slice(-2).join(' › ');

  // La ligne du dossier et les boutons, selon ce qui est retenu
  async function rafraichir() {
    const e = await appeler('fiches4eEtat');
    if (!e || e.erreur) return;
    const ligne = champ('f4e-dossier');
    const parts = [];
    if (e.dossier) parts.push(MB.th('Dossier : <strong>{dossier}</strong>.', { dossier: esc(dossierLisible(e.dossier)) }));
    if (e.resumes) parts.push(MB.tnh(e.resumes, '{n} de vos livres a déjà son texte venu de vos fichiers.', '{n} de vos livres ont déjà leur texte venu de vos fichiers.'));
    ligne.innerHTML = parts.join(' ');
    ligne.title = e.dossier || ''; // le chemin entier, dans la bulle
    ligne.hidden = !parts.length;
    champ('f4e-autre').hidden = !e.dossier;
    champ('f4e-verifier').hidden = !e.dossier; // étape 18 bis
    champ('f4e-reprendre').textContent = e.dossier ? MB.t('Reprendre mes 4e de couverture') : MB.t('Reprendre mes 4e de couverture…');
  }

  // Le bloc de messages de cette carte (le focus y va, pour les lecteurs d'écran et le clavier)
  function zone(html) {
    const z = champ('f4e-zone');
    z.innerHTML = html;
    const m = z.firstElementChild;
    if (m) {
      if (m.tabIndex < 0) m.tabIndex = -1;
      m.scrollIntoView({ block: 'nearest' });
      m.focus({ preventScroll: true });
    }
  }
  // (une fonction : le texte est traduit au moment de l'afficher, pas au chargement de la page, avant le choix de la langue)
  const fermer = () => `<button type="button" data-action="f4e-fermer">${MB.th('Fermer ce message')}</button>`;
  const erreur = texte => zone(`<div class="message attention" role="status"><p><strong>${esc(texte)}</strong></p><div class="boutons">${fermer()}</div></div>`);

  function suivreLecture() {
    clearInterval(minuterie);
    minuterie = setInterval(async () => {
      const e = await appeler('fiches4eEtat');
      const a = e && e.avancement;
      const p = champ('f4e-avancement');
      if (!a || !a.total || !p) return;
      p.max = a.total;
      p.value = a.lus;
      champ('f4e-compte').textContent = MB.t('{lus} sur {total}', { lus: nbFr(a.lus), total: nbFr(a.total) });
    }, 250);
  }

  // « Reprendre mes 4e de couverture » (autre : choisir un autre dossier) : lire, puis dire ce qui va se passer
  async function lire(bouton, autre) {
    if (occupe) return;
    occupe = true;
    bouton.disabled = true;
    try {
      zone(`<div class="message" role="status"><p><strong>${MB.th('Lecture de vos fichiers…')}</strong> <span id="f4e-compte"></span></p>
        <progress class="attente" id="f4e-avancement" aria-label="${MB.th('Lecture en cours')}"></progress>
        <p>${MB.th('Vos fichiers ne sont pas modifiés.')}</p></div>`);
      suivreLecture();
      const r = await appeler('fiches4eLire', !!autre);
      clearInterval(minuterie);
      if (r.annule) { champ('f4e-zone').innerHTML = ''; bouton.focus(); return; }
      if (r.erreur) { erreur(r.erreur); await rafraichir(); return; }
      dernier = r;
      await rafraichir();
      montrerPlan(r);
    } finally {
      clearInterval(minuterie);
      occupe = false;
      bouton.disabled = false;
    }
  }

  // Ce qui va se passer : les chiffres, ce qui ne change pas, puis « Oui » / « Annuler »
  function montrerPlan(r) {
    const aEcrire = r.nouveaux + r.majs;
    const li = [];
    if (r.nouveaux) li.push(MB.tnh(r.nouveaux, '<strong>{n} résumé</strong> va être ajouté à un livre qui n\'en avait pas.', '<strong>{n} résumés</strong> vont être ajoutés à des livres qui n\'en avaient pas.'));
    if (r.majs) li.push(MB.tnh(r.majs, '<strong>{n} résumé</strong> va être mis à jour : vous avez changé son texte dans votre fichier.', '<strong>{n} résumés</strong> vont être mis à jour : vous avez changé leur texte dans votre fichier.'));
    if (r.identiques) li.push(MB.tnh(r.identiques, '{n} résumé est déjà à jour.', '{n} résumés sont déjà à jour.'));
    if (r.siens) li.push(MB.tnh(r.siens, '<strong>{n} résumé que vous avez écrit ici ne change pas.</strong>', '<strong>{n} résumés que vous avez écrits ici ne changent pas.</strong>'));
    if (r.douteux) li.push(MB.tnh(r.douteux, '{n} fiche est presque sûre, mais pas tout à fait : vous pourrez la vérifier ensuite.', '{n} fiches sont presque sûres, mais pas tout à fait : vous pourrez les vérifier une à une ensuite.'));
    if (r.plusieurs) li.push(MB.tnh(r.plusieurs, '{n} fiche va dans plusieurs livres (des tomes), comme vous l\'avez choisi.', '{n} fiches vont dans plusieurs livres (des tomes), comme vous l\'avez choisi.'));
    if (r.introuvables) li.push(MB.tnh(r.introuvables, '{n} fiche n\'a pas retrouvé son livre (un nom ou un titre écrit autrement).', '{n} fiches n\'ont pas retrouvé leur livre (un nom ou un titre écrit autrement).'));
    if (r.fusionnees) li.push(MB.tnh(r.fusionnees, '{n} fiche complète une autre fiche du même livre : leurs textes sont mis bout à bout.', '{n} fiches complètent une autre fiche du même livre : leurs textes sont mis bout à bout.'));
    if (r.laissees) li.push(MB.tnh(r.laissees, '{n} fiche a été laissée de côté par vous.', '{n} fiches ont été laissées de côté par vous.'));
    if (r.sansTexte) li.push(MB.tnh(r.sansTexte, '{n} fiche n\'a pas encore de texte.', '{n} fiches n\'ont pas encore de texte.'));
    for (const nom of r.illisibles || []) li.push(MB.th('⚠ Le fichier « {nom} » n\'a pas pu être lu ; les autres, si.', { nom: esc(nom) }));
    const rapport = r.rapport ? `<p>${MB.th('Les fiches à vérifier et celles qui n\'ont pas retrouvé leur livre sont dans un rapport.')}</p>` : '';
    const boutonRapport = r.rapport ? `<button type="button" data-action="f4e-rapport">${MB.th('Montrer le rapport')}</button>` : '';
    const entete = `<p><strong>${MB.th('{fichiers}, {fiches}.', { fichiers: esc(MB.tn(r.fichiers, '{n} fichier lu', '{n} fichiers lus')), fiches: esc(MB.tn(r.fiches, '{n} fiche', '{n} fiches')) })}</strong></p>
      <ul class="f4e-chiffres">${li.map(x => `<li>${x}</li>`).join('')}</ul>`;
    if (!aEcrire && !r.internet) {
      zone(`<div class="message" role="status" aria-labelledby="f4e-titre"><p id="f4e-titre"><strong>${MB.th('✓ Rien de nouveau : vos résumés sont déjà à jour.')}</strong></p>${entete}${rapport}
        <div class="boutons">${boutonRapport}${fermer()}</div></div>`);
      return;
    }
    const internet = r.internet ? `<p class="f4e-internet"><label><input type="checkbox" id="f4e-internet" checked>
      ${MB.tnh(r.internet, 'Remplacer par le vôtre le résumé trouvé sur Internet pour {n} livre', 'Remplacer par les vôtres les résumés trouvés sur Internet pour {n} livres')}</label></p>` : '';
    zone(`<div class="message" role="alertdialog" aria-labelledby="f4e-titre">
        <p id="f4e-titre"><strong>${MB.th('Voici ce qui va se passer.')}</strong></p>${entete}${internet}
        <p>${MB.th('Une sauvegarde est faite juste avant. Tout se défait en une fois, avec « ↶ Défaire ».')}</p>${rapport}
        <div class="boutons"><button type="button" class="principal" data-action="f4e-oui">${MB.th('Oui, reprendre mes 4e de couverture')}</button>
          <button type="button" data-action="f4e-non">${MB.th('Annuler')}</button>${boutonRapport}</div></div>`);
  }

  // « Oui » : une sauvegarde, puis tout en une fois
  async function ecrire(bouton) {
    if (occupe) return;
    occupe = true;
    bouton.disabled = true;
    const remplacerInternet = !!(champ('f4e-internet') && champ('f4e-internet').checked);
    try {
      zone(`<div class="message" role="status"><p><strong>${MB.th('Une sauvegarde, puis j\'écris vos résumés…')}</strong></p>
        <progress class="attente" aria-label="${MB.th('Écriture en cours')}"></progress></div>`);
      const r = await appeler('fiches4eEcrire', { remplacerInternet });
      if (r.erreur) { erreur(r.erreur); return; }
      MB.app.majDefaire(r.defaire);
      const total = r.ajoutes + r.majs + r.internet;
      const d = dernier || {};
      const reste = [];
      if (d.douteux) reste.push(MB.tnh(d.douteux, '{n} fiche à vérifier', '{n} fiches à vérifier'));
      if (d.introuvables) reste.push(MB.tnh(d.introuvables, '{n} fiche qui n\'a pas retrouvé son livre', '{n} fiches qui n\'ont pas retrouvé leur livre'));
      zone(`<div class="message" role="status">
          <p><strong>${total ? MB.tnh(total, '✓ {n} résumé est maintenant dans vos livres.', '✓ {n} résumés sont maintenant dans vos livres.') : MB.th('✓ Rien n\'a changé.')}</strong>
            ${total ? MB.th('Cliquez sur le titre d\'un livre pour voir son texte.') : ''}</p>
          ${reste.length ? `<p>${MB.th('Dans le rapport : {liste}.', { liste: reste.length > 1 ? MB.t('{liste} et {dernier}', { liste: reste[0], dernier: reste[1] }) : reste[0] })}</p>` : ''}
          <p>${MB.th('Vous avez écrit de nouvelles fiches dans LibreOffice ? Revenez ici et cliquez de nouveau sur « Reprendre mes 4e de couverture » : seules les nouveautés seront reprises.')}</p>
          <div class="boutons">${(d.douteux || d.introuvables) ? `<button type="button" class="principal" data-action="f4e-verifier">${MB.th('Vérifier les fiches une à une')}</button>` : ''}${d.rapport ? `<button type="button" data-action="f4e-rapport">${MB.th('Montrer le rapport')}</button>` : ''}${fermer()}</div></div>`);
      await rafraichir();
      await MB.ecranSauvegardes.rafraichirListe();
    } finally {
      occupe = false;
      bouton.disabled = false;
    }
  }

  // À l'ouverture de « Sauvegardes »
  function ouvrir() {
    if (!occupe) champ('f4e-zone').innerHTML = '';
    rafraichir();
  }

  champ('f4e-reprendre').addEventListener('click', e => lire(e.currentTarget, false));
  champ('f4e-autre').addEventListener('click', e => lire(e.currentTarget, true));
  champ('f4e-verifier').addEventListener('click', () => MB.f4eVerifier.ouvrir());
  champ('f4e-carte').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    switch (b.dataset.action) {
      case 'f4e-oui': ecrire(b); break;
      case 'f4e-non':
      case 'f4e-fermer': champ('f4e-zone').innerHTML = ''; champ('f4e-reprendre').focus(); break;
      case 'f4e-rapport': appeler('fiches4eMontrerRapport'); break;
      case 'f4e-verifier': MB.f4eVerifier.ouvrir(); break;
      default:
    }
  });
  champ('f4e-carte').addEventListener('keydown', e => {
    if (e.key === 'Escape' && champ('f4e-zone').querySelector('[data-action="f4e-non"]') && !occupe) {
      e.preventDefault();
      champ('f4e-zone').innerHTML = '';
      champ('f4e-reprendre').focus();
    }
  });

  // Un message dans ce bloc, et le bloc en vue (en revenant de « Vérifier mes 4e de couverture »)
  function montrer(html) {
    zone(`<div class="message" role="status">${html}<div class="boutons">${fermer()}</div></div>`);
    champ('f4e-carte').scrollIntoView({ block: 'center' });
  }

  MB.fiches4e = { ouvrir, rafraichir, montrer };
})();
