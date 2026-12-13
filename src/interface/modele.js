'use strict';
// Une bibliothèque neuve (version publique, étape P4) : le premier lancement d'un nouveau venu, et le modèle de tableur.
//   accueil(zone, { fini })  : la langue, puis « Comment voulez-vous commencer ? » (3 choix) ;
//   importer(zone, { fini, annuler, avertir }) : choisir un tableur rempli, voir ce qui a été compris, puis tout ranger.
// fini(r, sorte) est appelé quand la bibliothèque est prête (sorte : 'vide' ou 'tableur').

(function () {
  const { esc, nbFr, appeler } = MB;

  // ---------------------------------------------------------------- l'accueil
  async function accueil(zone, options) {
    const L = await appeler('langues');
    const langues = L && !L.erreur ? L.liste : [];
    const boutonsLangue = langues.map(l => `<button type="button" class="choix" data-modele-action="langue" data-code="${esc(l.code)}"
        aria-pressed="${l.code === L.active}" lang="${esc(l.code)}">${l.code === L.active ? '✓ ' : ''}${esc(l.nom)}</button>`).join('');
    zone.innerHTML = `
      <p class="intro">${MB.th('Vos livres, vos disques et vos films, rangés dans votre classement. Gratuit, sans compte, et sans Internet obligatoire.')}</p>
      <div class="carte">
        <h3 id="modele-langue">${MB.th('Votre langue')}</h3>
        <div class="choix-langue" role="group" aria-labelledby="modele-langue">${boutonsLangue}</div>
        <p class="aide">${MB.th('Proposée d\'après Windows. Vous pourrez la changer dans « Réglages », et même ajouter la vôtre.')}</p>
      </div>
      <div class="carte">
        <h3>${MB.th('Comment voulez-vous commencer ?')}</h3>
        <button type="button" class="gros-choix conseille" data-modele-action="vide">
          <b>${MB.th('Avec une bibliothèque vide')}</b>
          <span>${MB.th('Un classement d\'exemple est prêt (des genres, et les pays par continent). Vous le changerez dans « Mon classement ».')}</span></button>
        <button type="button" class="gros-choix" data-modele-action="importer">
          <b>${MB.th('J\'ai rempli le modèle de tableur')}</b>
          <span>${MB.th('Choisissez votre fichier : le logiciel vous montre ce qu\'il a compris avant de tout ranger.')}</span></button>
        <button type="button" class="gros-choix" data-modele-action="preparer">
          <b>${MB.th('Mes livres sont dans un autre tableur')}</b>
          <span>${MB.th('Le modèle vide, et un texte tout prêt pour qu\'une IA remplisse le modèle à votre place.')}</span></button>
      </div>
      <div id="modele-message"></div>`;
    brancher(zone, options);
  }

  // ---------------------------------------------------------------- préparer son tableur (le modèle, le texte pour une IA)
  function preparer(zone, options) {
    zone.innerHTML = `
      <p><button type="button" class="lien" data-modele-action="revenir">${MB.th('← Revenir')}</button></p>
      <h3 class="sous-titre-ecran">${MB.th('Préparer votre tableur')}</h3>
      <div class="deux-cartes">
        <div class="carte">
          <h4>${MB.th('1. Le modèle vide')}</h4>
          <p>${MB.th('Un fichier Excel avec 4 feuilles : « Livres », « Musique », « Films » et « Comment remplir ». Une ligne d\'exemple dans chaque feuille.')}</p>
          <p><button type="button" class="principal" data-modele-action="enregistrer">${MB.th('Enregistrer le modèle vide')}</button></p>
          <p class="aide">${MB.th('Vous pouvez le remplir vous-même, ou demander à une IA (à côté).')}</p>
        </div>
        <div class="carte">
          <h4>${MB.th('2. Le texte pour une IA')}</h4>
          <p>${MB.th('Collez ce texte dans l\'IA de votre choix (ChatGPT, Claude, Le Chat…) et joignez votre fichier : elle rendra un fichier au format du modèle.')}</p>
          <div class="message attention"><p>${MB.th('<b>Votre fichier sera envoyé à cette IA.</b> Le logiciel, lui, n\'envoie rien. Vérifiez ensuite les totaux dans le rapport.')}</p></div>
          <p><button type="button" class="principal" data-modele-action="copier-ia">${MB.th('Copier le texte pour une IA')}</button></p>
        </div>
      </div>
      <div id="modele-message"></div>
      <p class="actions-form"><button type="button" data-modele-action="importer">${MB.th('J\'ai mon fichier : l\'importer…')}</button></p>`;
    brancher(zone, options);
    zone.querySelector('h3').setAttribute('tabindex', '-1');
    zone.querySelector('h3').focus();
  }

  // ---------------------------------------------------------------- choisir un tableur rempli, puis le rapport
  async function importer(zone, options) {
    const c = await appeler('modeleChoisir');
    if (!c || c.annule) return;
    if (c.erreur) { message(zone, esc(c.erreur), true); return; }
    // Le tableur d'origine (son format à elle) : c'est l'import d'origine qui le lit
    if (c.sonFormat) { if (options.sonFormat) options.sonFormat(c); return; }
    rapport(zone, c, options);
  }

  function rapport(zone, c, options) {
    const r = c.rapport;
    const lignes = r.lignes.livres + r.lignes.musique + r.lignes.films;
    const ranges = r.livres + r.albums + r.films;
    const refusees = r.refusees.length;
    const tableau = refusees ? `<div class="carte">
        <h4>${MB.th('Mises de côté, et pourquoi')}</h4>
        <table class="tableau-refus"><thead><tr><th>${MB.th('Feuille')}</th><th>${MB.th('Ligne')}</th><th>${MB.th('Ce qu\'il y a')}</th><th>${MB.th('Pourquoi')}</th></tr></thead>
        <tbody>${r.refusees.slice(0, 100).map(x => `<tr><td>${esc(x.feuille)}</td><td>${nbFr(x.ligne)}</td><td>${esc(MB.court(x.texte, 70))}</td><td>${esc(x.raison)}</td></tr>`).join('')}</tbody></table>
        ${refusees > 100 ? `<p>${MB.th('… et {n} autres.', { n: nbFr(refusees - 100) })}</p>` : ''}</div>` : '';
    const genres = r.parGenre.length ? `<div class="carte"><h4>${MB.th('Vos genres, dans l\'ordre de votre fichier')}</h4>
        <p>${r.parGenre.map(g => `${esc(g.genre)} <b>${nbFr(g.n)}</b>`).join(' · ')}</p>
        <p class="aide">${MB.th('Comparez avec vos propres totaux.')}</p></div>` : '';
    zone.innerHTML = `
      <h3 class="sous-titre-ecran" tabindex="-1">${MB.th('Voici ce qui a été compris')}</h3>
      <p class="aide">${MB.th('Fichier « {nom} ». Rien n\'est encore rangé.', { nom: esc(c.nom) })}</p>
      <div class="trois-chiffres">
        <div class="carte"><span class="chiffre">${nbFr(lignes)}</span> ${MB.th('lignes dans votre fichier')}</div>
        <div class="carte"><span class="chiffre ok">${nbFr(ranges)}</span> ${MB.th('prêtes à être rangées')}
          <small>${MB.th('{livres} livres, {albums} albums, {films} films', { livres: nbFr(r.livres), albums: nbFr(r.albums), films: nbFr(r.films) })}</small></div>
        <div class="carte"><span class="chiffre${refusees ? ' attention' : ''}">${nbFr(refusees)}</span> ${MB.th('mises de côté')}</div>
      </div>
      ${tableau}${genres}
      ${!c.vide ? `<div class="message attention"><p>${MB.th('Votre bibliothèque n\'est pas vide : ranger ces lignes va <b>tout remplacer</b>. Une sauvegarde est faite avant, et « ↶ Défaire » peut tout remettre.')}</p></div>` : ''}
      <div id="modele-message"></div>
      <p class="actions-form">
        ${ranges ? `<button type="button" class="principal" data-modele-action="ranger">${MB.tnh(ranges, 'Ranger cette ligne', 'Ranger ces {n} lignes')}</button>` : ''}
        <button type="button" data-modele-action="importer">${MB.th('Choisir un autre fichier…')}</button>
        <button type="button" data-modele-action="annuler">${MB.th('Annuler')}</button>
      </p>`;
    brancher(zone, options);
    zone.querySelector('h3').focus();
  }

  function message(zone, html, attention = false) {
    const m = zone.querySelector('#modele-message');
    if (!m) return;
    m.innerHTML = `<div class="message${attention ? ' attention' : ''}" role="status" tabindex="-1"><p>${html}</p></div>`;
    m.firstElementChild.focus();
  }

  // ---------------------------------------------------------------- les boutons
  function brancher(zone, options) {
    zone.onclick = async e => {
      const b = e.target.closest('[data-modele-action]');
      if (!b || b.disabled) return;
      const action = b.dataset.modeleAction;
      b.disabled = true;
      try {
        if (action === 'langue') {
          const r = await appeler('langueChoisir', b.dataset.code);
          if (r && r.erreur) message(zone, esc(r.erreur), true); else location.reload();
        } else if (action === 'vide') {
          const r = await appeler('commencerVide');
          if (r.erreur) message(zone, esc(r.erreur), true); else options.fini(r, 'vide');
        } else if (action === 'preparer') {
          preparer(zone, options);
        } else if (action === 'revenir' || action === 'annuler') {
          if (options.annuler) options.annuler(); else accueil(zone, options);
        } else if (action === 'enregistrer') {
          const r = await appeler('modeleEnregistrer');
          if (r.erreur) message(zone, esc(r.erreur), true);
          else message(zone, MB.th('✓ Le modèle est enregistré dans vos Documents : « {nom} ».', { nom: esc(r.nom) }));
        } else if (action === 'copier-ia') {
          const r = await appeler('texteIA');
          try {
            await navigator.clipboard.writeText(r.texte);
            message(zone, MB.th('✓ Le texte est copié : collez-le dans l\'IA de votre choix, avec votre fichier.'));
          } catch {
            message(zone, `${MB.th('Le texte n\'a pas pu être copié tout seul : sélectionnez-le ci-dessous, puis copiez-le (Ctrl + C).')}</p>
              <textarea class="texte-ia" readonly rows="10" aria-label="${MB.th('Le texte pour une IA')}">${esc(r.texte)}</textarea><p>`, true);
          }
        } else if (action === 'importer') {
          await importer(zone, options);
        } else if (action === 'ranger') {
          b.textContent = MB.t('Je range vos lignes…');
          const r = await appeler('modeleRanger');
          if (r.erreur) message(zone, esc(r.erreur), true); else options.fini(r, 'tableur');
        }
      } finally {
        if (document.body.contains(b)) b.disabled = false;
      }
    };
  }

  MB.modele = { accueil, importer, preparer };
})();
