'use strict';
// « Le saviez-vous ? » (étape 13 bis, docs/cadrage/11-statistiques.md) : en haut de « Mes statistiques », une petite
// bêtise calculée sur ses livres (src/logique/betises.js). Une nouvelle à chaque ouverture de la page, sans en répéter
// une avant d'avoir vu toutes les autres ; « ← La précédente » et « La suivante → » les font défiler.
// Rien ne bouge tout seul pendant qu'elle lit : seule la corde d'un duel glisse, une fois, vers le gagnant
// (et pas du tout si Windows est réglé pour montrer moins d'animations).

(function () {
  const { esc, nbFr, appeler } = MB;
  let liste = [];   // les bêtises, recalculées à chaque ouverture de la page
  let ordre = [];   // leur ordre de passage, mélangé une fois par lancement du logiciel
  let pos = -1;     // celle qu'on montre

  // Le texte vient du logiciel : il est d'abord échappé, puis **…** devient du gras
  const gras = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  function melanger(t) {
    for (let i = t.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
  }

  // Relire les bêtises ; avancer : passer à la suivante (à chaque nouvelle ouverture de la page) ;
  // dessiner : false quand la page est dessinée juste après (statistiques.js), pour qu'elle ne saute pas
  async function charger({ avancer = false, dessiner = true } = {}) {
    const r = await appeler('betises');
    liste = Array.isArray(r) ? r : [];
    const actuelle = ordre[pos];
    const ids = new Set(liste.map(b => b.id));
    ordre = ordre.filter(id => ids.has(id));
    ordre.push(...melanger(liste.map(b => b.id).filter(id => !ordre.includes(id))));
    if (!ordre.length) pos = -1;
    else if (pos < 0) pos = 0;
    else {
      pos = Math.max(0, ordre.indexOf(actuelle));
      if (avancer) pos = (pos + 1) % ordre.length;
    }
    if (dessiner) rendre();
  }

  function phrase(b) {
    return `<h3 id="saviez-titre" class="saviez-titre">${MB.th('Le saviez-vous ?')}</h3>
      <p class="saviez-phrase"><span class="saviez-icone" aria-hidden="true">${esc(b.icone)}</span><span>${gras(b.texte)}</span></p>`;
  }

  function duel(b) {
    const total = b.a.n + b.b.n;
    const part = total ? (100 * b.a.n) / total : 50;
    const joueur = (j, cote) => `<div class="joueur ${cote}${b.gagnant === cote ? ' gagnant' : ''}">
        <span class="joueur-icone" aria-hidden="true">${esc(j.icone)}</span>
        <span class="joueur-nom">${esc(j.nom)}${b.gagnant === cote ? ` <span aria-hidden="true">🏆</span><span class="sr"> ${MB.th('(gagnant)')}</span>` : ''}</span>
        <span class="joueur-score">${nbFr(j.n)}</span></div>`;
    return `<p class="duel-match">${esc(b.titre)}</p>
      <h3 id="saviez-titre" class="duel-nom">${esc(b.nom)}</h3>
      ${b.photo && b.gagnant ? `<p class="duel-photo">${MB.th('📸 Photo-finish !')}</p>` : ''}
      <div class="joueurs">${joueur(b.a, 'a')}<span class="duel-contre">${MB.th('contre')}</span>${joueur(b.b, 'b')}</div>
      <div class="corde" aria-hidden="true"><span class="corde-a" data-part="${part.toFixed(1)}"></span><span class="corde-b"></span></div>
      <p class="duel-verdict">${esc(b.verdict)}</p>`;
  }

  // La carte, en haut de « Mes statistiques » (dans #saviez-zone, que statistiques.js prépare)
  function rendre() {
    const zone = document.getElementById('saviez-zone');
    if (!zone) return;
    const b = liste.find(x => x.id === ordre[pos]);
    if (!b) { zone.innerHTML = ''; return; }
    let carte = zone.querySelector('.saviez');
    if (!carte) {
      zone.innerHTML = `<section class="carte saviez" aria-labelledby="saviez-titre">
        <div class="saviez-contenu" aria-live="polite"></div>
        <div class="saviez-pied">
          <span class="saviez-compte"></span>
          <details class="saviez-comment"><summary>${MB.th('Comment c\'est calculé ?')}</summary><p></p></details>
          <span class="saviez-boutons">
            <button type="button" data-saviez="avant">${MB.th('← La précédente')}</button>
            <button type="button" data-saviez="apres">${MB.th('La suivante →')}</button>
          </span>
        </div></section>`;
      carte = zone.querySelector('.saviez');
    }
    carte.classList.toggle('duel', b.sorte === 'duel');
    carte.querySelector('.saviez-contenu').innerHTML = b.sorte === 'duel' ? duel(b) : phrase(b);
    carte.querySelector('.saviez-compte').textContent = MB.t('Bêtise {n} sur {total}', { n: pos + 1, total: ordre.length });
    const comment = carte.querySelector('.saviez-comment');
    comment.open = false;
    comment.querySelector('p').textContent = b.comment;
    // La longueur de la corde est donnée ici : les règles de sécurité de l'écran refusent les « style="…" » écrits dans la page
    const corde = carte.querySelector('.corde-a');
    if (corde) corde.style.setProperty('--a', `${corde.dataset.part}%`);
  }

  document.getElementById('vue-stats').addEventListener('click', e => {
    const b = e.target.closest('button[data-saviez]');
    if (!b || !ordre.length) return;
    pos = (pos + (b.dataset.saviez === 'apres' ? 1 : ordre.length - 1)) % ordre.length;
    rendre();
  });

  MB.saviez = { charger, rendre };
})();
