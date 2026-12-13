'use strict';
// La fiche détaillée d'un film ou d'un album (étape 15, docs/cadrage/12-films-musique.md, maquettes : écrans 3 et 5).
// Ce qu'elle a noté d'abord ; ce qu'Internet a ajouté ensuite (étape 17), avec sa source.
// « ← Revenir » ramène là d'où elle vient, pas à pas (retours.js) : la fiche d'avant, puis sa liste au même endroit.
// Les noms (réalisateurs, acteurs, artiste) mènent à leur fiche (fiche-personne.js, étape 16 bis).

(function () {
  const { esc, nbFr, dateFr, appeler } = MB;
  const champ = id => document.getElementById(id);
  let sorteCourante = 'film';
  let courant = null; // le film ou l'album montré
  let occupe = false;
  let etatNet = null; // { possible, actif } : Internet est-il possible, et permis dans les Réglages ?
  let dernier = null; // le film ou l'album affiché (pour remettre la carte « Internet » comme avant)

  const ecranSource = () => (sorteCourante === 'album' ? 'musique' : 'films');
  // Un nom qui mène à sa fiche : un réalisateur ou un acteur (« cinema »), un artiste
  const nom = (sorte, n) => `<button type="button" class="lien nom-personne" data-personne="${sorte}" data-nom="${esc(n)}" title="${esc(MB.t('Voir sa fiche'))}">${esc(n)}</button>`;

  // retour : rouverte par « ← Revenir » (le chemin ne change pas)
  async function ouvrir(sorte, id, message = null, { retour = false } = {}) {
    if (!retour) MB.retours.entrer(`media:${sorte}:${id}`, sorte === 'album' ? 'musique' : 'films', document.activeElement);
    sorteCourante = sorte;
    const r = await appeler(sorte === 'film' ? 'lireFilm' : 'lireAlbum', id);
    // Son image (étape 17), gardée dans sa base ; et Internet : possible, permis ?
    const img = r && !r.erreur && r.aImage ? await appeler('mediaImage', sorte, id) : null;
    etatNet = await appeler('internetEtat');
    MB.app.montrerEcran('fiche-media');
    champ('vue-fiche-media').querySelector('[data-fiche-media="revenir"]').textContent = MB.retours.libelle();
    window.scrollTo({ top: 0 });
    if (!r || r.erreur) {
      champ('fiche-media-titre').textContent = sorte === 'film' ? MB.t('Film introuvable') : MB.t('Album introuvable');
      champ('fiche-media-contenu').innerHTML = `<div class="vide"><p>${esc(r && r.erreur ? r.erreur : MB.t('Il a peut-être été supprimé.'))}</p></div>`;
    } else if (sorte === 'film') rendreFilm(r, img && !img.erreur ? img : null);
    else rendreAlbum(r, img && !img.erreur ? img : null);
    dernier = r && !r.erreur ? r : null;
    courant = r && !r.erreur ? { sorte, id, titre: r.titre || MB.t('Album sans titre'), type: r.type } : null;
    montrerMessage(message);
    if (!message) champ('fiche-media-titre').focus({ preventScroll: true });
  }

  function montrerMessage(m) {
    const boite = champ('message-fiche-media');
    boite.innerHTML = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}
      <div class="boutons">${m.boutons || `${m.defaire ? `<button type="button" data-action="defaire">${MB.th('↶ Défaire')}</button>` : ''}<button type="button" data-fiche-media="fermer">${MB.th('Fermer ce message')}</button>`}</div></div>` : '';
    if (m) boite.querySelector('.message').focus();
  }

  // Les boutons de la fiche : modifier, « Je l'ai acheté » ; supprimer (en bas, après une question)
  const actions = (sorte, x) => `<p class="actions-form fm-actions"><button type="button" data-fiche-media="modifier">${sorte === 'album' ? MB.th('Modifier cet album') : MB.th('Modifier ce film')}</button>`
    + `${x.type === 'envie' ? `<button type="button" class="principal" data-fiche-media="acheter">${MB.th('Je l\'ai acheté')}</button>` : ''}</p>`;
  const supprimer = sorte => `<div class="fm-danger"><button type="button" class="danger" data-fiche-media="supprimer">${sorte === 'album' ? MB.th('Supprimer cet album…') : MB.th('Supprimer ce film…')}</button></div>`;


  const ligneDl = (titre, valeur) => (valeur ? `<dt>${esc(titre)}</dt><dd>${valeur}</dd>` : '');
  const duree = s => (s == null ? '' : MB.t('{m} min {s}', { m: Math.floor(s / 60), s: String(s % 60).padStart(2, '0') }));
  const minutes = m => (m == null ? '' : m >= 60 ? MB.t('{h} h {m}', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') }) : MB.t('{m} min', { m }));
  const notes = n => `<section class="carte"><h3 class="titre-carte">${MB.th('Mes notes')}</h3>${n ? `<p class="fm-notes">${esc(n)}</p>` : `<p class="fm-vide">${MB.th('Pas de notes.')}</p>`}</section>`;
  const source2 = s => (s ? `<p class="fm-source">${esc(s)}</p>` : '');

  // ---------------------------------------------------------------- son image (étape 17)
  // La jaquette ou l'affiche, gardée dans sa base ; « Coller une image », « Choisir une image sur l'ordinateur… »
  function blocImage(sorte, x, img) {
    const effacer = sorte === 'album' ? MB.th('Effacer la jaquette') : MB.th("Effacer l'affiche");
    const titre = sorte === 'album' ? (x.titre || MB.t('Album sans titre')) : x.titre;
    return `<section class="carte fm-image-carte" aria-label="${esc(sorte === 'album' ? MB.t('Sa jaquette') : MB.t('Son affiche'))}">
      <div class="fm-image">${img && img.url
    ? `<img src="${esc(img.url)}" alt="${esc(sorte === 'album' ? MB.t('Jaquette de « {titre} »', { titre }) : MB.t('Affiche de « {titre} »', { titre }))}">`
    : `<p class="fm-sans-image">${sorte === 'album' ? MB.th('Pas encore de jaquette') : MB.th("Pas encore d'affiche")}</p>`}</div>
      ${img && img.source ? `<p class="fm-source">${esc(img.source)}</p>` : ''}
      <p class="actions-form fm-image-boutons"><button type="button" data-fiche-media="coller">${MB.th('Coller une image')}</button>
        <button type="button" data-fiche-media="choisir">${MB.th("Choisir une image sur l'ordinateur…")}</button>
        ${img ? `<button type="button" class="lien" data-fiche-media="effacer-image">${effacer}</button>` : ''}</p>
      <details class="fm-aide-image"><summary>${MB.th('Comment coller une image ?')}</summary>
        <p>${MB.th("Sur un site ou dans un courriel, faites un clic droit sur l'image, puis « Copier l'image ». Revenez ici et cliquez sur « Coller une image ».")}</p></details>
    </section>`;
  }

  // ---------------------------------------------------------------- Internet (étape 17)
  function blocInternet(sorte, x) {
    const deja = !!x.infosSource;
    const phrase = deja ? MB.th("Vous pouvez chercher de nouveau, ou effacer ce qu'Internet a ajouté.")
      : sorte === 'film' ? MB.th("Le logiciel peut chercher sa durée, son genre, son résumé et son affiche (sur Wikipédia, l'encyclopédie libre, et Wikidata). Rien n'est gardé sans votre accord.")
        : MB.th("Le logiciel peut chercher ses morceaux et leur durée, son année, sa maison de disques et sa jaquette (sur MusicBrainz, un grand catalogue libre de la musique). Rien n'est gardé sans votre accord.");
    const empeche = !etatNet || etatNet.erreur || !etatNet.possible ? MB.t("Internet n'est pas possible ici.")
      : !etatNet.actif ? MB.t('Internet est coupé dans les Réglages (« Internet : jamais »).')
        : sorte === 'album' && !x.titre ? MB.t("Cet album n'a pas de titre : ajoutez-le d'abord (« Modifier cet album »), pour le chercher sur Internet.") : '';
    return `<section class="carte fm-internet" aria-labelledby="fm-internet-titre"><h3 class="titre-carte" id="fm-internet-titre">${MB.th('Internet')}</h3>
      <div id="fm-internet-zone">
        <p>${phrase}</p>
        ${empeche ? `<p class="aide">${esc(empeche)}</p>` : ''}
        <p class="actions-form"><button type="button" data-fiche-media="chercher"${empeche ? ' disabled' : ''}>${deja ? MB.th('Chercher de nouveau sur Internet') : MB.th('Chercher les infos sur Internet')}</button>
          ${deja ? `<button type="button" class="lien" data-fiche-media="effacer-internet">${MB.th("Effacer les infos d'Internet")}</button>` : ''}</p>
      </div></section>`;
  }

  function rendreFilm(f, img) {
    champ('fiche-media-titre').textContent = f.titre;
    const reals = f.realisateurs.map(r => nom('cinema', r.affiche)).join(', ');
    // L'origine : une seule fois si le réalisateur et le film viennent du même pays
    const origine = f.origineRealisateur && f.origineRealisateur === f.origineFilm ? esc(f.origineFilm)
      : [f.origineRealisateur && MB.th('du réalisateur : {pays}', { pays: esc(f.origineRealisateur) }), f.origineFilm && MB.th('du film : {pays}', { pays: esc(f.origineFilm) })].filter(Boolean).join(' · ');
    const acteurs = f.acteurs.length
      ? `<ul class="fm-acteurs">${f.acteurs.map(a => `<li>${nom('cinema', a.affiche)}${a.role ? ` <span class="fm-role">(${esc(a.role)})</span>` : ''}</li>`).join('')}</ul>`
      : `<p class="fm-vide">${MB.th("Pas d'acteurs notés.")}</p>`;
    // Le livre dont il est tiré ; et s'il est dans ses livres, un lien vers sa fiche
    const adapte = f.adapteDe && f.adapteDe.titre ? (f.adapteDe.auteur ? MB.th('« {titre} », de {auteur}', { titre: esc(f.adapteDe.titre), auteur: esc(f.adapteDe.auteur) })
      : MB.th('« {titre} »', { titre: esc(f.adapteDe.titre) })) : '';
    const boutonLivre = f.livre ? `<button type="button" class="lien titre-livre" data-fiche-livre="${f.livre.id}">${esc(f.livre.titre)}</button>` : '';
    const livre = f.livre ? `<p class="fm-livre">${f.livre.type === 'envie' ? MB.th("📖 Vous avez ce livre : {titre} (sur votre liste d'envies).", { titre: boutonLivre })
      : MB.th('📖 Vous avez ce livre : {titre}.', { titre: boutonLivre })}</p>` : '';
    const internet = [
      ligneDl(MB.t('Durée'), esc(minutes(f.duree))), ligneDl(MB.t('Genre'), esc(f.genres)), ligneDl(MB.t('Scénario'), esc(f.scenaristes)),
      ligneDl(MB.t('Musique'), esc(f.compositeurs)), ligneDl(MB.t('Récompenses'), f.recompenses.map(esc).join(' · ')), ligneDl(MB.t('Adapté de'), adapte),
    ].join('');
    champ('fiche-media-contenu').innerHTML = `<div class="fm-grille">
      <div>
        ${blocImage('film', f, img)}
        <section class="carte"><h3 class="titre-carte">${MB.th('Ce que vous avez noté')}</h3><dl class="fm-dl">
          ${ligneDl(MB.t('Titre original'), esc(f.titreOriginal))}
          ${ligneDl(MB.tn(f.realisateurs.length, 'Réalisateur', 'Réalisateurs'), reals)}
          ${ligneDl(MB.t('Année'), f.annee ? String(f.annee) : '')}
          ${ligneDl(MB.t('Origine'), origine)}
          ${ligneDl(f.sorte === 'animation' ? MB.t("Film d'animation") : '', f.sorte === 'animation' ? esc(f.groupe || MB.t('oui')) : '')}
          ${ligneDl(MB.t("Je l'ai"), f.type === 'envie' ? MB.th('non, à acheter') : MB.th('oui'))}
          ${ligneDl(MB.t('Support'), esc(MB.films.support(f.support)))}
          ${ligneDl(MB.t('Acheté le'), f.dateAchat ? esc(dateFr(f.dateAchat)) : '')}
        </dl>${actions('film', f)}</section>
        ${internet ? `<section class="carte"><h3 class="titre-carte">${MB.th("Ce qu'Internet a ajouté")}</h3><dl class="fm-dl">${internet}</dl>${livre}${source2(f.infosSource)}</section>` : ''}
      </div>
      <div>
        <section class="carte"><h3 class="titre-carte">${MB.th('Les acteurs')}</h3>${acteurs}</section>
        ${f.resume ? `<section class="carte"><h3 class="titre-carte">${MB.th('Le résumé')}</h3><p class="fm-resume">${esc(f.resume)}</p>${source2(f.resumeSource)}</section>` : ''}
        ${notes(f.notes)}
      </div></div>${blocInternet('film', f)}${supprimer('film')}`;
  }

  function rendreAlbum(a, img) {
    champ('fiche-media-titre').textContent = a.titre || MB.t('Album sans titre');
    const morceaux = a.morceaux.length
      ? `<table class="fm-pistes"><thead class="sr"><tr><th>${MB.th('N°')}</th><th>${MB.th('Morceau')}</th><th>${MB.th('Durée')}</th></tr></thead><tbody>${a.morceaux.map((m, i) => `<tr>
          <td class="fm-n">${i + 1}</td><td>${esc(m.titre)}</td><td class="fm-duree">${esc(duree(m.duree))}</td></tr>`).join('')}</tbody></table>`
      : `<p class="fm-vide">${MB.th('Pas de morceaux notés.')}</p>`;
    const total = a.morceaux.every(m => m.duree != null) && a.morceaux.length ? a.morceaux.reduce((s, m) => s + m.duree, 0) : null;
    const internet = [
      ligneDl(MB.t('1re sortie'), a.annee ? String(a.annee) : ''), ligneDl(MB.t('Sorte'), esc(a.sorte)), ligneDl(MB.t('Maison de disques'), esc(a.label)),
      ligneDl(MB.t('Durée'), total != null ? esc(minutes(Math.round(total / 60))) : ''),
    ].join('');
    champ('fiche-media-contenu').innerHTML = `<div class="fm-grille">
      <div>
        ${blocImage('album', a, img)}
        <section class="carte"><h3 class="titre-carte">${MB.th('Ce que vous avez noté')}</h3><dl class="fm-dl">
          ${ligneDl(MB.t('Artiste'), a.artiste ? nom('artiste', a.artiste) : '')}
          ${ligneDl(MB.t('Genre'), esc(a.genre || MB.t('Sans genre')))}
          ${ligneDl(MB.t('Support'), esc(MB.musique.support(a.support)))}
          ${ligneDl(MB.t("Je l'ai"), a.type === 'envie' ? MB.th('non, à acheter') : MB.th('oui'))}
          ${ligneDl(MB.t('Acheté le'), a.dateAchat ? esc(dateFr(a.dateAchat)) : '')}
        </dl>${actions('album', a)}</section>
        ${internet ? `<section class="carte"><h3 class="titre-carte">${MB.th("Ce qu'Internet a ajouté")}</h3><dl class="fm-dl">${internet}</dl>${source2(a.infosSource)}</section>` : ''}
        ${notes(a.notes)}
      </div>
      <div><section class="carte"><h3 class="titre-carte">${MB.th('Les morceaux')} <span class="fm-compte">${a.morceaux.length ? MB.tnh(a.morceaux.length, '{n} morceau', '{n} morceaux') : ''}</span></h3>${morceaux}</section></div>
      </div>${blocInternet('album', a)}${supprimer('album')}`;
  }

  // ---------------------------------------------------------------- chercher sur Internet : trouvés, avant / après, garder
  const zoneNet = () => champ('fm-internet-zone');
  const nomSource = sorte => (sorte === 'film' ? 'Wikidata' : 'MusicBrainz');
  function montrerNet(html, focus = 'button') {
    const z = zoneNet();
    if (!z) return;
    z.innerHTML = html;
    const f = z.querySelector(focus) || z.querySelector('p');
    if (f) {
      if (!f.matches('button, input')) f.setAttribute('tabindex', '-1');
      f.focus({ preventScroll: true });
      z.closest('section').scrollIntoView({ block: 'nearest' });
    }
  }
  const erreurNet = texte => montrerNet(`<p class="fm-net-erreur"><strong>${esc(texte)}</strong></p>
    <p class="actions-form"><button type="button" data-fiche-media="chercher">${MB.th('Réessayer')}</button><button type="button" data-fiche-media="annuler-internet">${MB.th('Fermer')}</button></p>`);

  async function chercherInternet() {
    const { sorte, id, titre } = courant;
    montrerNet(`<p role="status">${MB.th('Recherche en cours sur {source}… Cela peut prendre quelques secondes.', { source: nomSource(sorte) })}</p>`, 'p');
    const r = await appeler('mediaInternetChercher', sorte, id);
    if (!r || r.erreur) { erreurNet(r && r.erreur ? r.erreur : MB.t("Pas de réponse d'Internet. Réessayez plus tard.")); return; }
    if (!r.candidats.length) {
      montrerNet(`<p><strong>${MB.th('Rien trouvé sur {source} pour « {titre} ».', { source: esc(r.source), titre: esc(titre) })}</strong></p>
        <p>${MB.th("Vous pouvez mettre votre propre image, plus haut : « Coller une image » ou « Choisir une image sur l'ordinateur… ».")}</p>
        <p class="actions-form"><button type="button" data-fiche-media="annuler-internet">${MB.th('Fermer')}</button></p>`);
      return;
    }
    const n = r.candidats.length;
    const trouves = sorte === 'film' ? MB.tnh(n, '{n} film trouvé sur {source}.', '{n} films trouvés sur {source}.', { source: esc(r.source) })
      : MB.tnh(n, '{n} album trouvé sur {source}.', '{n} albums trouvés sur {source}.', { source: esc(r.source) });
    montrerNet(`<p><strong>${trouves}</strong> ${MB.th('Choisissez le vôtre :')}</p>
      <ol class="fm-candidats">${r.candidats.map(c => `<li${c.probable ? ' class="probable"' : ''}><div class="fm-cand">
        <strong>${esc(c.titre)}</strong>${c.autreTitre ? ` <span class="fi-original">${esc(c.autreTitre)}</span>` : ''}
        <span class="fm-cand-detail">${[c.annee, c.qui, c.sorte].filter(Boolean).map(x => esc(String(x))).join(' · ')}</span>
        ${c.probable ? `<span class="badge ok">${MB.th('Sûrement le vôtre')}</span>` : ''}</div>
        <button type="button" data-fiche-media="choisir-candidat" data-i="${c.i}">${MB.th("C'est celui-là")}</button></li>`).join('')}</ol>
      <p class="actions-form"><button type="button" data-fiche-media="annuler-internet">${MB.th("Ce n'est aucun de ceux-là")}</button></p>`, '.probable button, .fm-candidats button');
  }

  // Ce qui sera ajouté, pour un élément (les infos, le résumé, les morceaux, l'image)
  function contenu(e) {
    if (e.cle === 'infos') return `<dl class="fm-dl">${e.lignes.map(([t, v]) => ligneDl(t, esc(v))).join('')}</dl>${source2(e.source)}`;
    if (e.cle === 'resume') return `<p class="fm-resume">${esc(e.texte)}</p>${source2(e.source)}`;
    if (e.cle === 'morceaux') {
      const liste = `<ol class="fm-prop-morceaux">${e.liste.map(m => `<li>${esc(m)}</li>`).join('')}</ol>`;
      return e.liste.length > 8 ? `<details><summary>${MB.th('Voir les {n} morceaux', { n: e.liste.length })}</summary>${liste}</details>` : liste;
    }
    if (e.cle === 'image') return `<img class="fm-prop-image" src="${esc(e.url)}" alt="${esc(MB.t('{quoi} trouvée sur Internet', { quoi: e.titre }))}">${source2(e.source)}`;
    return '';
  }

  async function proposerInternet(i) {
    const { sorte, id } = courant;
    montrerNet(`<p role="status">${MB.th('Je prépare ce qui sera ajouté… Cela peut prendre quelques secondes.')}</p>`, 'p');
    const p = await appeler('mediaInternetProposer', sorte, id, i);
    if (!p || p.erreur) { erreurNet(p && p.erreur ? p.erreur : MB.t("Pas de réponse d'Internet. Réessayez plus tard.")); return; }
    if (!p.elements.length) {
      montrerNet(`<p><strong>${MB.th("Internet n'a rien de plus pour « {titre} ».", { titre: esc(p.titre) })}</strong></p>
        <p class="actions-form"><button type="button" data-fiche-media="annuler-internet">${MB.th('Fermer')}</button></p>`);
      return;
    }
    montrerNet(`<p><strong>${MB.th('Voici ce qui sera ajouté (« {titre} »).', { titre: esc(p.titre) })}</strong> ${MB.th('Décochez ce que vous ne voulez pas.')}</p>
      ${p.elements.map(e => `<fieldset class="fm-prop"><legend><label><input type="checkbox" name="fm-garder" value="${e.cle}"${e.cle === 'image' && e.remplace ? '' : ' checked'}>
        ${e.cle === 'image' && e.remplace ? MB.th('{quoi} (à la place de la vôtre)', { quoi: esc(e.titre) }) : esc(e.titre)}</label></legend>${contenu(e)}</fieldset>`).join('')}
      ${p.aDejaUnResume ? `<p class="aide">${MB.th("Votre résumé reste : celui de Wikipédia n'est pas proposé.")}</p>` : ''}
      <p class="aide">${sorte === 'film' ? MB.th('Vos cases à vous (titre, réalisateur, acteurs…) ne changent pas.') : MB.th('Vos cases à vous (titre, artiste, titres des morceaux…) ne changent pas.')}</p>
      <p class="actions-form"><button type="button" class="principal" data-fiche-media="garder">${MB.th('Garder ces infos')}</button>
        <button type="button" data-fiche-media="annuler-internet">${MB.th('Annuler')}</button></p>`, 'input');
  }

  async function garderInternet() {
    const { sorte, id } = courant;
    const choix = {};
    zoneNet().querySelectorAll('input[name="fm-garder"]').forEach(c => { choix[c.value] = c.checked; });
    if (!Object.values(choix).some(Boolean)) { await ouvrir(sorte, id, { html: `<p>${MB.th("Rien n'était coché : rien n'est gardé.")}</p>` }); return; }
    const r = await appeler('mediaInternetGarder', sorte, id, choix);
    if (r.erreur) { erreurNet(r.erreur); return; }
    MB.app.majDefaire(r.defaire);
    await ouvrir(sorte, id, r.change ? { html: `<p><strong>${MB.th("✓ Les infos d'Internet sont gardées.")}</strong></p>`, defaire: true } : { html: `<p>${MB.th("Rien n'a changé.")}</p>` });
  }

  // Revenir là d'où elle vient : la fiche d'avant, ou sa liste au même endroit
  const revenir = () => MB.retours.revenir();

  async function agir(quoi, bouton) {
    if (!courant || occupe) return;
    const { sorte, id, titre } = courant;
    if (quoi === 'modifier') { MB.formMedia.ouvrir(sorte, id, 'fiche'); return; }
    if (quoi === 'supprimer') {
      montrerMessage({ attention: true, html: `<p><strong>${MB.th('Supprimer « {titre} » ?', { titre: esc(titre) })}</strong> ${MB.th('Vous pourrez le remettre avec « ↶ Défaire ».')}</p>`,
        boutons: `<button type="button" class="danger plein" data-fiche-media="supprimer-oui">${MB.th('Oui, supprimer')}</button><button type="button" data-fiche-media="fermer">${MB.th('Non, le garder')}</button>` });
      return;
    }
    occupe = true;
    try {
      if (quoi === 'supprimer-oui') {
        const r = await appeler('supprimerMedia', sorte, id);
        if (r.erreur) { montrerMessage({ attention: true, html: `<p><strong>${esc(r.erreur)}</strong></p>` }); return; }
        MB.app.majDefaire(r.defaire);
        await MB[sorte === 'album' ? 'musique' : 'films'].ouvrir({ html: `<p><strong>${MB.th('✓ « {titre} » est supprimé.', { titre: esc(titre) })}</strong></p>`, defaire: true });
      } else if (quoi === 'acheter') {
        const r = await appeler('acheterMedia', sorte, id);
        if (r.erreur) { montrerMessage({ attention: true, html: `<p><strong>${esc(r.erreur)}</strong></p>` }); return; }
        MB.app.majDefaire(r.defaire);
        await ouvrir(sorte, id, { html: `<p><strong>${MB.th("✓ « {titre} » passe de la liste d'envies à votre collection.", { titre: esc(titre) })}</strong></p>`, defaire: true });
      // Étape 17 : Internet
      } else if (quoi === 'chercher') await chercherInternet();
      else if (quoi === 'choisir-candidat') await proposerInternet(Number(bouton.dataset.i));
      else if (quoi === 'garder') await garderInternet();
      else if (quoi === 'annuler-internet') fermerInternet();
      else if (quoi === 'effacer-internet') {
        const r = await appeler('mediaInternetEffacer', sorte, id);
        if (r.erreur) { montrerMessage({ attention: true, html: `<p><strong>${esc(r.erreur)}</strong></p>` }); return; }
        MB.app.majDefaire(r.defaire);
        // Son image reste (elle a son propre bouton « Effacer… ») : on le lui dit
        const reste = !(dernier && dernier.aImage) ? ''
          : ` ${sorte === 'album' ? MB.th("La jaquette reste : pour la retirer, « Effacer la jaquette », sous l'image.") : MB.th("L'affiche reste : pour la retirer, « Effacer l'affiche », sous l'image.")}`;
        await ouvrir(sorte, id, { html: `<p><strong>${MB.th("✓ Les infos d'Internet sont effacées.")}</strong>${reste}</p>`, defaire: true });
      // Étape 17 : son image
      } else if (quoi === 'coller' || quoi === 'choisir' || quoi === 'effacer-image') {
        const r = await appeler({ coller: 'mediaImageColler', choisir: 'mediaImageChoisir', 'effacer-image': 'mediaImageEffacer' }[quoi], sorte, id);
        if (r.annule) return;
        if (r.erreur) { montrerMessage({ attention: true, html: `<p><strong>${esc(r.erreur)}</strong></p>` }); return; }
        MB.app.majDefaire(r.defaire);
        const dit = quoi === 'effacer-image' ? MB.th("✓ L'image est effacée.") : MB.th('✓ Votre image est ajoutée.');
        await ouvrir(sorte, id, { html: `<p><strong>${dit}</strong></p>`, defaire: true });
      }
    } finally {
      occupe = false;
    }
  }

  // « Annuler » une recherche sur Internet : la carte revient comme avant
  function fermerInternet() {
    const z = zoneNet();
    if (!z || !dernier) return;
    z.closest('section').outerHTML = blocInternet(courant.sorte, dernier);
    const b = champ('fm-internet-zone').querySelector('button:not([disabled])');
    if (b) b.focus();
  }

  champ('vue-fiche-media').addEventListener('click', e => {
    // Le livre dont un film est tiré : sa fiche
    const l = e.target.closest('[data-fiche-livre]');
    if (l) { MB.ficheLivre.ouvrir(Number(l.dataset.ficheLivre)); return; }
    const b = e.target.closest('[data-fiche-media]');
    if (!b) return;
    if (b.dataset.ficheMedia === 'revenir') revenir();
    else if (b.dataset.ficheMedia === 'fermer') montrerMessage(null);
    else agir(b.dataset.ficheMedia, b);
  });
  // Échap : revenir à la liste (sauf si elle efface ce qu'elle a tapé dans « Chercher »)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || MB.app.ecran() !== 'fiche-media') return;
    if (e.target.id === 'q') return; // Échap dans « Chercher » : la case seulement
    e.preventDefault();
    // Une recherche sur Internet est en cours (les trouvés, l'avant / après) : Échap l'annule seulement
    const z = zoneNet();
    if (z && z.querySelector('.fm-candidats, fieldset.fm-prop, .fm-net-erreur')) { fermerInternet(); return; }
    // La question « Supprimer… ? » est ouverte : Échap la ferme seulement
    if (document.querySelector('#message-fiche-media [data-fiche-media="supprimer-oui"]')) { montrerMessage(null); return; }
    revenir();
  });

  MB.ficheMedia = { ouvrir, revenir, ecranSource, courant: () => courant };
})();
