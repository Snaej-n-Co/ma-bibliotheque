'use strict';
// La fiche d'un livre (étape 7) : un clic (ou Entrée) sur son titre, dans la liste ou dans la fiche d'un auteur.
//   - tout ce qu'on sait du livre, et sa place sur l'étagère avec ses voisins ;
//   - le résumé (sa 4e de couverture) et « Mes notes », qu'elle tape ou colle : gardés tout seuls, au fur et à mesure
//     (un instant après la dernière touche, et en quittant la case). « ↶ Défaire » les remet comme avant ;
//   - « ← Revenir à ma liste » ramène au même endroit de la liste, sur la ligne du livre (Échap aussi) ;
//   - pour un livre papier : son protège-livre (format, date d'impression) et « Ajouter à ma feuille de protège-livres » ;
//   - les infos de l'édition trouvées sur Internet, avec leur source, et « Chercher les infos sur Internet » (étape 9).

(function () {
  const { esc, dateFr, prixEnTexte, etiquettePlace, appeler, sourceInternet } = MB;
  const champ = id => document.getElementById(id);
  const ATTENTE = 800; // un instant après la dernière touche
  const CHAMPS = ['resume', 'notes'];
  const TYPES = () => ({ papier: MB.t('papier'), numerique: MB.t('numérique'), envie: MB.t('à acheter') }); // (traduits au moment de les montrer)
  let livre = null;      // la fiche ouverte, telle que lue
  let retour = 'liste';  // l'écran d'où elle vient : « liste », « fiches » (la fiche d'un auteur) ou « protege »
  const minuteries = {};
  const enCours = {};
  // Pour chaque case : pas encore de retouche depuis qu'elle a ouvert la fiche (elle ne s'ajoutera pas aux précédentes)
  const nouvelleVisite = { resume: true, notes: true };

  // ---------------------------------------------------------------- ouvrir, relire
  async function ouvrir(id, message = null) {
    const ecran = MB.app.ecran();
    // En revenant d'Internet, on garde l'écran d'où elle était venue
    if (ecran !== 'fiche-livre' && ecran !== 'internet') retour = ['fiches', 'protege'].includes(ecran) ? ecran : 'liste';
    await garderTout();
    const l = await appeler('lireLivre', id);
    if (l.erreur) { MB.app.montrerErreur(l.erreur); return; }
    livre = l;
    for (const nom of CHAMPS) nouvelleVisite[nom] = true;
    rendre(message);
    await rendreProtege();
    await rendreInternet();
    MB.app.montrerEcran('fiche-livre');
    window.scrollTo({ top: 0 });
    champ(message ? 'message-fiche-livre' : 'fiche-livre-titre').focus({ preventScroll: true });
  }

  // Relire la fiche ouverte (après « Défaire »), avec un message
  async function rafraichir(message = null) {
    if (!livre) return;
    const l = await appeler('lireLivre', livre.id);
    if (l.erreur) { await revenir(); return; }
    livre = l;
    rendre(message);
    await rendreProtege();
    await rendreInternet();
    const m = champ('message-fiche-livre').firstElementChild;
    if (m) { m.scrollIntoView({ block: 'nearest' }); m.focus({ preventScroll: true }); }
  }

  function rendre(message) {
    const l = livre;
    const { nomGenre, nomPays } = MB.app.noms();
    champ('fiche-revenir').textContent = { fiches: MB.t('← Revenir à la fiche de l\'auteur'), protege: MB.t('← Revenir à mes protège-livres') }[retour] || MB.t('← Revenir à ma liste');
    champ('fiche-livre-titre').textContent = l.titre;
    const bouton = `<button type="button" class="lien" data-action="fiche-auteur" title="${esc(MB.t('Voir la fiche de l\'auteur'))}">${esc(l.auteur)}</button>`;
    champ('fiche-livre-auteur').innerHTML = `${MB.th('de {auteur}', { auteur: bouton })}
      <span class="badge ${esc(l.type)}">${esc(TYPES()[l.type] || '')}</span>`;
    // Sa place sur l'étagère, avec ses voisins (d'après la liste lue)
    const entree = MB.app.livre(l.id);
    champ('fiche-place').innerHTML = entree ? etiquettePlace(MB.app.placeDe(entree), entree.titre) : '';
    const genre = nomGenre.get(l.genreId) || '';
    const infos = [
      [MB.t('Genre'), l.genreDetail && l.genreDetail !== genre ? MB.t('{genre} (dans votre tableur : {detail})', { genre, detail: l.genreDetail }) : genre],
      [MB.t('Rangé dans le pays'), nomPays.get(l.paysId) || ''],
      [MB.t('Origine de l\'auteur'), l.origine],
      [MB.t('Édition'), l.edition],
      [MB.t('Acheté le'), l.type === 'envie' ? MB.t('pas encore : il est sur votre liste d\'envies') : (dateFr(l.dateAchat) || MB.t('date inconnue'))],
      [MB.t('Prix'), l.prix != null ? MB.prix(l.prix) : ''],
      [MB.t('1re édition'), l.premiereEdition],
      [MB.t('Période'), l.periode],
    ];
    champ('fiche-infos').innerHTML = infos
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v ? esc(v) : '<span class="doux">—</span>'}</dd>`).join('');
    champ('fiche-achete').hidden = l.type !== 'envie';
    for (const nom of CHAMPS) {
      champ(`fiche-${nom}`).value = l[nom] || '';
      champ(`etat-${nom}`).textContent = '';
      champ(`etat-${nom}`).className = 'etat';
    }
    montrerMessage(message);
  }

  function montrerMessage(m) {
    const boite = champ('message-fiche-livre');
    boite.innerHTML = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}
      <div class="boutons"><button type="button" data-action="fiche-livre-fermer-message">${MB.th('Fermer ce message')}</button></div></div>` : '';
  }

  // ---------------------------------------------------------------- garder ce qu'elle écrit
  function planifier(nom) {
    clearTimeout(minuteries[nom]);
    champ(`etat-${nom}`).textContent = '';
    minuteries[nom] = setTimeout(() => garder(nom), ATTENTE);
  }

  // Une sauvegarde à la fois par case : la suivante attend la précédente, jusqu'au bout (bouton « Défaire » compris)
  function garder(nom) {
    clearTimeout(minuteries[nom]);
    minuteries[nom] = null;
    const tache = (enCours[nom] || Promise.resolve()).then(() => garderMaintenant(nom));
    enCours[nom] = tache;
    tache.finally(() => { if (enCours[nom] === tache) enCours[nom] = null; });
    return tache;
  }

  async function garderMaintenant(nom) {
    if (!livre) return;
    const valeur = champ(`fiche-${nom}`).value;
    if (valeur === (livre[nom] || '')) return;
    const id = livre.id;
    const r = await appeler('changerFiche', id, { [nom]: valeur }, { nouvelleVisite: nouvelleVisite[nom] });
    if (!r.erreur) nouvelleVisite[nom] = false;
    const etatCase = champ(`etat-${nom}`);
    if (r.erreur) {
      etatCase.textContent = `⚠ ${r.erreur}`;
      etatCase.className = 'etat alerte-texte';
      return;
    }
    if (livre && livre.id === id) {
      livre[nom] = r[nom];
      // Écrit par elle : le résumé n'a plus de source d'Internet
      if (nom === 'resume') { livre.resumeSource = ''; livre.resume4e = false; majSourceResume(); champ('fiche-internet-effacer').hidden = !livre.infosSource; }
    }
    etatCase.textContent = MB.t('✓ Gardé');
    etatCase.className = 'etat ok';
    MB.app.majDefaire(r.defaire);
  }

  // Tout ce qui attend d'être gardé, tout de suite (avant de quitter la fiche, avant « Défaire »)
  async function garderTout() {
    if (!livre) return;
    for (const nom of CHAMPS) {
      if (minuteries[nom] || champ(`fiche-${nom}`).value !== (livre[nom] || '')) await garder(nom);
      else if (enCours[nom]) await enCours[nom];
    }
  }

  // Son protège-livre (livres papier seulement)
  async function rendreProtege() {
    const boite = champ('fiche-protege');
    boite.hidden = true;
    if (!livre || livre.type !== 'papier') return;
    const p = await appeler('protegeLivre', livre.id);
    if (p.erreur) return;
    const sans = p.hauteurSansFormat;
    const format = p.format
      ? (p.parHauteur ? MB.th('format « {format} » (d\'après sa hauteur, {hauteur} cm)', { format: esc(p.format), hauteur: esc(String(p.parHauteur)) })
        : p.deviné ? MB.th('format « {format} » (deviné d\'après « {mot} » dans l\'édition)', { format: esc(p.format), mot: esc(p.motDevine) })
          : MB.th('format « {format} »', { format: esc(p.format) }))
      : sans
        ? (sans.proche
          ? MB.th('format pas encore choisi : aucun de vos formats ne fait {hauteur} cm de haut (le plus proche : « {proche} »)', { hauteur: esc(String(sans.hauteurCm)), proche: esc(sans.proche) })
          : MB.th('format pas encore choisi : aucun de vos formats ne fait {hauteur} cm de haut', { hauteur: esc(String(sans.hauteurCm)) }))
        : MB.th('format pas encore choisi');
    champ('fiche-protege-etat').innerHTML = MB.th('<strong>Protège-livre :</strong> {format}.', { format })
      + (p.imprimeLe ? ` ${MB.th('Imprimé le {date}.', { date: esc(dateFr(p.imprimeLe)) })}` : '')
      + (p.surLaFeuille ? ` ${MB.th('Il est sur votre feuille de protège-livres.')}` : '');
    champ('fiche-protege-ajouter').textContent = p.surLaFeuille ? MB.t('Voir ma feuille de protège-livres') : MB.t('Ajouter à ma feuille de protège-livres');
    boite.hidden = false;
  }

  // Les infos d'Internet (étape 9) : l'édition trouvée et sa source ; la source du résumé ; le bouton
  async function rendreInternet() {
    if (!livre) return;
    const l = livre;
    const lignes = [
      [MB.t('Éditeur'), [l.editeur, l.anneeEdition].filter(Boolean).join(', ')],
      [MB.t('Collection'), l.collection],
      [MB.t('Pages, hauteur'), [l.pages && MB.t('{n} pages', { n: l.pages }), l.hauteurCm && `${l.hauteurCm} cm`].filter(Boolean).join(' · ')],
      [MB.t('ISBN'), l.isbn],
    ].filter(([, v]) => v);
    champ('fiche-internet-infos').innerHTML = l.infosSource ? `<h3>${MB.th('Les infos de votre édition')}</h3>
      <dl class="fiche-infos">${lignes.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${sourceInternet(l.infosSource)}` : '';
    majSourceResume();
    // Un résumé venu de ses fichiers de 4e de couverture n'est pas une info d'Internet : il ne compte pas ici
    champ('fiche-internet-effacer').hidden = !(l.infosSource || (l.resumeSource && !l.resume4e));
    const e = await MB.internet.etat();
    champ('fiche-internet-chercher').disabled = !e.possible;
    champ('fiche-internet-chercher').textContent = l.infosSource ? MB.t('Chercher de nouveau sur Internet') : MB.t('Chercher les infos sur Internet');
    champ('fiche-internet-etat').textContent = e.possible ? MB.t('La Bibliothèque nationale de France propose ses éditions : vous choisissez la vôtre. Rien n\'est ajouté sans votre accord.') : e.texte;
  }
  function majSourceResume() {
    const s = champ('fiche-resume-source');
    s.hidden = !(livre && livre.resumeSource);
    s.innerHTML = livre && livre.resumeSource ? sourceInternet(livre.resumeSource, MB.t('Source du résumé'))
      + (livre.resume4e ? `<p class="aide">${MB.th('Si vous le changez ici, il devient le vôtre : « Reprendre mes 4e de couverture » n\'y touchera plus.')}</p>` : '') : '';
  }

  // ---------------------------------------------------------------- revenir
  async function revenir() {
    await garderTout();
    const id = livre && livre.id;
    if (retour === 'protege') { MB.protege.ouvrir(null, { livreId: id }); return; }
    if (retour === 'fiches') {
      MB.app.montrerEcran('fiches');
      // Le focus revient sur le titre du livre, dans la liste de ses livres
      const b = id && document.querySelector(`#fiche-livres button.titre-livre[data-id="${id}"]`);
      if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); } else window.scrollTo({ top: 0 });
      return;
    }
    // La liste au même endroit ; la ligne du livre surlignée un instant, et le focus sur son titre
    MB.app.revenirALaListe(id);
  }

  // ---------------------------------------------------------------- les événements
  for (const nom of CHAMPS) {
    champ(`fiche-${nom}`).addEventListener('input', () => planifier(nom));
    champ(`fiche-${nom}`).addEventListener('blur', () => garder(nom));
  }
  champ('fiche-revenir').addEventListener('click', revenir);
  champ('fiche-modifier').addEventListener('click', async () => { await garderTout(); MB.formulaire.ouvrir(livre.id); });
  champ('fiche-achete').addEventListener('click', async () => { await garderTout(); MB.app.acheter(livre.id); });
  champ('fiche-protege-ajouter').addEventListener('click', async () => { await garderTout(); MB.protege.ajouterEtOuvrir([livre.id]); });
  champ('fiche-internet-chercher').addEventListener('click', async () => { await garderTout(); MB.internet.ouvrir(livre); });
  champ('fiche-internet-effacer').addEventListener('click', async () => {
    await garderTout();
    const r = await appeler('internetEffacer', livre.id);
    if (r.erreur) { await rafraichir({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    MB.app.majDefaire(r.defaire);
    await rafraichir({ html: `<p>${MB.th('<strong>Les infos d\'Internet de ce livre sont effacées.</strong> « ↶ Défaire » les remet.')}</p>` });
  });
  // Internet revient ou s'en va : le bouton suit
  window.addEventListener('online', () => { if (livre && MB.app.ecran() === 'fiche-livre') rendreInternet(); });
  window.addEventListener('offline', () => { if (livre && MB.app.ecran() === 'fiche-livre') rendreInternet(); });
  champ('vue-fiche-livre').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    if (b.dataset.action === 'fiche-auteur') { garderTout().then(() => MB.fiches.voir(livre.auteurId)); }
    if (b.dataset.action === 'fiche-livre-fermer-message') { montrerMessage(null); champ('fiche-livre-titre').focus(); }
  });
  champ('vue-fiche-livre').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); revenir(); }
  });
  // Si la fenêtre se ferme pendant qu'elle écrit : ce qui attend est gardé
  window.addEventListener('beforeunload', () => { for (const nom of CHAMPS) if (minuteries[nom]) garder(nom); });

  MB.ficheLivre = { ouvrir, rafraichir, garderTout, livreId: () => (livre ? livre.id : null) };
})();
