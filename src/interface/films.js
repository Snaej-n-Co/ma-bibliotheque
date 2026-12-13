'use strict';
// L'écran « Mes films » (étape 15, docs/cadrage/12-films-musique.md) : ses films par réalisateur (« Woody ALLEN »,
// rangé à ALLEN), puis ses films d'animation dans ses groupes (« CLASSIQUES DISNEY »…). Pas de place n°.
// « Chercher », en haut, cherche ici un titre, un titre original, un réalisateur ou un acteur (app.js le lui passe).
// Un clic sur un titre ouvre sa fiche détaillée (fiche-media.js).

(function () {
  const { esc, nbFr, norm, surligner, appeler } = MB;
  const champ = id => document.getElementById(id);
  let donnees = null; // { films, animation, groupes }
  let q = '';

  // Le support d'un film, en mots : la valeur gardée dans la base ne change pas, seul son libellé se traduit
  function support(s) {
    if (s === 'Cassette vidéo') return MB.t('Cassette vidéo');
    if (s === 'Numérique') return MB.t('Numérique');
    return s || '';
  }


  // Un message après une action : sous la ligne de l'album ou du film (message.id), sinon en haut de la liste
  let message = null; // { html, id, defaire }
  const boutonsMessage = (m, ecran) => `<div class="boutons">${m.defaire ? `<button type="button" data-action="defaire">${MB.th('↶ Défaire')}</button>` : ''}
    <button type="button" data-films="fermer">${MB.th('Fermer ce message')}</button></div>`;
  function montrerMessage() {
    const haut = champ('message-films');
    haut.innerHTML = message && !document.getElementById(`film-${message.id}`)
      ? `<div class="message" role="status" tabindex="-1">${message.html}${boutonsMessage(message)}</div>` : '';
    const m = document.querySelector('#vue-films .message');
    if (m) { m.scrollIntoView({ block: 'center' }); m.focus({ preventScroll: true }); }
  }

  async function ouvrir(m = null) {
    message = m && m.html ? m : null;
    MB.app.montrerEcran('films');
    champ('q').value = q;
    window.scrollTo({ top: 0 });
    const r = await appeler('films');
    donnees = r && !r.erreur ? r : { films: [], animation: [], groupes: [] };
    perime = false;
    if (message && message.id && q.trim()) { q = ''; champ('q').value = ''; } // pour le montrer à sa place
    rendre();
    // Sans message : le haut de la liste est vidé (sinon un vieux « C'est fait : … », avec son « ↶ Défaire », restait affiché)
    if (message) montrerMessage(); else { champ('message-films').innerHTML = ''; champ('films-titre').focus({ preventScroll: true }); }
  }

  // « ← Revenir » à la liste : un message d'avant (« C'est fait : … ») n'a plus lieu d'être
  function oublierMessage() {
    if (!message) return;
    message = null;
    champ('message-films').innerHTML = '';
    document.querySelectorAll('#films-liste tr.message-ligne').forEach(tr => tr.remove());
  }

  // Après un changement ailleurs (une fiche, « Défaire ») : relue la prochaine fois qu'elle s'affiche
  let perime = false;
  const perimer = () => { perime = true; };
  async function rafraichir() {
    if (!perime && donnees) return;
    const r = await appeler('films');
    donnees = r && !r.erreur ? r : { films: [], animation: [], groupes: [] };
    perime = false;
    message = null;
    champ('message-films').innerHTML = '';
    rendre();
  }

  async function chercher(texte) {
    if (perime) await rafraichir();
    q = String(texte || '');
    message = null;
    champ('message-films').innerHTML = '';
    if (donnees) rendre();
    window.scrollTo({ top: 0 });
  }

  // Un nom qui mène à sa fiche (étape 16 bis) : tous ses films, réalisés ou joués
  const nom = (n, mots) => `<button type="button" class="lien nom-personne" data-personne="cinema" data-nom="${esc(n)}" title="${esc(MB.t('Voir sa fiche'))}">${surligner(n, mots)}</button>`;
  const realisateurs = (f, mots) => f.realisateurs.map(r => nom(r.affiche, mots)).join(', ');
  const badge = f => (f.type === 'envie' ? ` <span class="badge envie">${MB.th('À acheter')}</span>` : '');

  function rendre() {
    const mots = norm(q).split(' ').filter(Boolean);
    const total = donnees.films.length + donnees.animation.length;
    // Ce qu'on cherche : le titre, le titre original, les réalisateurs, les acteurs
    const trouve = f => {
      if (!mots.length) return { ok: true, acteurs: [] };
      const tete = norm(`${f.titre} ${f.titreOriginal} ${f.realisateurs.map(r => `${r.prenom} ${r.nom}`).join(' ')}`);
      const acteurs = f.acteurs.map(a => norm(`${a.nom} ${a.affiche}`));
      const ok = mots.every(m => tete.includes(m) || acteurs.some(a => a.includes(m)));
      return { ok, acteurs: ok ? f.acteurs.filter((a, i) => mots.some(m => !tete.includes(m) && acteurs[i].includes(m))) : [] };
    };
    // plus : ce qui s'ajoute sous le titre (les autres réalisateurs)
    const ligne = (f, colonneRealisateur, t, plus = '') => {
      const avec = t.acteurs.length ? `<span class="fi-avec">${MB.th('avec {noms}', { noms: t.acteurs.slice(0, 2).map(a => nom(a.affiche, mots)).join(', ') })}</span>` : '';
      return `<tr class="fi-film" id="film-${f.id}">
        ${colonneRealisateur ? `<td class="fi-real">${f.realisateurs.length ? realisateurs(f, mots) : MB.th('Réalisateur inconnu')}</td>` : ''}
        <td class="fi-titre"><button type="button" class="lien titre-livre" data-films="fiche" data-id="${f.id}" title="${esc(MB.t('Voir la fiche du film'))}">${surligner(f.titre, mots)}</button>${badge(f)}
          ${f.titreOriginal && f.titreOriginal.toLowerCase() !== f.titre.toLowerCase() ? `<span class="fi-original">${surligner(f.titreOriginal, mots)}</span>` : ''}${plus}${avec}</td>
        <td class="fi-annee">${f.annee ?? ''}</td></tr>${message && message.id === f.id
        ? `<tr class="message-ligne"><td colspan="${colonneRealisateur ? 3 : 2}"><div class="message" role="status" tabindex="-1">${message.html}${boutonsMessage(message)}</div></td></tr>` : ''}`;
    };
    let html = '';
    let vus = 0;
    // 1. Ses films, par réalisateur (le 1er, s'ils sont plusieurs)
    const films = donnees.films.map(f => ({ f, t: trouve(f) })).filter(x => x.t.ok);
    if (films.length) {
      html += `<section class="fi-partie" id="fi-films" aria-labelledby="fi-h-films"><h3 class="mu-titre-genre" id="fi-h-films">${MB.th('FILMS')} <span class="mu-compte">${MB.tnh(films.length, '{n} film', '{n} films')}</span></h3>`;
      let courant = null;
      for (const { f, t } of films) {
        const r = f.realisateurs[0] ? f.realisateurs[0].affiche : '';
        if (r !== courant) {
          if (courant !== null) html += '</tbody></table>';
          courant = r;
          html += `<h4 class="mu-artiste">${r ? nom(r, mots) : MB.th('Réalisateur inconnu')}</h4>
            <table class="fi-films"><thead class="sr"><tr><th>${MB.th('Titre')}</th><th>${MB.th('Année')}</th></tr></thead><tbody>`;
        }
        // Les autres réalisateurs, s'il y en a, sous le titre
        const autres = f.realisateurs.length > 1
          ? `<span class="fi-avec">${MB.th('réalisé aussi par {noms}', { noms: f.realisateurs.slice(1).map(x => nom(x.affiche, mots)).join(', ') })}</span>` : '';
        html += ligne(f, false, t, autres);
      }
      html += `</tbody></table><p class="mu-haut"><button type="button" class="lien" data-films="haut">${MB.th('↑ Revenir en haut')}</button></p></section>`;
      vus += films.length;
    }
    // 2. Ses films d'animation, dans ses groupes
    const anim = donnees.animation.map(f => ({ f, t: trouve(f) })).filter(x => x.t.ok);
    if (anim.length) {
      html += `<section class="fi-partie" id="fi-animation" aria-labelledby="fi-h-anim"><h3 class="mu-titre-genre" id="fi-h-anim">${MB.th('FILMS D\'ANIMATION')} <span class="mu-compte">${MB.tnh(anim.length, '{n} film', '{n} films')}</span></h3>`;
      let groupe = null;
      for (const { f, t } of anim) {
        if (f.groupe !== groupe) {
          if (groupe !== null) html += '</tbody></table>';
          groupe = f.groupe;
          html += `<h4 class="mu-artiste">${esc(groupe || MB.t('Autres'))}</h4>
            <table class="fi-films"><thead class="sr"><tr><th>${MB.th('Réalisateur')}</th><th>${MB.th('Titre')}</th><th>${MB.th('Année')}</th></tr></thead><tbody>`;
        }
        html += ligne(f, true, t);
      }
      html += `</tbody></table><p class="mu-haut"><button type="button" class="lien" data-films="haut">${MB.th('↑ Revenir en haut')}</button></p></section>`;
      vus += anim.length;
    }
    champ('films-resultat').textContent = mots.length
      ? MB.tn(vus, '{n} film trouvé pour « {q} » (sur {total})', '{n} films trouvés pour « {q} » (sur {total})', { q: q.trim(), total: nbFr(total) })
      : MB.tn(total, '{n} film', '{n} films');
    champ('films-aller').innerHTML = !mots.length && films.length && anim.length
      ? `<span>${MB.th('Aller à :')}</span> <button type="button" class="lien" data-films="aller" data-cible="fi-films">${MB.th('Films')}</button> <button type="button" class="lien" data-films="aller" data-cible="fi-animation">${MB.th('Films d\'animation')}</button>`
      : '';
    if (!total) html = `<div class="vide"><p>${MB.th('Aucun film pour l\'instant.')}</p></div>`;
    else if (!vus) {
      html = `<div class="vide"><p>${MB.th('Aucun titre, aucun réalisateur ni aucun acteur ne contient « {q} ».', { q: esc(q.trim()) })}</p>
        <p><button type="button" data-films="effacer">${MB.th('Effacer la recherche')}</button></p></div>`;
    }
    champ('films-liste').innerHTML = html;
  }

  champ('vue-films').addEventListener('click', e => {
    const b = e.target.closest('button[data-films]');
    if (!b) return;
    const quoi = b.dataset.films;
    if (quoi === 'fermer') { message = null; rendre(); champ('message-films').innerHTML = ''; champ('films-titre').focus({ preventScroll: true }); }
    else if (quoi === 'fiche') MB.ficheMedia.ouvrir('film', Number(b.dataset.id));
    else if (quoi === 'aller') { const s = champ(b.dataset.cible); if (s) s.scrollIntoView({ block: 'start' }); }
    else if (quoi === 'haut') { window.scrollTo({ top: 0 }); champ('films-titre').focus({ preventScroll: true }); }
    else if (quoi === 'effacer') { champ('q').value = ''; chercher(''); champ('q').focus(); }
  });

  MB.films = { ouvrir, chercher, perimer, rafraichir, oublierMessage, support, texte: () => q };
})();
