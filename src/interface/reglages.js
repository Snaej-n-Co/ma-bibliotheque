'use strict';
// L'écran « Réglages » (étape 8), dans le menu de gauche. Les couleurs de l'écran (refonte) sont dans couleurs.js. Ici :
//   - ses formats de livres (nom, mesures, mots qui les reconnaissent dans l'édition), à monter ou descendre :
//     chaque changement se défait (« ↶ Défaire ») ;
//   - son imprimante : le papier (A4, A3, les deux), le bord blanc, et la page d'essai (un trait de 10 cm) ;
//   - ses protège-livres : le sens de l'écriture au départ, les replis, les plis, le résumé au dos.

(function () {
  const { esc, appeler } = MB;
  const champ = id => document.getElementById(id);
  let donnees = null;
  let message = null;
  let aSupprimer = null; // le format dont on demande la suppression

  async function ouvrir(msg = null, { focus = true } = {}) {
    MB.app.montrerEcran('reglages');
    const d = await appeler('protegeLire');
    if (d.erreur) { champ('reglages-contenu').innerHTML = `<div class="vide"><p><strong>${esc(d.erreur)}</strong></p></div>`; return; }
    donnees = d;
    message = msg;
    aSupprimer = null;
    MB.langues.rendre(champ('reglages-langue')); // la langue et la monnaie (langues.js)
    MB.couleurs.rendre(champ('reglages-couleurs')); // les couleurs de l'écran (couleurs.js)
    rendre();
    if (focus) {
      window.scrollTo({ top: 0 });
      const m = champ('message-reglages').firstElementChild;
      (m || champ('reglages-titre')).focus({ preventScroll: true });
    }
  }

  function htmlMessage() {
    if (!message) return '';
    return `<div class="message${message.attention ? ' attention' : ''}" role="status" tabindex="-1">${message.html}
      <div class="boutons"><button type="button" data-action="fermer-message">${MB.th('Fermer ce message')}</button></div></div>`;
  }
  function montrerMessage(m) {
    message = m;
    champ('message-reglages').innerHTML = htmlMessage();
    const b = champ('message-reglages').firstElementChild;
    if (b) { b.scrollIntoView({ block: 'nearest' }); b.focus({ preventScroll: true }); }
  }

  function rendre() {
    const r = donnees.reglages;
    const n = donnees.formats.length;
    champ('message-reglages').innerHTML = htmlMessage();
    const bouton = (cle, val, texte) => `<button type="button" class="petit" data-action="reglage" data-cle="${cle}" data-val="${esc(val)}" aria-pressed="${r[cle] === val}">${texte}</button>`;
    const groupe = (id, titre, boutons, aide = '') => `<div class="bloc-reglage"><p class="etiquette-reglage" id="${id}">${titre}</p>
      <div class="choix" role="group" aria-labelledby="${id}">${boutons}</div>${aide ? `<p class="aide">${aide}</p>` : ''}</div>`;
    const formats = donnees.formats.map((f, i) => `<fieldset class="format" data-id="${f.id}">
        <legend>${esc(f.nom)}</legend>
        <div class="grille-format">
          <div class="champ"><label for="fo-nom-${f.id}">${MB.th('Nom')}</label><input id="fo-nom-${f.id}" type="text" data-cle="nom" maxlength="40" value="${esc(f.nom)}"></div>
          <div class="champ"><label for="fo-hauteur-${f.id}">${MB.th('Hauteur')}</label><span class="avec-unite"><input id="fo-hauteur-${f.id}" type="number" inputmode="numeric" min="60" max="450" data-cle="hauteur" value="${f.hauteur}"> mm</span></div>
          <div class="champ"><label for="fo-largeur-${f.id}">${MB.th('Largeur')}</label><span class="avec-unite"><input id="fo-largeur-${f.id}" type="number" inputmode="numeric" min="40" max="350" data-cle="largeur" value="${f.largeur}"> mm</span></div>
          <div class="champ"><label for="fo-epaisseur-${f.id}">${MB.th('Épaisseur habituelle')}</label><span class="avec-unite"><input id="fo-epaisseur-${f.id}" type="number" inputmode="numeric" min="1" max="90" data-cle="epaisseur" value="${f.epaisseur}"> mm</span></div>
        </div>
        <div class="champ"><label for="fo-mots-${f.id}">${MB.th('Reconnu dans l\'édition par {precision}', { precision: `<span class="facultatif">${MB.th('(des mots séparés par des virgules)')}</span>` })}</label>
          <textarea id="fo-mots-${f.id}" rows="2" data-cle="mots" maxlength="2000" spellcheck="false">${esc(f.mots)}</textarea></div>
        <p class="erreur" id="fo-erreur-${f.id}" aria-live="polite"></p>
        <div class="actions-form">
          <button type="button" class="petit" data-action="monter"${i === 0 ? ' disabled' : ''}>${MB.th('Monter')}</button>
          <button type="button" class="petit" data-action="descendre"${i === n - 1 ? ' disabled' : ''}>${MB.th('Descendre')}</button>
          <span class="espace"></span>
          <button type="button" class="petit danger" data-action="supprimer">${MB.th('Supprimer ce format…')}</button>
        </div>
        ${aSupprimer === f.id ? `<div class="confirmation" role="alertdialog" aria-labelledby="fo-question-${f.id}">
          <p id="fo-question-${f.id}">${MB.th('Supprimer le format « {nom} » ? Les livres de ce format reprendront le format deviné d\'après leur édition. « ↶ Défaire » pourra le remettre.', { nom: esc(f.nom) })}</p>
          <button type="button" class="danger plein" data-action="supprimer-oui">${MB.th('Oui, supprimer ce format')}</button>
          <button type="button" data-action="supprimer-non">${MB.th('Non, le garder')}</button></div>` : ''}
      </fieldset>`).join('');
    champ('reglages-contenu').innerHTML = `
      <h3>${MB.th('Mes formats de livres')}</h3>
      <p class="aide">${MB.th('Les mesures d\'un livre fermé, en millimètres : vérifiez-les avec une règle sur un de vos livres. Le format d\'un livre est deviné d\'après son édition : le premier format de la liste dont un mot est dans l\'édition gagne (« Monter » et « Descendre » changent l\'ordre). Chaque changement est gardé tout seul.')}</p>
      <div class="formats">${formats || `<p class="vide-feuille">${MB.th('Aucun format : ajoutez-en un.')}</p>`}</div>
      <div class="actions-form"><button type="button" class="vert" data-action="ajouter-format">${MB.th('+ Ajouter un format')}</button></div>

      <div class="deux-colonnes">
        <div>
          <h3>${MB.th('Mon imprimante')}</h3>
          ${groupe('lbl-papier', MB.th('Le papier que j\'ai'), bouton('papier', 'A4', MB.th('A4 seulement')) + bouton('papier', 'A3', MB.th('A3 seulement')) + bouton('papier', 'A4 et A3', MB.th('A4 et A3')),
            MB.th('Avec « A4 et A3 », chaque protège-livre prend l\'A4 s\'il y tient, sinon l\'A3. Sur l\'A4, seuls les livres de poche tiennent.'))}
          <div class="bloc-reglage"><p class="etiquette-reglage" id="lbl-marge">${MB.th('Le bord blanc que l\'imprimante n\'imprime pas')}</p>
            <div class="champ-ligne" role="group" aria-labelledby="lbl-marge">
              <button type="button" class="petit" data-action="marge" data-pas="-1" aria-label="${MB.th('Bord plus petit')}"${r.marge === '0' ? ' disabled' : ''}>−</button>
              <span class="mesure">${esc(r.marge)} mm</span>
              <button type="button" class="petit" data-action="marge" data-pas="1" aria-label="${MB.th('Bord plus grand')}"${r.marge === '15' ? ' disabled' : ''}>+</button>
            </div>
            <p class="aide">${MB.th('La page d\'essai le montre : son cadre en pointillés est à cette distance du bord.')}</p>
          </div>
          <div class="bloc-reglage">
            <p class="etiquette-reglage">${MB.th('La page d\'essai')}</p>
            <p class="aide">${MB.th('Imprimez-la une fois, puis mesurez le trait avec une règle : <strong>il doit mesurer 10 cm</strong>. Sinon, dans la fenêtre d\'impression, choisissez « Échelle : 100 % » ou « Taille réelle », jamais « Ajuster ».')}</p>
            <div class="essai-apercu">${MB.dessin.pageEssai(r, true)}</div>
            <div class="actions-form"><button type="button" class="principal" data-action="essai">${MB.th('Imprimer la page d\'essai (A4 couchée)')}</button></div>
          </div>
        </div>
        <div>
          <h3>${MB.th('Mes protège-livres')}</h3>
          ${groupe('lbl-sens', MB.th('Le sens de l\'écriture sur la tranche, au départ'), Object.entries(MB.dessin.SENS).map(([k, v]) => bouton('sens', k, esc(v))).join(''),
            MB.th('Il se change ensuite pour chaque protège-livre, dans l\'onglet « Protège-livres ».'))}
          ${groupe('lbl-replis', MB.th('Le haut et le bas de la feuille'), bouton('replis', 'oui', MB.th('Les replier (rien à découper)')) + bouton('replis', 'non', MB.th('Les découper')))}
          ${groupe('lbl-plis', MB.th('Les plis sur la feuille imprimée'), bouton('plis', 'reperes', MB.th('De petits repères au bord')) + bouton('plis', 'pointilles', MB.th('Des pointillés légers')) + bouton('plis', 'rien', MB.th('Rien')))}
          ${groupe('lbl-resume', MB.th('Au dos du protège-livre'), bouton('resume', 'oui', MB.th('Le résumé, s\'il y en a un')) + bouton('resume', 'non', MB.th('Rien')))}
          <h3>${MB.th('Internet')}</h3>
          ${groupe('lbl-internet', MB.th("Chercher les infos d'un livre, d'un film ou d'un album sur Internet"), bouton('internet', 'oui', MB.th('Oui, quand je clique')) + bouton('internet', 'non', MB.th('Jamais')),
            MB.th("Le bouton est dans la fiche de chacun. Rien ne part sur Internet sans que vous cliquiez, et seulement le titre et l'auteur (le réalisateur, l'artiste)."))}
        </div>
      </div>`;
  }

  // Après un changement : relire, redessiner, et garder le focus au même endroit
  async function apres(r, focusSel, msg = null) {
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return false; }
    if (r.defaire !== undefined) MB.app.majDefaire(r.defaire);
    const d = await appeler('protegeLire');
    if (!d.erreur) donnees = d;
    const y = window.scrollY;
    message = msg;
    rendre();
    window.scrollTo({ top: y });
    const b = focusSel && document.querySelector(`#vue-reglages ${focusSel}`);
    if (b && !b.disabled) b.focus({ preventScroll: true });
    else if (msg) champ('message-reglages').firstElementChild.focus();
    return true;
  }

  function lireFormat(fs) {
    const v = {};
    for (const x of fs.querySelectorAll('[data-cle]')) v[x.dataset.cle] = x.dataset.cle === 'nom' || x.dataset.cle === 'mots' ? x.value : Number(x.value);
    return v;
  }

  const vue = champ('vue-reglages');
  // Les clics sont traités l'un après l'autre (deux clics rapides sur « + » comptent deux fois)
  let file = Promise.resolve();
  vue.addEventListener('click', e => {
    const bouton = e.target.closest('button[data-action]');
    if (!bouton || bouton.disabled) return;
    const fs = bouton.closest('fieldset.format');
    const d = { dataset: { ...bouton.dataset }, id: fs ? Number(fs.dataset.id) : null };
    file = file.then(() => cliquer(d)).catch(err => console.error(err));
  });
  async function cliquer({ dataset, id }) {
    const b = { dataset };
    switch (b.dataset.action) {
      case 'reglage': {
        const r = await appeler('protegeReglage', b.dataset.cle, b.dataset.val);
        await apres(r, `button[data-cle="${b.dataset.cle}"][data-val="${b.dataset.val}"]`);
        break;
      }
      case 'marge': {
        const v = Math.max(0, Math.min(15, Number(donnees.reglages.marge) + Number(b.dataset.pas)));
        await apres(await appeler('protegeReglage', 'marge', String(v)), `button[data-action="marge"][data-pas="${b.dataset.pas}"]`);
        break;
      }
      case 'essai': {
        const r = await MB.protege.imprimerPages({ papier: 'A4', paysage: true, pages: [MB.dessin.pageEssai(donnees.reglages, false)] });
        if (r.erreur) montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true });
        else if (!r.ok) montrerMessage({ html: `<p>${MB.th('L\'impression est annulée.')}</p>` });
        else montrerMessage({ html: `<p>${MB.th('<strong>C\'est envoyé à l\'imprimante.</strong> Mesurez le trait avec une règle : il doit mesurer 10 cm. Si le cadre en pointillés est coupé, augmentez « le bord blanc » ci-dessous.')}</p>` });
        break;
      }
      case 'ajouter-format': {
        const noms = new Set(donnees.formats.map(f => f.nom));
        let nom = MB.t('Nouveau format');
        for (let k = 2; noms.has(nom); k++) nom = MB.t('Nouveau format {n}', { n: k });
        const r = await appeler('formatAjouter', { nom, hauteur: 200, largeur: 130, epaisseur: 20, mots: '' });
        if (await apres(r, `#fo-nom-${r.id}`, null)) {
          const x = champ(`fo-nom-${r.id}`);
          if (x) { x.scrollIntoView({ block: 'center' }); x.select(); }
        }
        break;
      }
      case 'monter':
      case 'descendre':
        await apres(await appeler('formatDeplacer', id, b.dataset.action), `fieldset[data-id="${id}"] button[data-action="${b.dataset.action}"]`);
        break;
      case 'supprimer':
        aSupprimer = id;
        rendre();
        vue.querySelector(`fieldset[data-id="${id}"] [data-action="supprimer-non"]`).focus();
        break;
      case 'supprimer-non':
        aSupprimer = null;
        rendre();
        vue.querySelector(`fieldset[data-id="${id}"] [data-action="supprimer"]`).focus();
        break;
      case 'supprimer-oui': {
        const nom = donnees.formats.find(f => f.id === id)?.nom || '';
        aSupprimer = null;
        const r = await appeler('formatSupprimer', id);
        await apres(r, null, r.erreur ? null : { html: `<p>${MB.th('<strong>Le format « {nom} » est supprimé.</strong>', { nom: esc(nom) })}${r.livres ? ` ${MB.tnh(r.livres, '{n} livre reprend le format deviné d\'après son édition.', '{n} livres reprennent le format deviné d\'après son édition.')}` : ''} ${MB.th('« ↶ Défaire » peut le remettre.')}</p>` });
        break;
      }
      case 'fermer-message': montrerMessage(null); champ('reglages-titre').focus(); break;
      default:
    }
  }
  // Un format changé : gardé dès qu'elle quitte la case
  vue.addEventListener('change', async e => {
    const fs = e.target.closest('fieldset.format');
    if (!fs) return;
    const id = Number(fs.dataset.id);
    const r = await appeler('formatModifier', id, lireFormat(fs));
    const erreur = champ(`fo-erreur-${id}`);
    if (r.erreur) {
      erreur.textContent = r.erreur;
      e.target.setAttribute('aria-invalid', 'true');
      return;
    }
    erreur.textContent = '';
    e.target.removeAttribute('aria-invalid');
    if (r.change) {
      MB.app.majDefaire(r.defaire);
      const f = donnees.formats.find(x => x.id === id);
      Object.assign(f, lireFormat(fs));
      fs.querySelector('legend').textContent = f.nom;
    }
  });
  vue.addEventListener('keydown', e => {
    if (e.key === 'Escape' && aSupprimer != null) {
      const id = aSupprimer;
      aSupprimer = null;
      rendre();
      vue.querySelector(`fieldset[data-id="${id}"] [data-action="supprimer"]`).focus();
    }
  });

  MB.reglages = { ouvrir };
})();
