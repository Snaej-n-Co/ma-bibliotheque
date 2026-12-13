'use strict';
// Le formulaire « Ajouter un livre » / « Modifier un livre », repris du POC 1 (testé 3 fois) :
//   - l'auteur connu remplit son pays tout seul ; « Boris Vian » → « Vouliez-vous dire VIAN Boris ? » ;
//   - « Vous avez déjà ce livre » (et « Je l'ai acheté » s'il était sur la liste d'envies) ;
//   - avant de valider, on voit où il va se ranger (place n° et voisins) ;
//   - tout est écrit dès « Ranger ce livre », et se défait avec « Défaire ».
// Il sert aussi pour une pile de livres (pile.js) : un livre à la fois, avec ce qui est commun déjà rempli.

(function () {
  const { esc, norm, pl, nbFr, dateFr, appeler, etiquettePlace, aujourdhui, lirePrix, prixEnTexte, siecle } = MB;
  const champ = id => document.getElementById(id);

  const PERIODES = ['antiq', '12e', '13e', '14e', '15e', '16e', '16-17e', '17e', '17-18e', '18e', '18-19e', '19e', '19-20e', '20e', '20-21e', '21e'];
  const CHAMPS_ERREUR = ['auteur', 'titre', 'genre', 'pays', 'prix'];

  let D = null;          // les données de la liste (genres, pays, auteurs, livres), passées par app.js
  let noms = null;       // { nomGenre, nomPays, zoneDuPays }
  let auteurs = new Map(); // norm(nom) → { nom, paysId, sexe, nb }
  let enEdition = null;  // le n° de fiche du livre qu'on modifie, ou null pour un ajout
  let livreModifie = null;
  let brouillon = null;  // ce qu'elle avait commencé à écrire (un ajout), gardé de côté
  let auto = { pays: false, periode: false, genre: false }; // cases remplies toutes seules (on peut les changer)
  let auteurNouveauOk = null; // un auteur inconnu confirmé comme « nouvel auteur »
  let doublonOk = null;       // un livre déjà là, confirmé comme « un autre exemplaire »
  let minuterieApercu = null;
  let numeroApercu = 0;
  let enCours = false;
  let mode = 'ajout';       // ajout, modification, ou pile (un livre d'une pile)
  let pileEnCours = null;   // la pile (pile.js) : type, date, prix, genre, livres déjà rangés
  let rangerDernier = false; // « Ranger, et c'était le dernier »

  // ---------------------------------------------------------------- les listes (genres, pays, auteurs)
  function preparer(donnees, n) {
    D = donnees;
    noms = n;
    auteurs = new Map(D.auteurs.map(a => [norm(a.nom), a]));
    // Les listes ne sont redessinées que si elles ont changé (elles sont relues après chaque livre rangé)
    remplacerSiChange(champ('f-genre'), `<option value="">${MB.th('— Choisir un genre —')}</option>`
      + D.genres.map(g => `<option value="${g.id}">${esc(g.nom)}</option>`).join(''));
    remplacerSiChange(champ('f-pays'), `<option value="">${MB.th('— Choisir un pays —')}</option>`
      + D.zones.map(z => {
        const liste = D.pays.filter(p => p.zoneId === z.id);
        return liste.length ? `<optgroup label="${esc(z.nom)}">${liste.map(p => `<option value="${p.id}">${esc(p.nom)}</option>`).join('')}</optgroup>` : '';
      }).join(''));
    majListeAuteurs();
    if (!champ('liste-periodes').options.length) champ('liste-periodes').innerHTML = PERIODES.map(p => `<option value="${p}">`).join('');
  }

  // Les 4 000 auteurs proposés sous la case « Auteur ». La première fois, la liste est fabriquée à part puis
  // mise en place d'un coup. Ensuite, on ajoute ou on retire seulement les auteurs qui ont changé : refaire
  // toute la liste pendant qu'elle tape dans la case prenait plusieurs secondes à chaque livre d'une pile.
  let optionsAuteurs = null; // nom → son <option>
  const ordreNoms = (a, b) => a.localeCompare(b, 'fr');
  function majListeAuteurs() {
    const noms = D.auteurs.map(a => a.nom);
    const option = nom => { const o = document.createElement('option'); o.value = nom; return o; };
    if (!optionsAuteurs) {
      const nouvelle = document.createElement('datalist');
      nouvelle.id = 'liste-auteurs';
      optionsAuteurs = new Map();
      for (const nom of [...noms].sort(ordreNoms)) { const o = option(nom); nouvelle.append(o); optionsAuteurs.set(nom, o); }
      champ('liste-auteurs').replaceWith(nouvelle);
      return;
    }
    const voulus = new Set(noms);
    for (const [nom, o] of optionsAuteurs) if (!voulus.has(nom)) { o.remove(); optionsAuteurs.delete(nom); }
    const liste = champ('liste-auteurs');
    for (const nom of noms) {
      if (optionsAuteurs.has(nom)) continue;
      const apres = [...optionsAuteurs.keys()].find(n => ordreNoms(n, nom) > 0); // à sa place alphabétique
      const o = option(nom);
      liste.insertBefore(o, apres ? optionsAuteurs.get(apres) : null);
      optionsAuteurs.set(nom, o);
    }
  }

  function remplacerSiChange(select, html) {
    if (select.dataset.html === html) return;
    const valeur = select.value;
    select.innerHTML = html;
    select.dataset.html = html;
    select.value = valeur;
  }

  const ouvert = () => MB.app.ecran() === 'formulaire';
  const typeChoisi = () => document.querySelector('input[name="type"]:checked').value;
  const nombre = v => (v ? Number(v) : null);

  function lireForm() {
    return {
      auteur: champ('f-auteur').value.trim().replace(/\s+/g, ' '),
      titre: champ('f-titre').value.trim().replace(/\s+/g, ' '),
      genreId: nombre(champ('f-genre').value),
      paysId: nombre(champ('f-pays').value),
      type: typeChoisi(),
      edition: champ('f-edition').value.trim(),
      dateAchat: champ('f-date').value,
      prixTexte: champ('f-prix').value.trim(),
      premiereEdition: champ('f-premiere').value.trim(),
      periode: champ('f-periode').value.trim(),
      sexe: champ('f-sexe').value,
      // Dans une pile, ce qui est commun vient de la pile
      ...(mode === 'pile' ? {
        type: pileEnCours.type,
        dateAchat: pileEnCours.type === 'envie' ? '' : pileEnCours.dateAchat,
        ...(pileEnCours.prix.meme ? { prixTexte: pileEnCours.prix.texte } : {}),
      } : {}),
    };
  }

  function ecrireForm(d) {
    champ('f-auteur').value = d.auteur || '';
    champ('f-titre').value = d.titre || '';
    champ('f-genre').value = d.genreId || '';
    champ('f-pays').value = d.paysId || '';
    document.querySelectorAll('input[name="type"]').forEach(r => { r.checked = r.value === (d.type || 'papier'); });
    champ('f-edition').value = d.edition || '';
    champ('f-date').value = d.dateAchat || '';
    champ('f-prix').value = d.prixTexte ?? prixEnTexte(d.prix);
    champ('f-premiere').value = d.premiereEdition || '';
    champ('f-periode').value = d.periode || '';
    champ('f-sexe').value = d.sexe || '';
  }

  const formCommence = () => {
    const d = lireForm();
    if (mode === 'pile') {
      const prixTape = !pileEnCours.prix.meme && d.prixTexte;
      const genreTape = d.genreId && d.genreId !== (pileEnCours.genreId || null);
      return !!(d.auteur || d.titre || genreTape || d.paysId || d.edition || d.premiereEdition || prixTape);
    }
    return !!(d.auteur || d.titre || d.genreId || d.paysId || d.edition || d.premiereEdition || d.prixTexte);
  };

  function effacerErreurs() {
    for (const k of CHAMPS_ERREUR) {
      champ(`err-${k}`).textContent = '';
      champ(`f-${k}`).removeAttribute('aria-invalid');
    }
    champ('form-erreurs').hidden = true;
    champ('form-erreurs').innerHTML = '';
  }

  // ---------------------------------------------------------------- ouvrir et quitter
  async function ouvrir(id = null) {
    if (enCours) return;
    if (ouvert() && mode !== 'pile' && enEdition === id) { champ('f-auteur').focus(); return; }
    let l = null;
    if (id != null) {
      l = await appeler('lireLivre', id);
      if (l.erreur) { MB.app.montrerErreur(l.erreur); return; }
    }
    quitter();
    mode = id != null ? 'modification' : 'ajout';
    enEdition = id;
    livreModifie = l;
    effacerErreurs();
    champ('confirm-suppr').hidden = true;
    auto = { pays: false, periode: false, genre: false };
    auteurNouveauOk = null;
    doublonOk = null;
    champ('note-brouillon').hidden = true;
    if (l) {
      ecrireForm(l);
    } else if (brouillon) {
      ecrireForm(brouillon.donnees);
      auto = { ...brouillon.auto };
      champ('note-brouillon').hidden = false;
    } else {
      ecrireForm({ type: 'papier', dateAchat: aujourdhui() });
    }
    champ('form-titre').textContent = l ? MB.t('Modifier un livre') : MB.t('Ajouter un livre');
    champ('form-intro').textContent = l
      ? MB.t("Vous modifiez « {titre} ». S'il change de genre ou de pays, il se rangera tout seul à sa nouvelle place.", { titre: l.titre })
      : MB.t("Dites d'abord si vous l'avez acheté, puis remplissez les 4 cases. Sa place sur l'étagère s'affiche à côté.");
    champ('f-valider').textContent = l ? MB.t('Valider les changements') : MB.t('Ranger ce livre');
    appliquerMode();
    MB.app.montrerEcran('formulaire');
    majAuteur();
    majZone();
    majType();
    majDoublon();
    majApercu(true);
    window.scrollTo({ top: 0 });
    champ('f-auteur').focus();
  }

  /**
   * Quitter le formulaire sans ranger : un ajout commencé est gardé de côté, et une pile aussi.
   * Renvoie le message à montrer (ce qui a été gardé), ou false.
   */
  function quitter() {
    if (!ouvert()) return false;
    let garde = false;
    if (mode === 'pile') {
      const commence = formCommence();
      pileEnCours.brouillon = commence ? { donnees: lireForm(), auto: { ...auto } } : null;
      if (!pileEnCours.livres.length && !commence) {
        MB.pile.abandonner(); // une pile vide, sans rien de tapé : il n'y a rien à garder
      } else {
        const n = pileEnCours.livres.length;
        garde = n
          ? MB.tn(n, 'Votre pile est gardée de côté ({n} livre déjà rangé) : cliquez sur « + Ajouter une pile de livres » pour la continuer.',
            'Votre pile est gardée de côté ({n} livres déjà rangés) : cliquez sur « + Ajouter une pile de livres » pour la continuer.')
          : MB.t('Votre pile est gardée de côté : cliquez sur « + Ajouter une pile de livres » pour la continuer.');
      }
      MB.pile.garder();
    } else if (mode === 'ajout') {
      const commence = formCommence();
      fixerBrouillon(commence ? { donnees: lireForm(), auto: { ...auto } } : null);
      if (commence) garde = MB.t('Votre saisie est gardée de côté : cliquez sur « + Ajouter un livre » pour la reprendre.');
    }
    enEdition = null;
    livreModifie = null;
    clearTimeout(minuterieApercu);
    clearTimeout(minuterieBrouillon);
    return garde;
  }

  // ---------------------------------------------------------------- ce qu'elle a commencé, gardé dans la base
  // (repris même après une coupure de courant : voir app.js au démarrage)
  let minuterieBrouillon = null;
  function fixerBrouillon(valeur) {
    clearTimeout(minuterieBrouillon);
    brouillon = valeur;
    appeler('garderBrouillon', 'ajout', valeur);
  }
  // Pendant qu'elle tape : on garde ce qui est tapé, un instant après sa dernière touche
  function garderBientot() {
    if (mode === 'modification') return;
    clearTimeout(minuterieBrouillon);
    minuterieBrouillon = setTimeout(() => {
      if (!ouvert() || mode === 'modification') return;
      const valeur = formCommence() ? { donnees: lireForm(), auto: { ...auto } } : null;
      if (mode === 'pile') { pileEnCours.brouillon = valeur; MB.pile.garder(); } else fixerBrouillon(valeur);
    }, 800);
  }
  /** Au démarrage : un ajout commencé avant la fermeture (ou une coupure). Renvoie son titre, ou null. */
  function reprendre(b) {
    if (!b || !b.donnees || typeof b.donnees !== 'object') return null;
    brouillon = { donnees: b.donnees, auto: b.auto && typeof b.auto === 'object' ? b.auto : {} };
    return String(b.donnees.titre || b.donnees.auteur || '');
  }

  // ---------------------------------------------------------------- une pile : un livre à la fois
  // (traduits au moment de les montrer)
  const FORMES_TYPE = () => ({ papier: MB.t('Livres papier'), numerique: MB.t('Livres numériques'), envie: MB.t('Livres à acheter (liste d\'envies)') });

  // Montrer ce qui va avec le mode : boutons, cases communes, « Ma pile »
  function appliquerMode() {
    const pile = mode === 'pile';
    champ('vue-form').classList.toggle('en-pile', pile);
    for (const id of ['f-valider', 'f-annuler']) champ(id).hidden = pile;
    champ('f-supprimer').hidden = mode !== 'modification';
    for (const id of ['p-suivant', 'p-dernier', 'p-espace', 'pile-cote', 'pile-entete']) champ(id).hidden = !pile;
    document.querySelector('#vue-form fieldset.type').hidden = pile;
    champ('pile-range').hidden = true;
    // Dans une pile au prix « différent pour chaque livre », la case Prix vient juste sous le titre
    const prixSousTitre = pile && !pileEnCours.prix.meme && pileEnCours.type !== 'envie';
    if (prixSousTitre) champ('f-titre').closest('.champ').after(champ('champ-prix'));
    else champ('champ-date').after(champ('champ-prix'));
    champ('champ-prix').classList.toggle('prix-sous-titre', prixSousTitre);
    champ('champ-prix').querySelector('label').textContent = MB.libelleMonnaie(prixSousTitre ? 'ce-livre' : 'prix');
    champ('form-intro').hidden = false;
    if (!pile) { champ('p-sauter').hidden = true; champ('p-terminer').hidden = true; return; }
    const p = pileEnCours;
    champ('form-titre').textContent = MB.t('Livre {n} de la pile', { n: p.livres.length + 1 });
    // Ce qui est commun, en morceaux séparés par « · » (chacun peut manquer)
    const prix = p.type === 'envie' ? '' : p.prix.meme
      ? (p.prix.centimes != null ? ` · ${MB.t('{prix} pièce', { prix: MB.prix(p.prix.centimes) })}` : ` · ${MB.t('sans prix')}`)
      : ` · ${MB.t('prix tapé pour chaque livre')}`;
    const date = p.type === 'envie' ? '' : ` · ${MB.t('achetés le {date}', { date: dateFr(p.dateAchat) || MB.t('(date inconnue)') })}`;
    champ('pile-entete').innerHTML = `${esc(FORMES_TYPE()[p.type])}${esc(date)}${esc(prix)}`
      + `${p.genreId ? ` · ${esc(noms.nomGenre.get(p.genreId))}` : ''} ${esc(MB.t('(pour toute la pile).'))}`
      + ` <button type="button" class="lien" data-action="pile-changer">${MB.th('Changer')}</button>`;
    champ('form-intro').textContent = MB.t('Tapez ce livre et vérifiez sa place, à côté, puis cliquez sur « Ranger et passer au suivant ».');
    majPile();
    majBoutonsPile();
  }

  // « Ma pile », à côté du formulaire : les livres déjà rangés, avec leur place
  function majPile() {
    if (mode !== 'pile') return;
    const livres = pileEnCours.livres;
    champ('pile-cote-titre').textContent = livres.length ? MB.tn(livres.length, 'Ma pile ({n} livre rangé)', 'Ma pile ({n} livres rangés)') : MB.t('Ma pile');
    champ('pile-cote-liste').innerHTML = livres.length
      ? livres.map(x => {
        const l = MB.app.livre(x.id);
        const ou = !l ? '' : l.type === 'papier' ? MB.t('n° {n}', { n: nbFr(l.n.papier) }) : l.type === 'numerique' ? MB.t('numérique') : MB.t('à acheter');
        return `<li>✓ ${esc(x.auteur)} · ${esc(x.titre)} <span class="n">${esc(ou)}</span>`
          + `${x.achat ? ` <span class="badge etait-envie">${MB.th('était sur la liste d\'envies')}</span>` : ''}</li>`;
      }).join('')
      : `<li class="vide-pile">${MB.th('Pas encore de livre.')}</li>`;
  }

  // « Sauter ce livre » quand quelque chose est tapé ; « Terminer la pile » quand le formulaire est vide
  function majBoutonsPile() {
    if (mode !== 'pile') return;
    const commence = formCommence();
    champ('p-sauter').hidden = !commence;
    champ('p-terminer').hidden = commence;
    champ('p-terminer').textContent = pileEnCours.livres.length ? MB.t('Terminer la pile : voir où les ranger') : MB.t('Terminer la pile');
  }

  // Un formulaire vide pour le livre suivant (avec le genre commun, s'il y en a un)
  function viderPourLeSuivant() {
    ecrireForm({ type: pileEnCours.type, dateAchat: pileEnCours.dateAchat, genreId: pileEnCours.genreId || '' });
    auto = { pays: false, periode: false, genre: false };
    auteurNouveauOk = null;
    doublonOk = null;
    pileEnCours.brouillon = null;
    rangerDernier = false;
    champ('note-brouillon').hidden = true;
  }

  function rafraichirTout() {
    majAuteur();
    majZone();
    majType();
    majDoublon();
    majApercu(true);
  }

  /** Ouvrir (ou reprendre) une pile : le livre suivant, ou celui qu'elle avait commencé. */
  function ouvrirPile(p) {
    if (enCours) return;
    if (!(ouvert() && mode === 'pile')) quitter();
    mode = 'pile';
    pileEnCours = p;
    enEdition = null;
    livreModifie = null;
    effacerErreurs();
    champ('confirm-suppr').hidden = true;
    if (p.brouillon) {
      ecrireForm(p.brouillon.donnees);
      auto = { ...p.brouillon.auto };
      auteurNouveauOk = null;
      doublonOk = null;
      champ('note-brouillon').hidden = false;
    } else {
      viderPourLeSuivant();
    }
    appliquerMode();
    MB.app.montrerEcran('formulaire');
    rafraichirTout();
    window.scrollTo({ top: 0 });
    champ('f-auteur').focus();
  }

  /** Après un livre rangé (ou défait) : le formulaire du livre suivant, avec un mot en haut. */
  function suivant(html, { attention = false } = {}) {
    if (mode !== 'pile') return;
    effacerErreurs();
    viderPourLeSuivant();
    appliquerMode();
    rafraichirTout();
    montrerMotPile(html, { attention });
    window.scrollTo({ top: 0 });
    champ('f-auteur').focus();
  }

  function montrerMotPile(html, { attention = false } = {}) {
    const boite = champ('pile-range');
    boite.innerHTML = html;
    boite.classList.toggle('attention', attention);
    boite.hidden = !html;
  }

  // ---------------------------------------------------------------- l'auteur
  // Les mots d'un nom, sans accents ni majuscules : « VIAN Boris » → ["vian", "boris"]
  const motsDe = s => norm(s).split(/[\s\-.,']+/).filter(Boolean);

  // Les auteurs proches de ce qui est tapé : chaque mot tapé est le début d'un mot du nom, dans n'importe
  // quel ordre (« boris vian » → VIAN Boris). Les mêmes mots d'abord, puis ceux qui ont le plus de livres.
  function auteursProches(val) {
    const mots = motsDe(val);
    if (norm(val).length < 3 || !mots.length) return [];
    const memes = new Set(mots).size;
    return D.auteurs
      .map(a => ({ a, m: motsDe(a.nom) }))
      .filter(({ m }) => mots.every(x => m.some(w => w.startsWith(x))))
      .sort((x, y) => (y.m.length === memes) - (x.m.length === memes) || y.a.nb - x.a.nb)
      .slice(0, 3)
      .map(({ a }) => a);
  }

  const auteurConnu = val => (val ? auteurs.get(norm(val)) : null);

  function majAuteur() {
    const val = champ('f-auteur').value.trim();
    const a = auteurConnu(val);
    const etatA = champ('etat-auteur');
    const sugg = champ('suggestions');
    // Les boutons « Vous pensiez à » ne sont redessinés que s'ils changent : sinon un clic dessus
    // (qui fait d'abord quitter la case Auteur) tomberait dans le vide.
    let suggestions = '';
    etatA.className = 'etat';
    champ('champ-sexe').hidden = true;
    if (!val) {
      etatA.textContent = '';
    } else if (a) {
      etatA.className = 'etat ok';
      const memeQuAvant = livreModifie && norm(livreModifie.auteur) === norm(val);
      if (memeQuAvant) {
        etatA.textContent = MB.t('✓ Auteur déjà dans votre bibliothèque.');
      } else {
        // Son pays, et son genre le plus fréquent si le genre n'est pas encore choisi, se remplissent tout seuls
        const remplis = [];
        if (a.paysId && (!champ('f-pays').value || auto.pays)) {
          champ('f-pays').value = a.paysId;
          auto.pays = true;
          effacerErreur('pays');
        }
        if (auto.pays) remplis.push(MB.t('son pays ({pays})', { pays: noms.nomPays.get(a.paysId) }));
        if (a.genreId && (!champ('f-genre').value || auto.genre)) {
          champ('f-genre').value = a.genreId;
          auto.genre = true;
          effacerErreur('genre');
        }
        if (auto.genre) remplis.push(MB.t('son genre le plus fréquent ({genre})', { genre: noms.nomGenre.get(a.genreId) }));
        // (2 au plus : « son pays (…) et son genre le plus fréquent (…) »)
        const liste = remplis.length > 1 ? MB.t('{a} et {b}', { a: remplis[0], b: remplis[1] }) : remplis[0];
        etatA.textContent = MB.tn(a.nb, '✓ Auteur déjà dans votre bibliothèque ({n} livre).', '✓ Auteur déjà dans votre bibliothèque ({n} livres).')
          + (remplis.length ? ` ${MB.t('Rempli tout seul : {liste}. Vous pouvez les changer.', { liste })}` : '');
      }
    } else {
      const proches = auteursProches(val);
      if (proches.length) {
        suggestions = `<span>${MB.th('Vous pensiez à :')}</span>` + proches.map(x =>
          `<button type="button" class="petit vert" data-auteur="${esc(x.nom)}">${esc(x.nom)}</button>`).join('');
        etatA.textContent = '';
      } else {
        etatA.textContent = MB.t('Nouvel auteur : choisissez son pays à l\'étape 4.');
        // « Zephyrin Dubois » : le prénom d'abord, sans majuscules : on propose « DUBOIS Zephyrin »
        const mots = val.split(' ').filter(Boolean);
        const enCapitales = m => m.length > 1 && m === m.toUpperCase() && m !== m.toLowerCase();
        if (mots.length === 2 && !mots.some(enCapitales)) {
          const propose = `${mots[1].toUpperCase()} ${mots[0]}`;
          suggestions = `<span>${MB.th('Comme dans votre fichier (le NOM en majuscules, puis le prénom) :')}</span>`
            + `<button type="button" class="petit vert" data-auteur="${esc(propose)}">${esc(propose)}</button>`;
        }
      }
      champ('champ-sexe').hidden = false;
      if (auto.pays) { champ('f-pays').value = ''; auto.pays = false; }
      if (auto.genre) { champ('f-genre').value = mode === 'pile' && pileEnCours.genreId ? pileEnCours.genreId : ''; auto.genre = false; }
    }
    if (sugg.dataset.html !== suggestions) {
      sugg.innerHTML = suggestions;
      sugg.dataset.html = suggestions;
    }
    sugg.hidden = !suggestions;
    majZone();
  }

  // « vian boris » devient « VIAN Boris », comme dans sa liste
  function normaliserAuteur() {
    const a = auteurConnu(champ('f-auteur').value.trim());
    if (a && champ('f-auteur').value !== a.nom) champ('f-auteur').value = a.nom;
  }
  const nomResolu = val => auteurConnu(val)?.nom ?? val;

  function majZone() {
    const p = Number(champ('f-pays').value);
    const zone = p ? noms.zoneDuPays.get(p) : '';
    champ('etat-zone').textContent = !p ? ''
      : auto.pays ? MB.t('Zone géographique : {zone} (rempli d\'après l\'auteur).', { zone }) : MB.t('Zone géographique : {zone}.', { zone });
  }

  function majType() {
    if (mode === 'pile') {
      // La date vient de la pile ; le prix aussi, sauf s'il est différent pour chaque livre
      champ('champ-date').hidden = true;
      champ('champ-prix').hidden = pileEnCours.type === 'envie' || pileEnCours.prix.meme;
      champ('note-achat').hidden = true;
      return;
    }
    champ('champ-date').hidden = false;
    const achat = typeChoisi() !== 'envie';
    document.querySelectorAll('[data-achat]').forEach(e => { e.hidden = !achat; });
    champ('note-achat').hidden = achat;
  }

  // ---------------------------------------------------------------- « Vous avez déjà ce livre »
  // Les livres qu'elle a déjà chez cet auteur :
  //   - memes   : le même titre (à des accents et majuscules près) ;
  //   - proches : un titre qui contient tous les mots tapés, ou l'inverse (« Pedigree » et « Pedigree – 10/1948 »),
  //               car elle retape souvent un titre de mémoire, sans la date ni la collection.
  function doublonsDe(d) {
    const a = norm(nomResolu(d.auteur));
    const t = norm(d.titre);
    if (!a || !t) return { memes: [], proches: [] };
    const duMemeAuteur = D.livres.filter(l => l.id !== enEdition && l.nAuteur === a);
    const memes = duMemeAuteur.filter(l => l.nTitre === t);
    const mots = motsDe(d.titre);
    const contient = (grand, petit) => petit.length && petit.every(m => grand.includes(m));
    const proches = t.length < 3 ? [] : duMemeAuteur.filter(l => l.nTitre !== t
      && (contient(motsDe(l.titre), mots) || contient(mots, motsDe(l.titre)))).slice(0, 4);
    return { memes, proches };
  }

  const ouIlEst = l => {
    if (l.type === 'numerique') return MB.t('en numérique');
    if (l.type === 'envie') return MB.t('sur votre liste d\'envies');
    const valeurs = { n: nbFr(l.n.papier), genre: noms.nomGenre.get(l.genreId), pays: noms.nomPays.get(l.paysId) };
    return l.dateAchat
      ? MB.t('en papier (n° {n}, {genre} › {pays}), acheté le {date}', { ...valeurs, date: dateFr(l.dateAchat) })
      : MB.t('en papier (n° {n}, {genre} › {pays})', valeurs);
  };
  // (plusieurs exemplaires : « en papier (…), et en numérique »)
  const texteDoublon = memes => MB.th('<strong>⚠ Vous avez déjà ce livre</strong> : {ou}.', { ou: esc(memes.map(ouIlEst).join(MB.t(', et '))) });
  const texteProches = proches => `<p>${MB.th('<strong>⚠ Vous l\'avez peut-être déjà</strong>, sous un titre un peu différent :')}</p><ul>${
    proches.map(l => `<li>${MB.th('« {titre} » : {ou}', { titre: esc(l.titre), ou: esc(ouIlEst(l)) })}</li>`).join('')}</ul>`;
  const boutonAchat = (l, texte = MB.t('Oui, je viens de l\'acheter : le passer de la liste d\'envies à l\'étagère')) =>
    `<button type="button" class="vert" data-action="achete-depuis-form" data-id="${l.id}">${esc(texte)}</button>`;
  const achatPossible = d => d.type !== 'envie' && enEdition == null;

  function majDoublon() {
    const d = lireForm();
    const boite = champ('doublon');
    const { memes, proches } = doublonsDe(d);
    const ecrire = h => { if (boite.dataset.html !== h) { boite.innerHTML = h; boite.dataset.html = h; } boite.hidden = !h; };
    if (memes.length) {
      const envie = memes.find(l => l.type === 'envie');
      let h = `<p>${texteDoublon(memes)}</p>`;
      if (envie && achatPossible(d)) h += `<p>${MB.th('Vous venez de l\'acheter ? {bouton}', { bouton: boutonAchat(envie) })}</p>`;
      else h += `<p>${MB.th('Vous pouvez quand même le ranger si c\'est un autre exemplaire.')}</p>`;
      ecrire(h);
    } else if (proches.length) {
      const envies = proches.filter(l => l.type === 'envie');
      let h = texteProches(proches);
      if (envies.length && achatPossible(d)) {
        h += `<p>${MB.th('C\'est l\'un d\'eux et vous venez de l\'acheter ? {boutons}', {
          boutons: envies.map(l => boutonAchat(l, MB.t('Oui, « {titre} » : le passer à l\'étagère', { titre: l.titre }))).join(' '),
        })}</p>`;
      }
      ecrire(h);
    } else {
      ecrire('');
    }
  }

  // ---------------------------------------------------------------- « Où il va se ranger », avant de valider
  function majApercu(toutDeSuite = false) {
    clearTimeout(minuterieApercu);
    minuterieApercu = setTimeout(montrerApercu, toutDeSuite ? 0 : 250);
  }

  async function montrerApercu() {
    // Chaque calcul a son numéro, même quand il n'interroge pas la base : une réponse d'avant (le livre précédent
    // d'une pile, par exemple) ne s'affiche jamais sur des cases qui ont changé ou qui ont été vidées
    const num = ++numeroApercu;
    const d = lireForm();
    const boite = champ('apercu');
    const rappel = champ('rappel-place');
    rappel.textContent = '';
    const titre = `<h3 class="apercu-titre">${MB.th('Il se rangera ici')}</h3>`;
    // Le cadre n'est redessiné que s'il change (un clic sur un de ses boutons ne tombe pas dans le vide)
    const ecrireApercu = h => { if (boite.dataset.html !== h) { boite.innerHTML = h; boite.dataset.html = h; } };
    // « Boris Vian » : on ne montre pas une place parmi les B, on demande d'abord quel auteur c'est
    const proches = !d.auteur || auteurConnu(d.auteur) ? [] : auteursProches(d.auteur);
    if (proches.length && auteurNouveauOk !== norm(d.auteur)) {
      ecrireApercu(`${titre}<p>${MB.th('« {auteur} » n\'est pas encore dans votre bibliothèque. Choisissez d\'abord l\'auteur : {boutons}', {
        auteur: esc(d.auteur),
        boutons: proches.map(x => `<button type="button" class="petit vert" data-auteur="${esc(x.nom)}">${esc(x.nom)}</button>`).join(' '),
      })}`
        + ` <button type="button" class="petit" data-action="nouvel-auteur-apercu">${MB.th('C\'est un nouvel auteur')}</button></p>`);
      return;
    }
    if (!d.auteur || !d.titre || !d.genreId || !d.paysId) {
      ecrireApercu(`${titre}<p class="apercu-attente">${MB.th('Remplissez l\'auteur, le titre, le genre et le pays : vous verrez ici sa place sur l\'étagère, avant de ranger.')}</p>`);
      return;
    }
    const r = await appeler('apercuPlace', {
      auteur: nomResolu(d.auteur), titre: d.titre, genreId: d.genreId, paysId: d.paysId, type: d.type,
    }, enEdition);
    if (num !== numeroApercu || !ouvert()) return; // une autre case a changé entre-temps
    if (r.erreur || !r.complet) {
      ecrireApercu(`${titre}<p>${r.erreur ? esc(r.erreur) : MB.th('Remplissez l\'auteur, le titre, le genre et le pays.')}</p>`);
      return;
    }
    ecrireApercu(`${titre}${etiquettePlace({ ...r, genre: noms.nomGenre.get(r.genreId), pays: noms.nomPays.get(r.paysId) }, d.titre)}`);
    // Près de « Ranger » (visible seulement quand l'étiquette n'est pas à côté des cases) : un rappel de la place
    rappel.textContent = r.type === 'papier' ? MB.t('Il se rangera au n° {n} ({pays}).', { n: nbFr(r.n), pays: noms.nomPays.get(r.paysId) || '' }) : '';
  }

  // ---------------------------------------------------------------- ranger (ajout ou modification)
  function effacerErreur(k) {
    champ(`err-${k}`).textContent = '';
    champ(`f-${k}`).removeAttribute('aria-invalid');
  }

  function montrerErreur(texte) {
    const boite = champ('form-erreurs');
    boite.innerHTML = `<p>${esc(texte)}</p>`;
    boite.hidden = false;
    window.scrollTo({ top: 0 });
    boite.setAttribute('tabindex', '-1');
    boite.focus({ preventScroll: true });
  }

  async function valider(e) {
    e.preventDefault();
    if (enCours) return;
    // Entrée ou « Ranger et passer au suivant » : pas le dernier. « Ranger, et c'était le dernier » le reste,
    // même après une question (« Vouliez-vous dire… », « Vous avez déjà ce livre »).
    if (e.submitter) rangerDernier = false;
    normaliserAuteur();
    effacerErreurs();
    const d = lireForm();
    const erreurs = [];
    if (!d.auteur) erreurs.push(['auteur', MB.t('Écrivez le nom de l\'auteur (ou « - » s\'il n\'y en a pas).')]);
    if (!d.titre) erreurs.push(['titre', MB.t('Écrivez le titre du livre.')]);
    if (!d.genreId) erreurs.push(['genre', MB.t('Choisissez un genre dans la liste.')]);
    if (!d.paysId) erreurs.push(['pays', MB.t('Choisissez le pays de l\'auteur.')]);
    const prix = lirePrix(d.type === 'envie' ? '' : d.prixTexte);
    if (!prix.ok) erreurs.push(['prix', MB.t('Le prix doit être un nombre, par exemple 3,50.')]);
    if (erreurs.length) {
      for (const [k, msg] of erreurs) {
        champ(`err-${k}`).textContent = msg;
        champ(`f-${k}`).setAttribute('aria-invalid', 'true');
      }
      const boite = champ('form-erreurs');
      boite.innerHTML = `<p>${MB.th('Il manque quelque chose avant de ranger ce livre :')}</p><ul>${erreurs.map(([, m]) => `<li>${esc(m)}</li>`).join('')}</ul>`;
      boite.hidden = false;
      champ(`f-${erreurs[0][0]}`).focus();
      return;
    }
    // Un auteur inconnu qui ressemble à un auteur connu (« Boris Vian » au lieu de « VIAN Boris ») : on demande avant
    if (!auteurConnu(d.auteur) && auteurNouveauOk !== norm(d.auteur)) {
      const proches = auteursProches(d.auteur);
      if (proches.length) {
        const boite = champ('form-erreurs');
        boite.innerHTML = `<p>${MB.th('« {auteur} » n\'est pas encore dans votre bibliothèque. Vouliez-vous dire :', { auteur: esc(d.auteur) })}</p>
          <div class="suggestions">${proches.map(x => `<button type="button" class="vert" data-auteur="${esc(x.nom)}" data-ranger="1">${MB.th('Oui, {nom}', { nom: esc(x.nom) })}</button>`).join('')}
          <button type="button" data-action="nouvel-auteur">${MB.th('Non, c\'est un nouvel auteur')}</button></div>`;
        boite.hidden = false;
        window.scrollTo({ top: 0 });
        boite.querySelector('button').focus();
        return;
      }
    }
    // Un livre qu'elle a déjà : on demande avant d'en ranger un autre exemplaire. S'il est sur la liste d'envies
    // (même titre, ou titre proche), on propose « Je viens de l'acheter » : pas de doublon par erreur.
    const { memes, proches } = enEdition == null ? doublonsDe(d) : { memes: [], proches: [] };
    const envieProches = achatPossible(d) ? proches.filter(l => l.type === 'envie') : [];
    const cleDoublon = `${norm(nomResolu(d.auteur))}|${norm(d.titre)}`;
    if ((memes.length || envieProches.length) && doublonOk !== cleDoublon) {
      const boite = champ('form-erreurs');
      if (memes.length) {
        const envie = memes.find(l => l.type === 'envie');
        boite.innerHTML = `<p>${texteDoublon(memes)}</p>
          <div class="suggestions">${envie && achatPossible(d) ? boutonAchat(envie) : ''}
          <button type="button" data-action="doublon-ok">${MB.th('Ranger quand même un autre exemplaire')}</button></div>`;
      } else {
        boite.innerHTML = `${texteProches(envieProches)}
          <div class="suggestions">${envieProches.map(l => boutonAchat(l, MB.t('Oui, c\'est « {titre} » : je viens de l\'acheter', { titre: l.titre }))).join('')}
          <button type="button" data-action="doublon-ok">${MB.th('Non, c\'est un autre livre : le ranger')}</button></div>`;
      }
      boite.hidden = false;
      window.scrollTo({ top: 0 });
      boite.querySelector('button').focus();
      return;
    }
    const donnees = {
      auteur: d.auteur, titre: d.titre, genreId: d.genreId, paysId: d.paysId, type: d.type, edition: d.edition,
      dateAchat: d.type === 'envie' ? '' : d.dateAchat, prix: d.type === 'envie' ? null : prix.centimes,
      premiereEdition: d.premiereEdition, periode: d.periode, sexe: d.sexe,
    };
    const dernier = rangerDernier;
    enCours = true;
    const bouton = champ(mode === 'pile' ? (dernier ? 'p-dernier' : 'p-suivant') : 'f-valider');
    const texteBouton = bouton.textContent;
    bouton.disabled = true;
    bouton.textContent = MB.t('Un instant…');
    try {
      if (mode === 'pile') {
        const r = await appeler('ajouterLivre', donnees, { groupe: pileEnCours.groupe });
        if (r.erreur) { montrerErreur(r.erreur); return; }
        rangerDernier = false;
        await MB.pile.range({ id: r.id, titre: r.titre, auteur: r.auteur }, { dernier });
        return;
      }
      const modif = enEdition;
      const r = modif != null ? await appeler('modifierLivre', modif, donnees) : await appeler('ajouterLivre', donnees);
      if (r.erreur) { montrerErreur(r.erreur); return; }
      if (modif == null) fixerBrouillon(null);
      enEdition = null;
      livreModifie = null;
      if (modif != null && r.inchange) {
        await MB.app.apresAction({ livreId: r.id, titre: MB.th('Rien n\'a changé : « {titre} » est resté comme avant.', { titre: esc(r.titre) }), defaire: false });
      } else if (modif != null) {
        await MB.app.apresAction({ livreId: r.id, marque: MB.t('Modifié'), titre: MB.th('✓ C\'est fait : « {titre} » est modifié.', { titre: esc(r.titre) }) });
      } else {
        await MB.app.apresAction({ livreId: r.id, marque: MB.t('Nouveau'), titre: MB.th('✓ Livre rangé : « {titre} » de {auteur}.', { titre: esc(r.titre), auteur: esc(r.auteur) }) });
      }
    } finally {
      enCours = false;
      bouton.disabled = false;
      bouton.textContent = texteBouton;
    }
  }

  // ---------------------------------------------------------------- supprimer (en bas, avec une question)
  async function supprimer() {
    if (enCours || enEdition == null) return;
    enCours = true;
    try {
      const id = enEdition;
      const ancreId = MB.app.voisinAffiche(id);
      const r = await appeler('supprimerLivre', id);
      if (r.erreur) { champ('confirm-suppr').hidden = true; montrerErreur(r.erreur); return; }
      enEdition = null;
      livreModifie = null;
      await MB.app.apresAction({
        ancreId, attention: true,
        titre: MB.th('Livre supprimé : « {titre} » de {auteur}.', { titre: esc(r.titre), auteur: esc(r.auteur) }),
        plus: `<p>${MB.th('Vous pouvez encore le remettre avec « Défaire ».')}</p>`,
      });
    } finally {
      enCours = false;
    }
  }

  // ---------------------------------------------------------------- les événements
  champ('form-livre').addEventListener('submit', valider);
  champ('f-annuler').addEventListener('click', () => {
    if (mode === 'ajout') fixerBrouillon(null);
    enEdition = null;
    livreModifie = null;
    MB.app.quitterFormulaire();
  });
  champ('brouillon-effacer').addEventListener('click', () => {
    if (mode === 'pile') {
      effacerErreurs();
      viderPourLeSuivant();
      appliquerMode();
      rafraichirTout();
      champ('f-auteur').focus();
      return;
    }
    fixerBrouillon(null);
    champ('note-brouillon').hidden = true;
    ecrireForm({ type: 'papier', dateAchat: aujourdhui() });
    auto = { pays: false, periode: false, genre: false };
    effacerErreurs();
    majAuteur(); majZone(); majType(); majDoublon(); majApercu(true);
    champ('f-auteur').focus();
  });
  // Échap : ferme la question « Vraiment supprimer ? », sinon quitte le formulaire (un ajout commencé est gardé)
  champ('vue-form').addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (!champ('confirm-suppr').hidden) { champ('confirm-suppr').hidden = true; champ('f-supprimer').focus(); return; }
    const garde = quitter();
    MB.app.quitterFormulaire({ garde });
  });

  // Les boutons de la pile
  champ('p-dernier').addEventListener('click', () => { rangerDernier = true; champ('form-livre').requestSubmit(); });
  champ('p-sauter').addEventListener('click', () => {
    effacerErreurs();
    viderPourLeSuivant();
    appliquerMode();
    rafraichirTout();
    montrerMotPile(`<p>${MB.th('Livre sauté : rien n\'a été rangé. Vous pouvez taper le livre suivant.')}</p>`);
    champ('f-auteur').focus();
  });
  champ('p-terminer').addEventListener('click', () => {
    if (pileEnCours.livres.length) MB.pile.finir(); else MB.pile.abandonner({ retour: true });
  });
  // Les boutons « Sauter » et « Terminer » suivent ce qui est tapé
  champ('form-livre').addEventListener('input', majBoutonsPile);
  champ('form-livre').addEventListener('change', majBoutonsPile);
  // Ce qui est tapé est gardé dans la base (repris même après une coupure)
  champ('form-livre').addEventListener('input', garderBientot);
  champ('form-livre').addEventListener('change', garderBientot);
  champ('f-supprimer').addEventListener('click', () => {
    champ('confirm-texte').textContent = MB.t('Vraiment supprimer « {titre} » ? Vous pourrez encore le remettre avec « Défaire ».',
      { titre: champ('f-titre').value || livreModifie?.titre });
    champ('confirm-suppr').hidden = false;
    champ('confirm-suppr').scrollIntoView({ block: 'nearest' });
    champ('suppr-non').focus({ preventScroll: true });
  });
  champ('suppr-non').addEventListener('click', () => { champ('confirm-suppr').hidden = true; champ('f-supprimer').focus(); });
  champ('suppr-oui').addEventListener('click', supprimer);

  // Les boutons « Vous pensiez à », « Vouliez-vous dire », « Je l'ai acheté » (doublon)
  champ('vue-form').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.auteur) {
      champ('f-auteur').value = b.dataset.auteur;
      effacerErreur('auteur');
      majAuteur(); majDoublon(); majApercu(true);
      if (b.dataset.ranger) champ('form-livre').requestSubmit(); else champ('f-titre').focus();
      return;
    }
    if (b.dataset.action === 'nouvel-auteur') {
      auteurNouveauOk = norm(champ('f-auteur').value);
      champ('form-livre').requestSubmit();
      return;
    }
    if (b.dataset.action === 'pile-changer') {
      // On garde le livre en cours de saisie, et la pile (même encore vide) : on y revient juste après
      pileEnCours.brouillon = formCommence() ? { donnees: lireForm(), auto: { ...auto } } : null;
      clearTimeout(minuterieApercu);
      MB.pile.changer();
      return;
    }
    if (b.dataset.action === 'nouvel-auteur-apercu') {
      auteurNouveauOk = norm(champ('f-auteur').value);
      majApercu(true);
      return;
    }
    if (b.dataset.action === 'doublon-ok') {
      const d = lireForm();
      doublonOk = `${norm(nomResolu(d.auteur))}|${norm(d.titre)}`;
      champ('form-livre').requestSubmit();
      return;
    }
    if (b.dataset.action === 'achete-depuis-form') {
      // Ce qu'elle a déjà tapé (édition, date, prix) va sur la fiche du livre acheté
      const d = lireForm();
      const prix = lirePrix(d.prixTexte);
      const details = { edition: d.edition, dateAchat: d.dateAchat, prix: prix.ok ? prix.centimes : null, type: d.type };
      if (mode === 'pile') { MB.pile.acheter(Number(b.dataset.id), details); return; }
      fixerBrouillon(null);
      enEdition = null;
      livreModifie = null;
      MB.app.acheter(Number(b.dataset.id), details);
    }
  });

  champ('f-auteur').addEventListener('input', () => { effacerErreur('auteur'); majAuteur(); majDoublon(); majApercu(); });
  champ('f-auteur').addEventListener('change', () => { normaliserAuteur(); majAuteur(); majDoublon(); majApercu(); });
  champ('f-titre').addEventListener('input', () => { effacerErreur('titre'); majDoublon(); majApercu(); });
  champ('f-genre').addEventListener('change', () => { auto.genre = false; effacerErreur('genre'); majApercu(true); });
  champ('f-pays').addEventListener('change', () => { auto.pays = false; effacerErreur('pays'); majZone(); majApercu(true); });
  document.querySelectorAll('input[name="type"]').forEach(r => r.addEventListener('change', () => { majType(); majDoublon(); majApercu(true); }));
  champ('f-premiere').addEventListener('input', () => {
    if (!champ('f-periode').value || auto.periode) {
      champ('f-periode').value = siecle(champ('f-premiere').value);
      auto.periode = !!champ('f-periode').value;
    }
  });
  champ('f-periode').addEventListener('input', () => { auto.periode = false; });
  champ('f-prix').addEventListener('input', () => effacerErreur('prix'));

  MB.formulaire = {
    preparer, ouvrir, quitter, montrerErreur, ouvrirPile, suivant, majPile, montrerMotPile,
    rafraichirPile: () => { if (mode === 'pile') appliquerMode(); },
    reprendre,
    oublierBrouillon: () => { clearTimeout(minuterieBrouillon); brouillon = null; },
    mode: () => mode,
  };
})();
