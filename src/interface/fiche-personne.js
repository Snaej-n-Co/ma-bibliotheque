'use strict';
// La fiche d'une personne (étape 16 bis, docs/cadrage/12-films-musique.md) : un réalisateur, un acteur, un artiste,
// et son œuvre dans ce qu'elle a. On y arrive par un clic sur un nom (bouton [data-personne], partout) ;
// chaque titre mène à sa fiche, chaque nom à sa fiche ; « ← Revenir » (ou Échap) ramène pas à pas (retours.js).

(function () {
  const { esc, appeler } = MB;
  const champ = id => document.getElementById(id);
  // Comme dans la base : sans accents, sans majuscules, sans ponctuation
  const cle = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]/g, '');
  let courant = null; // { sorte: 'cinema' | 'artiste', nom, cle }
  let occupe = false;

  const ecranListe = () => (courant && courant.sorte === 'artiste' ? 'musique' : 'films');
  const badge = x => (x.type === 'envie' ? ` <span class="badge envie">${MB.th('À acheter')}</span>` : '');
  // Un autre nom mène à sa fiche ; le sien reste du texte
  const nom = n => (courant && cle(n) === courant.cle ? esc(n)
    : `<button type="button" class="lien nom-personne" data-personne="cinema" data-nom="${esc(n)}" title="${esc(MB.t('Voir sa fiche'))}">${esc(n)}</button>`);
  const titreFilm = x => `<button type="button" class="lien titre-livre" data-fiche-film="${x.id}" title="${esc(MB.t('Voir la fiche du film'))}">${esc(x.titre)}</button>${badge(x)}`
    + `${x.titreOriginal && x.titreOriginal.toLowerCase() !== x.titre.toLowerCase() ? `<span class="fi-original">${esc(x.titreOriginal)}</span>` : ''}`
    + `${x.sorte === 'animation' ? `<span class="fi-avec">${MB.th('film d\'animation')}</span>` : ''}`;
  // « A et B », « A et B et C » (comme le join(' et ') d'avant)
  const et = liste => (liste.length ? liste.reduce((a, b) => MB.t('{a} et {b}', { a, b })) : '');

  /**
   * sorte : « cinema » (un réalisateur, un acteur) ou « artiste » ; nom : tel qu'il s'affiche.
   * retour : rouverte par « ← Revenir » (le chemin ne change pas).
   */
  async function ouvrir(sorte, n, { retour = false, message = null } = {}) {
    if (occupe) return;
    occupe = true;
    try {
      if (!retour) MB.retours.entrer(`personne:${sorte}:${cle(n)}`, sorte === 'artiste' ? 'musique' : 'films', document.activeElement);
      const r = await appeler('personne', sorte, n);
      courant = { sorte, nom: r && r.nom ? r.nom : n, cle: cle(n) };
      MB.app.montrerEcran('fiche-personne');
      window.scrollTo({ top: 0 });
      champ('fiche-personne-retour').textContent = MB.retours.libelle();
      champ('fiche-personne-titre').textContent = courant.nom;
      if (!r || r.erreur) {
        champ('fiche-personne-phrase').textContent = '';
        champ('fiche-personne-contenu').innerHTML = `<div class="vide"><p>${esc(r && r.erreur ? r.erreur
          : sorte === 'artiste' ? MB.t('Il ne reste plus rien de « {nom} » dans votre musique.', { nom: courant.nom })
            : MB.t('Il ne reste plus rien de « {nom} » dans vos films.', { nom: courant.nom }))}</p></div>`;
      } else if (sorte === 'artiste') rendreArtiste(r);
      else rendreCinema(r);
      montrerMessage(message);
      if (!message) champ('fiche-personne-titre').focus({ preventScroll: true });
    } finally {
      occupe = false;
    }
  }

  // Après « ↶ Défaire » : la même fiche, recalculée
  const rafraichir = message => (courant ? ouvrir(courant.sorte, courant.nom, { retour: true, message }) : null);

  function montrerMessage(m) {
    const boite = champ('message-fiche-personne');
    boite.innerHTML = m ? `<div class="message" role="status" tabindex="-1">${m.html}
      <div class="boutons"><button type="button" data-fiche-personne="fermer">${MB.th('Fermer ce message')}</button></div></div>` : '';
    if (m) boite.querySelector('.message').focus();
  }

  // Ce qu'elle a d'elle ou de lui : « Vous avez 4 de ses films ; 1 autre est sur votre liste d'envies. »
  // (des phrases entières, films ou albums, pour pouvoir les traduire)
  function phraseAvoir(possede, envie, quoi) {
    const films = quoi === 'films';
    // « autre(s) » seulement si elle en a déjà
    if (possede && envie) {
      return films
        ? MB.tn(envie, "Vous avez {possede} de ses films ; {n} autre est sur votre liste d'envies.", "Vous avez {possede} de ses films ; {n} autres sont sur votre liste d'envies.", { possede })
        : MB.tn(envie, "Vous avez {possede} de ses albums ; {n} autre est sur votre liste d'envies.", "Vous avez {possede} de ses albums ; {n} autres sont sur votre liste d'envies.", { possede });
    }
    if (possede) return films ? MB.t('Vous avez {n} de ses films.', { n: possede }) : MB.t('Vous avez {n} de ses albums.', { n: possede });
    if (envie) {
      return films
        ? MB.tn(envie, "Vous n'avez encore aucun de ses films ; {n} est sur votre liste d'envies.", "Vous n'avez encore aucun de ses films ; {n} sont sur votre liste d'envies.")
        : MB.tn(envie, "Vous n'avez encore aucun de ses albums ; {n} est sur votre liste d'envies.", "Vous n'avez encore aucun de ses albums ; {n} sont sur votre liste d'envies.");
    }
    return films ? MB.t("Vous n'avez encore aucun de ses films.") : MB.t("Vous n'avez encore aucun de ses albums.");
  }

  function rendreCinema(p) {
    const realises = p.realisation.length && MB.tn(p.realisation.length, '{n} film réalisé', '{n} films réalisés');
    const nbRoles = p.roles.length && MB.tn(p.roles.length, '{n} rôle', '{n} rôles');
    champ('fiche-personne-phrase').textContent = `${et([realises, nbRoles].filter(Boolean))}. ${phraseAvoir(p.possede, p.envie, 'films')}`;
    const realisation = p.realisation.length ? `<section class="carte"><h3 class="titre-carte">${MB.th('Réalisation')} <span class="fm-compte">${MB.tnh(p.realisation.length, '{n} film', '{n} films')}</span></h3>
      <table class="fi-films fp-table"><thead><tr><th>${MB.th('Titre')}</th><th class="fi-annee">${MB.th('Année')}</th></tr></thead><tbody>${p.realisation.map(x => `<tr class="fi-film">
        <td class="fi-titre">${titreFilm(x)}${x.avec.length ? `<span class="fi-avec">${MB.th('réalisé aussi par {noms}', { noms: x.avec.map(nom).join(', ') })}</span>` : ''}</td>
        <td class="fi-annee">${x.annee ?? ''}</td></tr>`).join('')}</tbody></table></section>` : '';
    const roles = p.roles.length ? `<section class="carte"><h3 class="titre-carte">${MB.th('Ses rôles')} <span class="fm-compte">${MB.tnh(p.roles.length, '{n} film', '{n} films')}</span></h3>
      <table class="fi-films fp-table fp-roles"><thead><tr><th>${MB.th('Titre')}</th><th class="fi-annee">${MB.th('Année')}</th><th>${MB.th('Son rôle')}</th><th>${MB.th('Réalisé par')}</th></tr></thead><tbody>${p.roles.map(x => `<tr class="fi-film">
        <td class="fi-titre">${titreFilm(x)}</td><td class="fi-annee">${x.annee ?? ''}</td>
        <td class="fp-role">${x.role ? esc(x.role) : `<span class="fm-vide">${MB.th('pas noté')}</span>`}</td>
        <td class="fp-real">${x.realisateurs.length ? x.realisateurs.map(nom).join(', ') : ''}</td></tr>`).join('')}</tbody></table></section>` : '';
    champ('fiche-personne-contenu').innerHTML = realisation + roles;
  }

  function rendreArtiste(p) {
    const plusieurs = p.genres.length > 1;
    const resume = MB.tn(p.albums.length, '{n} album, {morceaux}, rangé dans {genres}.', '{n} albums, {morceaux}, rangés dans {genres}.',
      { morceaux: MB.tn(p.morceaux, '{n} morceau noté', '{n} morceaux notés'), genres: et(p.genres) });
    champ('fiche-personne-phrase').textContent = `${resume} ${phraseAvoir(p.possede, p.envie, 'albums')}`;
    champ('fiche-personne-contenu').innerHTML = `<section class="carte"><h3 class="titre-carte">${MB.th('Ses albums')} <span class="fm-compte">${MB.tnh(p.albums.length, '{n} album', '{n} albums')}</span></h3>
      <table class="fi-films fp-table"><thead><tr><th>${MB.th('Album')}</th><th>${MB.th('Support')}</th><th>${MB.th('Morceaux')}</th>${plusieurs ? `<th>${MB.th('Genre')}</th>` : ''}</tr></thead><tbody>${p.albums.map(a => `<tr class="fi-film">
        <td class="fi-titre"><button type="button" class="lien titre-livre" data-fiche-album="${a.id}" title="${esc(MB.t('Voir la fiche de l\'album'))}">${a.titre ? esc(a.titre) : `<span class="mu-sans">${MB.th('Sans titre')}</span>`}</button>${badge(a)}</td>
        <td><span class="badge">${esc(MB.musique.support(a.support))}</span></td>
        <td>${a.morceaux ? MB.tnh(a.morceaux, '{n} morceau', '{n} morceaux') : `<span class="fm-vide">${MB.th('pas notés')}</span>`}</td>
        ${plusieurs ? `<td>${esc(a.genre)}</td>` : ''}</tr>`).join('')}</tbody></table></section>`;
  }

  // Un nom, partout (listes, fiches) : sa fiche
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-personne]');
    if (!b) return;
    e.preventDefault();
    ouvrir(b.dataset.personne, b.dataset.nom);
  });
  champ('vue-fiche-personne').addEventListener('click', e => {
    const b = e.target.closest('[data-fiche-personne], [data-fiche-film], [data-fiche-album]');
    if (!b) return;
    if (b.dataset.fichePersonne === 'revenir') MB.retours.revenir();
    else if (b.dataset.fichePersonne === 'fermer') montrerMessage(null);
    else if (b.dataset.ficheFilm) MB.ficheMedia.ouvrir('film', Number(b.dataset.ficheFilm));
    else if (b.dataset.ficheAlbum) MB.ficheMedia.ouvrir('album', Number(b.dataset.ficheAlbum));
  });
  // Échap : revenir (sauf dans « Chercher »)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || MB.app.ecran() !== 'fiche-personne') return;
    if (e.target.id === 'q') return; // Échap dans « Chercher » : la case seulement
    e.preventDefault();
    MB.retours.revenir();
  });

  // « + Ajouter un album » depuis la fiche d'un artiste : son nom est déjà écrit
  const prerempli = () => (courant && courant.sorte === 'artiste' ? { artiste: courant.nom } : null);

  MB.fichePersonne = { ouvrir, rafraichir, ecranListe, prerempli, courant: () => courant };
})();
