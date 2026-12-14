'use strict';
// « Chercher » trouve aussi un mot dans les résumés (version 1.2) : sous le nombre de livres trouvés, un bloc
// « Aussi dans le résumé de N autres livres » (ouvert quand aucun titre ne correspond), avec un bout du résumé autour
// du mot, surligné. Un clic sur le titre ouvre la fiche du livre. Les livres déjà trouvés par leur titre ou leur
// auteur n'y sont pas répétés ; le choix « Afficher » (papier, numériques, liste d'envies) est respecté.

(function () {
  const { esc, appeler, norm, normCar, court } = MB;

  // Surligner les mots cherchés, seulement au début d'un mot (comme la recherche dans les résumés)
  const lettre = c => /[\p{L}\p{N}]/u.test(c);
  function surligner(texte, mots) {
    const t = String(texte ?? '');
    let normalise = '';
    const origine = [];
    let pos = 0;
    for (const c of t) {
      for (const x of normCar(c)) { normalise += x; origine.push(pos); }
      pos += c.length;
    }
    const marque = new Array(t.length).fill(false);
    for (const m of mots) {
      for (let i = normalise.indexOf(m); i >= 0; i = normalise.indexOf(m, i + 1)) {
        if (i > 0 && lettre(normalise[i - 1])) continue;
        const fin = i + m.length - 1 < origine.length ? origine[i + m.length - 1] : t.length - 1;
        for (let k = origine[i]; k <= fin; k++) marque[k] = true;
      }
    }
    let html = '';
    let dedans = false;
    for (let k = 0; k < t.length; k++) {
      if (marque[k] && !dedans) { html += '<mark>'; dedans = true; }
      if (!marque[k] && dedans) { html += '</mark>'; dedans = false; }
      html += esc(t[k]);
    }
    return html + (dedans ? '</mark>' : '');
  }
  const MONTRES = 30;
  let numero = 0; // une recherche plus récente remplace une réponse en retard

  const cacher = z => { z.hidden = true; z.innerHTML = ''; };

  // q : ce qui est tapé ; visibles : les ids des livres déjà dans la liste ; types : le filtre « Afficher »
  async function mettreAJour(q, visibles, types) {
    const z = document.getElementById('dans-resumes');
    const n = ++numero;
    const mots = norm(q).split(' ').filter(m => m.length >= 2);
    if (!q || mots.join('').length < 3) { cacher(z); return; }
    const r = await appeler('chercherResumes', q);
    if (n !== numero) return;
    const liste = (r && Array.isArray(r.livres) ? r.livres : []).filter(l => types.includes(l.type) && !visibles.has(l.id));
    if (!liste.length) { cacher(z); return; }
    const montres = liste.slice(0, MONTRES);
    const TYPES = { numerique: MB.t('numérique'), envie: MB.t('liste d\'envies') };
    // Plusieurs mots : les résumés où ils se suivent (« mer morte ») sont comptés à part, et viennent en tête
    const exacts = r.plusieursMots ? liste.filter(l => l.exact).length : 0;
    const qq = esc(court(q, 40));
    let resume;
    if (exacts) {
      resume = visibles.size
        ? MB.tnh(exacts, 'Aussi « {q} » dans le résumé de {n} autre livre', 'Aussi « {q} » dans le résumé de {n} autres livres', { q: qq })
        : MB.tnh(exacts, 'Mais « {q} » est dans le résumé de {n} livre', 'Mais « {q} » est dans le résumé de {n} livres', { q: qq });
    } else if (r.plusieursMots) {
      resume = MB.tnh(liste.length, 'Ces mots, séparés, sont dans le résumé de {n} livre', 'Ces mots, séparés, sont dans le résumé de {n} livres');
    } else {
      resume = visibles.size
        ? MB.tnh(liste.length, 'Aussi dans le résumé de {n} autre livre', 'Aussi dans le résumé de {n} autres livres')
        : MB.tnh(liste.length, 'Mais « {q} » est dans le résumé de {n} livre', 'Mais « {q} » est dans le résumé de {n} livres', { q: qq });
    }
    const separes = exacts && liste.length > exacts
      ? MB.tnh(liste.length - exacts, 'Ses mots, séparés, sont aussi dans le résumé de {n} livre :', 'Ses mots, séparés, sont aussi dans le résumé de {n} livres :') : '';
    z.innerHTML = `<details class="dans-resumes"${visibles.size ? '' : ' open'}>
      <summary>${resume}</summary>
      <ul>${montres.map((l, i) => `${separes && i === exacts ? `<li class="separes">${separes}</li>` : ''}<li>
        <button type="button" class="titre-livre lien" data-action="fiche" data-id="${l.id}">${esc(l.titre)}</button>
        <span class="auteur">${esc(l.auteur)}</span>${TYPES[l.type] ? ` <span class="badge">${esc(TYPES[l.type])}</span>` : ''}
        <span class="extrait">${surligner(l.extrait, mots)}</span></li>`).join('')}</ul>
      ${liste.length > MONTRES ? `<p class="aide">${MB.th('… et {n} autres : tapez un mot de plus.', { n: esc(MB.nbFr(liste.length - MONTRES)) })}</p>` : ''}
    </details>`;
    z.hidden = false;
    // Aucun titre ne correspond : le cadre « Aucun livre ne correspond… » contredirait le bloc ; il est raccourci
    // (sauf « Pas dans cette liste », qui a son propre bouton)
    const vide = !visibles.size && document.querySelector('#liste > .vide');
    if (vide && !vide.querySelector('[data-action="tout-voir"]')) {
      vide.innerHTML = `<p>${MB.th('Aucun titre ni auteur ne contient « {q} » : il est dans les résumés, juste au-dessus.', { q: qq })}</p>`;
    }
  }

  MB.rechercheResumes = { mettreAJour };
})();
