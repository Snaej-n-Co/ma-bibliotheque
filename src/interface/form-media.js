'use strict';
// Ajouter ou modifier un album ou un film (étape 16, docs/cadrage/12-films-musique.md).
// Comme pour ses livres : rien à « enregistrer » à part, tout est écrit dès « Ranger » ; « ↶ Défaire » remet comme avant ;
// « Vous l'avez déjà » quand il ressemble à un autre. Après « Ranger », on revient à sa liste (ou à sa fiche), le message sous sa ligne.
// Ce qu'elle a commencé est gardé (brouillon « media ») : après une coupure, ou si elle part sur un autre écran.

(function () {
  const { esc, appeler } = MB;
  const champ = id => document.getElementById(id);
  const val = id => (champ(id) ? champ(id).value : '');
  // Comme dans la base : sans accents, sans majuscules, sans ponctuation (« Jean-Pierre » = « Jean Pierre »)
  const cle = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]/g, '');
  const enPrenom = s => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

  let etatForm = null; // { sorte: 'album' | 'film', id (modifier) ou null, retour: 'musique' | 'films' | 'fiche', sale, genreAuto }
  let occupe = false;
  let connus = null;   // ce qu'elle a déjà : ses artistes (et leur genre), ses genres, ses réalisateurs
  let brouillon = null; // { sorte, id, retour, titre, champs }
  let minuterie = null;

  // [la valeur gardée dans la base, ce qu'elle lit] ; le libellé est traduit à l'affichage (la langue peut être choisie après le chargement)
  const SUPPORTS_MUSIQUE = () => [['CD', 'CD'], ['K7', MB.t('K7 (cassette)')], ['VINYLE33', MB.t('Vinyle 33 tours')], ['VINYLE45', MB.t('Vinyle 45 tours')], ['DVD', 'DVD']];
  // Les valeurs gardées dans la base (leur libellé : MB.films.support)
  const SUPPORTS_FILMS = ['', 'DVD', 'Blu-ray', 'Cassette vidéo', 'Numérique'];

  const radio = (nom, valeur, texte, coche) => `<label><input type="radio" name="${nom}" id="${nom}-${esc(valeur)}" value="${esc(valeur)}"${coche ? ' checked' : ''}> ${esc(texte)}</label>`;
  const caseTexte = (id, label, valeur, { aide = '', type = 'text', attrs = '' } = {}) => `<div class="champ">
      <label for="${id}">${esc(label)}</label>
      <input id="${id}" type="${type}" value="${esc(valeur ?? '')}" autocomplete="off" spellcheck="false" ${attrs}${aide ? ` aria-describedby="${id}-aide"` : ''}>
      ${aide ? `<p class="aide" id="${id}-aide">${esc(aide)}</p>` : ''}</div>`;
  const zoneTexte = (id, label, valeur, aide, lignes = 5) => `<div class="champ">
      <label for="${id}">${esc(label)}</label>
      <textarea id="${id}" rows="${lignes}" spellcheck="false" aria-describedby="${id}-aide">${esc(valeur ?? '')}</textarea>
      <p class="aide" id="${id}-aide">${esc(aide)}</p></div>`;
  const typeEtDate = v => `<fieldset class="type type-ligne"><legend>${MB.th('Vous l\'avez, ou vous souhaitez l\'acheter ?')}</legend>
      <div class="radios segments">${radio('fm-type', 'possede', MB.t('Je l\'ai'), v.type !== 'envie')}${radio('fm-type', 'envie', MB.t('Je souhaite l\'acheter'), v.type === 'envie')}</div></fieldset>`;

  /**
   * sorte : « album » ou « film » ; id : pour modifier (sinon, ajouter) ; retour : où revenir avec « Annuler » ;
   * prerempli : pour ajouter, ce qui est déjà connu (l'artiste, depuis sa fiche).
   */
  async function ouvrir(sorte, id = null, retour = null, prerempli = null) {
    let v = id == null && prerempli ? { ...prerempli } : {};
    if (id != null) {
      const r = await appeler(sorte === 'album' ? 'lireAlbum' : 'lireFilm', id);
      if (!r || r.erreur) return;
      v = r;
    }
    etatForm = { sorte, id, retour: retour || (sorte === 'album' ? 'musique' : 'films'), sale: false, genreAuto: false };
    // Le formulaire est prêt avant d'être montré (sinon, on verrait un instant l'ancien)
    const html = sorte === 'album' ? await formAlbum(v) : await formFilm(v);
    champ('form-media').innerHTML = html;
    champ('fm-form-titre').textContent = id == null ? (sorte === 'album' ? MB.t('Ajouter un album') : MB.t('Ajouter un film'))
      : (sorte === 'album' ? MB.t('Modifier un album') : MB.t('Modifier un film'));
    effacerErreurs();
    champ('fm-doublon').hidden = true;
    // Ce qu'elle avait commencé : on le remet
    const b = brouillon && brouillon.sorte === sorte && brouillon.id === id ? brouillon : null;
    if (b) {
      remplir(b.champs);
      etatForm.sale = true;
      if (!retour && b.retour) etatForm.retour = b.retour;
    }
    champ('fm-note-brouillon').hidden = !b;
    if (!b && v.artiste && id == null) artisteTape(); // son genre, comme si elle l'avait tapé
    majVisibles();
    MB.app.montrerEcran('form-media');
    window.scrollTo({ top: 0 });
    champ('fm-form-titre').focus({ preventScroll: true });
  }

  // Ce qui dépend d'un choix : le nouveau genre, le n° du CD d'un coffret, le groupe d'un film d'animation, les phrases d'aide
  function majVisibles() {
    if (champ('fm-nouveau-genre-champ')) champ('fm-nouveau-genre-champ').hidden = val('fm-genre') !== 'nouveau';
    if (champ('fm-disque-champ')) champ('fm-disque-champ').hidden = val('fm-support') !== 'coffret';
    if (champ('fm-groupe-champ')) champ('fm-groupe-champ').hidden = !champ('fm-sorte-animation')?.checked;
    majAides();
  }

  // ---------------------------------------------------------------- un album
  async function formAlbum(v) {
    const m = await appeler('musique');
    const genres = m && m.genres ? m.genres : [];
    const albums = m && m.albums ? m.albums : [];
    // Ses artistes, écrits comme elle les écrit, et le genre où sont la plupart de leurs albums
    const artistes = new Map();
    for (const a of albums) {
      if (!a.artiste) continue;
      const k = cle(a.artiste);
      if (!artistes.has(k)) artistes.set(k, { nom: a.artiste, genres: new Map() });
      const g = artistes.get(k).genres;
      g.set(a.genreId, (g.get(a.genreId) || 0) + 1);
    }
    for (const x of artistes.values()) x.genreId = [...x.genres].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null;
    connus = { artistes, genres: new Map(genres.map(g => [g.id, g.nom || MB.t('Sans genre')])) };
    const support = v.support || 'CD';
    const supports = SUPPORTS_MUSIQUE();
    const connu = supports.some(([valeur]) => valeur === support);
    return `${typeEtDate(v)}
      <div class="carte carte-form">
        <div class="grille-2">
          ${caseTexte('fm-artiste', MB.t('1. Artiste'), v.artiste, { aide: MB.t('Comme dans votre tableur, par exemple : BARBARA, AC/DC.'), attrs: 'list="fm-liste-artistes"' })}
          ${caseTexte('fm-titre', MB.t('2. Titre de l\'album'), v.titre, { aide: MB.t('Laissez vide pour un album sans titre.') })}
        </div>
        <datalist id="fm-liste-artistes">${[...artistes.values()].map(a => `<option value="${esc(a.nom)}">`).join('')}</datalist>
        <div class="grille-2">
          <div class="champ"><label for="fm-genre">${MB.th('3. Genre')}</label>
            <select id="fm-genre" aria-describedby="fm-rangement">${etatForm.id == null ? `<option value="">${MB.th('— Choisissez —')}</option>` : ''}
              ${genres.map(g => `<option value="${g.id}"${g.id === v.genreId ? ' selected' : ''}>${esc(g.nom || MB.t('Sans genre'))}</option>`).join('')}
              <option value="nouveau">${MB.th('Un nouveau genre…')}</option></select>
            <div class="champ" id="fm-nouveau-genre-champ" hidden>${caseTexte('fm-nouveau-genre', MB.t('Le nouveau genre'), '')}</div></div>
          <div class="champ"><label for="fm-support">${MB.th('4. Support')}</label>
            <select id="fm-support">${supports.map(([valeur, t]) => `<option value="${valeur}"${valeur === support ? ' selected' : ''}>${esc(t)}</option>`).join('')}
              ${connu ? '' : `<option value="${esc(support)}" selected>${esc(MB.musique.support(support))}</option>`}
              <option value="coffret">${MB.th('Un CD d\'un coffret…')}</option></select>
            <div class="champ" id="fm-disque-champ" hidden>${caseTexte('fm-disque', MB.t('N° du CD dans le coffret'), '', { type: 'number', attrs: 'min="1" max="99"' })}</div></div>
        </div>
        <p class="fm-rangement" id="fm-rangement" aria-live="polite"></p>
        ${zoneTexte('fm-morceaux', MB.t('5. Les morceaux (facultatif)'), (v.morceaux || []).map(x => x.titre).join('\n'), MB.t('Un morceau par ligne, dans l\'ordre.'), 8)}
        <div class="grille-2">${caseTexte('fm-date', MB.t('Acheté le (facultatif)'), v.dateAchat, { type: 'date' })}<div></div></div>
        ${zoneTexte('fm-notes', MB.t('Mes notes (facultatif)'), v.notes, MB.t('Ce que vous voulez : offert par, prêté à…'), 3)}
      </div>
      <div class="erreurs" id="fm-erreurs-bas" role="alert" hidden></div>
      <div class="actions-form"><button type="submit" class="principal">${etatForm.id == null ? MB.th('Ranger cet album') : MB.th('Garder les changements')}</button>
        <button type="button" data-form-media="annuler">${MB.th('Annuler')}</button></div>`;
  }

  // Un artiste qu'elle a déjà : son genre est choisi tout seul (tant qu'elle n'en a pas choisi un elle-même)
  function artisteTape() {
    if (!connus || !connus.artistes || !etatForm || etatForm.id != null) return;
    const connu = connus.artistes.get(cle(val('fm-artiste')));
    const g = champ('fm-genre');
    if (connu && connu.genreId != null && (g.value === '' || etatForm.genreAuto)) {
      g.value = String(connu.genreId);
      etatForm.genreAuto = true;
    } else if (!connu && etatForm.genreAuto) {
      g.value = '';
      etatForm.genreAuto = false;
    }
  }

  // Où l'album va se ranger (comme la place d'un livre : elle le voit avant de ranger)
  function phraseRangement() {
    const artiste = val('fm-artiste').trim();
    const g = val('fm-genre');
    const genre = g === 'nouveau' ? val('fm-nouveau-genre').trim().toUpperCase() : g ? connus.genres.get(Number(g)) || '' : '';
    if (!g) return MB.t('Choisissez son genre : c\'est là qu\'il sera rangé.');
    if (!genre) return '';
    if (!artiste) return MB.t('Il sera rangé dans {genre}.', { genre });
    const connu = connus.artistes.get(cle(artiste));
    if (!connu) return MB.t('Il sera rangé dans {genre}, à « {artiste} » (un artiste que vous n\'aviez pas encore).', { genre, artiste });
    if (connu.genreId != null && g !== String(connu.genreId)) {
      return MB.t('Il sera rangé dans {genre}, à « {artiste} ». Attention : vos autres albums de {artiste} sont dans {autreGenre}.',
        { genre, artiste: connu.nom, autreGenre: connus.genres.get(connu.genreId) });
    }
    return MB.t('Il sera rangé dans {genre}, avec vos albums de {artiste}.', { genre, artiste: connu.nom });
  }

  // ---------------------------------------------------------------- un film
  async function formFilm(v) {
    const f = await appeler('films');
    const groupes = f && f.groupes ? f.groupes.filter(Boolean) : [];
    // Ses réalisateurs, écrits comme elle les écrit
    const reals = new Map();
    for (const x of [...(f && f.films ? f.films : []), ...(f && f.animation ? f.animation : [])]) {
      for (const r of x.realisateurs || []) if (r && r.nom) reals.set(cle(`${r.prenom || ''} ${r.nom}`), { prenom: r.prenom || '', nom: r.nom });
    }
    connus = { reals };
    const noms = [...new Set([...reals.values()].map(r => r.nom))].sort((a, b) => a.localeCompare(b, 'fr'));
    const r = [...(v.realisateurs || []), {}, {}].slice(0, Math.max(2, (v.realisateurs || []).length + 1));
    const animation = v.sorte === 'animation';
    return `<fieldset class="type type-ligne"><legend>${MB.th('C\'est un film, ou un film d\'animation ?')}</legend>
        <div class="radios segments"><label><input type="radio" name="fm-sorte" id="fm-sorte-film" value="film"${animation ? '' : ' checked'}> ${MB.th('Un film')}</label>
          <label><input type="radio" name="fm-sorte" id="fm-sorte-animation" value="animation"${animation ? ' checked' : ''}> ${MB.th('Un film d\'animation')}</label></div></fieldset>
      ${typeEtDate(v)}
      <div class="carte carte-form">
        ${caseTexte('fm-titre', MB.t('1. Titre'), v.titre, { aide: MB.t('Comme dans votre tableur, par exemple : LA ROSE POURPRE DU CAIRE.') })}
        <div class="champ" id="fm-groupe-champ"><label for="fm-groupe">${MB.th('Le groupe')}</label>
          <select id="fm-groupe">${groupes.map(g => `<option${g === v.groupe ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
        <fieldset class="details"><legend>${MB.th('2. Réalisateur')}</legend>
          ${r.map((x, i) => `<div class="grille-2">${caseTexte(`fm-real-prenom-${i}`, i ? MB.t('Autre réalisateur : prénom') : MB.t('Prénom'), x.prenom)}${caseTexte(`fm-real-nom-${i}`, MB.t('Nom'), x.nom, { attrs: 'list="fm-liste-noms"' })}</div>`).join('')}
          <datalist id="fm-liste-noms">${noms.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
          <p class="aide" id="fm-real-apercu" aria-live="polite"></p></fieldset>
        <div class="grille-2">${caseTexte('fm-annee', MB.t('3. Année (facultatif)'), v.annee ?? '', { attrs: 'inputmode="numeric" maxlength="4"', aide: MB.t('Par exemple : 1985.') })}
          ${caseTexte('fm-original', MB.t('Titre original (facultatif)'), v.titreOriginal)}</div>
        <div class="grille-2">${caseTexte('fm-origine-real', MB.t('Origine du réalisateur (facultatif)'), v.origineRealisateur)}
          ${caseTexte('fm-origine-film', MB.t('Origine du film (facultatif)'), v.origineFilm)}</div>
        ${zoneTexte('fm-acteurs', MB.t('Les acteurs (facultatif)'), (v.acteurs || []).map(a => (a.role ? `${a.nom} (${a.role})` : a.nom)).join('\n'),
    MB.t('Un acteur par ligne ; le rôle entre parenthèses, par exemple : Mia Farrow (Cecilia).'), 5)}
        <div class="grille-2"><div class="champ"><label for="fm-support">${MB.th('Support (facultatif)')}</label>
          <select id="fm-support">${[...new Set([...SUPPORTS_FILMS, v.support || ''])].map(s => `<option value="${esc(s)}"${s === (v.support || '') ? ' selected' : ''}>${esc(s ? MB.films.support(s) : '—')}</option>`).join('')}</select></div>
          ${caseTexte('fm-date', MB.t('Acheté le (facultatif)'), v.dateAchat, { type: 'date' })}</div>
        ${zoneTexte('fm-notes', MB.t('Mes notes (facultatif)'), v.notes, MB.t('Ce que vous voulez : vu au cinéma, prêté à…'), 3)}
      </div>
      <div class="erreurs" id="fm-erreurs-bas" role="alert" hidden></div>
      <div class="actions-form"><button type="submit" class="principal">${etatForm.id == null ? MB.th('Ranger ce film') : MB.th('Garder les changements')}</button>
        <button type="button" data-form-media="annuler">${MB.th('Annuler')}</button></div>`;
  }

  // Le nom d'un réalisateur qu'elle a déjà : son prénom est proposé (s'il n'y en a qu'un de ce nom)
  function nomTape(i) {
    const prenom = champ(`fm-real-prenom-${i}`);
    if (!connus || !connus.reals || !prenom || prenom.value.trim()) return;
    const memes = [...connus.reals.values()].filter(r => cle(r.nom) === cle(val(`fm-real-nom-${i}`)));
    if (memes.length === 1 && memes[0].prenom) prenom.value = memes[0].prenom;
  }

  // Comment le réalisateur s'affichera (« Woody ALLEN »), d'après ce qu'elle tape
  function phraseRealisateur() {
    const p = val('fm-real-prenom-0').trim();
    const n = val('fm-real-nom-0').trim();
    if (!p && !n) return MB.t('Il s\'affichera comme ceci, par exemple : « Woody ALLEN ».');
    const connu = connus.reals.get(cle(`${p} ${n}`));
    const nom = connu ? `${connu.prenom} ${connu.nom}`.trim() : `${enPrenom(p)} ${n.toUpperCase()}`.trim();
    return connu ? MB.t('Il s\'affichera ainsi : « {nom} », comme dans vos autres films.', { nom }) : MB.t('Il s\'affichera ainsi : « {nom} ».', { nom });
  }

  function majAides() {
    if (!etatForm || !connus) return;
    if (champ('fm-rangement') && connus.genres) {
      champ('fm-rangement').textContent = phraseRangement();
      champ('fm-rangement').hidden = !champ('fm-rangement').textContent;
    }
    if (champ('fm-real-apercu') && connus.reals) champ('fm-real-apercu').textContent = phraseRealisateur();
  }

  // ---------------------------------------------------------------- ce qui est tapé
  function lire() {
    const type = document.querySelector('input[name="fm-type"]:checked')?.value || 'possede';
    if (etatForm.sorte === 'album') {
      const g = val('fm-genre');
      let support = val('fm-support');
      if (support === 'coffret') support = `CD ${val('fm-disque')}`;
      return { artiste: val('fm-artiste'), titre: val('fm-titre'), genreId: g, nouveauGenre: g === 'nouveau' ? val('fm-nouveau-genre') : '',
        support, morceaux: val('fm-morceaux'), type, dateAchat: val('fm-date'), notes: val('fm-notes') };
    }
    const realisateurs = [];
    for (let i = 0; champ(`fm-real-nom-${i}`); i++) realisateurs.push({ prenom: val(`fm-real-prenom-${i}`), nom: val(`fm-real-nom-${i}`) });
    const sorte = document.querySelector('input[name="fm-sorte"]:checked')?.value || 'film';
    return { sorte, groupe: sorte === 'animation' ? val('fm-groupe') : '', titre: val('fm-titre'), titreOriginal: val('fm-original'), annee: val('fm-annee'),
      realisateurs, origineRealisateur: val('fm-origine-real'), origineFilm: val('fm-origine-film'), acteurs: val('fm-acteurs'),
      support: val('fm-support'), type, dateAchat: val('fm-date'), notes: val('fm-notes') };
  }

  // Une erreur s'affiche sous la case à corriger (sinon, juste au-dessus des boutons).
  // D'abord les messages connus (ceux de media.js), dans la langue de l'écran : ils marchent dans toutes les langues ;
  // puis un mot du message, en français (les messages qui changent, comme « … est trop long »).
  const ERREURS_CONNUES = () => [
    [MB.t('Écrivez le n° du CD dans le coffret (1, 2, 3…).'), 'fm-disque'], [MB.t('Écrivez le nom du nouveau genre.'), 'fm-nouveau-genre'],
    [MB.t('Choisissez le genre de l\'album.'), 'fm-genre'], [MB.t('Ce genre est introuvable.'), 'fm-genre'],
    [MB.t('Il manque l\'artiste ou le titre de l\'album.'), 'fm-artiste'], [MB.t('Il manque le titre du film.'), 'fm-titre'],
    [MB.t('L\'année n\'est pas bonne : 4 chiffres, par exemple 1985.'), 'fm-annee'], [MB.t('La date d\'achat est illisible.'), 'fm-date'],
    [MB.t('Un titre de morceau est trop long (300 caractères au plus).'), 'fm-morceaux'],
  ];
  const CASE_DE_L_ERREUR = [
    [/n° du CD/, 'fm-disque'], [/nouveau genre/, 'fm-nouveau-genre'], [/genre/, 'fm-genre'], [/artiste ou le titre/, 'fm-artiste'],
    [/titre du film/, 'fm-titre'], [/année/i, 'fm-annee'], [/date/i, 'fm-date'], [/morceau/i, 'fm-morceaux'], [/acteur/i, 'fm-acteurs'],
    [/réalisateur/i, 'fm-real-nom-0'],
  ];
  function effacerErreurs() {
    champ('fm-erreur-champ')?.remove();
    champ('form-media').querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
    if (champ('fm-erreurs-bas')) champ('fm-erreurs-bas').hidden = true;
    champ('fm-erreurs').hidden = true;
  }
  function montrerErreur(texte) {
    effacerErreurs();
    const id = (ERREURS_CONNUES().find(([m]) => m === texte) || CASE_DE_L_ERREUR.find(([re]) => re.test(texte)) || [])[1];
    const el = id ? champ(id) : null;
    if (el && !el.closest('[hidden]')) {
      const p = document.createElement('p');
      p.className = 'erreur-champ';
      p.id = 'fm-erreur-champ';
      p.setAttribute('role', 'alert');
      p.textContent = texte;
      el.closest('.champ').append(p);
      el.setAttribute('aria-invalid', 'true');
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center' });
      return;
    }
    const bas = champ('fm-erreurs-bas');
    bas.innerHTML = `<p>${esc(texte)}</p>`;
    bas.hidden = false;
    bas.scrollIntoView({ block: 'center' });
  }

  async function ranger({ forcer = false } = {}) {
    if (occupe || !etatForm) return;
    if (etatForm.sorte === 'album' && val('fm-support') === 'coffret' && !/^\d{1,2}$/.test(val('fm-disque').trim())) {
      montrerErreur(MB.t('Écrivez le n° du CD dans le coffret (1, 2, 3…).'));
      return;
    }
    occupe = true;
    try {
      const d = lire();
      const r = etatForm.id == null
        ? await appeler('ajouterMedia', etatForm.sorte, d, { forcer })
        : await appeler('modifierMedia', etatForm.sorte, etatForm.id, d);
      if (r.erreur) { montrerErreur(r.erreur); return; }
      effacerErreurs();
      if (r.doublon) {
        const x = r.doublon;
        // Ce qu'il a déjà, morceau par morceau (chacun est facultatif) : « T » de A, en CD, sur votre liste d'envies
        const titre = esc(x.titre);
        let quoi;
        if (etatForm.sorte === 'album') {
          quoi = x.artiste ? MB.th('« {titre} » de {artiste}', { titre, artiste: esc(x.artiste) }) : MB.th('« {titre} »', { titre });
          if (x.support) quoi = MB.th('{album}, en {support}', { album: quoi, support: esc(MB.musique.support(x.support)) });
        } else quoi = x.annee ? MB.th('« {titre} » ({annee})', { titre, annee: x.annee }) : MB.th('« {titre} »', { titre });
        if (x.envie) quoi = MB.th('{quoi}, sur votre liste d\'envies', { quoi });
        const b = champ('fm-doublon');
        b.innerHTML = `<p>${MB.th('<strong>Vous l\'avez déjà :</strong> {quoi}.', { quoi })}</p>
          <div class="boutons"><button type="button" data-form-media="voir" data-id="${x.id}">${MB.th('Voir sa fiche')}</button>
          <button type="button" data-form-media="forcer">${MB.th('L\'ajouter quand même')}</button></div>`;
        b.hidden = false;
        b.scrollIntoView({ block: 'nearest' });
        b.querySelector('button').focus();
        return;
      }
      MB.app.majDefaire(r.defaire);
      oublierBrouillon();
      const f = etatForm;
      etatForm = null;
      const titre = esc(r.titre);
      const html = f.id == null
        ? `<p><strong>${f.sorte === 'album' ? MB.th('✓ « {titre} » est rangé dans votre musique.', { titre }) : MB.th('✓ « {titre} » est rangé dans vos films.', { titre })}</strong></p>`
        : `<p><strong>${MB.th('✓ Les changements de « {titre} » sont gardés.', { titre })}</strong></p>`;
      // Modifié depuis sa fiche : on revient à sa fiche (comme « Défaire », qui y reste)
      if (f.id != null && f.retour === 'fiche') await MB.ficheMedia.ouvrir(f.sorte, f.id, { html, defaire: true });
      else await MB[f.sorte === 'album' ? 'musique' : 'films'].ouvrir({ html, id: r.id, defaire: true });
    } finally {
      occupe = false;
    }
  }

  // ---------------------------------------------------------------- le brouillon
  function champsBruts() {
    const o = {};
    for (const el of champ('form-media').querySelectorAll('input[id], select[id], textarea[id]')) {
      o[el.id] = el.type === 'radio' || el.type === 'checkbox' ? el.checked : el.value;
    }
    return o;
  }
  function remplir(o) {
    for (const [k, v] of Object.entries(o || {})) {
      const el = champ(k);
      if (!el || !champ('form-media').contains(el)) continue;
      if (el.type === 'radio' || el.type === 'checkbox') el.checked = v === true;
      else if (typeof v === 'string') el.value = v;
    }
  }
  const textesRemplis = () => [...champ('form-media').querySelectorAll('input[type="text"], input[type="number"], input[type="date"], textarea')]
    .some(el => el.value.trim());
  function garderPlusTard() {
    clearTimeout(minuterie);
    minuterie = setTimeout(garderMaintenant, 250);
  }
  function garderMaintenant() {
    clearTimeout(minuterie);
    minuterie = null;
    if (!etatForm) return;
    const commence = etatForm.sale && (etatForm.id != null || textesRemplis());
    brouillon = commence
      ? { sorte: etatForm.sorte, id: etatForm.id, retour: etatForm.retour, titre: (val('fm-titre') || val('fm-artiste')).trim().slice(0, 200), champs: champsBruts() }
      : null;
    appeler('garderBrouillon', 'media', brouillon);
  }
  function oublierBrouillon() {
    clearTimeout(minuterie);
    minuterie = null;
    if (!brouillon) return;
    brouillon = null;
    appeler('garderBrouillon', 'media', null);
  }
  // Au lancement : ce qu'elle avait commencé (renvoie ce qu'il faut lui dire, ou null)
  function reprendre(b) {
    if (!b || typeof b !== 'object' || !['album', 'film'].includes(b.sorte) || !b.champs || typeof b.champs !== 'object') return null;
    brouillon = {
      sorte: b.sorte, id: Number.isInteger(b.id) ? b.id : null, retour: ['musique', 'films', 'fiche'].includes(b.retour) ? b.retour : null,
      titre: typeof b.titre === 'string' ? b.titre : '', champs: b.champs,
    };
    return brouillon;
  }
  const ouvrirBrouillon = () => (brouillon ? ouvrir(brouillon.sorte, brouillon.id, brouillon.retour) : null);

  // ---------------------------------------------------------------- quitter
  // Quitter le formulaire pour un autre écran : ce qui est tapé reste gardé
  function quitter() {
    if (minuterie) garderMaintenant();
    const f = etatForm;
    etatForm = null;
    return f;
  }
  // « Annuler » : on oublie ce qui était tapé ; Échap : on revient, mais ce qui était tapé reste gardé (une touche vite pressée)
  async function annuler({ oublier = true } = {}) {
    if (oublier) oublierBrouillon();
    const f = quitter();
    if (!f) return;
    const message = brouillon ? { html: `<p><strong>${MB.th('Ce que vous aviez commencé à écrire est gardé pour plus tard.')}</strong></p>` } : null;
    if (f.retour === 'fiche' && f.id != null) await MB.ficheMedia.ouvrir(f.sorte, f.id, message);
    else await MB[f.sorte === 'album' ? 'musique' : 'films'].ouvrir(message);
  }

  champ('form-media').addEventListener('submit', e => { e.preventDefault(); ranger(); });
  champ('vue-form-media').addEventListener('click', e => {
    const b = e.target.closest('[data-form-media]');
    if (!b || !etatForm) return;
    const quoi = b.dataset.formMedia;
    if (quoi === 'annuler') annuler();
    else if (quoi === 'forcer') ranger({ forcer: true });
    else if (quoi === 'voir') { const s = etatForm.sorte; oublierBrouillon(); quitter(); MB.ficheMedia.ouvrir(s, Number(b.dataset.id)); }
    else if (quoi === 'effacer-brouillon') { const { sorte, id, retour } = etatForm; oublierBrouillon(); ouvrir(sorte, id, retour); }
  });
  const aChange = e => {
    if (!etatForm || !champ('form-media').contains(e.target)) return;
    etatForm.sale = true;
    if (e.target.id === 'fm-artiste') artisteTape();
    if (e.target.id === 'fm-genre') etatForm.genreAuto = false;
    const n = /^fm-real-nom-(\d+)$/.exec(e.target.id);
    if (n && e.type === 'change') nomTape(n[1]);
    if (e.type === 'change') champ('fm-doublon').hidden = true;
    majVisibles();
    garderPlusTard();
  };
  champ('vue-form-media').addEventListener('input', aChange);
  champ('vue-form-media').addEventListener('change', aChange);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && MB.app.ecran() === 'form-media' && e.target.id !== 'q') { e.preventDefault(); annuler({ oublier: false }); }
  });

  MB.formMedia = { ouvrir, quitter, reprendre, ouvrirBrouillon, sorte: () => (etatForm ? etatForm.sorte : null) };
})();
