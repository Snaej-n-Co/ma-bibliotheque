'use strict';
// L'écran « Sauvegardes » (maquette 7) et la ligne « ✓ Dernière sauvegarde » toujours visible en haut :
//   - les sauvegardes se font toutes seules ; « Sauvegarder maintenant » ; choisir le dossier (OneDrive,
//     Google Drive, une clé USB) ;
//   - mettre ses livres dans un tableur (.ods pour LibreOffice, .xlsx pour Excel) ;
//   - revenir à une sauvegarde, en dernier recours, après une question qui dit ce qui sera perdu ;
//   - reprendre son tableur à jour (une seule fois, au début), après une question qui dit ce qui sera remplacé ;
//   - préparer un rapport de dépannage (un fichier dans ses Documents, qu'elle envoie elle-même).

(function () {
  const { esc, nbFr, appeler, quandFr, quandDu } = MB;
  const champ = id => document.getElementById(id);
  const DIX_MINUTES = 10 * 60 * 1000;
  let liste = [];
  let enCours = false;

  // « Aujourd'hui, 9 h 02 » → « aujourd'hui à 9 h 02 »
  const quandMinuscule = iso => window.MBDates.quand(iso, 'minuscule');
  const DEUX_JOURS = 2 * 24 * 3600 * 1000;

  // ---------------------------------------------------------------- la ligne du menu, juste au-dessus de « ↶ Défaire »
  // Courte (le menu est étroit) : « ✓ Sauvegardé à 14 h 32 ». La phrase entière est dans la bulle et dans « Sauvegardes ».
  // En ambre seulement s'il y a quelque chose à faire.
  const quandCourt = iso => window.MBDates.quand(iso, 'court');
  function majLigne(etat) {
    const b = champ('ligne-sauvegarde');
    if (!etat) { b.hidden = true; return; }
    b.hidden = false;
    const d = etat.derniere;
    let texte;
    let alerte = false;
    if (!d) {
      texte = MB.t('Pas encore de sauvegarde');
    } else if (d.dossier === false) {
      texte = MB.t('⚠ Sauvegardé seulement sur cet ordinateur');
      alerte = true;
    } else {
      texte = MB.t('✓ Sauvegardé {quand}', { quand: quandCourt(d.quand) });
      if (Date.now() - new Date(d.quand).getTime() > DEUX_JOURS) { texte = MB.t('⚠ Dernière sauvegarde {quand}', { quand: quandCourt(d.quand) }); alerte = true; }
    }
    // Pas de dossier choisi, en ambre, le plus court possible (le menu doit tenir sur son écran) ; le détail est
    // dans la bulle et dans « Sauvegardes ». Pas encore de sauvegarde : une seule ligne.
    let deuxieme = '';
    if (!etat.dossier) {
      if (d) deuxieme = MB.t('⚠ sur ce PC seulement');
      else { texte = MB.t('⚠ Pas encore de sauvegarde'); alerte = true; }
    }
    b.innerHTML = `<span>${esc(texte)}</span>${deuxieme ? `<span class="ligne-alerte">${esc(deuxieme)}</span>` : ''}`;
    b.classList.toggle('alerte', alerte);
    b.title = (d ? MB.t('Dernière sauvegarde : {quand}.', { quand: quandMinuscule(d.quand) }) : MB.t('La première sauvegarde se fera à la fermeture.'))
      + (etat.dossier ? '' : ` ${MB.t('Aucun dossier choisi : choisissez-en un (OneDrive, clé USB…).')}`) + ` ${MB.t('Voir les sauvegardes')}`;
  }

  async function rafraichirLigne() {
    const e = await appeler('etatSauvegardes');
    if (e && !e.erreur) majLigne(e);
    return e;
  }

  // ---------------------------------------------------------------- l'écran
  const dossierLisible = d => d.split(/[\\/]/).filter(Boolean).slice(-2).join(' › ');

  async function ouvrir(message = null) {
    MB.app.montrerEcran('sauvegardes');
    // Les résultats d'avant (une reprise, un rapport) seraient devenus faux : on les efface
    champ('reprise-zone').innerHTML = '';
    champ('rapport-zone').innerHTML = '';
    if (MB.fiches4e) MB.fiches4e.ouvrir(); // ses 4e de couverture (fiches-4e.js)
    window.scrollTo({ top: 0 });
    montrerMessage(message);
    const e = await rafraichirLigne();
    rendreEtat(e && !e.erreur ? e : null);
    const l = await appeler('listeSauvegardes');
    liste = Array.isArray(l) ? l : [];
    rendreListe();
    if (!message) champ('sauvegardes-titre').focus({ preventScroll: true });
  }

  function rendreEtat(e) {
    const boite = champ('sauv-etat');
    if (!e) { boite.innerHTML = `<p>${MB.th('Les sauvegardes ne sont pas disponibles ici.')}</p>`; return; }
    const d = e.derniere;
    const derniere = d
      ? `<p>${d.dossier
        ? MB.th('<strong>✓ Dernière sauvegarde : {quand}</strong>, sur cet ordinateur et dans votre dossier.', { quand: esc(quandMinuscule(d.quand)) })
        : MB.th('<strong>✓ Dernière sauvegarde : {quand}</strong>.', { quand: esc(quandMinuscule(d.quand)) })}</p>`
      : `<p>${MB.th('<strong>Pas encore de sauvegarde.</strong> La première se fera à la fermeture du logiciel, ou maintenant avec le bouton ci-dessous.')}</p>`;
    const erreur = d && d.erreurDossier ? `<p class="alerte-texte">⚠ ${esc(d.erreurDossier)}</p>` : '';
    const dossier = e.dossier
      ? `<p>${MB.th('Elles vont aussi dans le dossier : {dossier}.', { dossier: `<strong title="${esc(e.dossier)}">${esc(dossierLisible(e.dossier))} › ${esc(e.sousDossier)}</strong>` })}</p>`
      : `<p class="alerte-texte">${MB.th('⚠ Aucun dossier choisi : les sauvegardes restent seulement sur cet ordinateur. Choisissez un dossier (OneDrive, Google Drive ou une clé USB) pour ne rien perdre si l\'ordinateur tombe en panne.')}</p>`;
    boite.innerHTML = `${derniere}${erreur}<p>${MB.th('Elles se font toutes seules : à la fermeture du logiciel et une fois par jour. On garde les 30 dernières.')}</p>${dossier}`;
    boite.classList.toggle('alerte', !e.dossier || !!(d && d.erreurDossier));
    champ('sauv-dossier').textContent = e.dossier ? MB.t('Choisir un autre dossier…') : MB.t('Choisir le dossier des sauvegardes…');
  }

  function rendreListe() {
    const boite = champ('sauv-liste');
    if (!liste.length) {
      boite.innerHTML = `<div class="vide"><p>${MB.th('Pas encore de sauvegarde.')}</p></div>`;
      return;
    }
    const ou = s => (s.ou === 'dossier' ? MB.t('dans votre dossier') : s.aussiDansDossier ? MB.t('sur cet ordinateur et dans votre dossier') : MB.t('sur cet ordinateur'));
    boite.innerHTML = `<table class="table-sauvegardes"><caption class="sr">${MB.th('Les sauvegardes, de la plus récente à la plus ancienne')}</caption>
      <colgroup><col class="s-quand"><col class="s-livres"><col><col class="s-bouton"></colgroup>
      <thead><tr><th scope="col">${MB.th('Quand')}</th><th scope="col">${MB.th('Livres')}</th><th scope="col">${MB.th('Pourquoi, et où')}</th><th scope="col"><span class="sr">${MB.th('Revenir')}</span></th></tr></thead>
      <tbody>${liste.map((s, i) => `<tr data-i="${i}"><td>${esc(quandFr(s.quand))}</td>
        <td class="num">${s.livres == null ? `<span class="sans-n">${MB.th('illisible')}</span>` : esc(nbFr(s.livres))}</td>
        <td>${esc(s.texteRaison)}<br><span class="sans-n">${esc(ou(s))}</span></td>
        <td>${s.livres == null ? '' : `<button type="button" class="petit" data-action="sauv-revenir" data-i="${i}">${MB.th('Revenir à celle-ci…')}</button>`}</td></tr>`).join('')}</tbody></table>`;
  }

  function montrerMessage(m) {
    const boite = champ('message-sauvegardes');
    boite.innerHTML = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}
      <div class="boutons">${m.boutons || ''}<button type="button" data-action="sauv-fermer">${MB.th('Fermer ce message')}</button></div></div>` : '';
    if (m) {
      const div = boite.querySelector('.message');
      div.scrollIntoView({ block: 'nearest' });
      div.focus({ preventScroll: true });
    }
  }

  async function occuper(bouton, travail) {
    if (enCours) return;
    enCours = true;
    const texte = bouton.textContent;
    bouton.disabled = true;
    bouton.textContent = MB.t('Un instant…');
    try {
      await travail();
    } finally {
      enCours = false;
      bouton.disabled = false;
      bouton.textContent = texte;
    }
  }

  // « Sauvegarder maintenant »
  function sauvegarder(b) {
    return occuper(b, async () => {
      const r = await appeler('sauvegarderMaintenant');
      if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
      await ouvrir({
        html: `<p>${r.dossier ? MB.th('<strong>✓ Sauvegarde faite</strong>, sur cet ordinateur et dans votre dossier.') : MB.th('<strong>✓ Sauvegarde faite</strong>, sur cet ordinateur.')}</p>`
          + (r.erreurDossier ? `<p>⚠ ${esc(r.erreurDossier)}</p>` : ''),
        attention: !!r.erreurDossier,
      });
    });
  }

  // « Choisir le dossier des sauvegardes… » (la fenêtre de Windows « Choisir un dossier »)
  function choisirDossier(b) {
    return occuper(b, async () => {
      const r = await appeler('choisirDossierSauvegarde');
      if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
      if (r.annule) return;
      await ouvrir({
        html: `<p>${MB.th('<strong>✓ Les sauvegardes iront aussi dans « {dossier} »</strong>, dans un dossier « {sousDossier} ».', { dossier: esc(dossierLisible(r.dossier)), sousDossier: esc('Ma bibliothèque (sauvegardes)') })}</p>`
          + (r.sauvegarde.dossier ? `<p>${MB.th('Une première sauvegarde vient d\'y être faite.')}</p>`
            : `<p>⚠ ${esc(r.sauvegarde.erreurDossier || MB.t('Ce dossier n\'est pas disponible.'))}</p>`),
        attention: !r.sauvegarde.dossier,
      });
    });
  }

  // « Créer le fichier pour LibreOffice / Excel »
  function exporter(b, format) {
    return occuper(b, async () => {
      const r = await appeler('exporterTableur', format);
      if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
      // « 9 764 livres, 254 albums et 568 films » : la liste est assemblée ici (le dernier avec « et »)
      const quoi = [MB.tn(r.livres, '{n} livre', '{n} livres'), r.albums ? MB.tn(r.albums, '{n} album', '{n} albums') : '', r.films ? MB.tn(r.films, '{n} film', '{n} films') : ''].filter(Boolean);
      const contenu = quoi.length > 1 ? MB.t('{liste} et {dernier}', { liste: quoi.slice(0, -1).join(', '), dernier: quoi[quoi.length - 1] }) : quoi[0];
      let colonnes;
      if (r.albums && r.films) colonnes = MB.th('Il a les mêmes colonnes que votre tableur, vos listes « par genre et pays », votre musique et vos films.');
      else if (r.albums) colonnes = MB.th('Il a les mêmes colonnes que votre tableur, vos listes « par genre et pays », votre musique.');
      else if (r.films) colonnes = MB.th('Il a les mêmes colonnes que votre tableur, vos listes « par genre et pays » et vos films.');
      else colonnes = MB.th('Il a les mêmes colonnes que votre tableur, vos listes « par genre et pays ».');
      montrerMessage({
        html: `<p>${MB.th('<strong>✓ Fichier créé : « {nom} »</strong> ({contenu}), dans vos Documents.', { nom: esc(r.nom), contenu: esc(contenu) })}</p>`
          + `<p>${colonnes} ${format === 'ods' ? MB.th('Il s\'ouvre avec LibreOffice.') : MB.th('Il s\'ouvre avec Excel (ou LibreOffice).')}</p>`,
        boutons: `<button type="button" data-action="sauv-montrer">${MB.th('Montrer le fichier')}</button>`,
      });
    });
  }

  // « Revenir à celle-ci… » : d'abord une question qui dit ce qui sera perdu, juste sous la ligne
  function demanderRevenir(i) {
    fermerQuestion();
    const s = liste[i];
    const tr = champ('sauv-liste').querySelector(`tr[data-i="${i}"]`);
    if (!s || !tr) return;
    const maintenant = MB.app.compteurs();
    const difference = maintenant != null && s.livres != null && maintenant !== s.livres
      ? ` ${MB.t('Vous avez aujourd\'hui {n} livres ; cette sauvegarde en a {avant}.', { n: nbFr(maintenant), avant: nbFr(s.livres) })}` : '';
    tr.insertAdjacentHTML('afterend', `<tr class="confirm-ligne"><td colspan="4"><div class="confirmation" role="alertdialog" aria-labelledby="sauv-question">
      <p id="sauv-question">${MB.th('Revenir à la sauvegarde {quand} ? Tout ce que vous avez fait depuis sera perdu.', { quand: esc(quandDu(s.quand)) })}${esc(difference)}
        ${MB.th('Une sauvegarde de maintenant est faite avant, au cas où.')}</p>
      <button type="button" class="danger plein" data-action="sauv-oui" data-i="${i}">${MB.th('Oui, revenir à cette sauvegarde')}</button>
      <button type="button" data-action="sauv-non">${MB.th('Non')}</button></div></td></tr>`);
    const q = champ('sauv-liste').querySelector('.confirm-ligne');
    q.scrollIntoView({ block: 'nearest' });
    q.querySelector('[data-action="sauv-non"]').focus({ preventScroll: true });
  }
  // Fermer la question ; avec retour = true, le focus revient sur son bouton « Revenir à celle-ci… »
  function fermerQuestion({ retour = false } = {}) {
    const q = champ('sauv-liste').querySelector('.confirm-ligne');
    const bouton = q && q.previousElementSibling && q.previousElementSibling.querySelector('button[data-action="sauv-revenir"]');
    champ('sauv-liste').querySelectorAll('.confirm-ligne').forEach(x => x.remove());
    if (retour && bouton) bouton.focus();
  }

  function revenir(b, i) {
    const s = liste[i];
    return occuper(b, async () => {
      const r = await appeler('restaurerSauvegarde', { nom: s.nom, ou: s.ou });
      if (r.erreur) { fermerQuestion(); montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
      // Tout a changé : la liste est relue ; ce qui était commencé (un ajout, une pile) est oublié
      MB.formulaire.oublierBrouillon();
      MB.pile.abandonner();
      await MB.app.recharger();
      await ouvrir({
        html: `<p>${MB.th('<strong>✓ C\'est fait : vos livres sont revenus comme dans la sauvegarde {quand}</strong> ({livres}).', { quand: esc(quandDu(s.quand)), livres: esc(MB.tn(r.apres, '{n} livre', '{n} livres')) })}</p>`
          + `<p>${MB.th('Si ce n\'était pas la bonne, la sauvegarde faite juste avant ce retour en arrière est en haut de la liste (« avant un retour en arrière ») : vous pouvez y revenir. « ↶ Défaire » ne remonte pas plus loin que ce retour en arrière.')}</p>`,
      });
    });
  }

  // ---------------------------------------------------------------- reprendre son tableur à jour
  const zoneReprise = html => {
    const z = champ('reprise-zone');
    z.innerHTML = html;
    const m = z.firstElementChild;
    if (m) { m.scrollIntoView({ block: 'nearest' }); if (m.tabIndex < 0) m.tabIndex = -1; m.focus({ preventScroll: true }); }
  };
  const erreurReprise = texte => zoneReprise(`<div class="message attention" role="status"><p><strong>${esc(texte)}</strong></p>
    <div class="boutons"><button type="button" data-action="reprise-fermer">${MB.th('Fermer ce message')}</button></div></div>`);

  // Depuis la petite visite : l'écran « Sauvegardes », puis la fenêtre de Windows pour choisir le tableur
  async function ouvrirReprise() {
    await ouvrir();
    champ('reprise-choisir').scrollIntoView({ block: 'center' });
    choisirTableur(champ('reprise-choisir'));
  }

  // « Choisir mon tableur… » : la fenêtre de Windows « Ouvrir », puis une question qui dit ce qui sera remplacé
  function choisirTableur(b) {
    return occuper(b, async () => {
      const r = await appeler('choisirTableur');
      if (r.erreur) { erreurReprise(r.erreur); return; }
      if (r.annule) return;
      // « (dont 2 livres ajoutés : « … », « … »…) » : les titres sont assemblés ici
      const titres = r.titres && r.titres.length ? `${r.titres.map(t => `« ${esc(MB.court(t, 50))} »`).join(', ')}${r.ajouts > r.titres.length ? '…' : ''}` : '';
      const dont = r.ajouts ? ` ${titres
        ? MB.tnh(r.ajouts, '(dont {n} livre ajouté : {titres})', '(dont {n} livres ajoutés : {titres})', { titres })
        : MB.tnh(r.ajouts, '(dont {n} livre ajouté)', '(dont {n} livres ajoutés)')}` : '';
      const perte = r.total
        ? `<p>⚠ ${MB.tnh(r.total, '<strong>Vous avez déjà fait {n} changement dans le logiciel{dont}</strong> : il serait remplacé par votre tableur.',
          '<strong>Vous avez déjà fait {n} changements dans le logiciel{dont}</strong> : ils seraient remplacés par votre tableur.', { dont })}</p>` : '';
      zoneReprise(`<div class="confirmation" role="alertdialog" aria-labelledby="reprise-question" tabindex="-1">
          <p id="reprise-question">${MB.th('Reprendre le tableur « {nom} » ? Vos livres seront remplacés par ceux de ce tableur.', { nom: esc(r.nom) })}
            ${MB.th('Une sauvegarde de maintenant est faite avant, au cas où.')}</p>${perte}
          ${r.resumes4e ? `<p>⚠ ${MB.tnh(r.resumes4e, '<strong>{n} résumé venu de vos fichiers de 4e de couverture sera effacé</strong> : vous pourrez reprendre vos 4e de couverture juste après.', '<strong>{n} résumés venus de vos fichiers de 4e de couverture seront effacés</strong> : vous pourrez reprendre vos 4e de couverture juste après.')}</p>` : ''}
          <button type="button" class="danger plein" data-action="reprise-oui">${MB.th('Oui, reprendre ce tableur')}</button>
          <button type="button" data-action="reprise-non">${MB.th('Non')}</button></div>`);
      champ('reprise-zone').querySelector('[data-action="reprise-non"]').focus({ preventScroll: true });
    });
  }

  function reprendre(b) {
    return occuper(b, async () => {
      zoneReprise(`<div class="message" role="status"><p><strong>${MB.th('Je relis votre tableur…')}</strong> ${MB.th('Cela prend environ une demi-minute.')}
        ${MB.th('Votre tableur n\'est pas modifié.')}</p><progress class="attente" aria-label="${MB.th('Lecture en cours')}"></progress></div>`);
      const r = await appeler('reprendreTableur');
      if (r.erreur) { erreurReprise(r.erreur); return; }
      // Tout a changé : la liste est relue ; ce qui était commencé (un ajout, une pile) est oublié
      MB.formulaire.oublierBrouillon();
      MB.pile.abandonner();
      await MB.app.recharger();
      const diff = r.apres - r.avant;
      zoneReprise(`<div class="message" role="status">
          <p>${MB.th('<strong>✓ C\'est fait : {livres}</strong>, lus dans « {fichier} »', { livres: esc(MB.tn(r.apres, '{n} livre', '{n} livres')), fichier: esc(r.fichier) })}
            ${diff > 0 ? MB.th('(avant : {avant}, soit {n} de plus).', { avant: esc(nbFr(r.avant)), n: esc(nbFr(Math.abs(diff))) })
              : diff < 0 ? MB.th('(avant : {avant}, soit {n} de moins).', { avant: esc(nbFr(r.avant)), n: esc(nbFr(Math.abs(diff))) })
                : MB.th('(avant : {avant}, le même nombre).', { avant: esc(nbFr(r.avant)) })}</p>
          ${MB.premierLancement.texteAClasser(r, { voir: true })}
          ${r.sauvegardeAvant ? `<p>${MB.th('La sauvegarde faite juste avant est dans la liste plus bas (« avant un import ») : vous pouvez y revenir. « ↶ Défaire » ne remonte pas plus loin que cette reprise.')}</p>` : ''}
          <div class="boutons"><button type="button" data-action="reprise-fermer">${MB.th('Fermer ce message')}</button></div></div>`);
      const e = await rafraichirLigne();
      rendreEtat(e && !e.erreur ? e : null);
      const l = await appeler('listeSauvegardes');
      liste = Array.isArray(l) ? l : [];
      rendreListe();
    });
  }

  // ---------------------------------------------------------------- le rapport de dépannage
  // (aussi appelé depuis l'écran du premier lancement, avec sa propre zone de message)
  function preparerRapport(b, zone = champ('rapport-zone')) {
    return occuper(b, async () => {
      const r = await appeler('preparerRapport');
      zone.innerHTML = r.erreur
        ? `<div class="message attention" role="status" tabindex="-1"><p><strong>${esc(r.erreur)}</strong></p></div>`
        : `<div class="message" role="status" tabindex="-1"><p>${MB.th('<strong>✓ Rapport prêt : « {nom} »</strong>, dans vos Documents.', { nom: esc(r.nom) })}</p>
            <p>${MB.th('Envoyez-le à la personne qui vous aide, par exemple en pièce jointe d\'un courriel.')}</p>
            <div class="boutons"><button type="button" data-action="rapport-montrer">${MB.th('Montrer le fichier')}</button></div></div>`;
      const m = zone.firstElementChild;
      m.scrollIntoView({ block: 'nearest' });
      m.focus({ preventScroll: true });
    });
  }

  // ---------------------------------------------------------------- les événements
  champ('ligne-sauvegarde').addEventListener('click', () => MB.app.changerOnglet('sauvegardes'));
  champ('sauv-maintenant').addEventListener('click', e => sauvegarder(e.currentTarget));
  champ('sauv-dossier').addEventListener('click', e => choisirDossier(e.currentTarget));
  champ('export-ods').addEventListener('click', e => exporter(e.currentTarget, 'ods'));
  champ('export-xlsx').addEventListener('click', e => exporter(e.currentTarget, 'xlsx'));
  champ('reprise-choisir').addEventListener('click', e => choisirTableur(e.currentTarget));
  champ('rapport-preparer').addEventListener('click', e => preparerRapport(e.currentTarget));
  // « Montrer le fichier » du rapport : aussi depuis l'écran du premier lancement
  document.addEventListener('click', e => { if (e.target.closest('button[data-action="rapport-montrer"]')) appeler('montrerRapport'); });
  champ('vue-sauvegardes').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    const i = Number(b.dataset.i);
    switch (b.dataset.action) {
      case 'sauv-revenir': demanderRevenir(i); break;
      case 'sauv-non': fermerQuestion({ retour: true }); break;
      case 'sauv-oui': revenir(b, i); break;
      case 'sauv-fermer': montrerMessage(null); champ('sauvegardes-titre').focus(); break;
      case 'sauv-montrer': appeler('montrerExport'); break;
      case 'reprise-oui': reprendre(b); break;
      case 'reprise-non': champ('reprise-zone').innerHTML = ''; champ('reprise-choisir').focus(); break;
      case 'reprise-fermer': champ('reprise-zone').innerHTML = ''; champ('reprise-choisir').focus(); break;
      default:
    }
  });
  champ('vue-sauvegardes').addEventListener('keydown', e => {
    if (e.key === 'Escape' && champ('sauv-liste').querySelector('.confirm-ligne')) { e.preventDefault(); fermerQuestion({ retour: true }); }
    else if (e.key === 'Escape' && champ('reprise-zone').querySelector('.confirmation')) { e.preventDefault(); champ('reprise-zone').innerHTML = ''; champ('reprise-choisir').focus(); }
  });
  // La ligne du haut suit les sauvegardes faites toutes seules (à l'heure, chaque jour)
  setInterval(rafraichirLigne, DIX_MINUTES);

  // L'état et la liste des sauvegardes, sans effacer ce qui est affiché (après « Reprendre mes 4e de couverture »)
  async function rafraichirListe() {
    const e = await rafraichirLigne();
    rendreEtat(e && !e.erreur ? e : null);
    const l = await appeler('listeSauvegardes');
    liste = Array.isArray(l) ? l : [];
    rendreListe();
  }

  MB.ecranSauvegardes = { ouvrir, majLigne, ouvrirReprise, preparerRapport, rafraichirListe };
})();
