'use strict';
// L'écran « Mon classement » (maquette 6) : ses genres, ses zones et ses pays, dans l'ordre de ses étagères.
// Des boutons « Monter » et « Descendre » (pas de glisser-déposer), « Renommer », « + Ajouter », et
// « Supprimer » seulement pour ce qui est vide. Chaque changement est écrit tout de suite et se défait.

(function () {
  const { esc, appeler } = MB;
  const champ = id => document.getElementById(id);
  let partie = 'genres';      // genres, ou zones (et leurs pays)
  let edition = null;         // { sorte, id, quoi: 'renommer' | 'zone' } : la ligne ouverte pour un changement
  let ajout = null;           // { sorte, zoneId } : le petit formulaire « + Ajouter » ouvert
  let messageLigne = null;    // { sorte, id, html, attention, boutons } : le message affiché sous une ligne
  let enCours = false;

  function ouvrir(message = null) {
    MB.app.montrerEcran('mon-classement');
    edition = null;
    ajout = null;
    messageLigne = null;
    rendre();
    montrerMessage(message);
    window.scrollTo({ top: 0 });
    if (!message) champ('classement-titre').focus({ preventScroll: true });
  }

  function montrerMessage(m) {
    const boite = champ('message-classement');
    boite.innerHTML = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status">${m.html}
      <div class="boutons">${m.boutons || ''}<button type="button" data-action="cl-fermer-message">${MB.th('Fermer ce message')}</button></div></div>` : '';
  }

  // Le nombre de livres (toutes ses listes) par genre, par pays et par zone
  function compter() {
    const D = MB.app.donnees();
    const parGenre = new Map();
    const parPays = new Map();
    for (const l of D.livres) {
      parGenre.set(l.genreId, (parGenre.get(l.genreId) || 0) + 1);
      parPays.set(l.paysId, (parPays.get(l.paysId) || 0) + 1);
    }
    const parZone = new Map();
    for (const p of D.pays) parZone.set(p.zoneId, (parZone.get(p.zoneId) || 0) + (parPays.get(p.id) || 0));
    return { parGenre, parPays, parZone };
  }

  const bouton = (action, sorte, id, texte, { desactive = false, classe = '' } = {}) =>
    `<button type="button" class="petit${classe}" data-action="${action}" data-sorte="${sorte}" data-id="${id}"${desactive ? ' disabled' : ''}>${texte}</button>`;

  // Une ligne : son nom (ou la case pour le renommer), son nombre de livres, ses boutons
  function ligne(sorte, x, i, nb, total, { zones = null, nbPays = 0 } = {}) {
    const ouverte = edition && edition.sorte === sorte && edition.id === x.id;
    let nom = `<span class="nom">${i + 1}. ${esc(x.nom)} <span class="doux">· ${nb ? MB.tnh(nb, '{n} livre', '{n} livres') : MB.th('aucun livre')}</span></span>`;
    if (ouverte && edition.quoi === 'renommer') {
      nom = `<span class="nom"><label class="sr" for="cl-nom">${MB.th('Nouveau nom')}</label><input id="cl-nom" class="cl-input" value="${esc(x.nom)}">
        ${bouton('cl-renommer-ok', sorte, x.id, MB.th('Valider le nom'), { classe: ' principal' })} ${bouton('cl-annuler', sorte, x.id, MB.th('Annuler'))}</span>`;
    }
    if (ouverte && edition.quoi === 'zone') {
      nom += `<span class="nom"><label for="cl-zone">${MB.th('Déplacer dans la zone :')}</label> <select id="cl-zone" class="cl-input">${zones.map(z =>
        `<option value="${z.id}"${z.id === x.zoneId ? ' selected' : ''}>${esc(z.nom)}</option>`).join('')}</select>
        ${bouton('cl-zone-ok', sorte, x.id, MB.th('Déplacer'), { classe: ' principal' })} ${bouton('cl-annuler', sorte, x.id, MB.th('Annuler'))}</span>`;
    }
    // « Supprimer » est sur chaque ligne : s'il n'est pas vide, un message explique pourquoi on ne peut pas
    const boutons = ouverte ? '' : [
      bouton('cl-renommer', sorte, x.id, MB.th('Renommer')),
      bouton('cl-monter', sorte, x.id, MB.th('Monter'), { desactive: i === 0 }),
      bouton('cl-descendre', sorte, x.id, MB.th('Descendre'), { desactive: i === total - 1 }),
      sorte === 'pays' ? bouton('cl-changer-zone', sorte, x.id, MB.th('Changer de zone…')) : '',
      bouton('cl-supprimer', sorte, x.id, MB.th('Supprimer'), { classe: ' danger' }),
    ].join(' ');
    const m = messageLigne && messageLigne.sorte === sorte && messageLigne.id === x.id ? messageLigne : null;
    const message = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}
      <div class="boutons">${m.boutons || ''}${m.question ? '' : `<button type="button" data-action="cl-fermer-message">${MB.th('Fermer ce message')}</button>`}</div></div>` : '';
    return `<div class="ligne-classement">${nom}<span class="boutons-classement">${boutons}</span></div>${message}`;
  }

  // Le petit formulaire « + Ajouter » : un nom, et où le placer
  function formulaireAjout(sorte, liste, zoneId = '') {
    const nom = sorte === 'genre' ? MB.th('Nouveau genre :') : sorte === 'zone' ? MB.th('Nouvelle zone :') : MB.th('Nouveau pays :');
    return `<div class="ajout-classement">
      <label for="cl-nouveau">${nom}</label> <input id="cl-nouveau" class="cl-input" autocomplete="off">
      <label for="cl-apres">${MB.th('à placer')}</label> <select id="cl-apres" class="cl-input"><option value="0">${MB.th('en premier')}</option>${liste.map(x =>
        `<option value="${x.id}"${x === liste[liste.length - 1] ? ' selected' : ''}>${MB.th('après « {nom} »', { nom: esc(x.nom) })}</option>`).join('')}</select>
      <button type="button" class="principal" data-action="cl-ajouter-ok" data-sorte="${sorte}" data-zone="${zoneId}">${MB.th('Ajouter')}</button>
      <button type="button" data-action="cl-ajouter-annuler">${MB.th('Annuler')}</button>
      <p class="erreur-ajout" id="cl-ajout-erreur" role="alert"></p></div>`;
  }

  function rendre() {
    const D = MB.app.donnees();
    const { parGenre, parPays, parZone } = compter();
    document.querySelectorAll('.onglet-classement').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.partie === partie)));
    let h = '';
    if (partie === 'genres') {
      h = `<ol class="liste-classement">${D.genres.map((g, i) => `<li data-sorte="genre" data-id="${g.id}">${ligne('genre', g, i, parGenre.get(g.id) || 0, D.genres.length)}</li>`).join('')}</ol>`;
      h += ajout && ajout.sorte === 'genre' ? formulaireAjout('genre', D.genres)
        : `<p><button type="button" class="principal" data-action="cl-ajouter" data-sorte="genre">${MB.th('+ Ajouter un genre')}</button></p>`;
    } else {
      h = `<ol class="liste-classement zones">${D.zones.map((z, i) => {
        const pays = D.pays.filter(p => p.zoneId === z.id);
        const sousListe = `<ol class="liste-classement pays">${pays.map((p, j) => `<li data-sorte="pays" data-id="${p.id}">${ligne('pays', p, j, parPays.get(p.id) || 0, pays.length, { zones: D.zones })}</li>`).join('')}</ol>`;
        const ajoutPays = ajout && ajout.sorte === 'pays' && ajout.zoneId === z.id ? formulaireAjout('pays', pays, z.id)
          : `<p class="ajout-pays"><button type="button" data-action="cl-ajouter" data-sorte="pays" data-zone="${z.id}">${MB.th('+ Ajouter un pays dans « {zone} »', { zone: esc(z.nom) })}</button></p>`;
        return `<li class="zone" data-sorte="zone" data-id="${z.id}">${ligne('zone', z, i, parZone.get(z.id) || 0, D.zones.length, { nbPays: pays.length })}${sousListe}${ajoutPays}</li>`;
      }).join('')}</ol>`;
      h += ajout && ajout.sorte === 'zone' ? formulaireAjout('zone', D.zones)
        : `<p><button type="button" class="principal" data-action="cl-ajouter" data-sorte="zone">${MB.th('+ Ajouter une zone')}</button></p>`;
    }
    champ('classement-liste').innerHTML = h;
  }

  /**
   * Après un changement : la liste est relue ; le message dit ce qui a été fait, juste sous la ligne concernée
   * (ligne = { sorte, id }) ou, si elle n'existe plus, en haut ; le focus revient au même endroit.
   */
  async function apres(r, html, focus, ligneCible = null) {
    if (r.erreur) {
      if (ligneCible) { messageLigne = { ...ligneCible, html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }; rendre(); }
      else { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); rendre(); }
      const b = focus && champ('classement-liste').querySelector(focus);
      if (b) b.focus();
      return;
    }
    edition = null;
    ajout = null;
    await MB.app.recharger();
    const m = r.inchange ? { html: `<p>${MB.th('Rien n\'a changé.')}</p>` } : { html, boutons: `<button type="button" data-action="defaire">${MB.th('↶ Défaire ce changement')}</button>` };
    messageLigne = ligneCible ? { ...ligneCible, ...m } : null;
    rendre();
    montrerMessage(ligneCible ? null : m);
    if (!ligneCible) champ('message-classement').scrollIntoView({ block: 'nearest' });
    // « Monter » devenu impossible (il est premier) : le focus va sur un autre bouton de la même ligne
    let cible = focus && champ('classement-liste').querySelector(focus);
    if (cible && cible.disabled) cible = cible.parentElement.querySelector('button:not([disabled])');
    if (cible) cible.focus();
    const sous = champ('classement-liste').querySelector('.ligne-classement + .message');
    if (sous) sous.scrollIntoView({ block: 'nearest' });
  }

  async function agir(b) {
    if (enCours) return;
    const { action, sorte } = b.dataset;
    const id = Number(b.dataset.id);
    const sel = (a, i = id) => `button[data-action="${a}"][data-sorte="${sorte}"][data-id="${i}"]`;
    switch (action) {
      case 'cl-renommer': case 'cl-changer-zone':
        edition = { sorte, id, quoi: action === 'cl-renommer' ? 'renommer' : 'zone' };
        ajout = null;
        rendre();
        (champ('cl-nom') || champ('cl-zone')).focus();
        if (champ('cl-nom')) champ('cl-nom').select();
        return;
      case 'cl-annuler':
        edition = null;
        rendre();
        champ('classement-liste').querySelector(sel('cl-renommer'))?.focus();
        return;
      case 'cl-ajouter':
        ajout = { sorte, zoneId: Number(b.dataset.zone) || null };
        edition = null;
        rendre();
        champ('cl-nouveau').focus();
        return;
      case 'cl-ajouter-annuler':
        ajout = null;
        rendre();
        return;
      case 'cl-fermer-message':
        montrerMessage(null);
        if (messageLigne) {
          const l = messageLigne;
          messageLigne = null;
          rendre();
          champ('classement-liste').querySelector(`button[data-action="cl-renommer"][data-sorte="${l.sorte}"][data-id="${l.id}"]`)?.focus();
        }
        return;
      default:
    }
    enCours = true;
    try {
      if (action === 'cl-monter' || action === 'cl-descendre') {
        const r = await appeler('classementDeplacer', sorte, id, action === 'cl-monter' ? -1 : 1);
        const v = { nom: esc(r.nom), autre: esc(r.autre) };
        await apres(r, `<p>${r.monte ? MB.th('<strong>✓ « {nom} » monte d\'une place</strong> (avant « {autre} »).', v) : MB.th('<strong>✓ « {nom} » descend d\'une place</strong> (après « {autre} »).', v)}
          ${MB.th('Les n° sur l\'étagère ne changent pas.')}</p>`, sel(action), { sorte, id });
      } else if (action === 'cl-renommer-ok') {
        const r = await appeler('classementRenommer', sorte, id, champ('cl-nom').value);
        const v = { ancien: esc(r.ancien || ''), nom: esc(r.nom) };
        const phrase = sorte === 'genre' ? MB.th('✓ Le genre « {ancien} » s\'appelle maintenant « {nom} ».', v)
          : sorte === 'zone' ? MB.th('✓ La zone « {ancien} » s\'appelle maintenant « {nom} ».', v)
            : MB.th('✓ Le pays « {ancien} » s\'appelle maintenant « {nom} ».', v);
        await apres(r, `<p><strong>${phrase}</strong></p>`, sel('cl-renommer'), { sorte, id });
      } else if (action === 'cl-zone-ok') {
        const r = await appeler('classementChangerZone', id, Number(champ('cl-zone').value));
        await apres(r, `<p>${MB.th('<strong>✓ « {nom} » est maintenant dans la zone « {zone} »</strong>, à la fin.', { nom: esc(r.nom), zone: esc(r.zone) })}</p>`, sel('cl-changer-zone'), { sorte, id });
      } else if (action === 'cl-supprimer') {
        // Vide : une question d'abord, sous la ligne. Pas vide : le logiciel explique pourquoi on ne peut pas.
        const { parGenre, parPays } = compter();
        const D = MB.app.donnees();
        const vide = sorte === 'genre' ? !parGenre.get(id) : sorte === 'pays' ? !parPays.get(id) : !D.pays.some(p => p.zoneId === id);
        if (vide) {
          const x = (sorte === 'genre' ? D.genres : sorte === 'pays' ? D.pays : D.zones).find(y => y.id === id);
          const v = { nom: esc(x ? x.nom : '') };
          const question = sorte === 'genre' ? MB.th('Supprimer le genre « {nom} » ?', v)
            : sorte === 'zone' ? MB.th('Supprimer la zone « {nom} » ?', v) : MB.th('Supprimer le pays « {nom} » ?', v);
          const zone = sorte === 'zone';
          messageLigne = {
            sorte, id, attention: true, question: true,
            html: `<p><strong>${question}</strong> ${zone ? MB.th('Elle ne contient aucun pays.') : MB.th('Il ne contient aucun livre.')}
              ${zone ? MB.th('Vous pourrez la remettre avec « ↶ Défaire ».') : MB.th('Vous pourrez le remettre avec « ↶ Défaire ».')}</p>`,
            boutons: `<button type="button" class="danger plein" data-action="cl-supprimer-oui" data-sorte="${sorte}" data-id="${id}">${zone ? MB.th('Oui, la supprimer') : MB.th('Oui, le supprimer')}</button>`
              + `<button type="button" data-action="cl-fermer-message">${zone ? MB.th('Non, la garder') : MB.th('Non, le garder')}</button>`,
          };
          rendre();
          champ('classement-liste').querySelector('[data-action="cl-fermer-message"]')?.focus();
          return;
        }
        const r = await appeler('classementSupprimer', sorte, id);
        await apres(r, '', sel('cl-supprimer'), { sorte, id }); // le message explique, sous la ligne
      } else if (action === 'cl-supprimer-oui') {
        const r = await appeler('classementSupprimer', sorte, id);
        if (r.erreur) { await apres(r, '', sel('cl-supprimer'), { sorte, id }); return; } // pas vide : le message explique, sous la ligne
        const v = { nom: esc(r.nom) };
        const phrase = sorte === 'genre' ? MB.th('✓ Le genre « {nom} » est supprimé.', v)
          : sorte === 'zone' ? MB.th('✓ La zone « {nom} » est supprimée.', v) : MB.th('✓ Le pays « {nom} » est supprimé.', v);
        await apres(r, `<p><strong>${phrase}</strong></p>`, null);
      } else if (action === 'cl-ajouter-ok') {
        const r = await appeler('classementAjouter', sorte, { nom: champ('cl-nouveau').value, apresId: Number(champ('cl-apres').value), zoneId: Number(b.dataset.zone) || null });
        if (r.erreur) { champ('cl-ajout-erreur').textContent = r.erreur; champ('cl-nouveau').focus(); return; }
        const v = { nom: esc(r.nom) };
        const phrase = sorte === 'genre' ? MB.th('✓ Le genre « {nom} » est ajouté.', v)
          : sorte === 'zone' ? MB.th('✓ La zone « {nom} » est ajoutée.', v) : MB.th('✓ Le pays « {nom} » est ajouté.', v);
        await apres(r, `<p><strong>${phrase}</strong>
          ${sorte === 'zone' ? MB.th('Ajoutez-y ses pays avec « + Ajouter un pays ».') : MB.th('Vous le trouverez dans le formulaire « Ajouter un livre ».')}</p>`,
          `button[data-action="cl-renommer"][data-sorte="${sorte}"][data-id="${r.id}"]`, { sorte, id: r.id });
      }
    } finally {
      enCours = false;
    }
  }

  // ---------------------------------------------------------------- les événements
  document.querySelectorAll('.onglet-classement').forEach(b => b.addEventListener('click', () => {
    partie = b.dataset.partie;
    edition = null;
    ajout = null;
    messageLigne = null;
    montrerMessage(null);
    rendre();
  }));
  champ('vue-mon-classement').addEventListener('click', e => {
    const b = e.target.closest('button[data-action^="cl-"]');
    if (b) agir(b);
  });
  // Entrée valide le nom ; Échap ferme ce qui est ouvert
  champ('vue-mon-classement').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'cl-nom') { e.preventDefault(); champ('classement-liste').querySelector('[data-action="cl-renommer-ok"]')?.click(); }
    if (e.key === 'Enter' && (e.target.id === 'cl-nouveau' || e.target.id === 'cl-apres')) {
      e.preventDefault();
      champ('classement-liste').querySelector('[data-action="cl-ajouter-ok"]')?.click();
    }
    if (e.key === 'Escape' && (edition || ajout)) {
      e.preventDefault();
      const s = edition;
      edition = null;
      ajout = null;
      rendre();
      if (s) champ('classement-liste').querySelector(`button[data-action="cl-renommer"][data-sorte="${s.sorte}"][data-id="${s.id}"]`)?.focus();
    }
  });

  MB.monClassement = { ouvrir };
})();
