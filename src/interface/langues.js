'use strict';
// « Réglages » → « Langue et monnaie » (version publique, étape P3) : choisir la langue, en ajouter une (un fichier),
// voir ce qui manque, retirer une langue ajoutée ; choisir la monnaie des prix.
// Changer de langue ou de monnaie recharge la page : tout est déjà enregistré, rien ne se perd.

(function () {
  const { esc, appeler } = MB;
  const champ = id => document.getElementById(id);
  let boite = null;
  let donnees = null;
  let message = null;       // { html, attention }
  let manquants = null;     // { code, liste }
  let aide = false;         // « Comment traduire ? » ouvert
  let autreMonnaie = false;

  const MONNAIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD'];
  const nomMonnaie = code => {
    try { return new Intl.DisplayNames([window.MBLangue.locale()], { type: 'currency' }).of(code) || code; } catch { return code; }
  };

  async function rendre(conteneur) {
    if (conteneur) boite = conteneur;
    if (!boite) return;
    const d = await appeler('langues');
    if (!d || d.erreur) { boite.innerHTML = ''; return; }
    donnees = d;
    dessiner();
  }

  function dessiner() {
    const monnaie = window.MBLangue.monnaie();
    const lignes = donnees.liste.map(l => {
      const active = l.code === donnees.active;
      const etat = l.pourcentage >= 100 ? MB.th('Complète')
        : MB.tnh(l.manquants, '{p} % : {n} texte manque (il s\'affiche en anglais)', '{p} % : {n} textes manquent (ils s\'affichent en anglais)', { p: l.pourcentage });
      return `<tr>
        <td><span lang="${esc(l.code)}">${active ? '✓ ' : ''}<strong>${esc(l.nom)}</strong></span>${l.source === 'ajoutee' ? ` <span class="badge">${MB.th('ajoutée')}</span>` : ''}</td>
        <td>${etat}<div class="barre-langue" aria-hidden="true"><i data-largeur="${l.pourcentage}"></i></div></td>
        <td class="actions-langue">
          ${active ? `<span class="choisi">${MB.th('Langue choisie')}</span>` : `<button type="button" data-langue-action="choisir" data-code="${esc(l.code)}">${MB.th('Choisir {nom}', { nom: esc(l.nom) })}</button>`}
          ${l.manquants ? `<button type="button" class="lien" data-langue-action="manquants" data-code="${esc(l.code)}">${MB.th('Voir ce qui manque')}</button>` : ''}
          ${l.source === 'ajoutee' ? `<button type="button" class="lien danger" data-langue-action="retirer" data-code="${esc(l.code)}">${MB.th('Retirer…')}</button>` : ''}
        </td></tr>`;
    }).join('');
    const listeManquants = manquants ? `<div class="carte discrete" id="langue-manquants" tabindex="-1">
        <h4>${MB.th('Ce qui manque en {nom}', { nom: esc((donnees.liste.find(l => l.code === manquants.code) || {}).nom || manquants.code) })}</h4>
        <ul class="manquants">${manquants.liste.slice(0, 60).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        ${manquants.liste.length > 60 ? `<p>${MB.th('… et {n} autres.', { n: MB.nbFr(manquants.liste.length - 60) })}</p>` : ''}
        <p><button type="button" data-langue-action="fermer-manquants">${MB.th('Fermer la liste')}</button></p></div>` : '';
    const aideTraduire = aide ? `<div class="carte discrete" id="langue-aide" tabindex="-1">
        <p>${MB.th('Une langue, c\'est <b>un fichier</b> : à gauche, chaque texte du logiciel tel qu\'il est écrit dans le programme (en français) ; à droite, sa traduction. Partez du fichier anglais (<b>src/langues/en.json</b>, dans le dossier du logiciel publié sur GitHub), remplacez l\'anglais de droite par votre langue, nommez le fichier avec le code de votre langue (<b>pt.json</b>, <b>de.json</b>…), puis ajoutez-le ici.')}</p>
        <p>${MB.th('Une IA peut le traduire pour vous : copiez ce texte, puis collez-le dans l\'IA de votre choix avec le fichier anglais.')}</p>
        <p><button type="button" data-langue-action="copier-ia">${MB.th('Copier le texte pour une IA traductrice')}</button></p></div>` : '';
    const choixMonnaie = MONNAIES.concat(MONNAIES.includes(monnaie) ? [] : [monnaie]).map(c => `<button type="button" class="choix" data-langue-action="monnaie" data-code="${c}"
        aria-pressed="${c === monnaie}">${c === monnaie ? '✓ ' : ''}${esc(c)} <small>${esc(nomMonnaie(c))}</small></button>`).join('');
    boite.innerHTML = `<div class="carte reglage-langue">
      <h3 id="langue-titre">${MB.th('Langue et monnaie')}</h3>
      ${message ? `<div class="message${message.attention ? ' attention' : ''}" role="status" tabindex="-1">${message.html}</div>` : ''}
      <table class="langues" aria-labelledby="langue-titre"><tbody>${lignes}</tbody></table>
      <p class="boutons">
        <button type="button" data-langue-action="ajouter">${MB.th('Ajouter une langue…')}</button>
        <button type="button" data-langue-action="aide" aria-expanded="${aide}">${MB.th('Comment traduire ?')}</button>
      </p>
      ${listeManquants}${aideTraduire}
      <h4 id="monnaie-titre">${MB.th('La monnaie des prix')}</h4>
      <p class="aide">${MB.th('Pour vos prix d\'achat et « Mes chiffres ». Changer de monnaie ne convertit pas vos prix.')}</p>
      <div class="choix-monnaie" role="group" aria-labelledby="monnaie-titre">${choixMonnaie}
        <button type="button" class="lien" data-langue-action="autre-monnaie" aria-expanded="${autreMonnaie}">${MB.th('Une autre monnaie…')}</button></div>
      ${autreMonnaie ? `<p class="autre-monnaie"><label for="monnaie-code">${MB.th('Son code en 3 lettres (par exemple JPY, SEK, MAD)')}</label>
        <input id="monnaie-code" type="text" maxlength="3" class="court" autocomplete="off" spellcheck="false">
        <button type="button" data-langue-action="monnaie-autre">${MB.th('Choisir cette monnaie')}</button></p>` : ''}
    </div>`;
    // La longueur des barres : donnée par le script (la sécurité de la page refuse les style="…")
    for (const i of boite.querySelectorAll('.barre-langue i')) i.style.width = `${Number(i.dataset.largeur) || 0}%`;
  }

  function montrer(m, focusSel = null) {
    message = m;
    dessiner();
    const el = focusSel ? boite.querySelector(focusSel) : boite.querySelector('.message');
    if (el) { el.scrollIntoView({ block: 'nearest' }); el.focus({ preventScroll: true }); }
  }

  const TEXTE_IA = () => MB.t('Voici le fichier de langue anglais d\'un logiciel de bibliothèque personnelle, fait pour des personnes âgées. Traduis-le en [votre langue]. Rends un fichier JSON avec exactement les mêmes clés (à gauche : ne les change jamais), et les traductions à droite. Garde les {variables} telles quelles, les balises <b>, <i>, <br> et les **…**. Une valeur qui est un objet { "one": …, "other": … } est un pluriel : donne les formes de pluriel de ta langue (one, few, many, other…). Des mots simples et chaleureux, sans jargon. Mets en tête "_nom" (le nom de la langue, écrit dans cette langue) et "_code" (son code, par exemple pt).');

  async function agir(b) {
    const action = b.dataset.langueAction;
    const code = b.dataset.code;
    if (action === 'choisir') {
      const r = await appeler('langueChoisir', code);
      if (r && r.erreur) return montrer({ html: esc(r.erreur), attention: true });
      location.reload();
    } else if (action === 'ajouter') {
      const r = await appeler('langueAjouter');
      if (!r || r.annule) return;
      if (r.erreur) return montrer({ html: esc(r.erreur), attention: true });
      await rendre();
      montrer({ html: `${MB.th('<b>✓ {nom} est ajoutée</b> ({p} % traduit).', { nom: esc(r.nom), p: r.pourcentage })}
        <button type="button" data-langue-action="choisir" data-code="${esc(r.code)}">${MB.th('Passer en {nom}', { nom: esc(r.nom) })}</button>` });
    } else if (action === 'retirer') {
      const l = donnees.liste.find(x => x.code === code);
      if (!window.confirm(MB.t('Retirer la langue « {nom} » ? Son fichier sera effacé de ce logiciel (pas de votre ordinateur, si vous l\'avez gardé ailleurs).', { nom: l ? l.nom : code }))) return;
      const r = await appeler('langueRetirer', code);
      if (r && r.erreur) return montrer({ html: esc(r.erreur), attention: true });
      if (l && code === donnees.active) { location.reload(); return; }
      await rendre();
      montrer({ html: MB.th('✓ La langue « {nom} » est retirée.', { nom: esc(l ? l.nom : code) }) });
    } else if (action === 'manquants') {
      const liste = await appeler('langueManquants', code);
      if (liste && liste.erreur) return montrer({ html: esc(liste.erreur), attention: true });
      manquants = { code, liste };
      message = null;
      dessiner();
      champ('langue-manquants').focus();
    } else if (action === 'fermer-manquants') {
      manquants = null;
      dessiner();
    } else if (action === 'aide') {
      aide = !aide;
      dessiner();
      if (aide) champ('langue-aide').focus();
    } else if (action === 'copier-ia') {
      try {
        await navigator.clipboard.writeText(TEXTE_IA());
        montrer({ html: MB.th('✓ Le texte est copié : collez-le dans l\'IA de votre choix, avec le fichier anglais.') });
      } catch {
        // Le presse-papiers refuse : le texte s'affiche, à copier à la main
        montrer({ html: `<p>${MB.th('Le texte n\'a pas pu être copié tout seul : sélectionnez-le ci-dessous, puis copiez-le (Ctrl + C).')}</p>
          <textarea class="texte-ia" readonly rows="10" aria-label="${MB.th('Le texte pour une IA')}">${esc(TEXTE_IA())}</textarea>`, attention: true });
      }
    } else if (action === 'monnaie' || action === 'monnaie-autre') {
      const c = action === 'monnaie' ? code : (champ('monnaie-code').value || '').trim().toUpperCase();
      const r = await appeler('monnaieChoisir', c);
      if (r && r.erreur) return montrer({ html: esc(r.erreur), attention: true }, '#monnaie-code');
      location.reload();
    } else if (action === 'autre-monnaie') {
      autreMonnaie = !autreMonnaie;
      dessiner();
      if (autreMonnaie) champ('monnaie-code').focus();
    }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-langue-action]');
    if (b && boite && boite.contains(b)) agir(b);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'monnaie-code') { e.preventDefault(); agir({ dataset: { langueAction: 'monnaie-autre' } }); }
  });

  MB.langues = { rendre };
})();
