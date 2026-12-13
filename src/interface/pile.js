'use strict';
// Une pile de livres, au retour de brocante (maquettes 2, 3 et 4 du cadrage) :
//   1. ce qui est pareil pour toute la pile (le type, la date, le prix, le genre), rempli une seule fois ;
//   2. les livres un par un, dans le formulaire de formulaire.js : chacun est écrit dès « Ranger » ;
//   3. la fin : leur place, dans l'ordre des étagères, et « Défaire toute la pile ».
// Tous les livres d'une pile portent le même « groupe » dans l'historique : « Défaire » les défait ensemble
// une fois la pile terminée. Pendant qu'on la tape, « Défaire » enlève seulement le dernier livre.

(function () {
  const { esc, nbFr, pl, appeler, aujourdhui, lirePrix } = MB;
  const champ = id => document.getElementById(id);

  // La pile en cours : { groupe, type, dateAchat, prix: { meme, texte, centimes }, genreId,
  //                      livres: [{ id, titre, auteur, achat }], brouillon }
  let pile = null;
  let finie = null; // la dernière pile terminée, pour l'écran de fin
  let enCours = false;

  const typeChoisi = () => document.querySelector('input[name="pile-type"]:checked').value;
  const prixChoisi = () => document.querySelector('input[name="pile-prix"]:checked').value;

  // ---------------------------------------------------------------- 1. ce qui est pareil pour toute la pile
  function ouvrir() {
    if (pile) { MB.formulaire.ouvrirPile(pile); return; } // une pile commencée : on la reprend où elle en était
    remplirDebut({ type: 'papier', dateAchat: aujourdhui(), prix: { meme: true, texte: '' }, genreId: null });
    champ('pile-commencer').textContent = MB.t('Commencer : livre 1 →');
    montrerDebut();
  }

  // Depuis « Livre N de la pile » : changer ce qui est commun (pour les livres suivants)
  function changer() {
    remplirDebut(pile);
    champ('pile-commencer').textContent = MB.t('Continuer : livre {n} →', { n: pile.livres.length + 1 });
    montrerDebut();
  }

  function remplirDebut(r) {
    document.querySelectorAll('input[name="pile-type"]').forEach(x => { x.checked = x.value === r.type; });
    champ('pile-date').value = r.dateAchat || '';
    document.querySelectorAll('input[name="pile-prix"]').forEach(x => { x.checked = x.value === (r.prix.meme ? 'meme' : 'chacun'); });
    champ('pile-montant').value = r.prix.texte || '';
    // Les genres, dans l'ordre de son classement (les mêmes que dans le formulaire) ; la première ligne
    // (« — Choisir un genre — » dans le formulaire) devient « — au cas par cas — », dans toutes les langues
    champ('pile-genre').innerHTML = champ('f-genre').innerHTML;
    const aucun = champ('pile-genre').options[0];
    if (aucun && aucun.value === '') aucun.textContent = MB.t('— au cas par cas —');
    champ('pile-genre').value = r.genreId || '';
  }

  function majChamps() {
    const envie = typeChoisi() === 'envie';
    champ('pile-champ-date').hidden = envie;
    champ('pile-champ-prix').hidden = envie;
    champ('pile-champ-montant').hidden = prixChoisi() !== 'meme';
  }

  function effacerErreurs() {
    champ('pile-erreurs').hidden = true;
    champ('pile-erreurs').innerHTML = '';
    champ('err-pile-montant').textContent = '';
    champ('pile-montant').removeAttribute('aria-invalid');
  }

  function montrerDebut() {
    effacerErreurs();
    majChamps();
    MB.app.montrerEcran('pile-debut');
    window.scrollTo({ top: 0 });
    document.querySelector('input[name="pile-type"]:checked').focus();
  }

  function commencer(e) {
    e.preventDefault();
    effacerErreurs();
    const type = typeChoisi();
    const meme = prixChoisi() === 'meme';
    const texte = champ('pile-montant').value.trim();
    const prix = lirePrix(meme && type !== 'envie' ? texte : '');
    if (!prix.ok) {
      champ('err-pile-montant').textContent = MB.t('Le prix doit être un nombre, par exemple 1,50.');
      champ('pile-montant').setAttribute('aria-invalid', 'true');
      champ('pile-erreurs').innerHTML = `<p>${MB.th('Le prix doit être un nombre, par exemple 1,50 (ou laissez la case vide).')}</p>`;
      champ('pile-erreurs').hidden = false;
      champ('pile-montant').focus();
      return;
    }
    const reglages = {
      type,
      dateAchat: type === 'envie' ? '' : champ('pile-date').value,
      prix: { meme, texte: meme ? texte : '', centimes: meme ? prix.centimes : null },
      genreId: Number(champ('pile-genre').value) || null,
    };
    if (pile) Object.assign(pile, reglages);
    else pile = { groupe: `pile-${Date.now()}`, ...reglages, livres: [], brouillon: null };
    garder();
    MB.formulaire.ouvrirPile(pile);
  }

  // ---------------------------------------------------------------- la pile en cours, gardée dans la base
  // (reprise même après une coupure de courant : voir app.js au démarrage)
  function garder() {
    appeler('garderBrouillon', 'pile', pile ? {
      groupe: pile.groupe, type: pile.type, dateAchat: pile.dateAchat, prix: pile.prix, genreId: pile.genreId,
      livres: pile.livres, brouillon: pile.brouillon,
    } : null);
  }

  /** Au démarrage : la pile en cours avant la fermeture (ou une coupure). Renvoie la pile, ou null. */
  function reprendre(p) {
    if (!p || typeof p.groupe !== 'string' || !/^pile-\d{10,16}$/.test(p.groupe) || !['papier', 'numerique', 'envie'].includes(p.type)) return null;
    const prix = p.prix && typeof p.prix === 'object' ? p.prix : {};
    pile = {
      groupe: p.groupe,
      type: p.type,
      dateAchat: typeof p.dateAchat === 'string' ? p.dateAchat : '',
      prix: { meme: !!prix.meme, texte: String(prix.texte ?? ''), centimes: Number.isInteger(prix.centimes) ? prix.centimes : null },
      genreId: Number(p.genreId) || null,
      // Seulement les livres qui sont encore là
      livres: (Array.isArray(p.livres) ? p.livres : []).filter(x => x && Number.isInteger(x.id) && MB.app.livre(x.id))
        .map(x => ({ id: x.id, titre: String(x.titre ?? ''), auteur: String(x.auteur ?? ''), achat: !!x.achat })),
      brouillon: p.brouillon && typeof p.brouillon === 'object' && p.brouillon.donnees ? p.brouillon : null,
    };
    return pile;
  }

  function annulerDebut() {
    if (pile) MB.formulaire.ouvrirPile(pile); // on revient au livre en cours
    else MB.app.quitterFormulaire();
  }

  // ---------------------------------------------------------------- 2. un livre rangé (ou acheté), ou défait
  const placeCourte = l => {
    const { nomGenre, nomPays } = MB.app.noms();
    const ou = `${nomGenre.get(l.genreId)} › ${nomPays.get(l.paysId)}`;
    return l.type === 'papier' ? MB.t('place n° {n} sur l\'étagère ({ou})', { n: nbFr(l.n.papier), ou }) : MB.t('classé dans {ou}', { ou });
  };

  async function range(livre, { dernier = false } = {}) {
    pile.livres.push(livre);
    pile.brouillon = null;
    if (!dernier) garder();
    const ok = await MB.app.recharger();
    if (dernier) { finir(); return; }
    const l = ok ? MB.app.livre(livre.id) : null;
    const v = { n: pile.livres.length, titre: esc(livre.titre), auteur: esc(livre.auteur), place: l ? esc(placeCourte(l)) : '' };
    const phrase = l
      ? (livre.achat
        ? MB.th('<strong>✓ Livre {n} rangé :</strong> « {titre} » de {auteur}, {place} (il était sur votre liste d\'envies).', v)
        : MB.th('<strong>✓ Livre {n} rangé :</strong> « {titre} » de {auteur}, {place}.', v))
      : (livre.achat
        ? MB.th('<strong>✓ Livre {n} rangé :</strong> « {titre} » de {auteur} (il était sur votre liste d\'envies).', v)
        : MB.th('<strong>✓ Livre {n} rangé :</strong> « {titre} » de {auteur}.', v));
    MB.formulaire.suivant(`<p>${phrase}</p>`);
  }

  // « Oui, je viens de l'acheter » : le livre de la liste d'envies rejoint la pile
  async function acheter(id, details) {
    if (enCours) return;
    enCours = true;
    try {
      const r = await appeler('marquerAchete', id, details, pile.groupe);
      if (r.erreur) { MB.formulaire.montrerErreur(r.erreur); return; }
      await range({ id, titre: r.titre, auteur: r.auteur, achat: true });
    } finally {
      enCours = false;
    }
  }

  // Après un « Défaire » d'un livre de la pile en cours : il n'en fait plus partie
  function retirer(livreId) {
    if (!pile) return;
    const i = pile.livres.map(x => x.id).lastIndexOf(livreId);
    if (i >= 0) pile.livres.splice(i, 1);
    garder();
  }

  // « Défaire » pendant qu'on tape la pile : seulement le dernier livre, et on reste sur la pile
  async function defaireDernier() {
    if (enCours) return;
    enCours = true;
    try {
      const r = await appeler('defaire', { unSeul: true });
      await MB.app.recharger();
      if (r.erreur) { MB.formulaire.montrerMotPile(`<p>${esc(r.erreur)}</p>`, { attention: true }); return; }
      retirer(r.livreId);
      MB.formulaire.rafraichirPile();
      MB.formulaire.montrerMotPile(r.action === 'achat'
        ? `<p>${MB.th('<strong>↶ C\'est fait :</strong> « {titre} » est retiré de la pile et remis sur votre liste d\'envies.', { titre: esc(r.titre) })}</p>`
        : `<p>${MB.th('<strong>↶ C\'est fait :</strong> « {titre} » est retiré de la pile.', { titre: esc(r.titre) })}</p>`);
      champ('f-auteur').focus();
    } finally {
      enCours = false;
    }
  }

  // ---------------------------------------------------------------- 3. la fin : dans l'ordre des étagères
  function finir() {
    finie = pile;
    pile = null;
    garder();
    MB.app.majDefaire(); // « Défaire » porte maintenant sur toute la pile
    montrerFin();
  }

  function abandonner({ retour = false } = {}) {
    pile = null;
    garder();
    MB.app.majDefaire();
    if (retour) MB.app.quitterFormulaire();
  }

  function montrerFin() {
    const p = finie;
    const { nomGenre, nomPays } = MB.app.noms();
    const livres = p.livres.map(x => ({ x, l: MB.app.livre(x.id) })).filter(o => o.l).sort((a, b) => a.l.rang - b.l.rang);
    champ('pile-fin-titre').textContent = livres.length ? MB.tn(livres.length, '✓ {n} livre rangé', '✓ {n} livres rangés') : MB.t('Aucun livre dans cette pile');
    champ('pile-fin-intro').textContent = !livres.length ? ''
      : p.type === 'papier'
        ? MB.t('Voici leur place, dans l\'ordre de vos étagères, pour les ranger d\'un seul passage.')
        : MB.t('Voici où ils sont classés, dans l\'ordre de votre classement.');
    const place = l => (l.type === 'papier' ? MB.t('n° {n}', { n: nbFr(l.n.papier) }) : l.type === 'numerique' ? MB.t('numérique') : MB.t('à acheter'));
    champ('pile-fin-liste').innerHTML = !livres.length ? '' : `<table class="table-pile">
      <caption class="sr">${MB.th('Les livres de la pile, dans l\'ordre de vos étagères')}</caption>
      <colgroup><col class="p-place"><col class="p-ou"><col class="p-auteur"><col></colgroup>
      <thead><tr><th scope="col">${MB.th('Place')}</th><th scope="col">${MB.th('Genre › pays')}</th><th scope="col">${MB.th('Auteur')}</th><th scope="col">${MB.th('Titre')}</th></tr></thead>
      <tbody>${livres.map(({ x, l }) => `<tr><td class="num">${esc(place(l))}</td>`
        + `<td class="ou">${esc(nomGenre.get(l.genreId))} › ${esc(nomPays.get(l.paysId))}</td>`
        + `<td class="auteur">${esc(l.auteur)}</td><td>${esc(l.titre)}`
        + `${x.achat ? ` <span class="badge etait-envie">${MB.th('était sur la liste d\'envies')}</span>` : ''}</td></tr>`).join('')}</tbody></table>`;
    // « Défaire toute la pile » : seulement si rien d'autre n'a été fait depuis
    const d = MB.app.defaireEnAttente();
    champ('pile-fin-defaire').hidden = !(livres.length && d && d.groupe === p.groupe);
    // Les protège-livres de ses livres papier (étape 8)
    const papier = livres.filter(o => o.l.type === 'papier').map(o => o.l.id);
    champ('pile-fin-protege').hidden = !papier.length;
    champ('pile-fin-protege').textContent = papier.length === livres.length ? MB.t('Faire les protège-livres de cette pile')
      : MB.tn(papier.length, 'Faire les protège-livres de cette pile ({n} livre papier)', 'Faire les protège-livres de cette pile ({n} livres papier)');
    champ('pile-fin-protege').dataset.ids = papier.join(',');
    champ('pile-fin-confirm').hidden = true;
    MB.app.montrerEcran('pile-fin');
    window.scrollTo({ top: 0 });
    champ('pile-fin-titre').focus();
  }

  function demanderDefaire() {
    const d = MB.app.defaireEnAttente();
    if (!d) return;
    champ('pile-fin-question').textContent = MB.tn(d.nb,
      'Vraiment défaire toute la pile ? Le livre de la pile sera retiré de vos listes (ceux qui venaient de la liste d\'envies y retournent). Pour les remettre, il faudrait les taper de nouveau.',
      'Vraiment défaire toute la pile ? Les {n} livres de la pile seront retirés de vos listes (ceux qui venaient de la liste d\'envies y retournent). Pour les remettre, il faudrait les taper de nouveau.');
    champ('pile-fin-confirm').hidden = false;
    champ('pile-fin-confirm').scrollIntoView({ block: 'nearest' });
    champ('pile-fin-non').focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- les événements
  champ('form-pile').addEventListener('submit', commencer);
  champ('form-pile').addEventListener('change', majChamps);
  champ('pile-montant').addEventListener('input', () => {
    champ('err-pile-montant').textContent = '';
    champ('pile-montant').removeAttribute('aria-invalid');
  });
  champ('pile-annuler').addEventListener('click', annulerDebut);
  champ('vue-pile-debut').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); annulerDebut(); }
  });
  champ('pile-fin-retour').addEventListener('click', () => MB.app.revenirALaListe());
  champ('pile-fin-autre').addEventListener('click', ouvrir);
  champ('pile-fin-protege').addEventListener('click', () => {
    const ids = champ('pile-fin-protege').dataset.ids.split(',').map(Number).filter(Boolean);
    if (ids.length) MB.protege.ajouterEtOuvrir(ids);
  });
  champ('pile-fin-defaire').addEventListener('click', demanderDefaire);
  champ('pile-fin-non').addEventListener('click', () => { champ('pile-fin-confirm').hidden = true; champ('pile-fin-defaire').focus(); });
  champ('pile-fin-oui').addEventListener('click', () => MB.app.defaire({ confirme: true }));
  champ('vue-pile-fin').addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (!champ('pile-fin-confirm').hidden) { champ('pile-fin-confirm').hidden = true; champ('pile-fin-defaire').focus(); return; }
    MB.app.revenirALaListe();
  });

  MB.pile = {
    ouvrir, changer, range, acheter, retirer, defaireDernier, finir, abandonner, demanderDefaire, garder, reprendre,
    enCours: () => !!pile,
    groupe: () => (pile ? pile.groupe : null),
  };
})();
