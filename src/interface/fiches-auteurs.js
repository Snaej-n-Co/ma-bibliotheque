'use strict';
// L'écran « Fiches des auteurs » (maquette 5) : chercher un auteur, voir et corriger sa fiche (dates, lieux,
// nationalité, pays de rangement, homme / femme), et voir tous ses livres avec leur place.
// Changer son pays peut aussi ranger ses livres dans le nouveau pays (si elle le choisit). Tout se défait.

(function () {
  const { esc, nbFr, pl, appeler, norm } = MB;
  const champ = id => document.getElementById(id);
  const TYPES = () => ({ papier: MB.th('Papier'), numerique: MB.th('Numérique'), envie: MB.th('À acheter') }); // (traduits au moment de les montrer)
  let fiche = null;      // la fiche ouverte (telle que lue)
  let depuisListe = false; // ouverte d'un clic sur son nom dans « Mes livres » ou « Par auteur » : « ← Revenir à ma liste »
  let minuterie = null;
  let numero = 0;
  let enCours = false;

  function ouvrir(message = null) {
    MB.app.montrerEcran('fiches');
    revenirPossible(depuisListe); // (après « Défaire », par exemple : elle venait peut-être de sa liste)
    montrerMessage(message);
    if (fiche) { lireFiche(fiche.id, { garderMessage: true }); return; } // relue : elle a peut-être changé
    window.scrollTo({ top: 0 });
    if (!message) champ('fiches-q').focus();
  }

  function montrerMessage(m) {
    const boite = champ('message-fiches');
    boite.innerHTML = m ? `<div class="message${m.attention ? ' attention' : ''}" role="status" tabindex="-1">${m.html}
      <div class="boutons">${m.boutons || ''}<button type="button" data-action="fiche-fermer-message">${MB.th('Fermer ce message')}</button></div></div>` : '';
    if (m) { const d = boite.querySelector('.message'); d.scrollIntoView({ block: 'nearest' }); d.focus({ preventScroll: true }); }
  }

  // ---------------------------------------------------------------- chercher
  async function chercher() {
    const q = champ('fiches-q').value.trim();
    const boite = champ('fiches-resultats');
    if (norm(q).replace(/\s/g, '').length < 2) { boite.innerHTML = ''; return; }
    const num = ++numero;
    const r = await appeler('chercherAuteurs', q);
    if (num !== numero) return;
    if (r.erreur) { boite.innerHTML = `<p>${esc(r.erreur)}</p>`; return; }
    if (!r.length) { boite.innerHTML = `<p class="resultat">${MB.th('Aucun auteur ne correspond à « {q} ».', { q: esc(q) })}</p>`; return; }
    const { nomPays } = MB.app.noms();
    boite.innerHTML = `<p class="resultat">${r.length === 40 ? MB.th('{n} auteurs trouvés (les 40 premiers) :', { n: nbFr(r.length) })
      : MB.tnh(r.length, '{n} auteur trouvé :', '{n} auteurs trouvés :')}</p>
      <ul class="resultats-auteurs">${r.map(a => `<li><button type="button" class="lien" data-action="fiche-ouvrir" data-id="${a.id}">${esc(a.nom)}</button>
        <span class="doux">· ${a.nb ? MB.tnh(a.nb, '{n} livre', '{n} livres') : MB.th('aucun livre')}${a.paysId ? ` · ${esc(nomPays.get(a.paysId) || '')}` : ''}${a.nomComplet && a.nomComplet !== a.nom ? ` · ${esc(a.nomComplet)}` : ''}</span></li>`).join('')}</ul>`;
  }

  // ---------------------------------------------------------------- la fiche
  async function lireFiche(id, { garderMessage = false } = {}) {
    const f = await appeler('lireAuteur', id);
    if (f.erreur) { fiche = null; champ('fiche').hidden = true; montrerMessage({ html: `<p><strong>${esc(f.erreur)}</strong></p>`, attention: true }); return; }
    fiche = f;
    if (!garderMessage) montrerMessage(null);
    remplir();
    champ('fiche').hidden = false;
    MB.auteurInternet.ouvrir(f);
    if (!garderMessage) {
      champ(depuisListe ? 'fiches-revenir-p' : 'fiche-titre').scrollIntoView({ block: 'start' });
      champ('fiche-titre').focus({ preventScroll: true });
    }
  }

  function remplir() {
    const f = fiche;
    const D = MB.app.donnees();
    champ('fiche-titre').textContent = f.nom === '-' ? MB.t('La fiche des livres sans auteur (« - »)') : MB.t('La fiche de {nom}', { nom: f.nom });
    champ('fa-nom').value = f.nom;
    champ('fa-complet').value = f.nomComplet;
    champ('fa-naissance').value = f.naissance;
    champ('fa-lieu-naissance').value = f.lieuNaissance;
    champ('fa-deces').value = f.deces;
    champ('fa-lieu-deces').value = f.lieuDeces;
    champ('fa-nationalite').value = f.nationalite;
    champ('fa-sexe').value = f.sexe || '';
    champ('fa-pays').innerHTML = `<option value="">${MB.th('(aucun)')}</option>` + D.zones.map(z => {
      const l = D.pays.filter(p => p.zoneId === z.id);
      return l.length ? `<optgroup label="${esc(z.nom)}">${l.map(p => `<option value="${p.id}">${esc(p.nom)}</option>`).join('')}</optgroup>` : '';
    }).join('');
    champ('fa-pays').value = f.paysId || '';
    champ('fiche-erreurs').hidden = true;
    majDeplacer();
    rendreLivres();
  }

  // Changer son pays : ses livres rangés dans l'ancien pays peuvent le suivre (au choix)
  function majDeplacer() {
    const nouveau = Number(champ('fa-pays').value) || null;
    const dansAncien = fiche.paysId ? (fiche.parPays.find(x => x.paysId === fiche.paysId)?.n || 0) : 0;
    const montrer = nouveau && fiche.paysId && nouveau !== fiche.paysId && dansAncien > 0;
    champ('fa-deplacer').hidden = !montrer;
    if (!montrer) { document.querySelector('input[name="fa-deplacer"][value="non"]').checked = true; return; }
    const { nomPays } = MB.app.noms();
    const ailleurs = fiche.nbLivres - dansAncien;
    const pays = { ancien: nomPays.get(fiche.paysId), nouveau: nomPays.get(nouveau) };
    // (et, s'il a des livres rangés ailleurs, « ; ses N autres livres ne bougent pas »)
    champ('fa-deplacer-oui').textContent = MB.tn(dansAncien,
      'Déplacer aussi son livre rangé dans « {ancien} » dans « {nouveau} » (ils changeront de place)',
      'Déplacer aussi ses {n} livres rangés dans « {ancien} » dans « {nouveau} » (ils changeront de place)', pays)
      + (ailleurs > 0 ? ` ; ${MB.tn(ailleurs, 'son autre livre ne bouge pas', 'ses {n} autres livres ne bougent pas')}` : '');
  }

  // Ses livres : ceux qu'elle a (papier, numériques), puis ceux qu'elle veut (sa liste d'envies), dans l'ordre de son classement
  function rendreLivres() {
    const D = MB.app.donnees();
    const { nomGenre, nomPays } = MB.app.noms();
    const livres = D.livres.filter(l => l.auteur === fiche.nom);
    const siens = livres.filter(l => l.type !== 'envie');
    const envies = livres.filter(l => l.type === 'envie');
    const papier = siens.filter(l => l.type === 'papier').length;
    const numeriques = siens.length - papier;
    champ('fiche-livres-titre').textContent = livres.length ? MB.tn(livres.length, 'Ses {n} livre', 'Ses {n} livres') : MB.t('Aucun livre pour l\'instant');
    if (!livres.length) { champ('fiche-livres').innerHTML = ''; return; }
    const detail = [papier && MB.tn(papier, '{n} papier', '{n} papier'), numeriques && MB.tn(numeriques, '{n} numérique', '{n} numériques')].filter(Boolean).join(', ');
    const avoir = !siens.length ? MB.t('Vous n\'en avez encore aucun')
      : detail ? MB.t('Vous en avez {n} ({detail})', { n: siens.length, detail }) : MB.t('Vous en avez {n}', { n: siens.length });
    // Ce qui lui manque : un lien qui y descend (la liste de ce qu'elle a peut être longue : Simenon, 100 livres)
    const phrase = envies.length
      ? MB.th('{avoir} ; {lien}.', {
        avoir: esc(avoir),
        lien: `<button type="button" class="lien" data-action="fa-aller-envies">${MB.tnh(envies.length, '{n} est sur votre liste d\'envies', '{n} sont sur votre liste d\'envies')}</button>`,
      })
      : MB.th('{avoir}. Rien sur votre liste d\'envies.', { avoir: esc(avoir) });
    const table = (liste, legende, avecPlace) => `<table class="table-fiche"><caption class="sr">${legende}</caption>
      <colgroup>${avecPlace ? '<col class="f-place">' : ''}<col><col class="f-ou"><col class="f-type"></colgroup>
      <thead><tr>${avecPlace ? `<th scope="col">${MB.th('N°')}</th>` : ''}<th scope="col">${MB.th('Titre')}</th><th scope="col">${MB.th('Genre › pays')}</th><th scope="col">${MB.th('Type')}</th></tr></thead>
      <tbody>${liste.map(l => `<tr>${avecPlace ? `<td class="num">${l.type === 'papier' ? nbFr(l.n.papier) : '—'}</td>` : ''}<td>${MB.titreAffiche(l.titre, [], l.id)}</td>
        <td class="ou">${esc(nomGenre.get(l.genreId))} › ${esc(nomPays.get(l.paysId))}</td><td><span class="badge ${l.type}">${TYPES()[l.type]}</span></td></tr>`).join('')}</tbody></table>`;
    champ('fiche-livres').innerHTML = `<p class="fa-phrase">${phrase}</p>`
      + (siens.length ? `<h4 class="fa-sous-titre">${MB.th('Ceux que vous avez')} <span class="fm-compte">${MB.tnh(siens.length, '{n} livre', '{n} livres')}</span></h4>${table(siens, MB.th('Ceux que vous avez, dans l\'ordre de votre classement'), true)}` : '')
      + (envies.length ? `<h4 class="fa-sous-titre" id="fa-envies" tabindex="-1">${MB.th('Ceux que vous voulez : votre liste d\'envies')} <span class="fm-compte">${MB.tnh(envies.length, '{n} livre', '{n} livres')}</span></h4>${table(envies, MB.th('Ceux que vous voulez (votre liste d\'envies)'), false)}` : '');
  }

  async function valider(e) {
    e.preventDefault();
    if (enCours || !fiche) return;
    const donnees = {
      nom: champ('fa-nom').value, nomComplet: champ('fa-complet').value, naissance: champ('fa-naissance').value,
      lieuNaissance: champ('fa-lieu-naissance').value, deces: champ('fa-deces').value, lieuDeces: champ('fa-lieu-deces').value,
      nationalite: champ('fa-nationalite').value, paysId: champ('fa-pays').value, sexe: champ('fa-sexe').value,
    };
    const deplacerLivres = !champ('fa-deplacer').hidden && document.querySelector('input[name="fa-deplacer"]:checked').value === 'oui';
    enCours = true;
    const b = champ('fa-valider');
    b.disabled = true;
    b.textContent = MB.t('Un instant…');
    try {
      const r = await appeler('modifierAuteur', fiche.id, donnees, { deplacerLivres });
      if (r.erreur) {
        champ('fiche-erreurs').innerHTML = `<p>${esc(r.erreur)}</p>`;
        champ('fiche-erreurs').hidden = false;
        champ('fiche-erreurs').setAttribute('tabindex', '-1');
        champ('fiche-erreurs').focus();
        return;
      }
      if (r.inchange) { montrerMessage({ html: `<p>${MB.th('Rien n\'a changé : la fiche est restée comme avant.')}</p>` }); return; }
      await MB.app.recharger();
      await lireFiche(fiche.id, { garderMessage: true });
      montrerMessage({
        html: `<p><strong>${MB.th('✓ C\'est fait : la fiche de {nom} est modifiée.', { nom: esc(r.nom) })}</strong></p>`
          + (r.deplaces ? `<p>${MB.tnh(r.deplaces, '{n} livre est rangé dans son nouveau pays.', '{n} livres sont rangés dans son nouveau pays.')}</p>` : ''),
        boutons: `<button type="button" data-action="defaire">${MB.th('↶ Défaire les changements de la fiche')}</button>`,
      });
      chercher();
    } finally {
      enCours = false;
      b.disabled = false;
      b.textContent = MB.t('Valider les changements');
    }
  }

  // ---------------------------------------------------------------- les événements
  // Une nouvelle recherche ferme la fiche ouverte (pour ne pas corriger le mauvais auteur)
  const fermerFiche = () => { champ('fiche').hidden = true; fiche = null; };
  champ('fiches-q').addEventListener('input', () => { fermerFiche(); clearTimeout(minuterie); minuterie = setTimeout(chercher, 250); });
  champ('fiches-q').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(minuterie); chercher(); }
  });
  champ('form-fiche').addEventListener('submit', valider);
  // Échap ferme la fiche (sans rien changer) et revient à la recherche
  champ('fiche').addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (e.target.closest('input, select, textarea')) return; // dans une case : rien (ce qui est tapé reste)
    e.preventDefault();
    fermerFiche();
    montrerMessage(null);
    champ('fiches-q').focus();
  });
  champ('fa-pays').addEventListener('change', majDeplacer);
  champ('fa-annuler').addEventListener('click', () => { if (!fiche) return; remplir(); montrerMessage({ html: `<p>${MB.th('Vos changements sont annulés : la fiche est comme avant.')}</p>` }); });
  champ('vue-fiches').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    if (b.dataset.action === 'fiche-ouvrir') lireFiche(Number(b.dataset.id));
    if (b.dataset.action === 'fa-aller-envies') { const h = champ('fa-envies'); h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); }
    if (b.dataset.action === 'fiche-fermer-message') { montrerMessage(null); champ(fiche ? 'fiche-titre' : 'fiches-q').focus(); }
  });

  // « ← Revenir à ma liste » : seulement quand elle vient de sa liste (d'un clic sur le nom de l'auteur)
  let boutonOrigine = null; // le nom sur lequel elle avait cliqué, dans sa liste
  function revenirPossible(oui) {
    depuisListe = oui;
    champ('fiches-revenir-p').hidden = !oui;
    if (!oui) boutonOrigine = null;
  }

  // Ouvrir la fiche d'un auteur : depuis la fiche d'un de ses livres, ou d'un clic sur son nom dans sa liste (depuisListe)
  async function voir(id, { depuisListe: liste = false } = {}) {
    if (liste) boutonOrigine = document.activeElement;
    MB.app.montrerEcran('fiches');
    revenirPossible(liste || depuisListe);
    montrerMessage(null);
    await lireFiche(id);
  }
  function revenir() {
    const b = boutonOrigine;
    revenirPossible(false);
    MB.app.revenirALaListe();
    if (b && b.isConnected) b.focus({ preventScroll: true });
  }
  champ('fiches-revenir').addEventListener('click', revenir);
  // Échap (hors d'une case à remplir) : revenir à sa liste, quand elle en vient
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !depuisListe || MB.app.ecran() !== 'fiches') return;
    if (e.target.closest('input, select, textarea')) return;
    e.preventDefault();
    e.stopPropagation();
    revenir();
  }, true);

  // Relire la fiche ouverte, sans remonter la page (après « Garder » les infos d'Internet)
  const relire = () => (fiche ? lireFiche(fiche.id, { garderMessage: true }) : Promise.resolve());

  MB.fiches = { ouvrir, voir, relire, rendreLivres, montrerMessage, oublierRetour: () => revenirPossible(false), auteur: () => fiche };
})();
