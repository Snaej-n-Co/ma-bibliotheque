'use strict';
// L'écran « Mes statistiques » (étape 13, docs/cadrage/11-statistiques.md) : ses chiffres, recalculés par le
// logiciel à chaque ouverture (src/logique/statistiques.js). Les nombres sont toujours écrits en clair :
// la barre aide seulement à comparer. Un seul choix : toute sa bibliothèque, ou une année.

(function () {
  const { esc, nbFr, dateFr, appeler } = MB;
  const champ = id => document.getElementById(id);
  const ANNEES_VISIBLES = 8; // les 8 dernières années ; « Voir les années d'avant » montre les autres
  let annee = null;          // null : toute sa bibliothèque
  let toutesLesAnnees = false;
  let dernier = null;        // les derniers chiffres reçus

  // 2389373 centimes → « 23 894 € » ; au centime près → « 39,47 € »
  const euros = (c, auCentime = false) => MB.prix(Math.round(c), { mode: auCentime ? 'centimes' : 'arrondi' });
  const virgule = x => x.toLocaleString(window.MBLangue.locale(), { maximumFractionDigits: 1 });
  const pourcent = (n, total) => (total ? `${Math.round((100 * n) / total)} %` : '');

  async function ouvrir(message = null) {
    MB.app.montrerEcran('stats');
    if (!champ('stats-contenu').innerHTML.trim()) champ('stats-contenu').innerHTML = `<p class="intro">${MB.th('Calcul en cours…')}</p>`;
    window.scrollTo({ top: 0 });
    // « Le saviez-vous ? » : une nouvelle bêtise à chaque ouverture (pas après un « Défaire » fait sur la page).
    // Elle est lue d'abord, puis toute la page est dessinée d'un coup : rien ne saute.
    await MB.saviez.charger({ avancer: !message, dessiner: false });
    await rendre();
    montrerMessage(message);
    if (!message) champ('stats-titre').focus({ preventScroll: true });
  }

  function montrerMessage(m) {
    const boite = champ('message-stats');
    boite.innerHTML = m ? `<div class="message" role="status" tabindex="-1">${m.html}
      <div class="boutons"><button type="button" data-stats="fermer">${MB.th('Fermer ce message')}</button></div></div>` : '';
    if (m) boite.querySelector('.message').focus();
  }

  async function rendre() {
    let s = await appeler('statistiques', annee);
    // L'année choisie n'a plus d'achat noté (après un « Défaire ») : on revient à toute sa bibliothèque
    if (!s.erreur && annee != null && !s.annees.includes(annee)) {
      annee = null;
      s = await appeler('statistiques', null);
    }
    if (s.erreur) {
      champ('stats-intro').textContent = '';
      champ('stats-contenu').innerHTML = `<div class="vide"><p><strong>${esc(s.erreur)}</strong></p></div>`;
      return;
    }
    dernier = s;
    champ('stats-periode').innerHTML = `<option value="">${MB.th('Toute ma bibliothèque')}</option>`
      + s.annees.map(a => `<option value="${a}"${a === annee ? ' selected' : ''}>${a}</option>`).join('');
    champ('stats-intro').textContent = annee == null
      ? MB.t('Calculées à l\'instant, sur vos {n} livres (liste d\'envies comprise).', { n: nbFr(s.collection.total + s.aAcheter) })
      : MB.t('Les livres achetés en {annee}, d\'après la date d\'achat que vous avez notée.', { annee });
    // « Le saviez-vous ? » (saviez.js) : en haut, pour toute sa bibliothèque seulement
    champ('stats-contenu').innerHTML = (annee == null ? '<div id="saviez-zone"></div>' : '') + cases(s) + achats(s)
      + `<div class="deux-cartes">${rangs(MB.th('Mes genres'), s.genres, 'genres')}${rangs(MB.th('D\'où viennent mes auteurs'), s.zones, 'zones')}</div>`
      + `<div class="deux-cartes">${auteurs(s)}${curiosites(s)}</div>${manques(s)}`;
    allonger(champ('stats-contenu'));
    MB.saviez.rendre();
  }

  // ---------------------------------------------------------------- les 4 cases du haut
  function cases(s) {
    const c = s.collection;
    const detailCollection = [c.papier ? MB.th('{n} papier', { n: nbFr(c.papier) }) : '', c.numerique ? MB.tnh(c.numerique, '{n} numérique', '{n} numériques') : '']
      .filter(Boolean).join(' · ') || (annee == null ? MB.th('aucun livre pour l\'instant') : MB.th('aucun achat noté'));
    const d = s.depense;
    const depense = d.livres
      ? `<p class="st-chiffre">${euros(d.centimes)}</p><p class="st-detail">${MB.tnh(d.livres, 'pour le livre papier dont le prix est noté', 'pour les {n} livres papier dont le prix est noté')}</p>`
      : `<p class="st-chiffre">—</p><p class="st-detail">${MB.th('aucun prix noté')}</p>`;
    const pn = s.panier;
    // « livres » à partir de 2 : le nombre de livres d'un jour d'achat est une moyenne (« 1,5 livre »)
    const detailPanier = pn && (pn.livres >= 2
      ? MB.th('ce que vous dépensez en moyenne un jour d\'achat, pour {n} livres<br>un livre : {prix} en moyenne', { n: virgule(pn.livres), prix: euros(Math.round(s.prixMoyen), true) })
      : MB.th('ce que vous dépensez en moyenne un jour d\'achat, pour {n} livre<br>un livre : {prix} en moyenne', { n: virgule(pn.livres), prix: euros(Math.round(s.prixMoyen), true) }));
    const panier = pn
      ? `<p class="st-chiffre">${euros(pn.centimes, true)}</p>
         <p class="st-detail">${detailPanier}</p>`
      : `<p class="st-chiffre">—</p><p class="st-detail">${MB.th('aucun achat avec un prix et une date notés')}</p>`;
    return `<div class="st-cases">
      <div class="carte st-case"><h3 class="st-quoi">${annee == null ? MB.th('Ma collection') : MB.th('Achetés en {annee}', { annee })}</h3>
        <p class="st-chiffre">${nbFr(c.total)} <small>${MB.tnh(c.total, 'livre', 'livres')}</small></p><p class="st-detail">${detailCollection}</p></div>
      <div class="carte st-case"><h3 class="st-quoi">${MB.th('Il me reste à acheter')}</h3>
        <p class="st-chiffre">${nbFr(s.aAcheter)} <small>${MB.tnh(s.aAcheter, 'livre', 'livres')}</small></p>
        <p class="st-detail">${annee == null ? MB.th('sur ma liste d\'envies') : MB.th('aujourd\'hui, sur ma liste d\'envies')}</p>
        ${s.aAcheter ? `<button type="button" data-stats="envies">${MB.th('Voir la liste')}</button>` : ''}</div>
      <div class="carte st-case"><h3 class="st-quoi">${annee == null ? MB.th('Ce que j\'ai dépensé') : MB.th('Ce que j\'ai dépensé en {annee}', { annee })}</h3>${depense}</div>
      <div class="carte st-case"><h3 class="st-quoi">${annee == null ? MB.th('Mon panier moyen') : MB.th('Mon panier moyen en {annee}', { annee })}</h3>${panier}</div>
    </div>`;
  }

  // ---------------------------------------------------------------- les barres (le nombre est écrit au bout)
  // La longueur est donnée ici, par le script : les règles de sécurité de l'écran refusent les « style="…" » écrits dans la page
  const allonger = racine => racine.querySelectorAll('.st-barre[data-largeur]').forEach(b => { b.style.width = `${b.dataset.largeur}%`; });

  function barres(lignes, { legende }) {
    const max = Math.max(1, ...lignes.map(l => l.n));
    return `<table class="st-barres"><caption class="sr">${esc(legende)}</caption><tbody>${lignes.map(l => `<tr${l.autres ? ' class="st-autres"' : ''}>
        <th scope="row">${esc(l.nom)}</th>
        <td class="st-piste">${l.n ? `<span class="st-barre" data-largeur="${Math.max(0.6, (100 * l.n) / max).toFixed(1)}"></span>` : ''}</td>
        <td class="st-val">${l.texte}</td></tr>`).join('')}</tbody></table>`;
  }

  function achats(s) {
    const anneeEnCours = new Date().getFullYear();
    // Les euros ; sinon, pourquoi il n'y en a pas : que des numériques, ou des livres papier sans prix noté
    const argent = x => (x.avecPrix ? euros(x.centimes) : x.papier ? `<span class="st-doux">${MB.th('prix non noté')}</span>` : `<span class="st-doux">${MB.th('numériques')}</span>`);
    const enCoursTexte = enCours => (enCours ? ` <span class="st-doux">${MB.th('(en cours)')}</span>` : '');
    const ligne = (nom, x, enCours = false) => ({
      nom, n: x.livres,
      texte: x.livres
        ? `<strong>${MB.tnh(x.livres, '{n} livre', '{n} livres')}</strong> · ${argent(x)}${enCoursTexte(enCours)}`
        : `<span class="st-doux">${MB.th('aucun achat noté')}</span>${enCoursTexte(enCours)}`,
    });
    const enEuros = window.MBLangue.langue() === 'fr' && window.MBLangue.monnaie() === 'EUR';
    const note = `<p class="st-note">${enEuros ? MB.th('La barre montre le nombre de livres achetés (papier et numériques). Les euros sont ceux des livres papier dont le prix est noté.')
      : MB.th('La barre montre le nombre de livres achetés (papier et numériques). Les montants sont ceux des livres papier dont le prix est noté.')}</p>`;
    if (annee != null) {
      return `<section class="carte"><h3 class="titre-carte">${MB.th('Mes achats de {annee}, mois par mois', { annee })}</h3>
        ${barres(s.parMois.map(m => ligne(window.MBDates.nomMois(m.mois), m, annee === anneeEnCours && m.mois === new Date().getMonth() + 1)), { legende: MB.t('Les livres achetés chaque mois de {annee}', { annee }) })}${note}</section>`;
    }
    if (!s.parAnnee.length) {
      return `<section class="carte"><h3 class="titre-carte">${MB.th('Mes achats, année par année')}</h3><p>${MB.th('Aucune date d\'achat n\'est notée pour l\'instant.')}</p></section>`;
    }
    const visibles = toutesLesAnnees ? s.parAnnee : s.parAnnee.slice(0, ANNEES_VISIBLES);
    const plus = s.parAnnee.length > ANNEES_VISIBLES
      ? `<p><button type="button" data-stats="annees" aria-expanded="${toutesLesAnnees}">${toutesLesAnnees
        ? MB.th('Voir seulement les {n} dernières années', { n: ANNEES_VISIBLES }) : MB.th('Voir les années d\'avant (depuis {annee})', { annee: s.parAnnee.at(-1).annee })}</button></p>` : '';
    return `<section class="carte"><h3 class="titre-carte">${MB.th('Mes achats, année par année')}</h3>
      ${barres(visibles.map(x => ligne(String(x.annee), x, x.annee === anneeEnCours)), { legende: MB.t('Les livres achetés chaque année, de la plus récente à la plus ancienne') })}${plus}${note}</section>`;
  }

  // Les 5 premiers genres ou zones, puis « les autres »
  function rangs(titre, r, sorte) {
    if (!r.premiers.length) return `<section class="carte"><h3 class="titre-carte">${titre}</h3><p class="st-doux">${MB.th('Aucun livre.')}</p></section>`;
    const lignes = r.premiers.map(x => ({ nom: x.nom, n: x.n, texte: `<strong>${nbFr(x.n)}</strong>` }));
    if (r.autres) {
      const nom = sorte === 'genres' ? MB.tn(r.autres.nb, 'l\'autre genre', 'les {n} autres genres')
        : MB.tn(r.autres.nb, 'l\'autre zone', 'les {n} autres zones');
      lignes.push({ nom, n: r.autres.n, texte: `<strong>${nbFr(r.autres.n)}</strong>`, autres: true });
    }
    const legende = sorte === 'genres' ? MB.t('Le nombre de livres de chaque genre') : MB.t('Le nombre de livres de chaque zone');
    return `<section class="carte"><h3 class="titre-carte">${titre}</h3>${barres(lignes, { legende })}</section>`;
  }

  // ---------------------------------------------------------------- ses auteurs, et quelques curiosités
  function auteurs(s) {
    const liste = s.auteurs.length
      ? `<ol class="st-auteurs">${s.auteurs.map(a => `<li><span>${esc(a.nom)}</span><span class="st-doux">${MB.tnh(a.n, '{n} livre', '{n} livres')}</span></li>`).join('')}</ol>`
      : `<p class="st-doux">${MB.th('Aucun auteur.')}</p>`;
    const notes = [];
    if (s.nbAuteurs) notes.push(MB.tnh(s.nbAuteurs, '{n} auteur différent en tout.', '{n} auteurs différents en tout.'));
    if (s.sexes.autres) notes.push(MB.tnh(s.sexes.autres, 'Sans compter le livre écrit à plusieurs ou sans auteur nommé.', 'Sans compter les {n} livres écrits à plusieurs ou sans auteur nommé.'));
    return `<section class="carte"><h3 class="titre-carte">${MB.th('Mes auteurs les plus présents')}</h3>${liste}
      ${notes.length ? `<p class="st-note">${notes.join(' ')}</p>` : ''}</section>`;
  }

  function curiosites(s) {
    const total = s.sexes.F + s.sexes.H + s.sexes.autres;
    const femmes = !total ? `<p class="st-doux">${MB.th('Aucun livre.')}</p>`
      : `${s.sexes.F
        ? `<p class="st-femmes">${MB.tnh(s.sexes.F, '{nombre} livre écrit par des femmes, soit <strong>{pourcent}</strong>', '{nombre} livres écrits par des femmes, soit <strong>{pourcent}</strong>',
          { nombre: `<span class="st-grand">${nbFr(s.sexes.F)}</span>`, pourcent: pourcent(s.sexes.F, total) })}</p>`
        : `<p class="st-femmes">${MB.th('Aucun livre écrit par une femme.')}</p>`}
         <p class="st-doux">${MB.th('{n} par des hommes', { n: nbFr(s.sexes.H) })}${s.sexes.autres ? ` · ${MB.th('{n} à plusieurs ou sans auteur nommé', { n: nbFr(s.sexes.autres) })}` : ''}</p>`;
    const c = [];
    // « La moitié… » n'a de sens qu'avec plusieurs prix (avec un seul, c'est aussi « le plus cher »)
    if (s.prixMedian != null && s.depense.livres > 1) {
      c.push(annee == null
        ? MB.th('La moitié de vos livres papier ont coûté <strong>moins de {prix}</strong>.', { prix: euros(s.prixMedian, true) })
        : MB.th('La moitié de vos livres papier achetés en {annee} ont coûté <strong>moins de {prix}</strong>.', { annee, prix: euros(s.prixMedian, true) }));
    }
    if (s.plusCher && s.plusCher.centimes) {
      c.push(MB.th('Le plus cher : « {titre} » ({auteur}), <strong>{prix}</strong>.',
        { titre: esc(s.plusCher.titre), auteur: esc(s.plusCher.auteur), prix: euros(s.plusCher.centimes, s.plusCher.centimes % 100 !== 0) }));
    }
    if (s.gratuits) c.push(MB.tnh(s.gratuits, '<strong>{n} livre noté</strong> à {zero}.', '<strong>{n} livres notés</strong> à {zero}.', { zero: MB.prix(0) }));
    if (s.premierAchat) c.push(MB.th('Votre premier achat noté : le <strong>{date}</strong>.', { date: esc(dateFr(s.premierAchat)) }));
    return `<section class="carte"><h3 class="titre-carte">${MB.th('Auteures et auteurs')}</h3>${femmes}
      ${c.length ? `<h3 class="titre-carte st-ecart">${MB.th('Quelques curiosités')}</h3><ul class="st-curiosites">${c.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</section>`;
  }

  // Ce qui manque à ses chiffres : dit en clair, en bas
  function manques(s) {
    const d = s.depense;
    const phrases = [];
    if (d.sansPrix) {
      phrases.push(annee == null
        ? MB.tnh(d.sansPrix, '{n} livre papier n\'a pas de prix : il compte dans votre collection, mais pas dans les euros.',
          '{n} livres papier n\'ont pas de prix : ils comptent dans votre collection, mais pas dans les euros.')
        : MB.tnh(d.sansPrix, '{n} livre papier acheté en {annee} n\'a pas de prix : il n\'est pas compté dans les euros.',
          '{n} livres papier achetés en {annee} n\'ont pas de prix : ils ne sont pas comptés dans les euros.', { annee }));
    }
    if (d.sansDate) {
      phrases.push(MB.tnh(d.sansDate, '{n} livre papier n\'a pas de date d\'achat : il n\'est dans aucune année.',
        '{n} livres papier n\'ont pas de date d\'achat : ils ne sont dans aucune année.'));
    }
    return phrases.length ? `<p class="st-note st-manques">${phrases.join(' ')}</p>` : '';
  }

  // ---------------------------------------------------------------- les choix
  champ('stats-periode').addEventListener('change', e => {
    annee = e.target.value ? Number(e.target.value) : null;
    toutesLesAnnees = false;
    montrerMessage(null);
    rendre();
  });
  champ('vue-stats').addEventListener('click', e => {
    const b = e.target.closest('button[data-stats]');
    if (!b) return;
    if (b.dataset.stats === 'envies') MB.app.voirListe('envie');
    else if (b.dataset.stats === 'fermer') { montrerMessage(null); champ('stats-titre').focus(); }
    else if (b.dataset.stats === 'annees') {
      toutesLesAnnees = !toutesLesAnnees;
      champ('stats-contenu').querySelector('[data-stats="annees"]').closest('section').outerHTML = achats(dernier);
      allonger(champ('stats-contenu'));
      champ('stats-contenu').querySelector('[data-stats="annees"]').focus();
    }
  });

  MB.stats = { ouvrir };
})();
