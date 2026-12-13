'use strict';
// Le premier lancement chez elle, et la petite visite (étape 6).
//   - Le premier lancement : la bibliothèque est vide ; son tableur de départ (la copie du 9 décembre 2026, livrée
//     avec le logiciel) est lu tout seul, sans aucune question. Puis : où garder les sauvegardes, puis la visite.
//   - La petite visite : 5 étapes courtes, dans un bandeau en haut de l'écran (il ne cache rien) ; la partie de
//     l'écran dont on parle est entourée. On peut la passer, et la revoir depuis « Sauvegardes ».
//     La dernière étape propose « Reprendre mon tableur à jour », une seule fois, au début.

(function () {
  const { esc, nbFr, dateFr, appeler } = MB;
  const champ = id => document.getElementById(id);
  let depart = null;   // { nom, date } : son tableur de départ
  let etape = -1;      // l'étape de la visite (-1 : pas de visite)

  const dateDepart = () => (depart && depart.date ? dateFr(String(depart.date).slice(0, 10)) : '');

  // « 1 livre a un genre que le logiciel ne connaissait pas (« polar nordique ») : « Le léopard » (NESBØ Jo)… »
  // Avec voir : true, un bouton « Voir ce livre » (dans la liste) à côté de chacun.
  function texteAClasser(r, { voir = false } = {}) {
    const noms = [...(r.genresInconnus || []), ...(r.paysInconnus || [])];
    if (!noms.length) return '';
    const n = (r.aClasser && r.aClasser.total) || noms.reduce((t, x) => t + x.n, 0);
    const liste = noms.slice(0, 5).map(x => `« ${esc(x.nom)} »`).join(', ') + (noms.length > 5 ? '…' : '');
    const livres = (r.aClasser && r.aClasser.livres) || [];
    const quels = livres.length ? `<ul class="a-classer">${livres.map(l => `<li>« ${esc(MB.court(l.titre, 70))} » (${esc(l.auteur)})${voir
      ? ` <button type="button" class="lien" data-action="voir" data-id="${l.id}">${MB.th('Voir ce livre')}</button>` : ''}</li>`).join('')}</ul>`
      + (n > livres.length ? `<p>${MB.th('… et {n} autres.', { n: nbFr(n - livres.length) })}</p>` : '') : '';
    return `<p>${MB.tnh(n,
      '{n} livre a un genre ou un pays que le logiciel ne connaissait pas ({liste}) : il est rangé « à classer », à la fin de la liste. Rien n\'est perdu : vous pourrez le ranger avec « Modifier », ou ajouter ce genre dans « Mon classement ».',
      '{n} livres ont un genre ou un pays que le logiciel ne connaissait pas ({liste}) : ils sont rangés « à classer », à la fin de la liste. Rien n\'est perdu : vous pourrez les ranger avec « Modifier », ou ajouter ce genre dans « Mon classement ».',
      { liste })}</p>${quels}`;
  }

  // ---------------------------------------------------------------- le premier lancement
  async function ouvrir(D) {
    depart = D.depart;
    document.body.classList.add('premier-lancement');
    MB.app.montrerEcran('bienvenue');
    const zone = champ('bienvenue-contenu');
    if (!depart) { accueilNouveau(); return; }
    zone.innerHTML = `<div class="message" role="status">
        <p>${MB.th('<strong>Je prépare votre bibliothèque</strong>, à partir de votre tableur du {date}.', { date: esc(dateDepart()) })}</p>
        <p>${MB.th('Cela prend environ une demi-minute.')} ${MB.th('Votre tableur n\'est pas modifié.')}</p>
        <progress class="attente" aria-label="${MB.th('Préparation en cours')}"></progress>
      </div>`;
    champ('bienvenue-titre').focus();
    const r = await appeler('importerDepart');
    if (r.erreur) { montrerChoixManuel(r.erreur); return; }
    await montrerResultat(r);
  }

  // Un nouveau venu (pas de tableur de départ dans l'installateur) : la langue, puis 3 façons de commencer (modele.js)
  function accueilNouveau() {
    MB.modele.accueil(champ('bienvenue-contenu'), {
      fini: (r, sorte) => (sorte === 'vide'
        ? montrerResultat(r, { haut: `<div class="message" role="status" tabindex="-1"><p>${MB.th('<strong>✓ Votre bibliothèque est prête</strong>, avec un classement d\'exemple : {genres} genres et {pays} pays.', { genres: nbFr(r.genres), pays: nbFr(r.pays) })}</p>
            <p>${MB.th('Ajoutez votre premier livre avec « + Ajouter un livre ». Changez les genres et les pays dans « Mon classement ».')}</p></div>` })
        : montrerResultat(r)),
      // Le tableur d'origine (celui pour qui le logiciel a été fait) : l'import d'origine
      sonFormat: c => lireSonTableur(c),
    });
    champ('bienvenue-titre').focus();
  }

  async function lireSonTableur(c) {
    champ('bienvenue-contenu').innerHTML = `<div class="message" role="status"><p><strong>${MB.th('Je lis votre tableur « {nom} »…', { nom: esc(c.nom) })}</strong>
      ${MB.th('Cela prend environ une demi-minute.')}</p><progress class="attente" aria-label="${MB.th('Lecture en cours')}"></progress></div>`;
    const r = await appeler('reprendreTableur');
    if (r.erreur) { montrerChoixManuel(r.erreur); return; }
    depart = { nom: c.nom, date: new Date().toISOString() };
    await montrerResultat(r);
  }

  // Le tableur de départ est introuvable ou illisible : elle (ou sa fille) choisit le tableur elle-même
  function montrerChoixManuel(erreur) {
    champ('bienvenue-contenu').innerHTML = `<div class="message attention" role="status">
        <p><strong>${erreur ? esc(erreur) : MB.th('Le tableur de départ n\'a pas été trouvé.')}</strong></p>
        <p>${MB.th('Choisissez votre tableur de livres (le fichier LibreOffice où sont vos livres). Il ne sera pas modifié.')}</p>
        <div class="boutons"><button type="button" class="principal" data-action="bienvenue-choisir">${MB.th('Choisir mon tableur…')}</button>
          <button type="button" data-action="bienvenue-rapport">${MB.th('Préparer un rapport pour la personne qui vous aide')}</button></div>
      </div><div id="bienvenue-rapport"></div>`;
    champ('bienvenue-titre').focus();
  }

  async function choisirManuellement(b) {
    b.disabled = true;
    try {
      const c = await appeler('choisirTableur');
      if (c.erreur) { montrerChoixManuel(c.erreur); return; }
      if (c.annule) return;
      champ('bienvenue-contenu').innerHTML = `<div class="message" role="status"><p><strong>${MB.th('Je lis votre tableur « {nom} »…', { nom: esc(c.nom) })}</strong>
        ${MB.th('Cela prend environ une demi-minute.')}</p><progress class="attente" aria-label="${MB.th('Lecture en cours')}"></progress></div>`;
      const r = await appeler('reprendreTableur');
      if (r.erreur) { montrerChoixManuel(r.erreur); return; }
      depart = { nom: c.nom, date: new Date().toISOString() };
      await montrerResultat(r);
    } finally {
      b.disabled = false;
    }
  }

  async function montrerResultat(r, { haut = null } = {}) {
    await MB.app.recharger();
    const livresLa = haut || `<div class="message" role="status" tabindex="-1">
        <p>${MB.th('<strong>✓ Vos {n} livres sont là</strong> : {papier} papier, {numerique} et {envie} à acheter.', {
          n: nbFr(r.apres), papier: nbFr(r.parType.papier), numerique: MB.tn(r.parType.numerique, '{n} numérique', '{n} numériques'), envie: nbFr(r.parType.envie) })}</p>
        ${r.albums || r.films ? `<p>${MB.th('Avec aussi {albums} et {films}.', { albums: MB.tn(r.albums || 0, '{n} album', '{n} albums'), films: MB.tn(r.films || 0, '{n} film', '{n} films') })}</p>` : ''}
        ${texteAClasser(r)}
      </div>`;
    // Ses sauvegardes vont tout de suite dans un dossier sur le bureau, sans rien lui demander
    const s = await appeler('sauvegardesSurLeBureau');
    await rafraichirLigne();
    if (!s.erreur && s.sauvegarde && s.sauvegarde.dossier) {
      champ('bienvenue-contenu').innerHTML = `${livresLa}
        <h3 class="sous-titre-ecran">${MB.th('Vos sauvegardes')}</h3>
        <div class="message" role="status"><p><strong>${MB.th('✓ Vos sauvegardes vont aussi dans un dossier « {dossier} », sur le bureau.', { dossier: esc(s.sousDossier) })}</strong> ${MB.th('Une première sauvegarde vient d\'y être faite.')}</p>
          <p>${MB.th('Le logiciel sauvegarde vos livres tout seul, chaque jour et à la fermeture.')} ${MB.th('Si vous avez OneDrive, ou une clé USB qui reste à côté de l\'ordinateur, vous pouvez les y mettre plutôt : c\'est plus sûr si l\'ordinateur tombe en panne.')}</p></div>
        <div class="actions-form">
          <button type="button" class="principal" data-action="bienvenue-suite">${MB.th('Continuer : la petite visite')}</button>
          <button type="button" data-action="bienvenue-dossier">${MB.th('Choisir un autre dossier…')}</button>
        </div>
        <div id="bienvenue-dossier-message"></div>`;
      champ('bienvenue-contenu').querySelector('.message').focus();
      return;
    }
    // Le bureau n'est pas disponible : elle choisit un dossier, ou plus tard
    champ('bienvenue-contenu').innerHTML = `${livresLa}
      <h3 class="sous-titre-ecran">${MB.th('Où garder vos sauvegardes ?')}</h3>
      <p class="intro">${MB.th('Le logiciel sauvegarde vos livres tout seul, chaque jour et à la fermeture.')} ${MB.th('Choisissez aussi un deuxième endroit, au cas où l\'ordinateur tomberait en panne : votre OneDrive, ou une clé USB qui reste à côté de l\'ordinateur.')}</p>
      <div class="actions-form">
        <button type="button" class="principal" data-action="bienvenue-dossier">${MB.th('Choisir le dossier des sauvegardes…')}</button>
        <button type="button" data-action="bienvenue-suite">${MB.th('Plus tard')}</button>
      </div>
      <div id="bienvenue-dossier-message"></div>`;
    champ('bienvenue-contenu').querySelector('.message').focus();
  }

  async function choisirDossier(b) {
    b.disabled = true;
    try {
      const r = await appeler('choisirDossierSauvegarde');
      const zone = champ('bienvenue-dossier-message');
      if (r.erreur) { zone.innerHTML = `<div class="message attention"><p><strong>${esc(r.erreur)}</strong></p></div>`; return; }
      if (r.annule) return;
      await rafraichirLigne();
      const ok = r.sauvegarde && r.sauvegarde.dossier;
      zone.innerHTML = `<div class="message${ok ? '' : ' attention'}" role="status"><p><strong>${ok
        ? MB.th('✓ C\'est noté : une première sauvegarde vient d\'y être faite.')
        : `⚠ ${esc((r.sauvegarde && r.sauvegarde.erreurDossier) || MB.t('Ce dossier n\'est pas disponible.'))}`}</strong></p>
        <div class="boutons"><button type="button" class="principal" data-action="bienvenue-suite">${MB.th('Continuer : la petite visite')}</button></div></div>`;
      zone.querySelector('[data-action="bienvenue-suite"]').focus();
    } finally {
      b.disabled = false;
    }
  }

  // La ligne « ✓ Dernière sauvegarde » du haut, à jour
  async function rafraichirLigne() {
    const e = await appeler('etatSauvegardes');
    if (e && !e.erreur) MB.ecranSauvegardes.majLigne(e);
  }

  // Fin du premier lancement : la liste, puis la petite visite
  async function terminer() {
    document.body.classList.remove('premier-lancement');
    await MB.app.montrerListeDepuisLeDebut();
    visite(0);
  }

  // ---------------------------------------------------------------- la petite visite
  // place : où mettre le bandeau, juste à côté de ce dont il parle (pour les voir ensemble, même en A++)
  const ETAPES = () => [
    // titre : du texte (échappé plus bas) ; texte : du HTML
    { cible: 'nav.onglets [data-vue="classement"]', titre: MB.t('Vos livres, dans l\'ordre de vos étagères'),
      texte: `${MB.app.compteurs()
        ? MB.th('« Mes livres », dans le menu à gauche, montre vos {n} livres comme sur vos étagères : chaque genre, puis chaque zone et chaque pays, comme dans votre tableur.', { n: nbFr(MB.app.compteurs()) })
        : MB.th('« Mes livres », dans le menu à gauche, montre vos livres comme sur vos étagères : chaque genre, puis chaque zone et chaque pays, comme dans votre tableur.')} `
        + `${MB.th('Le n° de gauche est la place du livre sur l\'étagère.')} ${MB.th('Un clic sur un titre ouvre la fiche du livre, pour le lire ou le corriger.')}` },
    { cible: '#q', titre: MB.t('Chercher un livre'),
      texte: MB.th('La case « Chercher » est toujours en haut. Tapez quelques mots du titre ou du nom de l\'auteur, dans n\'importe quel ordre, avec ou sans accents : la liste se réduit tout de suite.') },
    { cible: '.boutons-ajout', titre: MB.t('Ajouter un livre, ou une pile de livres'),
      texte: MB.th('« + Ajouter un livre » pour un seul livre ; « + Ajouter une pile » au retour d\'une brocante. Avant de ranger, le logiciel vous montre la place du livre sur l\'étagère.') },
    { cible: '.pied-menu', titre: MB.t('« ↶ Défaire », et vos sauvegardes'),
      texte: MB.th('Une erreur ? Après chaque action, le bouton « ↶ Défaire » apparaît en bas à gauche : il remet les choses comme avant. Juste au-dessus, une ligne dit quand vos livres ont été sauvegardés : ils le sont tout seuls.') },
    // La dernière étape : pour le tableur d'origine, « Reprendre mon tableur à jour » ; pour un nouveau venu, l'Aide
    depart
      ? { cible: null, titre: dateDepart() ? MB.t('Votre tableur a-t-il changé depuis le {date} ?', { date: dateDepart() }) : MB.t('Votre tableur a-t-il changé depuis le jour de l\'installation ?'),
        texte: MB.th('Si vous avez ajouté des livres dans votre tableur LibreOffice depuis, reprenez-le maintenant : le logiciel le relit en entier. <strong>Faites-le une seule fois, maintenant.</strong> Ensuite, ajoutez vos livres ici : c\'est le logiciel qui tient votre bibliothèque.'),
        fin: true }
      : { cible: '.onglet[data-vue="aide"]', titre: MB.t('C\'est tout !'),
        texte: MB.th('Tout le reste est expliqué dans « Aide », en bas du menu : la musique, les films, les protège-livres, les sauvegardes, la langue. Bonne lecture !'),
        fin: 'simple' },
  ];

  function visite(i) {
    const etapes = ETAPES();
    enleverCible();
    etape = i;
    const boite = champ('visite');
    if (i < 0 || i >= etapes.length) { boite.hidden = true; boite.innerHTML = ''; etape = -1; remettreBandeau(boite); return; }
    const e = etapes[i];
    // Le bandeau va juste à côté de ce dont il parle (sinon : sous les onglets)
    const [ou, selecteur] = e.place || [];
    const repere = selecteur && document.querySelector(selecteur);
    if (repere) repere.insertAdjacentElement(ou === 'avant' ? 'beforebegin' : 'afterend', boite);
    else remettreBandeau(boite);
    boite.innerHTML = `<div class="visite-entete"><span>${MB.th('La petite visite · {n} / {total}', { n: i + 1, total: etapes.length })}</span>
        <button type="button" class="lien" data-visite="passer">${MB.th('Passer la visite')}</button></div>
      <h2 id="visite-titre" tabindex="-1">${esc(e.titre)}</h2>
      <p>${e.texte}</p>
      <div class="boutons">${e.fin === 'simple'
        ? `<button type="button" class="principal" data-visite="fermer">${MB.th('Terminer la visite')}</button>`
        : e.fin
        ? `<button type="button" class="principal" data-visite="reprendre">${MB.th('Reprendre mon tableur à jour…')}</button>
           <button type="button" data-visite="fermer">${MB.th('Non, il n\'a pas changé')}</button>`
        : `<button type="button" class="principal" data-visite="suivant">${MB.th('Suivant →')}</button>`}
        ${i > 0 ? `<button type="button" data-visite="precedent">${MB.th('← Précédent')}</button>` : ''}</div>`;
    boite.hidden = false;
    const cible = e.cible && document.querySelector(e.cible);
    if (cible) cible.classList.add('visite-cible');
    cadrer(boite, cible);
    // Entrée passe à la suite : le focus va sur le bouton principal
    (boite.querySelector('button.principal') || champ('visite-titre')).focus({ preventScroll: true });
  }
  // Faire défiler juste ce qu'il faut pour voir ensemble le bandeau (en entier) et la partie entourée.
  // Si les deux ne tiennent pas dans l'écran (gros texte, petit écran) : le bandeau en entier d'abord.
  // La barre « Chercher » reste en haut de l'écran : la place visible commence sous elle. Le menu de gauche et cette
  // barre ne bougent pas : ce qui s'y trouve est toujours visible.
  function cadrer(boite, cible) {
    const barre = document.getElementById('barre-haut');
    const dessus = barre ? barre.getBoundingClientRect().height : 0;
    const vh = window.innerHeight - dessus;
    const marge = 10;
    const zone = el => { const r = el.getBoundingClientRect(); return { haut: r.top + window.scrollY - dessus, bas: r.bottom + window.scrollY - dessus }; };
    const b = zone(boite);
    const c = cible && !cible.closest('.reliure, #barre-haut') ? zone(cible) : b;
    const haut = Math.min(b.haut, c.haut);
    const bas = Math.max(b.bas, c.bas);
    let y;
    if (bas - haut + 2 * marge <= vh) y = Math.min(Math.max(window.scrollY, bas - vh + marge), haut - marge);
    else y = c.haut < b.haut ? b.bas - vh + marge : b.haut - marge;
    window.scrollTo({ top: Math.max(0, y) });
  }
  function enleverCible() { document.querySelectorAll('.visite-cible').forEach(x => x.classList.remove('visite-cible')); }
  // Le bandeau à sa place d'origine, en haut de l'écran, sous la barre « Chercher »
  function remettreBandeau(boite) {
    const barre = document.getElementById('barre-haut');
    if (barre && barre.nextElementSibling !== boite) barre.insertAdjacentElement('afterend', boite);
  }

  // « Revoir la petite visite » (depuis « Sauvegardes ») : on revient d'abord à la liste
  async function revoir() {
    if (MB.app.ecran() !== 'liste') {
      MB.app.changerOnglet('classement');
      // La liste remet d'abord sa position (deux images plus tard) : la visite vient après
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))));
    }
    if (!depart) depart = (MB.app.donnees() || {}).depart || null;
    visite(0);
  }

  // ---------------------------------------------------------------- les événements
  champ('vue-bienvenue').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    switch (b.dataset.action) {
      case 'bienvenue-choisir': choisirManuellement(b); break;
      case 'bienvenue-dossier': choisirDossier(b); break;
      case 'bienvenue-suite': terminer(); break;
      case 'bienvenue-rapport': MB.ecranSauvegardes.preparerRapport(b, champ('bienvenue-rapport')); break;
      default:
    }
  });
  champ('visite').addEventListener('click', e => {
    const b = e.target.closest('button[data-visite]');
    if (!b) return;
    switch (b.dataset.visite) {
      case 'suivant': visite(etape + 1); break;
      case 'precedent': visite(etape - 1); break;
      case 'passer': case 'fermer': visite(-1); break;
      case 'reprendre': visite(-1); MB.ecranSauvegardes.ouvrirReprise(); break;
      default:
    }
  });
  champ('visite').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); visite(-1); } });
  champ('visite-revoir').addEventListener('click', revoir);

  MB.premierLancement = { ouvrir, visite, revoir, texteAClasser, enCours: () => etape >= 0 };
})();
