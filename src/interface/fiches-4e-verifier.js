'use strict';
// « Vérifier mes 4e de couverture » (version 1.2) : les fiches que le logiciel n'a pas rangées toutes seules,
// une à la fois. D'abord celles où il propose un livre (« presque sûres »), puis celles qu'il n'a pas retrouvées, puis
// celles qu'elle a passées. Pour chacune : sa fiche (le début du texte) et le livre proposé, déjà coché ; les autres
// livres de cet auteur (un autre tome ?) à cocher en plus ; « Non, chercher un autre livre » ; « Laisser de côté » ;
// « Passer ». Chaque choix est écrit tout de suite, et « ↶ Défaire » le reprend. Après chaque choix, la page remonte :
// le message et la fiche suivante sont en haut (sinon, elle ne les voyait pas).

(function () {
  const { esc, nbFr, appeler } = MB;
  const champ = id => document.getElementById(id);
  let donnees = null;   // { liste, douteux, passees, faites, laissees }
  let ajoutes = [];     // les livres choisis par « Chercher un autre livre », pour la fiche affichée
  let occupe = false;
  let minuterie = null;

  const courante = () => (donnees && donnees.liste.length ? donnees.liste[0] : null);
  const TYPES = () => ({ numerique: MB.t('numérique'), envie: MB.t('liste d\'envies') });

  // Un livre à cocher : son titre, son auteur, où il est rangé ; s'il a déjà un résumé à elle, il sera gardé
  function caseLivre(l, coche) {
    const type = TYPES()[l.type] ? ` · ${esc(TYPES()[l.type])}` : '';
    const garde = l.resume === 'sien' ? `<span class="f4e-garde">${MB.th('Il a déjà un résumé écrit par vous : il sera gardé.')}</span>` : '';
    return `<label class="f4e-livre"><input type="checkbox" value="${l.id}"${coche ? ' checked' : ''}>
      <span><strong>${esc(l.titre)}</strong><span class="f4e-ou">${esc(l.auteur)} · ${esc(l.ou)}${type}</span>${garde}</span></label>`;
  }

  function message(m) {
    const z = champ('f4e-v-message');
    z.innerHTML = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}</div>` : '';
  }
  // En haut de la page : le message, le nombre de fiches qui restent, la fiche (le focus sur le message s'il y en a un)
  function enHaut() {
    window.scrollTo({ top: 0 });
    const m = champ('f4e-v-message').firstElementChild;
    (m || champ('f4e-v-titre')).focus({ preventScroll: true });
  }

  function rendre() {
    const c = champ('f4e-v-contenu');
    const item = courante();
    const compte = donnees ? `<span class="aide">${MB.th('Déjà faites : {faites} · laissées de côté : {laissees} · passées : {passees}', {
      faites: esc(nbFr(donnees.faites)), laissees: esc(nbFr(donnees.laissees)), passees: esc(nbFr(donnees.passees)) })}</span>` : '';
    if (!item) {
      c.innerHTML = `<div class="carte"><p><strong>${MB.th('✓ Toutes vos fiches sont vérifiées.')}</strong></p><p>${compte}</p>
        <div class="actions-form"><button type="button" class="principal" data-action="v-plus-tard">${MB.th('Revenir aux sauvegardes')}</button></div></div>`;
      return;
    }
    const proposes = item.propose ? [item.propose] : [];
    // Les livres ajoutés par la recherche : pour cette fiche, sans celui déjà proposé
    ajoutes = ajoutes.filter(l => l.cleFiche === item.cle && !proposes.some(p => p.id === l.id));
    const deja = new Set([...proposes, ...ajoutes].map(l => l.id));
    const autres = item.autres.filter(l => !deja.has(l.id));
    const titreDroite = ajoutes.length ? MB.th('Le livre choisi') : item.propose ? MB.th('Le livre trouvé') : MB.th('Aucun livre n\'a été trouvé tout seul');
    const pourquoi = ajoutes.length ? MB.th('Vérifiez que c\'est bien le bon livre, puis « Oui ».')
      : item.propose ? MB.th('Le titre est écrit un peu autrement : vérifiez que c\'est bien lui.')
        : item.raison === 'auteur' ? MB.th('Cet auteur n\'a pas été reconnu (son nom est peut-être écrit autrement). Cherchez le livre.')
          : MB.th('Le titre n\'a pas été reconnu. Est-ce un de ces livres ?');
    const listeAutres = autres.length ? `<p class="f4e-sous-titre">${item.propose || ajoutes.length ? MB.th('Cette fiche va aussi pour un autre livre (un autre tome) ? Cochez-le :') : MB.th('Les livres de cet auteur :')}</p>
      ${autres.map(l => caseLivre(l, false)).join('')}` : '';
    const rechercheOuverte = !item.propose && !autres.length && !ajoutes.length;
    const passee = item.passee ? ` <span class="f4e-passee">${MB.th('(vous l\'aviez passée)')}</span>` : '';
    c.innerHTML = `<p class="f4e-v-progression"><strong>${MB.tnh(donnees.liste.length, 'Encore {n} fiche à vérifier', 'Encore {n} fiches à vérifier')}</strong> ${compte}</p>
      <div class="deux-cartes">
        <div class="carte"><h3 class="titre-carte">${MB.th('Votre fiche')}${passee}</h3>
          <p class="aide">${MB.th('Fichier « {fichier} »', { fichier: esc(item.chemin) })}</p>
          <p><span class="f4e-ligne-titre">${esc(item.entete)}</span></p>
          <p class="f4e-debut">${esc(item.debut).replace(/\n/g, '<br>')}</p></div>
        <div class="carte"><h3 class="titre-carte">${titreDroite}</h3>
          <p class="aide">${pourquoi}</p>
          <fieldset class="f4e-livres"><legend class="sr">${MB.th('Les livres de cette fiche')}</legend>
            ${[...ajoutes, ...proposes].map(l => caseLivre(l, true)).join('')}${listeAutres}</fieldset>
          <div id="f4e-v-chercher" class="f4e-chercher"${rechercheOuverte ? '' : ' hidden'}>
            <label for="f4e-v-q">${MB.th('Chercher dans vos livres (des mots du titre ou de l\'auteur) :')}</label>
            <div class="f4e-chercher-ligne"><input id="f4e-v-q" type="search" autocomplete="off" value="${esc(item.cherche)}">
              <button type="button" data-action="v-lancer">${MB.th('Chercher')}</button></div>
            <div id="f4e-v-resultats" aria-live="polite"></div>
          </div>
        </div>
      </div>
      <p id="f4e-v-indice" class="aide" hidden>${MB.th('Cochez le livre de cette fiche, ou cherchez-le : « Oui » attend un livre coché.')}</p>
      <div class="actions-form">
        <button type="button" class="principal" data-action="v-oui"></button>
        <button type="button" data-action="v-chercher">${MB.th('Non, chercher un autre livre')}</button>
        <button type="button" data-action="v-laisser">${MB.th('Laisser de côté')}</button>
      </div>
      <div class="actions-form f4e-v-bas">
        <button type="button" data-action="v-passer">${MB.th('Passer (la revoir plus tard)')}</button>
        <button type="button" data-action="v-plus-tard">${MB.th('Continuer plus tard')}</button>
      </div>`;
    majBouton();
    // L'auteur n'est pas reconnu : la recherche est faite tout de suite, avec le titre de la fiche
    if (rechercheOuverte) chercher({ defiler: false });
  }

  const coches = () => [...champ('f4e-v-contenu').querySelectorAll('.f4e-livres input:checked')].map(i => Number(i.value));
  function majBouton() {
    const b = champ('f4e-v-contenu').querySelector('[data-action="v-oui"]');
    if (!b) return;
    const n = coches().length;
    b.textContent = n > 1 ? MB.t('Oui, ces {n} livres', { n: nbFr(n) }) : MB.t('Oui, c\'est ce livre');
    b.disabled = n === 0;
    champ('f4e-v-indice').hidden = n > 0;
  }

  async function charger() {
    const r = await appeler('fiches4eAVerifier');
    if (r.erreur) { donnees = null; champ('f4e-v-contenu').innerHTML = ''; message({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return false; }
    donnees = r;
    return true;
  }

  // Ouvrir l'écran (depuis « Sauvegardes ») ; ses fichiers sont relus si besoin (quelques secondes)
  async function ouvrir(m = null) {
    ajoutes = [];
    MB.app.montrerEcran('f4e');
    window.scrollTo({ top: 0 });
    message(null);
    champ('f4e-v-contenu').innerHTML = `<div class="message" role="status"><p><strong>${MB.th('Lecture de vos fichiers…')}</strong> <span id="f4e-v-compte"></span></p>
      <progress class="attente" aria-label="${MB.th('Lecture en cours')}"></progress></div>`;
    clearInterval(minuterie);
    minuterie = setInterval(async () => {
      const e = await appeler('fiches4eEtat');
      const a = e && e.avancement;
      const s = champ('f4e-v-compte');
      if (a && a.total && s) s.textContent = MB.t('{lus} sur {total}', { lus: nbFr(a.lus), total: nbFr(a.total) });
    }, 250);
    try {
      if (!(await charger())) return;
    } finally {
      clearInterval(minuterie);
    }
    message(m);
    rendre();
    enHaut();
  }

  // Après « ↶ Défaire » (app.js) : la liste est relue ; la fiche défaite revient
  async function rafraichir(m) {
    ajoutes = [];
    if (!(await charger())) return;
    message(m);
    rendre();
    enHaut();
  }

  async function choisir(valeur) {
    const item = courante();
    if (!item || occupe) return;
    occupe = true;
    try {
      const r = await appeler('fiches4eChoisir', item.cle, valeur);
      if (r.erreur) { message({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); enHaut(); return; }
      MB.app.majDefaire(r.defaire);
      const titres = (r.titres || []).map(x => MB.th('« {titre} »', { titre: esc(MB.court(x, 140)) }));
      let html;
      if (r.laisse) html = MB.th('La fiche « {fiche} » est laissée de côté.', { fiche: esc(item.entete) });
      else if (titres.length > 1) html = MB.th('✓ Le texte de la fiche est maintenant dans {liste}.', { liste: MB.t('{liste} et {dernier}', { liste: titres.slice(0, -1).join(', '), dernier: titres[titres.length - 1] }) });
      else html = MB.th('✓ Le texte de la fiche est maintenant dans {titre}.', { titre: titres[0] });
      if (r.gardes && r.gardes.length) html += ` ${MB.th('Votre propre résumé de {titres} est gardé.', { titres: r.gardes.map(x => MB.th('« {titre} »', { titre: esc(MB.court(x, 70)) })).join(', ') })}`;
      ajoutes = [];
      await charger();
      message({ html: `<p><strong>${html}</strong> ${MB.th('Pour revenir en arrière : « ↶ Défaire ».')}</p>
        <p>${courante() ? MB.th('Voici la fiche suivante.') : ''}</p>` });
      rendre();
      enHaut();
    } finally {
      occupe = false;
    }
  }

  async function passerFiche() {
    const item = courante();
    if (!item || occupe) return;
    occupe = true;
    try {
      const r = await appeler('fiches4ePasser', item.cle);
      if (r.erreur) { message({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); enHaut(); return; }
      ajoutes = [];
      await charger();
      message({ html: `<p>${MB.th('La fiche « {fiche} » est passée : elle reviendra après les autres.', { fiche: esc(item.entete) })}
        ${donnees.liste.length > 1 ? MB.th('Voici la fiche suivante.') : ''}</p>` });
      rendre();
      enHaut();
    } finally {
      occupe = false;
    }
  }

  // « Non, chercher un autre livre » : la case de recherche
  function montrerRecherche() {
    message(null); // le message d'avant n'est plus à jour
    champ('f4e-v-chercher').hidden = false;
    const q = champ('f4e-v-q');
    q.focus();
    q.select();
    champ('f4e-v-chercher').scrollIntoView({ block: 'nearest' });
  }
  async function chercher({ defiler = true } = {}) {
    const q = champ('f4e-v-q');
    const zone = champ('f4e-v-resultats');
    if (!q || !q.value.trim()) return;
    const r = await appeler('fiches4eChercherLivres', q.value);
    const liste = Array.isArray(r) ? r : [];
    zone.innerHTML = liste.length
      ? `<p class="aide">${MB.tnh(liste.length, '{n} livre trouvé : cliquez sur le bon.', '{n} livres trouvés : cliquez sur le bon.')}</p><ul class="f4e-resultats">${liste.map(l => `<li>
          <button type="button" class="lien" data-action="v-prendre" data-id="${l.id}">${esc(l.titre)}</button>
          <span class="f4e-ou">${esc(l.auteur)} · ${esc(l.ou)}</span></li>`).join('')}</ul>`
      : `<p>${MB.th('Aucun livre ne contient tous ces mots. Essayez avec moins de mots, ou seulement le nom de l\'auteur.')}</p>`;
    zone._livres = liste;
    if (defiler) zone.scrollIntoView({ block: 'nearest' });
  }
  // Un livre trouvé par la recherche : c'est lui (les autres sont décochés)
  function prendre(id) {
    const item = courante();
    const l = (champ('f4e-v-resultats')._livres || []).find(x => x.id === id);
    if (!item || !l) return;
    // Déjà dans la liste (le livre proposé, un autre tome) : il est seulement coché
    const dejaLa = (item.propose && item.propose.id === id) || item.autres.some(x => x.id === id) || ajoutes.some(x => x.id === id);
    if (!dejaLa) ajoutes.unshift({ ...l, cleFiche: item.cle });
    rendre();
    champ('f4e-v-contenu').querySelectorAll('.f4e-livres input').forEach(i => { i.checked = Number(i.value) === id; });
    majBouton();
    const oui = champ('f4e-v-contenu').querySelector('[data-action="v-oui"]');
    oui.scrollIntoView({ block: 'nearest' });
    oui.focus({ preventScroll: true });
  }

  // « Continuer plus tard » : « Sauvegardes », sur le bloc « Vos 4e de couverture », avec une phrase qui rassure
  async function retour() {
    clearInterval(minuterie);
    const reste = donnees ? donnees.liste.length : 0;
    await MB.ecranSauvegardes.ouvrir();
    if (reste) {
      MB.fiches4e.montrer(`<p><strong>${MB.th('Vos choix sont gardés.')}</strong>
        ${MB.tnh(reste, 'Il reste {n} fiche à vérifier : « Vérifier les fiches une à une… » reprend là où vous en étiez.', 'Il reste {n} fiches à vérifier : « Vérifier les fiches une à une… » reprend là où vous en étiez.')}</p>`);
    }
  }

  champ('vue-f4e').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    switch (b.dataset.action) {
      case 'v-oui': choisir(coches()); break;
      case 'v-laisser': choisir('laisse'); break;
      case 'v-chercher': montrerRecherche(); break;
      case 'v-lancer': chercher(); break;
      case 'v-prendre': prendre(Number(b.dataset.id)); break;
      case 'v-passer': passerFiche(); break;
      case 'v-plus-tard': retour(); break;
      default:
    }
  });
  champ('vue-f4e').addEventListener('change', e => { if (e.target.closest('.f4e-livres')) majBouton(); });
  champ('vue-f4e').addEventListener('keydown', e => {
    if (e.target.id === 'f4e-v-q' && e.key === 'Enter') { e.preventDefault(); chercher(); return; }
    if (e.key === 'Escape') {
      if (e.target.id === 'f4e-v-q' && e.target.value) return; // Échap efface d'abord la recherche (le navigateur s'en charge)
      e.preventDefault();
      retour();
    }
  });

  MB.f4eVerifier = { ouvrir, rafraichir };
})();
