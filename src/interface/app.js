'use strict';
// L'écran de « Ma bibliothèque » : la liste de ses livres, les messages après une action, « Défaire »
// et les dernières actions. Le tri et la place n° sont calculés par le logiciel (src/logique) et reçus
// tout prêts ; après chaque action, la liste est relue en entier : elle est toujours juste.
// Le formulaire « Ajouter / Modifier » est dans formulaire.js.

(function () {
  const { $, esc, nbFr, dateFr, norm, surligner, titreAffiche, basculerTitre, appeler, phrasePlace, court, quandFr } = MB;

  // Les textes de ces tables sont traduits au moment où ils s'affichent (MB.t), d'où les fonctions
  const TYPES = () => ({ papier: MB.th('Papier'), numerique: MB.th('Numérique'), envie: MB.th('À acheter') });
  const FILTRES = { papier: ['papier'], papiernum: ['papier', 'numerique'], tout: ['papier', 'numerique', 'envie'], envie: ['envie'] };
  const NOM_FILTRE = () => ({
    papier: MB.th('Papier'), papiernum: MB.th('Papier et numériques'), tout: MB.th('Tout'), envie: MB.th('Liste d\'envies'),
  });
  // Le titre de la liste, selon l'onglet
  const TITRES = () => ({ classement: MB.t('Mes livres'), auteurs: MB.t('Par auteur') });
  // Le texte du bouton « Défaire », selon la dernière action
  const DEFAIRE = () => ({
    ajout: MB.t('Défaire l\'ajout'), modification: MB.t('Défaire les changements'), suppression: MB.t('Remettre le livre supprimé'), achat: MB.t('Défaire l\'achat'),
    classement: MB.t('Défaire le classement'), auteur: MB.t('Défaire la fiche'), fiche: MB.t('Défaire le texte'),
    protege: MB.t('Défaire le changement'), formats: MB.t('Défaire le format'), feuille: MB.t('Défaire le changement'), internet: MB.t('Défaire les infos'),
    '4e': MB.t('Défaire les 4e de couverture'), '4e-choix': MB.t('Défaire le choix'),
  });
  // Le même, en court, pour le bouton du menu : il tient sur une ligne en A++ dans son écran (1366 px),
  // sinon le menu dépasse et « Aide » est coupé (passe du testeur avant l'installation, 10/12/2026)
  const DEFAIRE_MENU = () => ({
    ...DEFAIRE(), modification: MB.t('Défaire la retouche'), suppression: MB.t('Remettre ce livre'),
    classement: MB.t('Défaire'), protege: MB.t('Défaire la retouche'), feuille: MB.t('Défaire'), '4e': MB.t('Défaire'),
  });
  // Les écrans : leur partie de la page. Les « principaux » sont ceux où l'on revient en quittant un formulaire.
  const ECRANS = {
    liste: 'vue-liste', historique: 'vue-historique', sauvegardes: 'vue-sauvegardes', recap: 'vue-recap', fiches: 'vue-fiches',
    'mon-classement': 'vue-mon-classement', formulaire: 'vue-form', 'pile-debut': 'vue-pile-debut', 'pile-fin': 'vue-pile-fin',
    bienvenue: 'vue-bienvenue', 'fiche-livre': 'vue-fiche-livre', protege: 'vue-protege', reglages: 'vue-reglages', internet: 'vue-internet',
    aide: 'vue-aide', stats: 'vue-stats', musique: 'vue-musique', films: 'vue-films', 'fiche-media': 'vue-fiche-media', 'fiche-personne': 'vue-fiche-personne', 'form-media': 'vue-form-media',
    f4e: 'vue-f4e', // « Vérifier mes 4e de couverture » (fiches-4e-verifier.js)
  };
  const PRINCIPAUX = ['liste', 'historique', 'sauvegardes', 'recap', 'stats', 'musique', 'films', 'fiches', 'mon-classement', 'protege', 'reglages', 'aide'];
  // Ouvrir un écran principal (autre que la liste)
  const ouvrirEcran = (nom, message) => ({
    historique: () => ouvrirHistorique(message),
    sauvegardes: () => MB.ecranSauvegardes.ouvrir(message),
    recap: () => MB.recap.ouvrir(message),
    stats: () => MB.stats.ouvrir(message),
    // « Mes chiffres » (une entrée du menu) : la dernière des 2 pages ouverte, d'abord ses statistiques
    chiffres: () => (etat.chiffres === 'recap' ? MB.recap.ouvrir(message) : MB.stats.ouvrir(message)),
    musique: () => MB.musique.ouvrir(message),
    films: () => MB.films.ouvrir(message),
    fiches: () => MB.fiches.ouvrir(message),
    'mon-classement': () => MB.monClassement.ouvrir(message),
    protege: () => MB.protege.ouvrir(message),
    reglages: () => MB.reglages.ouvrir(message),
    aide: () => ouvrirAide(),
  })[nom]?.();
  const LIGNES_PAR_BLOC = 100; // la liste est découpée en blocs : seuls ceux qu'on voit sont dessinés

  // ---------------------------------------------------------------- les données
  let D = null;
  let parAuteur = [];
  const parId = new Map();
  const nomGenre = new Map();
  const nomPays = new Map();
  const zoneDuPays = new Map();
  const etat = {
    ecran: 'liste',        // liste, historique, sauvegardes, formulaire, pile-debut ou pile-fin
    ecranPrincipal: 'liste', // la liste, les dernières actions ou les sauvegardes : où revenir en quittant un formulaire
    vue: 'classement', filtre: 'tout', q: '', taille: '1',
    surligne: null, marque: '', // le livre qu'on vient de ranger, modifier…
    message: null,              // { html, livreId, attention, defaire }
  };
  let titres = [];      // les titres de genre (ou de lettre) affichés, dans l'ordre
  let titresPays = [];  // les titres de pays affichés
  let minuterie = null;
  let defilementListe = 0;  // où l'on était dans la liste avant d'ouvrir un autre écran
  let occupe = false;       // une action est en cours : on ne la lance pas deux fois
  let listePerimee = false; // les livres ont été relus pendant une pile : la liste est à redessiner

  // Lire (ou relire) tous ses livres. Renvoie false si c'est impossible.
  async function charger() {
    const d = await appeler('demarrage');
    if (!d || d.erreur) return false;
    D = d;
    parId.clear();
    nomGenre.clear();
    nomPays.clear();
    zoneDuPays.clear();
    const nomZone = new Map(D.zones.map(z => [z.id, z.nom]));
    D.genres.forEach(g => nomGenre.set(g.id, g.nom));
    D.pays.forEach(p => { nomPays.set(p.id, p.nom); zoneDuPays.set(p.id, nomZone.get(p.zoneId)); });
    D.livres.forEach((l, i) => { l.rang = i; }); // l'ordre de son classement (pour trier une pile)
    for (const l of D.livres) {
      l.nAuteur = norm(l.auteur);
      l.nTitre = norm(l.titre);
      l.cherche = `${l.nAuteur} ${l.nTitre} ${norm(l.edition)}`;
      l.date = dateFr(l.dateAchat);
      parId.set(l.id, l);
    }
    parAuteur = [...D.livres].sort((a, b) => a.rangAuteur - b.rangAuteur);
    const c = D.compteurs;
    const total = c.papier + c.numerique + c.envie;
    $('#compteurs').innerHTML = `<span class="total">${MB.tnh(total, '{n} livre', '{n} livres')}</span><span class="sr"> : </span>`
      + `<span class="detail">${MB.th('{n} papier', { n: nbFr(c.papier) })} · ${MB.tnh(c.numerique, '{n} numérique', '{n} numériques')} · ${MB.th('{n} à acheter', { n: nbFr(c.envie) })}</span>`;
    majDefaire();
    MB.formulaire.preparer(D, { nomGenre, nomPays, zoneDuPays });
    MB.ecranSauvegardes.majLigne(D.sauvegarde);
    return true;
  }

  // Relire les livres sans redessiner la liste (pendant une pile) : elle le sera en y revenant.
  async function recharger() {
    const ok = await charger();
    if (ok) listePerimee = true;
    perimerMedias();
    return ok;
  }
  // Ses films et sa musique : relus la prochaine fois qu'ils s'affichent (après « Défaire », un ajout, un achat…)
  const perimerMedias = () => { if (MB.films) MB.films.perimer(); if (MB.musique) MB.musique.perimer(); };

  async function demarrer() {
    // La langue (« Réglages », sinon celle de Windows) : ses textes arrivent une fois, avant d'afficher quoi que ce soit
    const L = await appeler('textesLangue');
    if (L && !L.erreur) {
      window.MBLangue.definir(L.code, L.dico, L.secours);
      window.MBLangue.definirMonnaie(L.monnaie);
      window.MBLangue.traduirePage();
    }
    // Les cases de prix écrites dans la page : avec la monnaie choisie
    for (const u of document.querySelectorAll('.unite-monnaie')) u.textContent = window.MBLangue.symboleMonnaie();
    for (const [id, sorte] of [['f-prix', 'prix'], ['pile-montant', 'pile']]) {
      const l = document.querySelector(`label[for="${id}"]`);
      if (l) l.textContent = MB.libelleMonnaie(sorte);
    }
    if (!await charger()) {
      $('#compteurs').textContent = '';
      $('#liste').innerHTML = `<div class="vide"><p><strong>${MB.th('Vos livres n\'ont pas pu être affichés.')}</strong></p>
        <p>${MB.th('Fermez Ma bibliothèque, puis rouvrez-la. Si cela recommence, demandez de l\'aide : rien n\'est perdu.')}</p></div>`;
      return;
    }
    Object.assign(etat, { vue: D.reglages.vue, filtre: D.reglages.filtre, taille: D.reglages.taille });
    MB.couleurs.appliquer(D.reglages);
    brancher();
    appliquerTaille();
    cocherFiltre();
    // Le premier lancement chez elle : la bibliothèque est vide, son tableur de départ va être lu
    if (D.premierLancement) { MB.premierLancement.ouvrir(D); return; }
    rendre();
    reprendreCeQuiEtaitCommence();
  }

  // Après le premier lancement (son tableur lu) : la liste, depuis le début
  async function montrerListeDepuisLeDebut() {
    await charger();
    listePerimee = false;
    etat.message = null;
    etat.vue = 'classement';
    montrerEcran('liste');
    rendre({ debut: true });
    window.scrollTo({ top: 0 });
  }

  // Ce qu'elle avait commencé avant de fermer (ou avant une coupure) : un ajout, une pile. On le lui dit.
  function reprendreCeQuiEtaitCommence() {
    const b = D.brouillons || {};
    const repris = [];
    const titre = MB.formulaire.reprendre(b.ajout);
    if (titre != null) {
      repris.push(`<p>${titre ? MB.th('Vous aviez commencé à ajouter un livre (« {titre} ») : il est gardé.', { titre: esc(court(titre, 50)) })
        : MB.th('Vous aviez commencé à ajouter un livre : il est gardé.')}
        <button type="button" class="lien" data-action="ajouter">${MB.th('Le reprendre')}</button></p>`);
    }
    const p = MB.pile.reprendre(b.pile);
    if (p) {
      repris.push(`<p>${p.livres.length
        ? MB.tnh(p.livres.length, 'Vous aviez une pile de livres en cours ({n} livre déjà rangé) : elle est gardée.', 'Vous aviez une pile de livres en cours ({n} livres déjà rangés) : elle est gardée.')
        : MB.th('Vous aviez une pile de livres en cours : elle est gardée.')} <button type="button" class="lien" data-action="reprendre-pile">${MB.th('La continuer')}</button></p>`);
      majDefaire();
    }
    const m = MB.formMedia.reprendre(b.media);
    if (m) {
      // Une phrase entière pour chaque cas (ajouter ou modifier, un album ou un film, avec ou sans son titre)
      const tm = m.titre ? { titre: esc(court(m.titre, 50)) } : null;
      const phraseMedia = m.id == null
        ? (m.sorte === 'album'
          ? (tm ? MB.th('Vous aviez commencé à ajouter un album (« {titre} ») : il est gardé.', tm) : MB.th('Vous aviez commencé à ajouter un album : il est gardé.'))
          : (tm ? MB.th('Vous aviez commencé à ajouter un film (« {titre} ») : il est gardé.', tm) : MB.th('Vous aviez commencé à ajouter un film : il est gardé.')))
        : (m.sorte === 'album'
          ? (tm ? MB.th('Vous aviez commencé à modifier un album (« {titre} ») : il est gardé.', tm) : MB.th('Vous aviez commencé à modifier un album : il est gardé.'))
          : (tm ? MB.th('Vous aviez commencé à modifier un film (« {titre} ») : il est gardé.', tm) : MB.th('Vous aviez commencé à modifier un film : il est gardé.')));
      repris.push(`<p>${phraseMedia}
        <button type="button" class="lien" data-action="reprendre-media">${MB.th('Le reprendre')}</button></p>`);
    }
    // Ses 4e de couverture (étape 18) : dit une seule fois, après la mise à jour
    if (D.nouveau4e) {
      repris.push(`<p>${MB.th('<strong>Nouveau :</strong> vos 4e de couverture écrites dans LibreOffice peuvent venir dans vos livres.')}
        <button type="button" class="lien" data-action="voir-4e">${MB.th('Voir comment')}</button></p>`);
      D.nouveau4e = false;
      reglage('vu-nouveau-4e', 'oui');
    }
    if (repris.length) montrerMessage({ html: repris.join('') });
  }

  // « Voir comment » : « Sauvegardes », sur le bloc « Vos 4e de couverture »
  async function voir4e() {
    await MB.ecranSauvegardes.ouvrir();
    const b = $('#f4e-reprendre');
    $('#f4e-carte').scrollIntoView({ block: 'center' });
    b.focus({ preventScroll: true });
  }

  function reglage(cle, valeur) {
    window.biblio.appeler('changerReglage', cle, valeur).catch(e => console.error(e)); // pas grave si cela échoue
  }
  const cocherFiltre = () => { document.querySelector(`input[name="filtre"][value="${etat.filtre}"]`).checked = true; };

  // ---------------------------------------------------------------- les écrans : liste, dernières actions, formulaire, pile
  // Sur « Ma musique », « Mes films » (et la fiche d'un film ou d'un album), « Chercher » cherche dans cet écran
  const rechercheDe = ecran => (ecran === 'musique' || ecran === 'films' ? ecran
    : ecran === 'fiche-media' && MB.ficheMedia ? MB.ficheMedia.ecranSource()
      : ecran === 'fiche-personne' && MB.fichePersonne ? MB.fichePersonne.ecranListe()
      : ecran === 'form-media' && MB.formMedia && MB.formMedia.sorte() ? (MB.formMedia.sorte() === 'album' ? 'musique' : 'films') : null);
  function montrerEcran(ecran) {
    if (etat.ecran === 'liste' && ecran !== 'liste') defilementListe = window.scrollY;
    // « ← Revenir à ma liste » de la fiche d'un auteur : gardé tant qu'elle reste sur cette fiche ou sur ses livres
    if (!['fiches', 'fiche-livre', 'internet'].includes(ecran) && MB.fiches) MB.fiches.oublierRetour();
    // « Chercher » cherche dans l'écran où elle est : sa musique, ses films (et leurs fiches), ou ses livres
    const avant = rechercheDe(etat.ecran);
    const apres = rechercheDe(ecran);
    if (avant !== apres) { clearTimeout(minuterie); $('#q').value = apres ? MB[apres].texte() : etat.q; }
    $('#q').placeholder = { musique: MB.t('Chercher dans ma musique'), films: MB.t('Chercher dans mes films') }[apres] || MB.t('Chercher un auteur, un titre, une édition');
    $('#btn-ajouter').textContent = { musique: MB.t('+ Ajouter un album'), films: MB.t('+ Ajouter un film') }[apres] || MB.t('+ Ajouter un livre');
    $('#btn-pile').hidden = !!apres;
    document.querySelector('label[for="q"]').textContent = { musique: MB.t('Chercher un artiste, un album ou un morceau'), films: MB.t('Chercher un titre, un réalisateur ou un acteur') }[apres]
      || MB.t('Chercher un auteur, un titre ou une édition');
    if (PRINCIPAUX.includes(ecran)) etat.ecranPrincipal = ecran;
    if (ecran === 'recap' || ecran === 'stats') etat.chiffres = ecran;
    etat.ecran = ecran;
    for (const [nom, id] of Object.entries(ECRANS)) document.getElementById(id).hidden = ecran !== nom;
    // Les écrans qui ne sont pas dans le menu (un formulaire, une pile, une fiche) : on surligne celui d'où l'on vient
    const ici = ecran === 'liste' ? etat.vue : PRINCIPAUX.includes(ecran) ? ecran
      : rechercheDe(ecran) || (etat.ecranPrincipal === 'liste' ? etat.vue : etat.ecranPrincipal);
    document.querySelectorAll('.onglet').forEach(b => {
      // « Mes chiffres » est en surbrillance pour ses 2 pages (statistiques et récapitulatifs)
      const actif = b.dataset.vue === ici || (b.dataset.vue === 'chiffres' && (ici === 'recap' || ici === 'stats'));
      if (actif) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (ecran !== 'liste') $('#btn-haut').hidden = true;
    mesurerBarre();
  }

  // Revenir à la liste là où on l'avait laissée (sans la redessiner, sauf si des livres ont changé entre-temps)
  // livreId : en revenant de la fiche d'un livre, sa ligne est surlignée un instant, et le focus est sur son titre
  function revenirALaListe(livreId = null) {
    montrerEcran('liste');
    if (listePerimee) { etat.message = null; rendre(); }
    const y = defilementListe;
    window.scrollTo({ top: y });
    const tr = livreId != null && document.getElementById(`livre-${livreId}`);
    if (tr) {
      tr.classList.add('vu');
      setTimeout(() => tr.classList.remove('vu'), 3000);
      const b = tr.querySelector('button.titre-livre');
      if (b) b.focus({ preventScroll: true });
    }
    requestAnimationFrame(() => requestAnimationFrame(() => { window.scrollTo({ top: y }); suivreDefilement(); }));
  }

  /**
   * En quittant le formulaire (Annuler, Échap, un onglet) : on revient à la liste ou aux dernières actions.
   * garde = ce qui a été gardé de côté (un ajout commencé, une pile) : le message à montrer.
   */
  function quitterFormulaire({ garde = false, vers = null } = {}) {
    const cible = vers || etat.ecranPrincipal;
    if (cible !== 'liste' && (PRINCIPAUX.includes(cible) || cible === 'chiffres')) { ouvrirEcran(cible); return; }
    if (vers && vers !== etat.vue) {
      etat.vue = vers;
      reglage('vue', vers);
      montrerEcran('liste');
      etat.message = null;
      rendre({ debut: true });
    } else {
      revenirALaListe();
    }
    if (garde) {
      const texte = typeof garde === 'string' ? garde : MB.t('Votre saisie est gardée de côté : cliquez sur « + Ajouter un livre » pour la reprendre.');
      montrerMessage({ html: `<p>${esc(texte)}</p>` });
    }
  }

  // ---------------------------------------------------------------- les événements
  function brancher() {
    document.querySelectorAll('.taille button').forEach(b => b.addEventListener('click', () => {
      const ici = etat.ecran === 'liste' && dansLaListe() ? endroitCourant() : null;
      etat.taille = b.dataset.taille;
      appliquerTaille();
      reglage('taille', etat.taille);
      mesurerBarre();
      if (etat.message && etat.ecran === 'liste') afficherMessage(); // les colonnes visibles ont pu changer
      if (ici) allerA(ici, { focus: false }); else suivreDefilement();
    }));
    let minuterieTaille = null;
    window.addEventListener('resize', () => {
      mesurerBarre();
      clearTimeout(minuterieTaille);
      minuterieTaille = setTimeout(() => { if (etat.message && etat.ecran === 'liste') afficherMessage(); }, 200);
    });
    document.querySelectorAll('.onglet').forEach(b => b.addEventListener('click', () => changerOnglet(b.dataset.vue)));
    // Les 2 onglets de « Mes chiffres », en haut de ses 2 pages
    document.querySelectorAll('[data-chiffres]').forEach(b => b.addEventListener('click', () => changerOnglet(b.dataset.chiffres)));
    $('#btn-ajouter').addEventListener('click', () => {
      const ici = rechercheDe(etat.ecran);
      if (ici) { if (etat.ecran === 'form-media') MB.formMedia.quitter(); MB.formMedia.ouvrir(ici === 'musique' ? 'album' : 'film', null, null, etat.ecran === 'fiche-personne' ? MB.fichePersonne.prerempli() : null); } else MB.formulaire.ouvrir();
    });
    // La légende des couleurs s'ouvre dans la barre qui reste en haut : la barre change de hauteur
    $('#legende').addEventListener('toggle', mesurerBarre);
    $('#btn-pile').addEventListener('click', () => {
      if (etat.ecran === 'formulaire') {
        if (MB.formulaire.mode() === 'pile') { $('#f-auteur').focus(); return; } // elle y est déjà
        MB.formulaire.quitter(); // un ajout commencé est gardé de côté
      }
      MB.pile.ouvrir();
    });
    $('#btn-defaire').addEventListener('click', defaire);
    document.querySelectorAll('input[name="filtre"]').forEach(r => r.addEventListener('change', () => {
      etat.filtre = r.value;
      etat.message = null;
      reglage('filtre', etat.filtre);
      rendre({ garder: true });
    }));
    const q = $('#q');
    q.addEventListener('input', () => {
      // Sur « Ma musique » ou « Mes films » (ou une de leurs fiches), « Chercher » cherche dans cet écran
      const ici = rechercheDe(etat.ecran);
      if (ici) {
        if (etat.ecran === 'form-media') MB.formMedia.quitter(); // depuis le formulaire : on le quitte
        if (['fiche-media', 'fiche-personne', 'form-media'].includes(etat.ecran)) MB.app.montrerEcran(ici); // depuis une fiche : on revient à sa liste
        clearTimeout(minuterie);
        minuterie = setTimeout(() => MB[ici].chercher(q.value), 200);
        return;
      }
      // Elle tape dans « Chercher » depuis un autre écran : on revient d'abord à la liste (tout de suite,
      // pour qu'un clic aussitôt après sur une fiche ne la ramène pas à la liste)
      if (etat.ecran !== 'liste' && etat.ecran !== 'bienvenue') versLaListe();
      clearTimeout(minuterie);
      minuterie = setTimeout(() => {
        etat.q = q.value;
        etat.message = null;
        // Elle a déjà ouvert un autre écran (la fiche d'un livre, cliquée aussitôt) : la liste sera redessinée au retour
        if (etat.ecran !== 'liste') { listePerimee = true; return; }
        rendre({ debut: true });
      }, 200);
    });
    q.addEventListener('keydown', e => { if (e.key === 'Escape' && q.value) { e.preventDefault(); effacerRecherche(); } });
    $('#q-effacer').addEventListener('click', () => { effacerRecherche(); q.focus(); });
    // Les boutons des lignes et des messages
    $('#principal').addEventListener('click', e => {
      const b = e.target.closest('button[data-action]');
      // Le formulaire, les protège-livres et les réglages ont leurs propres boutons
      if (!b || b.closest('#vue-form, #vue-protege, #vue-reglages, #vue-internet')) return;
      const id = Number(b.dataset.id);
      switch (b.dataset.action) {
        case 'modifier': MB.formulaire.ouvrir(id); break;
        case 'achete': acheter(id); break;
        case 'defaire': defaire(); break;
        case 'defaire-pile-oui': defaire({ confirme: true }); break;
        case 'fermer-message': fermerMessage(); break;
        case 'ajouter': fermerMessage(); MB.formulaire.ouvrir(); break;
        case 'reprendre-pile': fermerMessage(); MB.pile.ouvrir(); break; // le bandeau de reprise n'a plus lieu d'être
        case 'reprendre-media': fermerMessage(); MB.formMedia.ouvrirBrouillon(); break;
        case 'voir-4e': fermerMessage(); voir4e(); break;
        case 'voir': voirLivre(id); break;
        case 'fiche': MB.ficheLivre.ouvrir(id); break;
        case 'voir-auteur': MB.fiches.voir(id, { depuisListe: true }); break;
        case 'voir-titre': basculerTitre(b); break;
        case 'tout-voir':
          etat.filtre = 'tout';
          cocherFiltre();
          reglage('filtre', 'tout');
          rendre({ debut: true });
          break;
        case 'filtre': // « Revenir à … » après un changement de filtre fait pour montrer un livre
          etat.filtre = b.dataset.filtre;
          cocherFiltre();
          reglage('filtre', etat.filtre);
          etat.message = null;
          rendre();
          if (etat.surligne != null && document.getElementById(`livre-${etat.surligne}`)) allerALivre(etat.surligne);
          break;
        default:
      }
    });
    // « Aller à »
    $('#aller-a').addEventListener('change', e => {
      if (e.target.id === 'aller-genre') {
        remplirPays(Number(e.target.value));
        allerA(`g-${e.target.value}`, { focus: false });
      } else if (e.target.id === 'aller-pays') {
        allerA(e.target.value, { focus: false });
      }
    });
    $('#aller-a').addEventListener('click', e => {
      const b = e.target.closest('[data-aller]');
      if (b) allerA(b.dataset.aller);
    });
    $('#btn-haut').addEventListener('click', () => {
      window.scrollTo({ top: 0 });
      $('#q').focus({ preventScroll: true });
    });
    let attente = false;
    window.addEventListener('scroll', () => {
      if (attente) return;
      attente = true;
      requestAnimationFrame(() => { attente = false; suivreDefilement(); });
    }, { passive: true });
  }

  function changerOnglet(vue) {
    if (etat.ecran === 'formulaire') {
      const garde = MB.formulaire.quitter();
      quitterFormulaire({ garde, vers: vue });
      return;
    }
    // Vers un autre écran du menu : la recherche est effacée (sinon « Chercher » garde un texte qui ne filtre rien)
    if (vue !== 'classement' && vue !== 'auteurs') {
      if (etat.q) { clearTimeout(minuterie); etat.q = ''; $('#q').value = ''; listePerimee = true; }
      ouvrirEcran(vue);
      return;
    }
    if (etat.ecran === 'liste' && etat.vue === vue) return;
    if (etat.vue === vue) { revenirALaListe(); return; }
    etat.vue = vue;
    etat.message = null;
    reglage('vue', vue);
    montrerEcran('liste');
    rendre({ debut: true });
  }

  // Revenir à la liste depuis n'importe quel écran (un ajout commencé est gardé de côté)
  function versLaListe() {
    if (etat.ecran === 'formulaire') {
      const garde = MB.formulaire.quitter();
      quitterFormulaire({ garde, vers: etat.vue });
      return;
    }
    revenirALaListe();
  }

  // « Effacer » (ou Échap) : la recherche de l'écran où elle est (sa musique, ou ses livres)
  function effacerRecherche() {
    const ici = rechercheDe(etat.ecran);
    if (ici) { clearTimeout(minuterie); $('#q').value = ''; MB[ici].chercher(''); return; }
    effacer();
  }

  function effacer() {
    clearTimeout(minuterie);
    $('#q').value = '';
    etat.q = '';
    etat.message = null;
    rendre({ debut: true });
  }

  function appliquerTaille() {
    document.documentElement.dataset.taille = etat.taille;
    document.querySelectorAll('.taille button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.taille === etat.taille)));
  }

  // ---------------------------------------------------------------- afficher la liste
  function motsCherches() { return norm(etat.q).split(' ').filter(Boolean); }
  const correspond = (l, mots = motsCherches()) => mots.every(m => l.cherche.includes(m));

  function visibles(source) {
    const types = FILTRES[etat.filtre];
    const mots = motsCherches();
    return source.filter(l => types.includes(l.type) && correspond(l, mots));
  }

  // Le haut de la liste (sous la barre « Aller à » qui reste en haut de l'écran)
  const hautVisible = () => $('#haut-liste').getBoundingClientRect().bottom;
  const dansLaListe = () => $('#liste').getBoundingClientRect().top < hautVisible() - 5;

  /**
   * debut  : revenir au début de la liste (nouvelle recherche, autre onglet)
   * garder : rester sur le même genre si on était dans la liste (changement de filtre)
   */
  function rendre({ debut = false, garder = false } = {}) {
    montrerEcran('liste');
    listePerimee = false;
    $('#titre-liste').textContent = TITRES()[etat.vue];
    const source = etat.vue === 'auteurs' ? parAuteur : D.livres;
    const vis = visibles(source);
    const mots = motsCherches();
    const endroitAvant = garder && dansLaListe() ? endroitCourant() : null;

    titres = [];
    titresPays = [];
    // « Chercher » dans les résumés aussi (recherche-resumes.js) : les livres pas déjà dans la liste
    if (MB.rechercheResumes) MB.rechercheResumes.mettreAJour(etat.q.trim(), new Set(vis.map(l => l.id)), FILTRES[etat.filtre]);
    if (!D.livres.length) {
      $('#resultat').textContent = '';
      $('#haut-liste').hidden = true;
      $('#liste').innerHTML = `<div class="vide"><p><strong>${MB.th('Aucun livre pour l\'instant.')}</strong></p>
        <p>${MB.th('Pour commencer, cliquez sur « + Ajouter un livre ».')}</p></div>`;
      afficherMessage();
      return;
    }

    $('#resultat').textContent = etat.q.trim()
      ? MB.tn(vis.length, '{n} livre trouvé pour « {q} »', '{n} livres trouvés pour « {q} »', { q: etat.q.trim() })
      : MB.tn(vis.length, '{n} livre affiché', '{n} livres affichés');

    if (!vis.length) {
      $('#haut-liste').hidden = true;
      const ailleurs = etat.filtre !== 'tout' && mots.length && D.livres.some(l => correspond(l, mots));
      $('#liste').innerHTML = ailleurs
        ? `<div class="vide"><p>${MB.th('<strong>Pas dans cette liste.</strong> Mais il y a un résultat dans vos autres livres (numériques ou liste d\'envies).')}</p>
           <button type="button" class="principal" data-action="tout-voir">${MB.th('Chercher dans tous mes livres')}</button></div>`
        : `<div class="vide"><p><strong>${MB.th('Aucun livre ne correspond à « {q} ».', { q: esc(etat.q.trim()) })}</strong></p>
           <p>${MB.th('Vous ne l\'avez pas, ni sur la liste d\'envies. Vérifiez l\'orthographe, ou tapez seulement une partie du nom ou du titre.')}</p>
           <button type="button" class="principal" data-action="ajouter">${MB.th('+ Ajouter un livre')}</button></div>`;
      afficherMessage();
      return;
    }

    $('#haut-liste').hidden = false;
    const cols = etat.vue === 'auteurs' ? COLONNES_AUTEURS() : COLONNES_CLASSEMENT();
    $('#colonnes').innerHTML = colgroup(cols) + entete(cols, false);
    $('#liste').innerHTML = etat.vue === 'auteurs' ? htmlAuteurs(vis, mots) : htmlClassement(vis, mots);
    titres = [...$('#liste').querySelectorAll('h2[id]')];
    titresPays = [...$('#liste').querySelectorAll('h3[id]')];
    rendreAllerA();
    mesurerBarre();
    afficherMessage();

    // Après un changement de filtre : on reste sur le même pays (ou à défaut le même genre)
    const garde = endroitAvant && [endroitAvant, endroitAvant.replace(/^p-(\d+)-\d+$/, 'g-$1')].find(id => document.getElementById(id));
    if (garde) allerA(garde, { focus: false });
    else if (debut && dansLaListe()) $('#resultat').scrollIntoView({ block: 'start' });
    suivreDefilement();
  }

  // Plus de colonne « Type » : un badge suit le titre (sauf pour le papier, le cas normal). Plus de « Modifier »
  // sur chaque ligne : un clic sur le titre ouvre la fiche du livre, où il est (refonte du 10/12/2026).
  // Plus de bouton « Modifier » : le titre de la colonne dit qu'un clic sur un titre ouvre sa fiche (testeur, refonte)
  // Les titres des colonnes sont du HTML (th) ; l'aide (title) est échappée plus bas (t)
  const TITRE_COLONNE = () => `${MB.th('Titre')} <span class="indice">${MB.th('(un clic ouvre sa fiche)')}</span>`;
  const COLONNES_CLASSEMENT = () => [
    ['c-num', MB.th('N°'), 'num', MB.t('Sa place sur l\'étagère, dans son pays')], ['c-auteur', MB.th('Auteur')], ['c-titre', TITRE_COLONNE()],
    ['c-edition', MB.th('Édition')], ['c-date', MB.th('Acheté le')],
  ];
  const COLONNES_AUTEURS = () => [
    ['c-auteur', MB.th('Auteur')], ['c-titre', TITRE_COLONNE()], ['c-place', MB.th('Où il est rangé')],
  ];
  const colgroup = cols => `<colgroup>${cols.map(([c]) => `<col class="${c}">`).join('')}</colgroup>`;
  const entete = (cols, cache) => `<thead${cache ? ' class="sr"' : ''}><tr>${cols.map(([c, t, x, aide]) =>
    `<th scope="col" class="${c}${x ? ' ' + x : ''}"${aide ? ` title="${esc(aide)}"` : ''}>${t}</th>`).join('')}</tr></thead>`;
  const bloc = (cols, lignes, legende) => `<div class="bloc l${Math.ceil(lignes.length / 10)}"><table><caption class="sr">${esc(legende)}</caption>${colgroup(cols)}${entete(cols, true)}<tbody>${lignes.join('')}</tbody></table></div>`;
  // « Numérique » ou « À acheter » après le titre ; rien pour un livre papier (le cas normal)
  const badge = type => (type === 'papier' ? '' : ` <span class="badge ${type}">${TYPES()[type]}</span>`);
  // La place sur l'étagère : seulement pour un livre papier (les autres ne sont pas sur l'étagère).
  const numero = l => (l.type === 'papier' ? nbFr(l.n.papier) : `<span class="sans-n" title="${esc(MB.t('Pas sur l\'étagère'))}">—</span>`);
  const debutLigne = l => `<tr id="livre-${l.id}"${l.id === etat.surligne ? ' class="nouveau"' : ''}>`;
  // Le nom de l'auteur, avec le code de son tableur (sa légende) : rouge pour une femme,
  // gras italique pour un livre numérique, gris (rose pour une femme) pour un livre à acheter.
  const classeAuteur = l => `auteur c-auteur t-${l.type}${l.sexe === 'F' ? ' s-F' : ''}`;
  // Son nom mène à sa fiche (ses infos, ses livres : ceux qu'elle a, ceux qu'elle veut)
  const nomAuteur = (l, mots) => (l.auteurId
    ? `<button type="button" class="lien nom-auteur" data-action="voir-auteur" data-id="${l.auteurId}" title="${esc(MB.t('Voir la fiche de l\'auteur'))}">${surligner(l.auteur, mots)}</button>`
    : surligner(l.auteur, mots));
  const marque = l => (l.id === etat.surligne && etat.marque ? ` <span class="badge marque">${esc(etat.marque)}</span>` : '');
  const boutonAchat = l => `<button type="button" class="petit vert" data-action="achete" data-id="${l.id}" aria-label="${MB.th('Je l\'ai acheté : « {titre} »', { titre: esc(l.titre) })}">${MB.th('Je l\'ai acheté')}</button>`;

  // Par genre et pays : comme ses feuilles « … par genre et pays »
  function htmlClassement(vis, mots) {
    const parGenre = new Map();
    const parSection = new Map();
    for (const l of vis) {
      parGenre.set(l.genreId, (parGenre.get(l.genreId) || 0) + 1);
      const k = l.genreId + '-' + l.paysId;
      parSection.set(k, (parSection.get(k) || 0) + 1);
    }
    let h = '';
    let genre = null;
    let section = null;
    let lignes = [];
    const vider = () => {
      if (!lignes.length) return;
      h += bloc(COLONNES_CLASSEMENT(), lignes, `${nomGenre.get(genre)}, ${nomPays.get(Number(section.split('-')[1]))}`);
      lignes = [];
    };
    for (const l of vis) {
      if (l.genreId !== genre) {
        vider();
        genre = l.genreId;
        section = null;
        // data-nb : le nombre, pour « Aller au genre » (sans relire le texte, qui change selon la langue)
        h += `<h2 class="genre" id="g-${genre}" data-nb="${parGenre.get(genre)}" tabindex="-1">${esc(nomGenre.get(genre).toUpperCase())}<span class="nb-titre">${MB.tnh(parGenre.get(genre), '{n} livre', '{n} livres')}</span></h2>`;
      }
      const k = l.genreId + '-' + l.paysId;
      if (k !== section) {
        vider();
        section = k;
        const zone = zoneDuPays.get(l.paysId);
        const pays = nomPays.get(l.paysId);
        h += `<h3 class="pays" id="p-${k}" data-genre="${genre}" data-nom="${esc(pays)}" data-nb="${parSection.get(k)}" tabindex="-1">${esc(pays)}${zone && zone !== pays ? ` <span class="zone">· ${esc(zone)}</span>` : ''}<span class="nb-titre">${MB.tnh(parSection.get(k), '{n} livre', '{n} livres')}</span></h3>`;
      }
      lignes.push(`${debutLigne(l)}<td class="num c-num">${numero(l)}</td><td class="${classeAuteur(l)}">${nomAuteur(l, mots)}</td>`
        + `<td class="c-titre">${titreAffiche(l.titre, mots, l.id)}${badge(l.type)}${marque(l)}</td><td class="edition c-edition">${surligner(l.edition, mots)}</td>`
        + `<td class="date c-date">${l.type === 'envie' ? boutonAchat(l) : (l.date || '—')}</td></tr>`);
      if (lignes.length >= LIGNES_PAR_BLOC) vider();
    }
    vider();
    return h;
  }

  // Par auteur, de A à Z, avec une lettre en titre
  const lettreDe = auteur => {
    const n = norm(auteur);
    const c = n.replace(/[^a-z0-9]/g, '')[0];
    if (!c || n === 'anonyme') return '–';
    return /[a-z]/.test(c) ? c.toUpperCase() : '#';
  };
  const NOM_LETTRE = () => ({ '–': MB.t('Sans auteur et anonymes'), '#': MB.t('Autres') });
  const idLettre = lettre => (lettre === '–' ? 'l-sans' : lettre === '#' ? 'l-autres' : `l-${lettre}`);
  const ouRange = l => {
    const ou = `${esc(nomGenre.get(l.genreId))} › ${esc(nomPays.get(l.paysId))}`;
    if (l.type === 'papier') return `${ou}<br><span class="n">${MB.th('n° {n}', { n: nbFr(l.n.papier) })}</span>`;
    if (l.type === 'numerique') return `${ou}<br><span class="sans-n">${MB.th('numérique : pas sur l\'étagère')}</span>`;
    return `${ou}<br>${boutonAchat(l)}`;
  };
  function htmlAuteurs(vis, mots) {
    const parLettre = new Map();
    for (const l of vis) { l.lettre = lettreDe(l.auteur); parLettre.set(l.lettre, (parLettre.get(l.lettre) || 0) + 1); }
    let h = '';
    let lettre = null;
    let lignes = [];
    const vider = () => { if (lignes.length) { h += bloc(COLONNES_AUTEURS(), lignes, MB.t('Auteurs : {lettre}', { lettre: NOM_LETTRE()[lettre] || lettre })); lignes = []; } };
    for (const l of vis) {
      if (l.lettre !== lettre) {
        vider();
        lettre = l.lettre;
        h += `<h2 class="lettre" id="${idLettre(lettre)}" data-lettre="${esc(lettre)}" tabindex="-1">${esc(NOM_LETTRE()[lettre] || lettre)}<span class="nb-titre">${MB.tnh(parLettre.get(lettre), '{n} livre', '{n} livres')}</span></h2>`;
      }
      lignes.push(`${debutLigne(l)}<td class="${classeAuteur(l)}">${nomAuteur(l, mots)}</td><td class="c-titre">${titreAffiche(l.titre, mots, l.id)}${badge(l.type)}${marque(l)}</td>`
        + `<td class="place c-place">${ouRange(l)}</td></tr>`);
      if (lignes.length >= LIGNES_PAR_BLOC) vider();
    }
    vider();
    return h;
  }

  // ---------------------------------------------------------------- « Aller à » (en haut de la liste, toujours visible)
  function rendreAllerA() {
    const nav = $('#aller-a');
    if (etat.vue === 'auteurs') {
      nav.innerHTML = `<span class="aller-titre">${MB.th('Aller à la lettre :')}</span><ul class="lettres">${titres.map(t =>
        `<li><button type="button" data-aller="${t.id}" aria-label="${esc(t.firstChild.textContent)}">${esc(t.dataset.lettre)}</button></li>`).join('')}</ul>`;
      return;
    }
    const options = titres.map(t => {
      const g = t.id.slice(2);
      const nb = nbFr(Number(t.dataset.nb)); // le nombre de livres du genre (data-nb : le texte affiché change selon la langue)
      return `<option value="${g}">${esc(nomGenre.get(Number(g)))} (${esc(nb)})</option>`;
    }).join('');
    nav.innerHTML = `<label for="aller-genre" class="aller-titre">${MB.th('Aller au genre :')}</label> <select id="aller-genre">${options}</select>
      <label for="aller-pays" class="aller-titre">${MB.th('pays :')}</label> <select id="aller-pays"></select>`;
    remplirPays(Number(titres[0].id.slice(2)));
  }

  function remplirPays(genre, paysChoisi) {
    const select = $('#aller-pays');
    if (!select) return;
    const pays = titresPays.filter(p => Number(p.dataset.genre) === genre);
    if (select.dataset.genre !== String(genre)) {
      select.innerHTML = pays.map(p => `<option value="${p.id}">${esc(p.dataset.nom)} (${nbFr(Number(p.dataset.nb))})</option>`).join('');
      select.dataset.genre = String(genre);
    }
    if (paysChoisi) select.value = paysChoisi;
  }

  // Viser un endroit de la liste. Les blocs se dessinent en arrivant, et la page change alors de hauteur,
  // parfois encore une demi-seconde après : on vise de nouveau à chaque image tant que la cible bouge, et on
  // la surveille pendant 1,5 seconde. On s'arrête dès qu'elle touche à la souris ou au clavier.
  let sautEnCours = false; // pendant un saut, « Aller à » ne suit pas le défilement (il n'est pas encore arrivé)
  let arreterVisee = null;
  const GESTES = ['wheel', 'keydown', 'mousedown', 'touchstart'];
  function viserJusquA(position, ensuite) {
    if (arreterVisee) arreterVisee();
    const debut = performance.now();
    let stables = 0;
    let arrive = false;
    let fini = false;
    const arreter = () => { fini = true; GESTES.forEach(g => window.removeEventListener(g, arreter, true)); };
    GESTES.forEach(g => window.addEventListener(g, arreter, true));
    arreterVisee = arreter;
    const arriver = () => {
      arrive = true;
      sautEnCours = false;
      suivreDefilement();
      if (ensuite) ensuite();
    };
    sautEnCours = true;
    const pas = () => {
      if (!fini) {
        const voulu = position();
        if (voulu != null && Math.abs(voulu - window.scrollY) >= 2) { window.scrollTo({ top: voulu }); stables = 0; } else stables++;
      }
      const encore = !fini && performance.now() - debut < 1500;
      if (!arrive && (!encore || stables >= 2)) arriver();
      if (encore) { requestAnimationFrame(pas); return; }
      arreter();
      suivreDefilement(); // « Aller à » montre l'endroit où l'on est finalement arrivé
    };
    pas();
  }

  // Aller à un titre de genre, de pays ou de lettre.
  function allerA(id, { focus = true } = {}) {
    const cible = document.getElementById(id);
    if (!cible) return;
    viserJusquA(() => window.scrollY + cible.getBoundingClientRect().top - hautVisible(),
      () => { if (focus) cible.focus({ preventScroll: true }); });
  }

  // Ce que cache le bouton fixé en bas à droite (« Revenir en haut ») ; « Défaire » est dans le menu : il ne cache rien
  const basCache = () => {
    const b = $('#btn-haut');
    return b.hidden ? 0 : window.innerHeight - b.getBoundingClientRect().top + 8;
  };

  // Aller à la ligne d'un livre : elle se place un peu sous le haut de la liste, et le message qui la suit
  // doit être visible en entier, au-dessus des boutons fixés en bas.
  function allerALivre(id, ensuite) {
    viserJusquA(() => {
      const tr = document.getElementById(`livre-${id}`);
      if (!tr) return null;
      const marge = Math.min(tr.offsetHeight * 1.5, 90);
      let haut = window.scrollY + tr.getBoundingClientRect().top - hautVisible() - marge;
      const m = tr.nextElementSibling && tr.nextElementSibling.classList.contains('message-ligne') ? tr.nextElementSibling : null;
      if (m) {
        // Si le message dépasse en bas, on remonte la ligne (sans qu'elle passe sous la barre du haut)
        const depasse = window.scrollY + m.getBoundingClientRect().bottom - (haut + window.innerHeight - basCache());
        if (depasse > 0) haut += Math.min(depasse, marge);
      }
      return Math.max(0, haut);
    }, ensuite);
  }

  // Le genre (et le pays) qui est en haut de l'écran.
  function dernierAuDessus(liste) {
    const limite = hautVisible() + 8;
    let trouve = null;
    for (const t of liste) {
      if (t.getBoundingClientRect().top <= limite) trouve = t; else break;
    }
    return trouve;
  }
  const genreCourant = () => { const t = dernierAuDessus(titres); return t ? Number(t.id.slice(2)) : null; };
  // Le pays (ou le genre, ou la lettre) en haut de l'écran : l'id de son titre
  function endroitCourant() {
    const g = dernierAuDessus(titres);
    const p = dernierAuDessus(titresPays);
    if (p && g && p.dataset.genre === g.id.slice(2)) return p.id;
    return g ? g.id : null;
  }
  // La hauteur des barres qui restent en haut (« Chercher », puis « Aller à » dans la liste) :
  // pour que le navigateur n'y cache rien (Page suivante, sauts)
  function mesurerBarre() {
    const racine = document.documentElement.style;
    racine.setProperty('--barre-haut', `${Math.ceil($('#barre-haut').getBoundingClientRect().height)}px`);
    const h = $('#haut-liste').hidden || etat.ecran !== 'liste' ? 0 : Math.ceil($('#haut-liste').getBoundingClientRect().height);
    racine.setProperty('--haut-barre', `${h}px`);
  }
  const hauteurBarreHaut = () => $('#barre-haut').getBoundingClientRect().height;

  // En faisant défiler, « Aller à » montre où l'on se trouve.
  function suivreDefilement() {
    if (etat.ecran !== 'liste') return;
    $('#btn-haut').hidden = !dansLaListe();
    if (sautEnCours || etat.vue !== 'classement' || !titres.length) return;
    const g = genreCourant() ?? Number(titres[0].id.slice(2));
    const selectGenre = $('#aller-genre');
    const selectPays = $('#aller-pays');
    if (!selectGenre || document.activeElement === selectGenre || document.activeElement === selectPays) return;
    if (selectGenre.value !== String(g)) selectGenre.value = String(g);
    const p = dernierAuDessus(titresPays);
    remplirPays(g, p && Number(p.dataset.genre) === g ? p.id : undefined);
  }

  // ---------------------------------------------------------------- les messages, sous la ligne du livre (ils ne cachent rien)
  function htmlMessage(m) {
    const d = D.defaire;
    const bouton = m.defaire && d ? `<button type="button" data-action="defaire">↶ ${esc(libelleDefaire(d))}</button>` : '';
    const boutons = m.boutons || `${bouton}<button type="button" data-action="fermer-message">${MB.th('Fermer ce message')}</button>`;
    return `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}
      <div class="boutons">${boutons}</div></div>`;
  }

  function afficherMessage() {
    $('#message-haut').innerHTML = '';
    document.querySelectorAll('tr.message-ligne').forEach(tr => tr.remove());
    const m = etat.message;
    if (!m) return;
    const tr = m.livreId != null ? document.getElementById(`livre-${m.livreId}`) : null;
    if (tr) {
      // Le message s'étend sur les colonnes visibles seulement (en gros texte, certaines sont cachées)
      const colonnes = [...tr.cells].filter(td => getComputedStyle(td).display !== 'none').length;
      tr.insertAdjacentHTML('afterend', `<tr class="message-ligne"><td colspan="${colonnes}">${htmlMessage(m)}</td></tr>`);
    } else {
      $('#message-haut').innerHTML = htmlMessage(m);
    }
  }

  // Afficher un message et l'amener sous les yeux (le focus va dessus, pour le clavier).
  function montrerMessage(m) {
    etat.message = m;
    afficherMessage();
    const focus = () => { const div = document.querySelector('.message'); if (div) div.focus({ preventScroll: true }); };
    if (m.livreId != null && document.getElementById(`livre-${m.livreId}`)) {
      allerALivre(m.livreId, focus);
    } else {
      const haut = $('#message-haut').getBoundingClientRect().top - hauteurBarreHaut();
      if (haut < 0 || haut > window.innerHeight * 0.6) window.scrollTo({ top: window.scrollY + haut - 10 });
      focus();
    }
  }

  function fermerMessage() {
    const dans = document.activeElement && document.activeElement.closest('.message');
    etat.message = null;
    afficherMessage();
    if (dans) {
      const tr = etat.surligne != null ? document.getElementById(`livre-${etat.surligne}`) : null;
      const b = tr && tr.querySelector('button');
      if (b) b.focus({ preventScroll: true }); else $('#q').focus({ preventScroll: true });
    }
  }

  // Une erreur : en haut de l'écran en cours, en rouge, sans rien cacher.
  function montrerErreur(texte) {
    const html = `<p><strong>${esc(texte)}</strong></p>`;
    if (etat.ecran === 'historique') { rendreMessageHistorique({ html, attention: true }); return; }
    if (etat.ecran === 'formulaire') { MB.formulaire.montrerErreur(texte); return; }
    montrerMessage({ html, attention: true });
  }

  // ---------------------------------------------------------------- après une action : le livre à sa place, avec un message
  // Ses voisins sur l'étagère (livre papier) ou dans son pays (les autres), dans la liste relue.
  function placeDe(l) {
    const i = D.livres.indexOf(l);
    const memeEndroit = x => x.genreId === l.genreId && x.paysId === l.paysId;
    const voisin = x => l.type !== 'papier' || x.type === 'papier';
    let avant = null;
    for (let k = i - 1; k >= 0 && memeEndroit(D.livres[k]); k--) if (voisin(D.livres[k])) { avant = D.livres[k]; break; }
    let apres = null;
    for (let k = i + 1; k < D.livres.length && memeEndroit(D.livres[k]); k++) if (voisin(D.livres[k])) { apres = D.livres[k]; break; }
    const v = x => (x ? { titre: x.titre, auteur: x.auteur, n: l.type === 'papier' ? x.n.papier : null } : null);
    return { type: l.type, n: l.n.papier, genre: nomGenre.get(l.genreId), pays: nomPays.get(l.paysId), auteur: l.auteur, avant: v(avant), apres: v(apres) };
  }

  // Le livre affiché juste avant celui-ci dans la liste en cours : pour mettre le message au même endroit
  // quand le livre disparaît (supprimé, ajout défait).
  function voisinAffiche(id) {
    const l = parId.get(id);
    if (!l) return null;
    const vis = visibles(etat.vue === 'auteurs' ? parAuteur : D.livres);
    const i = vis.indexOf(l);
    if (i < 0) return null;
    return (vis[i - 1] || vis[i + 1] || {}).id ?? null;
  }

  /**
   * Relire la liste, puis montrer le livre à sa place, surligné, avec le message juste en dessous.
   * livreId = le livre à montrer (null s'il n'existe plus) ; ancreId = où mettre le message dans ce cas.
   */
  async function apresAction({ livreId = null, ancreId = null, marque: etiquette = '', titre, plus = '', attention = false, defaire: avecDefaire = true }) {
    if (!await charger()) { montrerErreur(MB.t('La liste n\'a pas pu être relue. Fermez Ma bibliothèque, puis rouvrez-la : rien n\'est perdu.')); return; }
    const l = livreId != null ? parId.get(livreId) : null;
    const notes = [];
    if (l) {
      // Le montrer : avec un filtre qui l'affiche, et sans une recherche qui le cacherait
      if (!FILTRES[etat.filtre].includes(l.type)) {
        const ancien = etat.filtre;
        etat.filtre = l.type === 'numerique' ? 'papiernum' : 'tout';
        cocherFiltre();
        reglage('filtre', etat.filtre);
        notes.push(`<p>${MB.th('Pour vous le montrer, la liste affiche maintenant « {filtre} ».', { filtre: NOM_FILTRE()[etat.filtre] })}
          <button type="button" class="lien" data-action="filtre" data-filtre="${ancien}">${MB.th('Revenir à « {filtre} »', { filtre: NOM_FILTRE()[ancien] })}</button></p>`);
      }
      if (etat.q.trim() && !correspond(l)) {
        notes.push(`<p>${MB.th('La recherche « {q} » a été effacée pour vous montrer le livre à sa place.', { q: esc(etat.q.trim()) })}</p>`);
        etat.q = '';
        $('#q').value = '';
      }
    }
    etat.surligne = l ? l.id : null;
    etat.marque = etiquette;
    if (etat.ecran !== 'liste') montrerEcran('liste');
    etat.message = null;
    rendre();
    const ancre = l ? l.id : (ancreId != null && parId.has(ancreId) ? ancreId : null);
    montrerMessage({
      html: `<p><strong>${titre}</strong></p>${l ? `<p>${phrasePlace(placeDe(l))}</p>` : ''}${plus}${notes.join('')}`,
      livreId: ancre, attention, defaire: avecDefaire,
    });
  }

  // ---------------------------------------------------------------- « Je l'ai acheté »
  // details : l'édition, la date et le prix déjà tapés dans le formulaire (s'il vient de là)
  async function acheter(id, details = null) {
    if (occupe) return;
    occupe = true;
    try {
      const r = await appeler('marquerAchete', id, details);
      if (r.erreur) { montrerErreur(r.erreur); return; }
      await apresAction({
        livreId: id, marque: MB.t('Acheté'), titre: MB.th('✓ « {titre} » passe de la liste d\'envies à l\'étagère.', { titre: esc(r.titre) }),
        plus: r.aCompleter
          ? `<p>${MB.th('Pensez à noter l\'édition et le prix : {lien}.', { lien: `<button type="button" class="lien" data-action="modifier" data-id="${id}">${MB.th('compléter sa fiche')}</button>` })}</p>`
          : '',
      });
    } finally {
      occupe = false;
    }
  }

  // ---------------------------------------------------------------- « Défaire »
  // Pendant qu'elle tape une pile, « Défaire » enlève seulement le dernier livre ; une fois finie, toute la pile.
  const dansLaPileEnCours = d => !!(d && d.groupe && MB.pile.enCours() && d.groupe === MB.pile.groupe());
  const toutePile = d => d.nb > 1 && !dansLaPileEnCours(d);
  const DEFAIRE_MEDIA = () => ({ ajout: MB.t("Défaire l'ajout"), modification: MB.t('Défaire les changements'), suppression: MB.t('Remettre ce qui est supprimé'), achat: MB.t("Défaire l'achat"),
    internet: MB.t("Défaire les infos d'Internet"), 'internet-efface': MB.t("Remettre les infos d'Internet"), image: MB.t("Défaire l'image"), 'image-effacee': MB.t("Remettre l'image") });
  // Toute une pile : toujours plus d'un livre (toutePile)
  const libelleDefaire = d => (toutePile(d) ? MB.tn(d.nb, 'Défaire toute la pile ({n} livre)', 'Défaire toute la pile ({n} livres)')
    : d.action === 'media' ? DEFAIRE_MEDIA()[d.quoi] || MB.t('Défaire') : DEFAIRE()[d.action] || MB.t('Défaire'));

  // Le bouton fixé en bas à gauche : il dit ce qu'il va défaire.
  // etatDefaire : le nouvel état, quand une action vient d'ailleurs (la fiche du livre)
  function majDefaire(etatDefaire) {
    if (etatDefaire !== undefined) perimerMedias();
    if (etatDefaire !== undefined && D) D.defaire = etatDefaire;
    const d = D && D.defaire;
    const b = $('#btn-defaire');
    b.hidden = !d;
    document.body.classList.toggle('avec-defaire', !!d);
    if (!d) return;
    // Toujours deux lignes, jamais plus (sinon le menu dépasse) : ce qu'il défait, puis le titre, coupé par « … »
    // s'il est long (des espaces insécables : « et » ne restent pas seuls). Le « : » reste pour les lecteurs d'écran.
    // Un album ou un film : selon ce qui a été fait (le menu doit rester court)
    const MEDIA_MENU = { ajout: MB.t("Défaire l'ajout"), modification: MB.t('Défaire la retouche'), suppression: MB.t('Remettre'), achat: MB.t("Défaire l'achat"),
      internet: MB.t('Défaire les infos'), 'internet-efface': MB.t('Remettre les infos'), image: MB.t("Défaire l'image"), 'image-effacee': MB.t("Remettre l'image") };
    const quoi = toutePile(d) ? MB.t('Défaire la pile') : d.action === 'media' ? MEDIA_MENU[d.quoi] || MB.t('Défaire') : DEFAIRE_MENU()[d.action] || MB.t('Défaire');
    // Ses 4e de couverture : « ↶ Défaire » puis « vos 4e de couverture » (le nombre de résumés est dans la bulle)
    const sur = toutePile(d) ? MB.tnh(d.nb, 'le {n} livre', 'les {n} livres')
      : d.action === '4e' ? MB.th('vos 4e de couverture') : MB.th('«\u00a0{titre}\u00a0»', { titre: esc(court(d.titre, 80)) });
    b.innerHTML = `<span class="defaire-quoi">↶ ${esc(quoi)}</span><span class="sr"> : </span><span class="defaire-titre">${sur}</span>`;
    b.title = toutePile(d) ? MB.tn(d.nb, 'Revenir en arrière : toute la pile de {n} livre', 'Revenir en arrière : toute la pile de {n} livres')
      : MB.t('Revenir en arrière : {resume}', { resume: d.resume });
  }

  // Avant de défaire toute une pile (plusieurs livres d'un coup) : une question
  function demanderDefairePile(d) {
    if (etat.ecran === 'pile-fin') { MB.pile.demanderDefaire(); return; }
    const html = `<p><strong>${MB.th('Défaire toute la pile ?')}</strong> ${MB.tnh(d.nb,
      'Le {n} livre de cette pile sera retiré de vos listes (s\'il venait de la liste d\'envies, il y retourne). Pour le remettre, il faudrait le taper de nouveau.',
      'Les {n} livres de cette pile seront retirés de vos listes (ceux qui venaient de la liste d\'envies y retournent). Pour les remettre, il faudrait les taper de nouveau.')}</p>`;
    const oui = `<button type="button" class="danger plein" data-action="defaire-pile-oui">${MB.tnh(d.nb, 'Oui, défaire toute la pile ({n} livre)', 'Oui, défaire toute la pile ({n} livres)')}</button>`;
    if (etat.ecran === 'historique') {
      rendreMessageHistorique({ html, attention: true, boutons: `${oui}<button type="button" data-action="fermer-historique">${MB.th('Non, garder ces livres')}</button>` });
      return;
    }
    if (etat.ecran === 'formulaire') {
      const garde = MB.formulaire.quitter();
      quitterFormulaire({ garde });
    } else if (etat.ecran !== 'liste') {
      revenirALaListe();
    }
    if (etat.ecran !== 'liste') return;
    montrerMessage({ html, attention: true, boutons: `${oui}<button type="button" data-action="fermer-message">${MB.th('Non, garder ces livres')}</button>` });
  }

  // Ce que « Défaire » vient de faire, en une phrase (du HTML : elle suit « ↶ C'est fait : »)
  function phraseDefaire(r) {
    const t = esc(court(r.titre, 70));
    const v = { titre: t };
    // La feuille des protège-livres : son « titre » est « 3 livres » quand plusieurs livres ont changé ensemble
    // (protege.js) : écrit en français, ou dans la langue choisie
    const n = parseInt(r.titre, 10);
    const plusieurs = /^\d+ livres$/.test(r.titre) || (n > 1 && r.titre === MB.tn(n, '{n} livre', '{n} livres'));
    const phrases = {
      ajout: MB.th('l\'ajout de « {titre} » est défait : le livre est retiré de la liste.', v),
      modification: MB.th('« {titre} » est revenu comme avant vos changements.', v),
      achat: MB.th('« {titre} » est remis sur votre liste d\'envies.', v),
      suppression: MB.th('« {titre} » est remis à sa place.', v),
      fiche: MB.th('le résumé ou les notes de « {titre} » sont revenus comme avant.', v),
      classement: MB.th('le changement de votre classement (« {titre} ») est défait.', v),
      auteur: MB.th('les changements de la fiche de {titre} sont défaits.', v),
      protege: MB.th('le format et l\'épaisseur de « {titre} » sont revenus comme avant.', v),
      formats: MB.th('le changement du format « {titre} » est défait.', v),
      internet: MB.th('les infos d\'Internet de « {titre} » sont revenues comme avant.', v),
      '4e': MB.th('vos 4e de couverture sont retirées : les résumés sont revenus comme avant ({titre}).', v),
      '4e-choix': MB.th('le choix pour la fiche « {titre} » est défait.', { titre: esc(r.titre) }), // le titre entier
      feuille: plusieurs ? MB.th('votre feuille de protège-livres est revenue comme avant.')
        : MB.th('votre feuille de protège-livres est revenue comme avant, pour « {titre} ».', v),
    };
    if (r.action === 'media') {
      return { ajout: MB.th('l\'ajout de « {titre} » est défait.', v), modification: MB.th('« {titre} » est revenu comme avant vos changements.', v),
        suppression: MB.th('« {titre} » est remis à sa place.', v), achat: MB.th('« {titre} » est remis sur votre liste d\'envies.', v),
        internet: MB.th('les infos d\'Internet de « {titre} » sont retirées.', v), 'internet-efface': MB.th('les infos d\'Internet de « {titre} » sont remises.', v),
        image: MB.th('l\'image de « {titre} » est revenue comme avant.', v), 'image-effacee': MB.th('l\'image de « {titre} » est remise.', v) }[r.quoi]
        || MB.th('« {titre} » est revenu comme avant.', v);
    }
    return phrases[r.action];
  }

  async function defaire({ confirme = false } = {}) {
    // Sur la fiche d'un livre : ce qu'elle vient de taper est d'abord gardé (pour pouvoir le défaire)
    if (etat.ecran === 'fiche-livre' && !occupe) await MB.ficheLivre.garderTout();
    // Sur les protège-livres : de même, la retouche qu'elle vient de taper est d'abord gardée
    if (etat.ecran === 'protege' && !occupe) await MB.protege.garderTout();
    if (occupe || !D || !D.defaire) return;
    const d = D.defaire;
    const seul = dansLaPileEnCours(d);
    // Pendant la pile, sur son formulaire : on enlève le dernier livre, et on reste sur la pile
    if (seul && etat.ecran === 'formulaire' && MB.formulaire.mode() === 'pile') { await MB.pile.defaireDernier(); return; }
    if (toutePile(d) && !confirme) { demanderDefairePile(d); return; }
    occupe = true;
    try {
      // Depuis un formulaire ou la pile : on les quitte (un ajout ou une pile commencés sont gardés de côté)
      let garde = false;
      if (etat.ecran === 'formulaire') garde = MB.formulaire.quitter();
      // Sur la fiche de ce livre, quand le livre reste là (son texte, une modification, un achat) : on y reste
      if (etat.ecran === 'fiche-livre' && d.livreId === MB.ficheLivre.livreId() && ['fiche', 'modification', 'achat', 'internet'].includes(d.action)) {
        const r = await appeler('defaire', {});
        await recharger();
        if (r.erreur) { await MB.ficheLivre.rafraichir({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
        const t = esc(court(r.titre, 70));
        const quoi = { fiche: MB.th('le texte est revenu comme avant.'), modification: MB.th('« {titre} » est revenu comme avant vos changements.', { titre: t }),
          internet: MB.th('les infos d\'Internet de ce livre sont revenues comme avant.'),
          achat: MB.th('« {titre} » est remis sur votre liste d\'envies.', { titre: t }) }[r.action];
        await MB.ficheLivre.rafraichir({ html: `<p><strong>${MB.th('↶ C\'est fait : {phrase}', { phrase: quoi })}</strong></p>` });
        return;
      }
      // Sur la fiche d'un film ou d'un album, ou dans son formulaire : on revient à sa fiche (s'il est encore là) ou à sa liste
      if (etat.ecran === 'fiche-media' || etat.ecran === 'form-media') {
        const liste = rechercheDe(etat.ecran) || 'films';
        if (etat.ecran === 'form-media') MB.formMedia.quitter();
        const r = await appeler('defaire', {});
        await recharger();
        if (r.erreur) { await MB[liste].ouvrir({ html: `<p><strong>${esc(r.erreur)}</strong></p>` }); return; }
        const texte = MB.th('↶ C\'est fait : {phrase}', { phrase: phraseDefaire(r) });
        if (r.action === 'media' && r.existe) await MB.ficheMedia.ouvrir(r.sorte, r.mediaId, { html: `<p><strong>${texte}</strong></p>` });
        else await MB[liste].ouvrir({ html: `<p><strong>${texte}</strong></p>` });
        return;
      }
      // Sur « Vérifier mes 4e de couverture » : on y reste, et la fiche défaite revient
      if (etat.ecran === 'f4e') {
        const r = await appeler('defaire', {});
        await recharger();
        const texte = r.erreur ? esc(r.erreur) : MB.th('↶ C\'est fait : {phrase}', { phrase: phraseDefaire(r) });
        await MB.f4eVerifier.rafraichir({ html: `<p><strong>${texte}</strong></p>`, attention: !!r.erreur });
        return;
      }
      // Sur la fiche d'une personne : elle reste, recalculée (ou sa liste, s'il ne reste plus rien d'elle)
      if (etat.ecran === 'fiche-personne') {
        const r = await appeler('defaire', {});
        await recharger();
        const texte = r.erreur ? esc(r.erreur) : MB.th('↶ C\'est fait : {phrase}', { phrase: phraseDefaire(r) });
        await MB.fichePersonne.rafraichir({ html: `<p><strong>${texte}</strong></p>` });
        return;
      }
      // Depuis le formulaire ou la pile : on revient à l'écran principal d'où l'on venait
      if (!PRINCIPAUX.includes(etat.ecran)) {
        montrerEcran(etat.ecran === 'formulaire' && etat.ecranPrincipal !== 'liste' ? etat.ecranPrincipal : 'liste');
      }
      const noteGarde = garde ? `<p>${esc(typeof garde === 'string' ? garde : MB.t('Votre saisie est gardée de côté : cliquez sur « + Ajouter un livre » pour la reprendre.'))}</p>` : '';
      const ancreId = d.action === 'ajout' ? voisinAffiche(d.livreId) : null;
      const r = await appeler('defaire', { unSeul: seul });
      if (!r.erreur && seul) MB.pile.retirer(r.livreId);
      if (r.erreur) { await charger(); montrerErreur(r.erreur); return; }
      const texte = MB.th('↶ C\'est fait : {phrase}', {
        phrase: r.nb > 1 ? MB.tnh(r.nb, 'le {n} livre de la pile est défait.', 'les {n} livres de la pile sont défaits.') : phraseDefaire(r),
      });
      // Ses 4e de couverture : le message dans « Sauvegardes », là où elles ont été reprises
      if (r.action === '4e') { await recharger(); await MB.ecranSauvegardes.ouvrir({ html: `<p><strong>${texte}</strong></p>` }); return; }
      // Sur les écrans « Récapitulatifs », « Mes statistiques », « Fiches des auteurs », « Mon classement », « Protège-livres »
      // et « Réglages » : on y reste (les chiffres sont recalculés)
      if (['recap', 'stats', 'musique', 'films', 'fiches', 'mon-classement', 'protege', 'reglages'].includes(etat.ecran)) {
        await recharger();
        // Une œuvre ajoutée à la liste d'envies depuis la fiche d'un auteur : le message sous sa ligne, sans bouger la page
        if (etat.ecran === 'fiches' && await MB.auteurInternet.apresDefaire(r, texte)) return;
        ouvrirEcran(etat.ecran, { html: `<p><strong>${texte}</strong></p>`, id: r.action === 'media' && r.existe ? r.mediaId : null });
        return;
      }
      if (etat.ecran === 'historique') {
        await charger();
        await ouvrirHistorique({
          html: `<p><strong>${texte}</strong></p>${r.existe ? `<p><button type="button" class="lien" data-action="voir" data-id="${r.livreId}">${MB.th('Voir ce livre à sa place dans la liste')}</button></p>` : ''}${noteGarde}`,
        });
        return;
      }
      await apresAction({ livreId: r.existe ? r.livreId : null, ancreId, marque: r.existe ? MB.t('Comme avant') : '', titre: texte, plus: noteGarde, defaire: false });
    } finally {
      occupe = false;
    }
  }

  // ---------------------------------------------------------------- les dernières actions
  async function ouvrirHistorique(message = null) {
    montrerEcran('historique');
    const h = await appeler('historique');
    if (h.erreur) {
      $('#historique').innerHTML = `<div class="vide"><p><strong>${esc(h.erreur)}</strong></p></div>`;
      return;
    }
    $('#historique').innerHTML = !h.length
      ? `<div class="vide"><p>${MB.th('Rien pour l\'instant : vos ajouts, vos changements et vos suppressions apparaîtront ici.')}</p></div>`
      : `<table class="table-historique"><caption class="sr">${MB.th('Les dernières actions, de la plus récente à la plus ancienne')}</caption>
          <colgroup><col class="h-quand"><col><col class="h-bouton"></colgroup>
          <thead><tr><th scope="col">${MB.th('Quand')}</th><th scope="col">${MB.th('Ce qui a été fait')}</th><th scope="col"><span class="sr">${MB.th('Défaire')}</span></th></tr></thead>
          <tbody>${h.map(x => `<tr${x.defait ? ' class="defait"' : ''}><td class="quand">${esc(quandFr(x.quand))}</td>
            <td><span class="quoi">${esc(x.action === 'import' ? x.resume.replace(/\d{4,}(?= livres)/g, n => nbFr(n)) : x.resume)}</span>${x.groupe ? ` <span class="etiquette">${MB.th('dans une pile')}</span>` : ''}${x.defait ? ` <span class="etiquette">${MB.th('défait')}</span>` : ''}</td>
            <td>${x.peutDefaire ? `<button type="button" class="defaire-ligne" data-action="defaire">↶ ${esc(D.defaire && toutePile(D.defaire) ? MB.tn(D.defaire.nb, 'Défaire toute la pile ({n} livre)', 'Défaire toute la pile ({n} livres)') : MB.t('Défaire'))}</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
    rendreMessageHistorique(message);
    window.scrollTo({ top: 0 });
    if (!message) $('#historique-titre').focus({ preventScroll: true });
  }

  function rendreMessageHistorique(m) {
    const boite = $('#message-historique');
    boite.innerHTML = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}
      <div class="boutons">${m.boutons || `<button type="button" data-action="fermer-historique">${MB.th('Fermer ce message')}</button>`}</div></div>` : '';
    if (m) boite.querySelector('.message').focus();
  }
  $('#message-historique').addEventListener('click', e => {
    if (e.target.closest('[data-action="fermer-historique"]')) { $('#message-historique').innerHTML = ''; $('#historique-titre').focus(); }
  });

  // ---------------------------------------------------------------- l'aide
  function ouvrirAide() {
    montrerEcran('aide');
    $('#rapport-zone').innerHTML = ''; // un rapport d'avant serait devenu faux
    if (MB.miseAJour) MB.miseAJour.rendre(); // la carte « Mise à jour » (mise-a-jour.js)
    window.scrollTo({ top: 0 });
    $('#aide-titre').focus({ preventScroll: true });
  }

  // « Voir ce livre à sa place » (depuis les dernières actions)
  function voirLivre(id) {
    const l = parId.get(id);
    if (!l) return;
    if (!FILTRES[etat.filtre].includes(l.type)) { etat.filtre = 'tout'; cocherFiltre(); reglage('filtre', 'tout'); }
    if (etat.q.trim() && !correspond(l)) { etat.q = ''; $('#q').value = ''; }
    etat.surligne = id;
    etat.marque = '';
    montrerEcran('liste');
    etat.message = null;
    rendre();
    montrerMessage({ html: `<p><strong>${MB.th('Voici « {titre} » à sa place.', { titre: esc(l.titre) })}</strong></p><p>${phrasePlace(placeDe(l))}</p>`, livreId: id });
  }

  // « Mes livres », sur un filtre, depuis le début (« Mes statistiques » › « Voir la liste » des livres à acheter)
  function voirListe(filtre) {
    if (!FILTRES[filtre]) return;
    if (etat.vue !== 'classement') { etat.vue = 'classement'; reglage('vue', 'classement'); }
    etat.filtre = filtre;
    cocherFiltre();
    reglage('filtre', filtre);
    if (etat.q) { clearTimeout(minuterie); etat.q = ''; $('#q').value = ''; }
    etat.message = null;
    montrerEcran('liste');
    rendre({ debut: true });
    window.scrollTo({ top: 0 });
    $('#titre-liste').focus({ preventScroll: true });
  }

  // Ce que le formulaire et la pile peuvent demander à la liste
  MB.app = {
    apresAction, quitterFormulaire, montrerEcran, montrerErreur, acheter, voisinAffiche, recharger, revenirALaListe,
    defaire, majDefaire, changerOnglet, montrerListeDepuisLeDebut, placeDe, voirListe,
    ecran: () => etat.ecran,
    donnees: () => D,
    filtre: () => etat.filtre,
    livre: id => parId.get(id) || null,
    noms: () => ({ nomGenre, nomPays }),
    defaireEnAttente: () => (D ? D.defaire : null),
    compteurs: () => (D ? D.compteurs.papier + D.compteurs.numerique + D.compteurs.envie : null),
  };

  // Au chargement de la page, une fois tous les morceaux de l'écran lus (dont formulaire.js)
  document.addEventListener('DOMContentLoaded', demarrer);
})();
