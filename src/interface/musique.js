'use strict';
// L'écran « Ma musique » (étape 14, docs/cadrage/12-films-musique.md) : ses albums, rangés comme dans sa feuille
// « musique » (ses genres dans son ordre → l'artiste → ses albums), avec leurs morceaux. Pas de place n°.
// « Chercher », en haut, cherche ici un artiste, un album ou un morceau (app.js le lui passe).

(function () {
  const { esc, nbFr, norm, surligner, appeler } = MB;
  const champ = id => document.getElementById(id);
  let donnees = null;          // { genres, albums }
  let q = '';                  // ce qu'elle cherche ici (« Chercher » garde le texte de chaque écran)
  const ouverts = new Set();   // les albums dont on voit les morceaux
  const fermes = new Set();    // pendant une recherche : ceux qu'elle a refermés (sinon un morceau trouvé les ouvre)

  // Le support, en mots (« VINYLE34 » et « VINYLE35 » : sûrement des 33 tours recopiés par le tableur)
  function support(s) {
    const t = String(s || '').trim();
    const u = t.toUpperCase().replace(/\s+/g, '');
    if (/^VINYLE3[345]$/.test(u)) return MB.t('Vinyle 33 tours');
    if (u === 'VINYLE45') return MB.t('Vinyle 45 tours');
    const cd = u.match(/^CD(\d+)$/);
    if (cd) return MB.t('CD n° {n} (coffret)', { n: cd[1] });
    if (u === 'K7') return MB.t('K7 (cassette)');
    return t || '—';
  }
  const nomGenre = g => (g && g.nom) || MB.t('Sans genre');


  // Un message après une action : sous la ligne de l'album ou du film (message.id), sinon en haut de la liste
  let message = null; // { html, id, defaire }
  const boutonsMessage = (m, ecran) => `<div class="boutons">${m.defaire ? `<button type="button" data-action="defaire">${MB.th('↶ Défaire')}</button>` : ''}
    <button type="button" data-musique="fermer">${MB.th('Fermer ce message')}</button></div>`;
  function montrerMessage() {
    const haut = champ('message-musique');
    haut.innerHTML = message && !document.getElementById(`album-${message.id}`)
      ? `<div class="message" role="status" tabindex="-1">${message.html}${boutonsMessage(message)}</div>` : '';
    const m = document.querySelector('#vue-musique .message');
    if (m) { m.scrollIntoView({ block: 'center' }); m.focus({ preventScroll: true }); }
  }

  async function ouvrir(m = null) {
    message = m && m.html ? m : null;
    MB.app.montrerEcran('musique');
    champ('q').value = q;
    window.scrollTo({ top: 0 });
    const r = await appeler('musique');
    donnees = r && !r.erreur ? r : { genres: [], albums: [] };
    perime = false;
    // L'album du message est caché par une recherche : on l'efface, pour le montrer à sa place
    if (message && message.id && q.trim() && !donnees.albums.some(a => a.id === message.id && trouveAlbum(a))) { q = ''; champ('q').value = ''; }
    rendre();
    // Sans message : le haut de la liste est vidé (sinon un vieux « C'est fait : … », avec son « ↶ Défaire », restait affiché)
    if (message) montrerMessage(); else { champ('message-musique').innerHTML = ''; champ('musique-titre').focus({ preventScroll: true }); }
  }

  // Appelé par app.js quand elle tape dans « Chercher » sur cet écran
  // « ← Revenir » à la liste : un message d'avant (« C'est fait : … ») n'a plus lieu d'être
  function oublierMessage() {
    if (!message) return;
    message = null;
    champ('message-musique').innerHTML = '';
    document.querySelectorAll('#musique-liste tr.message-ligne').forEach(tr => tr.remove());
  }

  // Après un changement ailleurs (une fiche, « Défaire ») : relue la prochaine fois qu'elle s'affiche
  let perime = false;
  const perimer = () => { perime = true; };
  async function rafraichir() {
    if (!perime && donnees) return;
    const r = await appeler('musique');
    donnees = r && !r.erreur ? r : { genres: [], albums: [] };
    perime = false;
    message = null;
    champ('message-musique').innerHTML = '';
    rendre();
  }

  async function chercher(texte) {
    if (perime) await rafraichir();
    q = String(texte || '');
    fermes.clear();
    message = null;
    champ('message-musique').innerHTML = '';
    if (donnees) rendre();
    window.scrollTo({ top: 0 });
  }

  const trouveAlbum = a => {
    const mots = norm(q).split(' ').filter(Boolean);
    const t = norm(`${a.artiste} ${a.titre} ${a.morceaux.map(m => m.titre).join(' ')}`);
    return mots.every(m => t.includes(m));
  };

  function rendre() {
    const mots = norm(q).split(' ').filter(Boolean);
    const tous = donnees.albums;
    const trouve = a => {
      if (!mots.length) return { ok: true, dansMorceaux: false };
      const tete = norm(`${a.artiste} ${a.titre}`);
      const morceaux = a.morceaux.map(m => norm(m.titre)).join(' ');
      const ok = mots.every(m => tete.includes(m) || morceaux.includes(m));
      return { ok, dansMorceaux: ok && mots.some(m => !tete.includes(m)) };
    };
    const visibles = [];
    for (const a of tous) {
      const t = trouve(a);
      if (t.ok) visibles.push({ a, dansMorceaux: t.dansMorceaux });
    }
    champ('musique-resultat').textContent = mots.length
      ? MB.tn(visibles.length, '{n} album trouvé pour « {q} » (sur {total})', '{n} albums trouvés pour « {q} » (sur {total})', { q: q.trim(), total: nbFr(tous.length) })
      : MB.tn(tous.length, '{n} album', '{n} albums');
    if (!tous.length) {
      champ('musique-liste').innerHTML = `<div class="vide"><p>${MB.th('Aucun album pour l\'instant.')}</p></div>`;
      champ('musique-aller').innerHTML = '';
      return;
    }
    if (!visibles.length) {
      champ('musique-liste').innerHTML = `<div class="vide"><p>${MB.th('Aucun album, aucun artiste ni aucun morceau ne contient « {q} ».', { q: esc(q.trim()) })}</p>
        <p><button type="button" data-musique="effacer">${MB.th('Effacer la recherche')}</button></p></div>`;
      champ('musique-aller').innerHTML = '';
      return;
    }
    // Les genres, puis les artistes, dans l'ordre déjà donné par le logiciel
    const parGenre = new Map(donnees.genres.map(g => [g.id, []]));
    for (const v of visibles) {
      if (!parGenre.has(v.a.genreId)) parGenre.set(v.a.genreId, []);
      parGenre.get(v.a.genreId).push(v);
    }
    const genre = new Map(donnees.genres.map(g => [g.id, g]));
    let html = '';
    const aller = [];
    for (const [genreId, liste] of parGenre) {
      if (!liste.length) continue;
      const g = genre.get(genreId);
      aller.push(`<button type="button" class="lien" data-musique="aller" data-genre="${genreId}">${esc(nomGenre(g))}</button>`);
      html += `<section class="mu-genre" id="mu-genre-${genreId}" aria-labelledby="mu-g-${genreId}">
        <h3 class="mu-titre-genre" id="mu-g-${genreId}">${esc(nomGenre(g))} <span class="mu-compte">${MB.tnh(liste.length, '{n} album', '{n} albums')}</span></h3>`;
      let artiste = null;
      for (const { a, dansMorceaux } of liste) {
        if (a.artiste !== artiste) {
          if (artiste !== null) html += '</tbody></table>';
          artiste = a.artiste;
          html += `<h4 class="mu-artiste">${a.artiste ? `<button type="button" class="lien nom-personne" data-personne="artiste" data-nom="${esc(a.artiste)}" title="${esc(MB.t('Voir sa fiche'))}">${surligner(a.artiste, mots)}</button>` : MB.th('Artiste inconnu')}</h4>
            <table class="mu-albums"><thead class="sr"><tr><th>${MB.th('Album')}</th><th>${MB.th('Support')}</th><th>${MB.th('Morceaux')}</th></tr></thead><tbody>`;
        }
        const ouvert = ouverts.has(a.id) || (dansMorceaux && mots.length > 0 && !fermes.has(a.id));
        const n = a.morceaux.length;
        const quelques = dansMorceaux
          ? a.morceaux.filter(m => mots.some(x => norm(m.titre).includes(x))).slice(0, 2).map(m => surligner(m.titre, mots)).join(', ')
          : '';
        html += `<tr class="mu-album" id="album-${a.id}">
          <td class="mu-titre"><button type="button" class="lien titre-livre" data-musique="fiche" data-id="${a.id}" title="${esc(MB.t('Voir la fiche de l\'album'))}">${a.titre ? surligner(a.titre, mots) : `<span class="mu-sans">${MB.th('Sans titre')}</span>`}</button>${a.type === 'envie' ? ` <span class="badge envie">${MB.th('À acheter')}</span>` : ''}</td>
          <td class="mu-support"><span class="badge">${esc(support(a.support))}</span></td>
          <td class="mu-morceaux">${n ? `${quelques ? MB.tnh(n, '{n} morceau, dont {extraits}', '{n} morceaux, dont {extraits}', { extraits: quelques }) : MB.tnh(n, '{n} morceau', '{n} morceaux')}
            <button type="button" class="lien" data-musique="morceaux" data-id="${a.id}" aria-expanded="${ouvert}">${ouvert ? MB.th('Cacher les morceaux') : MB.th('Voir les morceaux')}</button>`
            : `<span class="mu-sans">${MB.th('pas de morceaux notés')}</span>`}</td></tr>`;
        if (message && message.id === a.id) {
          html += `<tr class="message-ligne"><td colspan="3"><div class="message" role="status" tabindex="-1">${message.html}${boutonsMessage(message)}</div></td></tr>`;
        }
        if (ouvert && n) {
          html += `<tr class="mu-liste-morceaux"><td colspan="3"><ol>${a.morceaux.map(m => `<li>${surligner(m.titre, mots)}</li>`).join('')}</ol></td></tr>`;
        }
      }
      html += `</tbody></table><p class="mu-haut"><button type="button" class="lien" data-musique="haut">${MB.th('↑ Revenir en haut')}</button></p></section>`;
    }
    champ('musique-liste').innerHTML = html;
    champ('musique-aller').innerHTML = aller.length > 1 ? `<span>${MB.th('Aller à :')}</span> ${aller.join(' ')}` : '';
  }

  champ('vue-musique').addEventListener('click', e => {
    const b = e.target.closest('button[data-musique]');
    if (!b) return;
    if (b.dataset.musique === 'fermer') {
      message = null;
      rendre();
      champ('message-musique').innerHTML = '';
      champ('musique-titre').focus({ preventScroll: true });
    } else if (b.dataset.musique === 'morceaux') {
      const id = Number(b.dataset.id);
      const ouvert = b.getAttribute('aria-expanded') === 'true';
      if (ouvert) { ouverts.delete(id); fermes.add(id); } else { ouverts.add(id); fermes.delete(id); }
      rendre();
      const nb = document.querySelector(`button[data-musique="morceaux"][data-id="${id}"]`);
      if (nb) nb.focus();
    } else if (b.dataset.musique === 'aller') {
      const s = champ(`mu-genre-${b.dataset.genre}`);
      if (s) { s.scrollIntoView({ block: 'start' }); s.querySelector('h3').focus?.(); }
    } else if (b.dataset.musique === 'fiche') {
      MB.ficheMedia.ouvrir('album', Number(b.dataset.id));
    } else if (b.dataset.musique === 'haut') {
      window.scrollTo({ top: 0 });
      champ('musique-titre').focus({ preventScroll: true });
    } else if (b.dataset.musique === 'effacer') {
      champ('q').value = '';
      chercher('');
      champ('q').focus();
    }
  });

  MB.musique = { ouvrir, chercher, perimer, rafraichir, oublierMessage, support, texte: () => q };
})();
