'use strict';
// L'onglet « Protège-livres » (étape 8) : sa feuille de livres à protéger, l'aperçu à l'échelle de chacun, les retouches,
// et l'impression à la taille réelle. Le dessin est dans dessin-protege.js (MB.dessin), les réglages dans reglages.js.
//   - Le format et l'épaisseur d'un livre sont gardés sur le livre (« ↶ Défaire » les remet).
//   - Les retouches (texte de la tranche, sens, devant…) sont gardées sur la feuille, au fur et à mesure.
//   - Tout se défait avec « ↶ Défaire » : la feuille (ajouter, retirer, vider, retoucher, « imprimés ») aussi.
//   - Imprimer : la fenêtre d'impression de Windows, un papier à la fois (A4, A3, les étiquettes). Puis une question :
//     « Sont-ils bien sortis ? » ; oui : ils quittent la feuille, et leur fiche dit « Protège-livre imprimé le … ».

(function () {
  const { esc, nbFr, pl, norm, appeler, dateFr } = MB;
  const champ = id => document.getElementById(id);
  const ATTENTE = 500;
  // Sous l'aperçu, à la taille du texte : les mots nouveaux pour elle (traduits au moment de les montrer)
  const LEGENDE_PROTEGE = () => `<p class="legende-protege">${MB.th('De gauche à droite : <strong>un rabat</strong> (il se glisse dans la couverture), <strong>le dos du livre</strong> (la 4e de couverture), <strong>la tranche</strong> (le côté étroit, que l\'on voit sur l\'étagère), <strong>le devant</strong> (la 1re de couverture), et l\'autre rabat.')}</p>`;
  const LEGENDE_ETIQUETTE = () => `<p class="legende-protege">${MB.th('L\'étiquette se colle sur <strong>la tranche</strong> (le côté étroit, que l\'on voit sur l\'étagère).')}</p>`;

  let donnees = null;   // { formats, reglages, feuille }
  let choisi = null;    // le livre affiché dans l'éditeur
  let message = null;   // { html, attention, boutons }
  let derniereImpression = null; // { livreIds, quoi }
  const minuteries = {};
  const enAttente = {};

  // ---------------------------------------------------------------- mesurer un texte (en mm, en Georgia)
  const ctx = document.createElement('canvas').getContext('2d');
  function mesurer(texte, taille, gras = false) {
    ctx.font = `${gras ? 'bold ' : ''}100px Georgia, serif`;
    return (ctx.measureText(String(texte)).width / 100) * taille;
  }
  const calc = el => MB.dessin.calcul(el, donnees.formats, donnees.reglages);
  const element = id => (donnees ? donnees.feuille.find(x => x.livreId === id) : null);

  // ---------------------------------------------------------------- ouvrir, relire
  async function ouvrir(msg = null, { livreId = null, focus = true } = {}) {
    MB.app.montrerEcran('protege');
    await garderTout();
    const d = await appeler('protegeLire');
    if (d.erreur) { champ('protege-contenu').innerHTML = `<div class="vide"><p><strong>${esc(d.erreur)}</strong></p></div>`; return; }
    donnees = d;
    if (livreId != null && element(livreId)) choisi = livreId;
    if (!element(choisi)) choisi = d.feuille.length ? d.feuille[0].livreId : null;
    message = msg;
    rendre();
    if (focus) {
      window.scrollTo({ top: 0 });
      const m = champ('message-protege').firstElementChild;
      (m || champ('protege-titre')).focus({ preventScroll: true });
    }
  }

  async function relire() {
    const d = await appeler('protegeLire');
    if (d.erreur) { montrerMessage({ html: `<p><strong>${esc(d.erreur)}</strong></p>`, attention: true }); return false; }
    donnees = d;
    if (!element(choisi)) choisi = d.feuille.length ? d.feuille[0].livreId : null;
    return true;
  }

  // ---------------------------------------------------------------- l'écran
  function rendre() {
    const f = donnees.feuille;
    const nb = f.length;
    champ('message-protege').innerHTML = htmlMessage();
    const puces = f.map(el => {
      const c = calc(el);
      const quoi = !c.f ? MB.t('format à choisir') : c.mode === 'protege' ? MB.t('{format}, sur {papier}', { format: c.f.nom, papier: c.papier })
        : MB.t('{format}, étiquette de tranche', { format: c.f.nom });
      return `<li><button type="button" class="puce" data-action="choisir" data-id="${el.livreId}" aria-pressed="${el.livreId === choisi}">`
        + `<span class="puce-titre">${esc(el.titre)}</span><small>${esc(quoi)}</small></button></li>`;
    }).join('');
    champ('protege-contenu').innerHTML = `
      <div class="feuille-haut">
        <div class="feuille-livres">
          <h3>${nb ? MB.tnh(nb, 'Ma feuille : {n} livre', 'Ma feuille : {n} livres') : MB.th('Ma feuille : vide')}</h3>
          ${nb ? `<ol class="puces">${puces}</ol>`
            : `<p class="vide-feuille">${MB.th('Votre feuille est vide. Ajoutez un livre avec la case « + Ajouter un livre à ma feuille », ou depuis la fiche d\'un livre, ou à la fin d\'une pile.')}</p>`}
        </div>
        <div class="feuille-ajout">
          <label for="pl-q">${MB.th('+ Ajouter un livre à ma feuille')}</label>
          <p class="aide" id="aide-pl-q">${MB.th('Tapez un mot du titre ou de l\'auteur : vos livres papier s\'affichent.')}</p>
          <input id="pl-q" type="search" autocomplete="off" spellcheck="false" aria-describedby="aide-pl-q" aria-controls="pl-resultats">
          <ul class="resultats" id="pl-resultats" aria-live="polite"></ul>
        </div>
      </div>
      <div id="pl-editeur">${choisi != null ? htmlEditeur(element(choisi)) : ''}</div>
      ${nb ? htmlImpression() : ''}`;
  }

  function htmlMessage() {
    if (!message) return '';
    return `<div class="message${message.attention ? ' attention' : ''}" role="status" tabindex="-1">${message.html}
      <div class="boutons">${message.boutons || `<button type="button" data-action="fermer-message">${MB.th('Fermer ce message')}</button>`}</div></div>`;
  }

  function montrerMessage(m, { focus = true } = {}) {
    message = m;
    champ('message-protege').innerHTML = htmlMessage();
    const b = champ('message-protege').firstElementChild;
    if (b && focus) { b.scrollIntoView({ block: 'nearest' }); b.focus({ preventScroll: true }); }
  }

  // ---------------------------------------------------------------- l'éditeur d'un protège-livre
  function htmlFormat(el, c) {
    const devine = el.devine && donnees.formats.find(f => f.id === el.devine.id);
    const options = donnees.formats.map(f => `<option value="${f.id}"${el.formatId === f.id ? ' selected' : ''}>`
      + `${esc(f.nom)} (${MB.dessin.cm(f.hauteur)} × ${MB.dessin.cm(f.largeur)} cm)</option>`).join('');
    const aide = c.sourceFormat === 'choisi' ? MB.th('Choisi par vous.')
      : c.sourceFormat === 'hauteur' ? MB.th('D\'après sa hauteur ({hauteur} cm), trouvée sur Internet.', { hauteur: esc(String(el.hauteurCm)) })
      : c.sourceFormat === 'devine' ? MB.th('Deviné d\'après « {mot} » dans l\'édition « {edition} ».', { mot: esc(c.motDevine), edition: esc(el.edition) })
        : c.proche ? MB.th('D\'après Internet, ce livre fait {hauteur} cm de haut : aucun de vos formats n\'a cette hauteur. Le plus proche est « {format} » ({hauteurFormat} cm) : mesurez le livre, puis choisissez-le, ou ajoutez un format dans « Réglages ».',
          { hauteur: esc(String(el.hauteurCm)), format: esc(c.proche.nom), hauteurFormat: MB.dessin.cm(c.proche.hauteur) })
        : el.edition ? MB.th('Le format n\'a pas pu être deviné d\'après l\'édition « {edition} » : choisissez-le.', { edition: esc(el.edition) })
          : MB.th('Le format n\'a pas pu être deviné, car l\'édition n\'est pas indiquée : choisissez-le.');
    return `<div class="bloc-reglage">
        <label for="pl-format">${MB.th('Format du livre')}</label>
        <select id="pl-format" aria-describedby="aide-pl-format">
          <option value="">${c.sourceFormat === 'hauteur' ? MB.th('D\'après sa hauteur : {format}', { format: esc(c.f.nom) }) : devine ? MB.th('Deviné : {format}', { format: esc(devine.nom) }) : MB.th('À choisir…')}</option>${options}
        </select>
        <p class="aide" id="aide-pl-format">${aide}${c.proche ? '' : ` ${MB.th('Les formats se règlent dans « Réglages ».')}`}</p>
      </div>`;
  }

  function htmlEditeur(el) {
    const c = calc(el);
    const de = el.edition ? MB.th('de {auteur}, {edition}', { auteur: esc(el.auteur), edition: esc(el.edition) }) : MB.th('de {auteur}', { auteur: esc(el.auteur) });
    const entete = `<h3 class="editeur-titre">${esc(el.titre)} <span class="doux">${de}</span></h3>`;
    const retirer = `<div class="bloc-reglage"><button type="button" data-action="retirer">${MB.th('Retirer ce livre de ma feuille')}</button></div>`;
    if (!c.f) {
      return `${entete}<div class="editeur"><div class="pl-apercu"><div class="message attention"><p>${MB.th('Choisissez d\'abord le format de ce livre : l\'aperçu apparaîtra ici.')}</p></div></div>
        <div class="reglages-livre">${htmlFormat(el, c)}${retirer}</div></div>`;
    }
    const r = el.retouches || {};
    const pourquoi = c.autorises.map(p => (!c.essais[p].ok ? MB.t('Il ne tient pas sur une feuille {papier}.', { papier: p }) : '')).filter(Boolean);
    const bouton = (action, val, actuel, texte, inactif = false) => `<button type="button" class="petit" data-action="${action}" data-val="${esc(val)}" aria-pressed="${actuel === val}"${inactif ? ' disabled' : ''}>${texte}</button>`;
    const remettre = cle => (r[cle] != null ? `<button type="button" class="petit" data-action="remettre" data-cle="${cle}">${MB.th('Remettre')}</button>` : '');
    const tailleTranche = MB.dessin.texteDeTranche(c.texteTranche, c.sens, 0, 0, c.dos, c.f.hauteur, c.delta, mesurer).taille;
    return `${entete}<div class="editeur">
      <div class="pl-apercu" id="pl-apercu">${htmlApercu(el, c)}</div>
      <div class="reglages-livre">
        <div class="bloc-reglage">
          <p class="etiquette-reglage" id="lbl-pl-mode">${MB.th('Ce que j\'imprime')}</p>
          <div class="choix" role="group" aria-labelledby="lbl-pl-mode">
            ${bouton('mode', 'protege', c.mode, MB.th('Le protège-livre'), !c.possibles.length)}
            ${bouton('mode', 'etiquette', c.mode, MB.th('Seulement l\'étiquette de la tranche'))}
          </div>
          ${!c.possibles.length ? `<div class="message attention"><p>${MB.th('<strong>Ce livre est trop grand pour vos feuilles</strong> : voici une étiquette de tranche, à coller sur une protection en papier kraft ou en plastique.')}</p>${pourquoi.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : ''}
        </div>
        ${c.mode === 'protege' && c.autorises.length > 1 ? `<div class="bloc-reglage">
          <p class="etiquette-reglage" id="lbl-pl-papier">${MB.th('Papier')}</p>
          <div class="choix" role="group" aria-labelledby="lbl-pl-papier">${c.autorises.map(p => bouton('papier', p, c.papier, p, !c.essais[p].ok)).join('')}</div>
          ${pourquoi.length ? `<p class="aide">${pourquoi.map(esc).join(' ')}</p>` : ''}
        </div>` : ''}
        ${htmlFormat(el, c)}
        <div class="bloc-reglage">
          <p class="etiquette-reglage" id="lbl-pl-epaisseur">${MB.th('Épaisseur du dos')}</p>
          <div class="champ-ligne" role="group" aria-labelledby="lbl-pl-epaisseur">
            <button type="button" class="petit" data-action="epaisseur" data-pas="-1" aria-label="${MB.th('Moins épais')}"${c.e <= 1 ? ' disabled' : ''}>−</button>
            <span class="mesure" aria-live="polite">${MB.dessin.mm(c.e)} mm</span>
            <button type="button" class="petit" data-action="epaisseur" data-pas="1" aria-label="${MB.th('Plus épais')}"${c.e >= 90 ? ' disabled' : ''}>+</button>
            ${el.epaisseur != null ? `<button type="button" class="petit" data-action="epaisseur-format">${MB.th('Reprendre celle du format')}</button>` : ''}
          </div>
          <p class="aide">${MB.th('{source}. Le mieux : mesurez le dos du livre avec une règle.', { source: esc(c.sourceE.charAt(0).toUpperCase() + c.sourceE.slice(1)) })}</p>
        </div>
        <div class="bloc-reglage">
          <p class="etiquette-reglage" id="lbl-pl-sens">${MB.th('Sens de l\'écriture sur la tranche')}</p>
          <div class="choix" role="group" aria-labelledby="lbl-pl-sens">${Object.entries(MB.dessin.SENS).map(([k, v]) => bouton('sens', k, c.sens, esc(v))).join('')}</div>
          <p class="aide">${r.sens ? MB.th('Choisi pour ce livre.') : MB.th('Celui des réglages ({sens}).', { sens: esc(MB.dessin.SENS[donnees.reglages.sens]) })}${c.sens === 'horizontal' ? ` ${MB.th('À l\'horizontale : seulement pour les dos épais.')}` : ''}</p>
        </div>
        <div class="bloc-reglage">
          <label for="pl-tranche">${MB.th('Texte de la tranche')}</label>
          <div class="champ-ligne"><input id="pl-tranche" type="text" data-cle="texteTranche" maxlength="200" value="${esc(c.texteTranche)}">${remettre('texteTranche')}</div>
          <div class="champ-ligne" role="group" aria-label="${MB.th('Taille des lettres de la tranche')}">
            <span>${MB.th('Taille des lettres :')}</span>
            <button type="button" class="petit" data-action="delta" data-pas="-1" aria-label="${MB.th('Lettres plus petites')}"${c.delta <= -8 ? ' disabled' : ''}>−</button>
            <span class="mesure">${c.delta ? (c.delta > 0 ? '+' : '−') + Math.abs(c.delta) : MB.th('auto')}</span>
            <button type="button" class="petit" data-action="delta" data-pas="1" aria-label="${MB.th('Lettres plus grandes')}"${c.delta >= 8 ? ' disabled' : ''}>+</button>
            <span class="doux" id="pl-taille-lettres">${MB.th('(lettres de {taille} mm)', { taille: MB.dessin.mm(tailleTranche) })}</span>
          </div>
        </div>
        ${c.mode === 'protege' ? `<div class="bloc-reglage">
          <p class="etiquette-reglage">${MB.th('Sur le devant')}</p>
          <label for="pl-auteur" class="normal">${MB.th('L\'auteur')}</label>
          <div class="champ-ligne"><input id="pl-auteur" type="text" data-cle="auteur" maxlength="200" value="${esc(c.auteur)}">${remettre('auteur')}</div>
          <label for="pl-titre" class="normal">${MB.th('Le titre')}</label>
          <div class="champ-ligne"><input id="pl-titre" type="text" data-cle="titre" maxlength="400" value="${esc(c.titre)}">${remettre('titre')}</div>
        </div>
        <div class="bloc-reglage">
          <label class="case"><input type="checkbox" id="pl-resume"${c.avecResume && el.resume ? ' checked' : ''}${el.resume ? '' : ' disabled'}> ${MB.th('Le résumé au dos du protège-livre')}</label>
          ${el.resume && /^(Wikipédia|Open Library)/.test(el.resumeSource || '') ? `<p class="alerte-resume">${MB.th('Ce résumé vient d\'Internet ({source}) : ce n\'est pas la 4e de couverture. Décochez la case pour ne pas l\'imprimer.', { source: esc(el.resumeSource.split(',')[0]) })}</p>` : ''}
          <p class="aide"><span id="pl-resume-origine">${!el.resume ? MB.th('Ce livre n\'a pas encore de résumé.') : r.resumeDos != null ? MB.th('Raccourci pour ce protège-livre : le résumé de la fiche ne change pas.') : MB.th('Il vient de la fiche du livre.')}</span>
            <button type="button" class="lien" data-action="voir-fiche">${el.resume ? MB.th('Changer le résumé sur la fiche du livre') : MB.th('L\'écrire sur la fiche du livre')}</button></p>
          ${el.resume && c.avecResume ? `<label for="pl-resume-dos" class="normal">${MB.th('Le texte imprimé au dos (vous pouvez le raccourcir ici) :')}</label>
          <textarea id="pl-resume-dos" data-cle="resumeDos" rows="7" maxlength="15000" aria-describedby="pl-resume-dos-etat">${esc(c.resume)}</textarea>
          <p class="aide" id="pl-resume-dos-etat" aria-live="polite">${esc(etatDos(c))}</p>
          ${r.resumeDos != null ? `<div class="champ-ligne" id="pl-resume-remettre"><button type="button" class="petit" data-action="remettre" data-cle="resumeDos">${MB.th('Remettre le résumé de la fiche')}</button></div>` : ''}` : ''}
        </div>` : ''}
        ${retirer}
      </div>
    </div>`;
  }

  // L'aperçu (redessiné seul pendant qu'elle tape, pour ne pas perdre la case où elle écrit)
  function htmlApercu(el, c) {
    let svg;
    let alertes;
    let info;
    let resumeTrop = 0;
    if (c.mode === 'protege') {
      const d = MB.dessin.dessinProtege(c, donnees.reglages, true, mesurer);
      const P = c.essais[c.papier];
      svg = d.svg;
      alertes = d.alertes;
      resumeTrop = d.resumeTrop || 0;
      const mesures = { papier: c.papier, largeur: MB.dessin.cm(P.W), hauteur: MB.dessin.cm(P.H), rabat: MB.dessin.mm(P.rabat), plat: MB.dessin.mm(c.plat), tranche: MB.dessin.mm(c.dos) };
      info = d.replis
        ? MB.t('Feuille {papier} couchée ({largeur} × {hauteur} cm) : rabats de {rabat} mm, devant et dos du livre de {plat} mm, tranche de {tranche} mm, replis de {replis} mm en haut et en bas.', { ...mesures, replis: MB.dessin.mm(d.y0) })
        : MB.t('Feuille {papier} couchée ({largeur} × {hauteur} cm) : rabats de {rabat} mm, devant et dos du livre de {plat} mm, tranche de {tranche} mm, à découper en haut et en bas.', mesures);
    } else {
      const d = MB.dessin.dessinEtiquette(c, donnees.reglages, mesurer);
      svg = d.svg;
      alertes = d.alertes;
      info = MB.t('Étiquette de {largeur} × {hauteur} mm. À l\'impression, elle est rangée avec les autres étiquettes sur une feuille {papier} debout.', { largeur: MB.dessin.mm(c.dos), hauteur: MB.dessin.mm(d.haut), papier: d.papier });
    }
    const replis = donnees.reglages.replis === 'oui' && c.mode === 'protege' && (c.essais[c.papier].H - c.f.hauteur) / 2 >= MB.dessin.REPLI_MIN;
    return `${svg}
      ${c.mode === 'protege' ? LEGENDE_PROTEGE() : LEGENDE_ETIQUETTE()}
      <p class="doux">${esc(info)} ${MB.th('Aperçu réduit : à l\'impression, il sera à la taille réelle. Les mots en gris ne sont pas imprimés.')}</p>
      ${alertes.map(a => `<div class="message attention"><p>${esc(a)}${resumeTrop && a === MB.t('Le résumé est trop long pour le dos : il est coupé.')
        ? ` ${MB.tnh(resumeTrop, '({n} ligne de trop)', '({n} lignes de trop)')} <button type="button" class="lien" data-action="raccourcir">${MB.th('Raccourcir le texte du dos')}</button>` : ''}</p></div>`).join('')}
      ${c.mode === 'protege' ? `<ol class="plier">
        <li>${replis ? MB.th('Pliez d\'abord le haut et le bas de la feuille vers l\'intérieur, sur les plis.') : MB.th('Découpez le haut et le bas, au niveau des petits traits.')}</li>
        <li>${MB.th('Posez le livre fermé sur l\'envers de la feuille, la tranche sur la bande de la tranche, et pliez autour.')}</li>
        <li>${MB.th('Glissez les rabats à l\'intérieur des couvertures.')}</li></ol>` : ''}`;
  }

  // Après la case du texte du dos : la phrase « Raccourci pour ce protège-livre… » et le bouton « Remettre », sur place
  function majTexteDuDos() {
    const el = element(choisi);
    const zone = champ('pl-resume-dos');
    if (!el || !zone) return;
    const r = el.retouches || {};
    const origine = champ('pl-resume-origine');
    if (origine) origine.textContent = r.resumeDos != null ? MB.t('Raccourci pour ce protège-livre : le résumé de la fiche ne change pas.') : MB.t('Il vient de la fiche du livre.');
    const remettre = champ('pl-resume-remettre');
    if (r.resumeDos != null && !remettre) {
      champ('pl-resume-dos-etat').insertAdjacentHTML('afterend', `<div class="champ-ligne" id="pl-resume-remettre"><button type="button" class="petit" data-action="remettre" data-cle="resumeDos">${MB.th('Remettre le résumé de la fiche')}</button></div>`);
    } else if (r.resumeDos == null && remettre) remettre.remove();
  }

  // Sous la case du texte du dos : combien de lignes de trop (elle le voit en tapant, même si l'aperçu est loin)
  function etatDos(c) {
    if (c.mode !== 'protege' || !c.f || !c.avecResume || !String(c.resume).trim()) return '';
    const trop = MB.dessin.dessinProtege(c, donnees.reglages, true, mesurer).resumeTrop || 0;
    return trop ? MB.tn(trop, 'Encore {n} ligne de trop pour le dos.', 'Encore {n} lignes de trop pour le dos.') : MB.t('✓ Le texte tient au dos.');
  }

  function redessinerApercu() {
    const el = element(choisi);
    const zone = champ('pl-apercu');
    if (!el || !zone) return;
    const c = calc(el);
    if (!c.f) return;
    zone.innerHTML = htmlApercu(el, c);
    const dos = champ('pl-resume-dos-etat');
    if (dos) dos.textContent = etatDos(c);
    const t = champ('pl-taille-lettres');
    if (t) t.textContent = MB.t('(lettres de {taille} mm)', { taille: MB.dessin.mm(MB.dessin.texteDeTranche(c.texteTranche, c.sens, 0, 0, c.dos, c.f.hauteur, c.delta, mesurer).taille) });
  }

  // ---------------------------------------------------------------- l'impression
  function groupes() {
    return MB.dessin.impressions(donnees.feuille, donnees.formats, donnees.reglages, mesurer);
  }
  function texteGroupe(g) {
    const n = g.livreIds.length;
    if (g.quoi === 'etiquettes') return MB.tn(n, 'Imprimer l\'étiquette de tranche ({papier})', 'Imprimer les {n} étiquettes de tranche ({papier})', { papier: g.papier });
    return MB.tn(n, 'Imprimer le protège-livre sur {papier}', 'Imprimer les {n} protège-livres sur {papier}', { papier: g.papier });
  }
  function htmlImpression() {
    const g = groupes();
    const sansFormat = donnees.feuille.filter(el => !calc(el).f).length;
    const a3 = g.some(x => x.papier === 'A3');
    const papierSeul = g.length > 1
      ? (a3 ? MB.th('Le papier de chaque bouton est choisi tout seul : mettez des feuilles A3 dans l\'imprimante pour le bouton « A3 ».') : MB.th('Le papier de chaque bouton est choisi tout seul.'))
      : (a3 ? MB.th('Le papier est choisi tout seul : mettez des feuilles A3 dans l\'imprimante pour le bouton « A3 ».') : MB.th('Le papier est choisi tout seul.'));
    return `<div class="bloc-impression">
      <h3>${MB.th('Imprimer')}</h3>
      ${g.length > 1 ? `<p class="aide">${MB.th('Un bouton par papier : chacun imprime seulement les livres de ce papier.')}</p>` : ''}
      ${g.length ? `<div class="actions-form">${g.map((x, i) => `<button type="button" class="principal" data-action="imprimer" data-groupe="${i}">${esc(texteGroupe(x))}</button>`).join('')}</div>` : ''}
      ${sansFormat ? `<p class="aide">${MB.tnh(sansFormat, '{n} livre attend que vous choisissiez son format : il sera imprimé ensuite.', '{n} livres attendent que vous choisissiez leur format : ils seront imprimés ensuite.')}</p>` : ''}
      <p class="aide">${MB.th('Dans la fenêtre d\'impression : choisissez votre imprimante, gardez l\'échelle à 100 % ou « Taille réelle » (jamais « Ajuster »).')} ${papierSeul} ${MB.th('La première fois, imprimez la page d\'essai (dans « Réglages »).')}</p>
      ${g.length ? `<h3 class="titre-libreoffice">${MB.th('Ou retoucher dans LibreOffice')}</h3>
      <p class="aide">${MB.th('Pour déplacer, agrandir ou réécrire chaque texte : un fichier par papier est enregistré dans vos Documents, une page par protège-livre, à la taille réelle. Il s\'ouvre avec LibreOffice Draw.')}</p>
      <div class="actions-form"><button type="button" data-action="odg">${MB.th('Enregistrer pour retoucher dans LibreOffice')}</button></div>` : ''}
      <div class="actions-danger">
        <button type="button" class="danger" data-action="vider">${MB.th('Vider ma feuille…')}</button>
        <div class="confirmation" id="pl-confirm-vider" role="alertdialog" aria-labelledby="pl-question-vider" hidden>
          <p id="pl-question-vider">${MB.tnh(donnees.feuille.length, 'Retirer les {n} livre de votre feuille ? Les livres restent dans vos listes ; seules les retouches de leurs protège-livres sont oubliées.', 'Retirer les {n} livres de votre feuille ? Les livres restent dans vos listes ; seules les retouches de leurs protège-livres sont oubliées.')}</p>
          <button type="button" class="danger plein" data-action="vider-oui">${MB.th('Oui, vider ma feuille')}</button>
          <button type="button" data-action="vider-non">${MB.th('Non, la garder')}</button>
        </div>
      </div>
    </div>`;
  }

  // Préparer les pages (cachées à l'écran) puis ouvrir la fenêtre d'impression
  async function imprimerPages({ papier, paysage, pages }) {
    const boite = champ('impression');
    const classe = `${papier.toLowerCase()}${paysage ? 'l' : 'p'}`;
    boite.innerHTML = pages.map(svg => `<section class="page ${classe}">${svg}</section>`).join('');
    document.body.classList.add('impression-' + classe);
    try {
      return await appeler('imprimer', { papier, paysage });
    } finally {
      document.body.classList.remove('impression-' + classe);
    }
  }

  async function imprimer(g) {
    await garderTout();
    const r = await imprimerPages(g);
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    if (!r.ok) { montrerMessage({ html: `<p>${MB.th('L\'impression est annulée : rien n\'a changé.')}</p>` }); return; }
    derniereImpression = { livreIds: g.livreIds, quoi: g.quoi };
    const n = g.livreIds.length;
    const nomme = nommer(g.livreIds);
    const envoye = g.quoi === 'etiquettes'
      ? MB.tnh(n, '<strong>C\'est envoyé à l\'imprimante</strong> : l\'étiquette de tranche de {livres}.', '<strong>C\'est envoyé à l\'imprimante</strong> : les {n} étiquettes de tranche de {livres}.', { livres: nomme })
      : MB.tnh(n, '<strong>C\'est envoyé à l\'imprimante</strong> : le protège-livre de {livres}.', '<strong>C\'est envoyé à l\'imprimante</strong> : les {n} protège-livres de {livres}.', { livres: nomme });
    const question = g.quoi === 'etiquettes'
      ? MB.tnh(n, 'Quand l\'imprimante a fini : est-elle bien sortie de l\'imprimante, à la bonne taille ?', 'Quand l\'imprimante a fini : sont-elles bien sorties de l\'imprimante, à la bonne taille ?')
      : MB.tnh(n, 'Quand l\'imprimante a fini : est-il bien sorti de l\'imprimante, à la bonne taille ?', 'Quand l\'imprimante a fini : sont-ils bien sortis de l\'imprimante, à la bonne taille ?');
    montrerMessage({
      html: `<p>${envoye}</p>
        <p>${question}</p>`,
      boutons: `<button type="button" class="principal" data-action="imprimes-oui">${MB.tnh(n, 'Oui, retirer ce livre de ma feuille', 'Oui, retirer ces {n} livres de ma feuille')}</button>
        <button type="button" data-action="imprimes-non">${MB.tnh(n, 'Non, le garder sur ma feuille', 'Non, les garder sur ma feuille')}</button>`,
    });
  }

  async function imprimesOui() {
    if (!derniereImpression) return;
    const { livreIds } = derniereImpression;
    derniereImpression = null;
    const nomme = nommer(livreIds);
    const r = await appeler('protegeImprimes', livreIds);
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    MB.app.majDefaire(r.defaire);
    await ouvrir({ html: `<p>${MB.tnh(livreIds.length, '<strong>✓ C\'est noté</strong> : {livres} a quitté votre feuille ; sa fiche dit « Imprimé le {date} ».', '<strong>✓ C\'est noté</strong> : {livres} ont quitté votre feuille ; la fiche de chaque livre dit « Imprimé le {date} ».', { livres: nomme, date: esc(dateFr(r.le)) })}</p>` });
  }

  // « Enregistrer pour retoucher dans LibreOffice »
  async function enregistrerOdg() {
    await garderTout();
    const plan = MB.dessin.planOdg(donnees.feuille, donnees.formats, donnees.reglages, mesurer);
    const r = await appeler('enregistrerOdg', plan);
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    montrerMessage({
      html: `<p>${MB.tnh(r.fichiers.length, '<strong>✓ C\'est enregistré dans vos Documents</strong> :', '<strong>✓ C\'est enregistré dans vos Documents</strong>, un fichier par papier :')}</p>
        <ul>${r.fichiers.map(f => `<li>${MB.tnh(f.pages, '« {nom} » ({n} page)', '« {nom} » ({n} pages)', { nom: esc(f.nom) })}</li>`).join('')}</ul>
        <p>${MB.th('Vos livres restent sur votre feuille. Dans LibreOffice, un double-clic sur un texte permet de le réécrire ; imprimez ensuite avec « Taille réelle ».')}</p>`,
      boutons: `<button type="button" class="principal" data-action="ouvrir-odg">${MB.tnh(r.fichiers.length, 'L\'ouvrir dans LibreOffice', 'Les ouvrir dans LibreOffice')}</button><button type="button" data-action="montrer-odg">${MB.tnh(r.fichiers.length, 'Montrer le fichier', 'Montrer les fichiers')}</button><button type="button" data-action="fermer-message">${MB.th('Fermer ce message')}</button>`,
    });
  }

  // ---------------------------------------------------------------- ajouter, retirer, vider
  function resultats() {
    const zone = champ('pl-resultats');
    const q = norm(champ('pl-q').value).toLowerCase();
    if (!q) { zone.innerHTML = ''; return; }
    const mots = q.split(' ');
    const dans = new Set(donnees.feuille.map(x => x.livreId));
    const D = MB.app.donnees();
    const trouves = D.livres.filter(l => l.type === 'papier' && mots.every(m => norm(`${l.auteur} ${l.titre} ${l.edition}`).toLowerCase().includes(m)));
    if (!trouves.length) { zone.innerHTML = `<li>${MB.th('Aucun livre papier trouvé.')}</li>`; return; }
    zone.innerHTML = trouves.slice(0, 12).map(l => `<li><span><strong>${esc(l.titre)}</strong>, ${esc(l.auteur)}<br><span class="doux">${esc(l.edition || MB.t('édition non indiquée'))}</span></span>`
      + (dans.has(l.id) ? `<span class="doux">${MB.th('déjà sur la feuille')}</span>` : `<button type="button" class="petit vert" data-action="ajouter" data-id="${l.id}" aria-label="${MB.th('Ajouter « {titre} » à ma feuille', { titre: esc(l.titre) })}">${MB.th('Ajouter')}</button>`)
      + '</li>').join('') + (trouves.length > 12 ? `<li class="doux">${MB.th('… et {n} autres : tapez un mot de plus.', { n: nbFr(trouves.length - 12) })}</li>` : '');
  }

  async function ajouterDepuisRecherche(id) {
    const r = await appeler('protegeAjouter', [id]);
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    MB.app.majDefaire(r.defaire);
    await relire();
    choisi = id;
    const q = champ('pl-q').value;
    message = { html: `<p>${MB.th('<strong>✓ « {titre} » est sur votre feuille.</strong> Vérifiez son aperçu ci-dessous.', { titre: esc(element(id) ? element(id).titre : '') })}</p>` };
    rendre();
    champ('pl-q').value = q;
    resultats();
    champ('pl-q').focus();
  }

  async function retirer() {
    const el = element(choisi);
    if (!el) return;
    await garderTout();
    const r = await appeler('protegeRetirer', el.livreId);
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    MB.app.majDefaire(r.defaire);
    await relire();
    message = { html: `<p>${MB.th('« {titre} » a quitté votre feuille. Il reste dans vos listes. « ↶ Défaire » le remet, avec ses retouches.', { titre: esc(el.titre) })}</p>` };
    rendre();
    champ('message-protege').firstElementChild.focus();
  }

  async function vider() {
    await garderTout();
    const r = await appeler('protegeVider');
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    MB.app.majDefaire(r.defaire);
    await relire();
    message = { html: `<p>${MB.tnh(r.retires, 'Votre feuille est vide ({n} livre retiré). Ils restent dans vos listes. « ↶ Défaire » les remet, avec leurs retouches.', 'Votre feuille est vide ({n} livres retirés). Ils restent dans vos listes. « ↶ Défaire » les remet, avec leurs retouches.')}</p>` };
    rendre();
    champ('message-protege').firstElementChild.focus();
  }

  // « « L'étranger » », « « L'étranger » et « La peste » », « ces 4 livres (« A », « B »…) »
  function nommer(ids) {
    const t = ids.map(id => MB.th('« {titre} »', { titre: esc((element(id) || MB.app.livre(id) || {}).titre || '') }));
    if (t.length <= 3) return t.length > 1 ? MB.th('{debut} et {fin}', { debut: t.slice(0, -1).join(', '), fin: t.at(-1) }) : t[0];
    return MB.th('ces {n} livres ({titres}…)', { n: t.length, titres: t.slice(0, 2).join(', ') });
  }

  // ---------------------------------------------------------------- les retouches
  // Une retouche de la feuille : l'aperçu change tout de suite ; elle est gardée un instant après
  function retoucherLocal(cle, valeur) {
    const el = element(choisi);
    if (!el) return;
    el.retouches = { ...el.retouches };
    if (valeur === null) delete el.retouches[cle]; else el.retouches[cle] = valeur;
    clearTimeout(minuteries[cle]);
    enAttente[cle] = { id: el.livreId, valeur };
    minuteries[cle] = setTimeout(() => garder(cle), ATTENTE);
  }
  async function garder(cle) {
    clearTimeout(minuteries[cle]);
    minuteries[cle] = null;
    const a = enAttente[cle];
    if (!a) return;
    delete enAttente[cle];
    const r = await appeler('protegeRetoucher', a.id, { [cle]: a.valeur });
    if (r.erreur) montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true });
    else MB.app.majDefaire(r.defaire);
  }
  async function garderTout() {
    for (const cle of Object.keys(enAttente)) await garder(cle);
  }
  // Une retouche par un bouton : gardée tout de suite, puis l'éditeur est redessiné
  async function retoucher(changements, focusSel) {
    const el = element(choisi);
    if (!el) return;
    await garderTout();
    const r = await appeler('protegeRetoucher', el.livreId, changements);
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    MB.app.majDefaire(r.defaire);
    el.retouches = r.retouches;
    redessinerTout(focusSel);
  }

  // Le format ou l'épaisseur : sur le livre (« ↶ Défaire » les remet)
  async function changerLivre(changements, focusSel) {
    const el = element(choisi);
    if (!el) return;
    await garderTout();
    const r = await appeler('protegeChangerLivre', el.livreId, changements);
    if (r.erreur) { montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true }); return; }
    MB.app.majDefaire(r.defaire);
    await relire();
    redessinerTout(focusSel);
  }

  // Redessiner la feuille et l'éditeur, en gardant le focus sur le même bouton
  function redessinerTout(focusSel) {
    const y = window.scrollY;
    rendre();
    window.scrollTo({ top: y });
    const b = focusSel && document.querySelector(`#vue-protege ${focusSel}`);
    if (b && !b.disabled) b.focus({ preventScroll: true });
    else if (champ('pl-editeur').querySelector('h3')) champ('pl-editeur').querySelector('h3').focus?.({ preventScroll: true });
  }

  // ---------------------------------------------------------------- les événements
  const vue = champ('vue-protege');
  // Les clics sont traités l'un après l'autre (deux clics rapides sur « + » font bien 2 mm)
  let file = Promise.resolve();
  vue.addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b || b.disabled) return;
    const d = { ...b.dataset };
    file = file.then(() => cliquer(d)).catch(err => console.error(err));
  });
  async function cliquer(b) {
    b = { dataset: b };
    const el = element(choisi);
    const c = el && el.livreId != null ? calc(el) : null;
    const sel = s => `button[data-action="${b.dataset.action}"]${s || ''}`;
    switch (b.dataset.action) {
      case 'choisir':
        await garderTout();
        choisi = Number(b.dataset.id);
        message = null;
        redessinerTout(`button[data-action="choisir"][data-id="${choisi}"]`);
        champ('pl-editeur').scrollIntoView({ block: 'nearest' });
        break;
      case 'ajouter': await ajouterDepuisRecherche(Number(b.dataset.id)); break;
      case 'mode': await retoucher({ mode: b.dataset.val === 'protege' && c.possibles.length ? null : b.dataset.val }, sel(`[data-val="${b.dataset.val}"]`)); break;
      case 'papier': await retoucher({ papier: b.dataset.val }, sel(`[data-val="${b.dataset.val}"]`)); break;
      case 'sens': await retoucher({ sens: b.dataset.val === donnees.reglages.sens ? null : b.dataset.val }, sel(`[data-val="${b.dataset.val}"]`)); break;
      case 'delta': {
        const d = Math.max(-8, Math.min(8, (c.delta || 0) + Number(b.dataset.pas)));
        await retoucher({ delta: d || null }, sel(`[data-pas="${b.dataset.pas}"]`));
        break;
      }
      case 'remettre': await retoucher({ [b.dataset.cle]: null }, `#pl-${{ texteTranche: 'tranche', auteur: 'auteur', titre: 'titre', resumeDos: 'resume-dos' }[b.dataset.cle]}`); break;
      // « Raccourcir le texte du dos » : la case du texte du dos (étape 18 ter)
      case 'raccourcir': { const z = champ('pl-resume-dos'); if (z) { z.scrollIntoView({ block: 'center' }); z.focus(); } break; }
      case 'epaisseur': await changerLivre({ epaisseur: Math.max(1, Math.min(90, Math.round(c.e) + Number(b.dataset.pas))) }, sel(`[data-pas="${b.dataset.pas}"]`)); break;
      case 'epaisseur-format': await changerLivre({ epaisseur: null }, 'button[data-action="epaisseur"][data-pas="1"]'); break;
      case 'retirer': await retirer(); break;
      case 'voir-fiche': await garderTout(); MB.ficheLivre.ouvrir(el.livreId); break;
      case 'imprimer': await imprimer(groupes()[Number(b.dataset.groupe)]); break;
      case 'imprimes-oui': await imprimesOui(); break;
      case 'odg': await enregistrerOdg(); break;
      case 'ouvrir-odg': {
        const r = await appeler('ouvrirOdg');
        if (r.erreur) montrerMessage({ html: `<p><strong>${esc(r.erreur)}</strong></p>`, attention: true, boutons: `<button type="button" data-action="montrer-odg">${MB.th('Montrer le fichier')}</button><button type="button" data-action="fermer-message">${MB.th('Fermer ce message')}</button>` });
        break;
      }
      case 'montrer-odg': await appeler('montrerOdg'); break;
      case 'imprimes-non':
        derniereImpression = null;
        montrerMessage({ html: `<p>${MB.th('D\'accord : les livres restent sur votre feuille. Vous pouvez retoucher puis imprimer de nouveau.')}</p>` });
        break;
      case 'vider':
        champ('pl-confirm-vider').hidden = false;
        champ('pl-confirm-vider').scrollIntoView({ block: 'nearest' });
        vue.querySelector('[data-action="vider-non"]').focus({ preventScroll: true });
        break;
      case 'vider-non': champ('pl-confirm-vider').hidden = true; vue.querySelector('[data-action="vider"]').focus(); break;
      case 'vider-oui': await vider(); break;
      case 'fermer-message': montrerMessage(null); champ('protege-titre').focus(); break;
      default:
    }
  }
  vue.addEventListener('input', e => {
    if (e.target.id === 'pl-q') { resultats(); return; }
    const cle = e.target.dataset.cle;
    if (!cle) return;
    const el = element(choisi);
    const c = calc(el);
    // Le texte d'origine retapé à l'identique : la retouche disparaît
    const origine = { texteTranche: MB.dessin.trancheAuto(el.titre, el.auteur), auteur: MB.dessin.auteurLisible(el.auteur), titre: el.titre, resumeDos: el.resume || '' }[cle];
    retoucherLocal(cle, e.target.value === origine ? null : e.target.value);
    if (c.f) redessinerApercu();
  });
  vue.addEventListener('change', async e => {
    if (e.target.id === 'pl-format') await changerLivre({ formatId: e.target.value ? Number(e.target.value) : null }, '#pl-format');
    else if (e.target.id === 'pl-resume') await retoucher({ avecResume: e.target.checked === (donnees.reglages.resume === 'oui') ? null : e.target.checked }, '#pl-resume');
    else if (e.target.dataset.cle === 'resumeDos') {
      // Le texte du dos : gardé, et la phrase et « Remettre » mis à jour sur place (tout redessiner ramenait le focus
      // dans la case : il fallait 2 fois Tab pour en sortir)
      await garder('resumeDos');
      majTexteDuDos();
    } else if (e.target.dataset.cle) {
      await garder(e.target.dataset.cle);
      redessinerTout(`#${e.target.id}`); // les boutons « Remettre » apparaissent
    }
  });
  vue.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !champ('pl-confirm-vider')?.hidden) {
      champ('pl-confirm-vider').hidden = true;
      vue.querySelector('[data-action="vider"]').focus();
    }
  });
  window.addEventListener('beforeunload', () => { for (const cle of Object.keys(enAttente)) garder(cle); });

  // ---------------------------------------------------------------- depuis la fiche d'un livre et la fin d'une pile
  /** Ajouter des livres à la feuille, puis ouvrir l'onglet sur le premier. */
  async function ajouterEtOuvrir(livreIds) {
    const r = await appeler('protegeAjouter', livreIds);
    if (r.erreur) { MB.app.montrerErreur(r.erreur); return; }
    MB.app.majDefaire(r.defaire);
    const n = r.ajoutes;
    const html = n ? `<p>${MB.tnh(n, '<strong>✓ {n} livre ajouté à votre feuille de protège-livres.</strong>', '<strong>✓ {n} livres ajoutés à votre feuille de protège-livres.</strong>')}${r.deja ? ` ${MB.tnh(r.deja, '({n} livre y était déjà.)', '({n} livres y étaient déjà.)')}` : ''} ${MB.th('Vérifiez chaque aperçu, puis imprimez en bas de la page.')}</p>`
      : `<p>${MB.tnh(livreIds.length, 'Ce livre était déjà sur votre feuille.', 'Ces livres étaient déjà sur votre feuille.')}</p>`;
    await ouvrir({ html }, { livreId: livreIds[0] });
  }

  MB.protege = { ouvrir, ajouterEtOuvrir, garderTout, imprimerPages };
})();
