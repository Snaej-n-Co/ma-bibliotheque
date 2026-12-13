'use strict';
// L'écran « Récapitulatifs » : le nombre de livres par pays et par genre, pour chacune de ses 3 listes,
// comme ses feuilles « récap ». Tout est compté ici, à partir de la liste déjà lue : il est toujours juste.

(function () {
  const { esc, nbFr } = MB;
  const champ = id => document.getElementById(id);
  const FILTRES = { papier: ['papier'], papiernum: ['papier', 'numerique'], tout: ['papier', 'numerique', 'envie'], envie: ['envie'] };
  let filtre = null;

  function ouvrir(message = null) {
    if (!filtre) filtre = MB.app.filtre();
    document.querySelectorAll('input[name="recap-filtre"]').forEach(r => { r.checked = r.value === filtre; });
    MB.app.montrerEcran('recap');
    rendre();
    montrerMessage(message);
    window.scrollTo({ top: 0 });
    if (!message) champ('recap-titre').focus({ preventScroll: true });
  }

  function montrerMessage(m) {
    const boite = champ('message-recap');
    boite.innerHTML = m ? `<div class="message" role="status" tabindex="-1">${m.html}
      <div class="boutons"><button type="button" data-action="recap-fermer">${MB.th('Fermer ce message')}</button></div></div>` : '';
    if (m) boite.querySelector('.message').focus();
  }

  function rendre() {
    const D = MB.app.donnees();
    const types = FILTRES[filtre];
    const livres = D.livres.filter(l => types.includes(l.type));
    const compte = new Map(); // genre|pays → n
    const parType = { papier: 0, numerique: 0, envie: 0 };
    for (const l of livres) {
      const k = `${l.genreId}|${l.paysId}`;
      compte.set(k, (compte.get(k) || 0) + 1);
      parType[l.type]++;
    }
    const n = (g, p) => compte.get(`${g}|${p}`) || 0;
    const genres = D.genres.filter(g => livres.some(l => l.genreId === g.id));
    const chiffres = [MB.th('<strong>{n}</strong> livres en tout', { n: nbFr(livres.length) })];
    if (types.includes('papier')) chiffres.push(MB.th('{n} papier', { n: nbFr(parType.papier) }));
    if (types.includes('numerique')) chiffres.push(MB.tnh(parType.numerique, '{n} numérique', '{n} numériques'));
    if (types.includes('envie')) chiffres.push(MB.th('{n} à acheter', { n: nbFr(parType.envie) }));
    champ('recap-chiffres').innerHTML = chiffres.join(' · ');
    if (!livres.length) { champ('recap-tableau').innerHTML = `<div class="vide"><p>${MB.th('Aucun livre dans cette liste.')}</p></div>`; return; }

    const cellules = (nombres, classe = '') => nombres.map(x => `<td class="${classe}${x ? '' : ' zero'}">${x ? nbFr(x) : '·'}</td>`).join('')
      + `<td class="total">${nbFr(nombres.reduce((s, x) => s + x, 0))}</td>`;
    let corps = '';
    const options = [];
    for (const z of D.zones) {
      const pays = D.pays.filter(p => p.zoneId === z.id && genres.some(g => n(g.id, p.id)));
      if (!pays.length) continue;
      const seul = pays.length === 1 && pays[0].nom === z.nom; // France : la zone et le pays ne font qu'un
      if (!seul) {
        corps += `<tr class="zone"><th scope="row">${esc(z.nom)}</th>${cellules(genres.map(g => pays.reduce((s, p) => s + n(g.id, p.id), 0)))}</tr>`;
      }
      for (const p of pays) {
        corps += `<tr class="${seul ? 'zone' : 'p'}" data-pays="${p.id}"><th scope="row">${esc(p.nom)}</th>${cellules(genres.map(g => n(g.id, p.id)))}</tr>`;
        options.push(`<option value="${p.id}">${esc(p.nom)}</option>`);
      }
    }
    const totaux = genres.map(g => livres.filter(l => l.genreId === g.id).length);
    champ('recap-aller').innerHTML = `<option value="">${MB.th('— Choisir un pays —')}</option>${options.join('')}`;
    champ('recap-tableau').innerHTML = `<table class="recap"><caption class="sr">${MB.th('Nombre de livres par pays (en lignes) et par genre (en colonnes)')}</caption>
      <thead><tr><th scope="col" class="coin">${MB.th('Pays')}</th>${genres.map(g => `<th scope="col">${esc(g.nom)}</th>`).join('')}<th scope="col" class="total">${MB.th('Total')}</th></tr></thead>
      <tbody>${corps}</tbody>
      <tfoot><tr><th scope="row">${MB.th('Total')}</th>${cellules(totaux)}</tr></tfoot></table>`;
  }

  document.querySelectorAll('input[name="recap-filtre"]').forEach(r => r.addEventListener('change', () => {
    filtre = r.value;
    montrerMessage(null);
    rendre();
  }));
  // « Aller au pays » : la ligne de ce pays vient en haut du tableau, et elle est surlignée
  champ('recap-aller').addEventListener('change', e => {
    const tr = champ('recap-tableau').querySelector(`tr[data-pays="${e.target.value}"]`);
    champ('recap-tableau').querySelectorAll('tr.choisi').forEach(x => x.classList.remove('choisi'));
    if (!tr) return;
    tr.classList.add('choisi');
    const cadre = champ('recap-tableau');
    const entete = cadre.querySelector('thead').getBoundingClientRect().height;
    cadre.scrollTop += tr.getBoundingClientRect().top - cadre.getBoundingClientRect().top - entete;
    cadre.scrollIntoView({ block: 'nearest' });
  });
  champ('message-recap').addEventListener('click', e => {
    if (e.target.closest('[data-action="recap-fermer"]')) { montrerMessage(null); champ('recap-titre').focus(); }
  });

  MB.recap = { ouvrir };
})();
