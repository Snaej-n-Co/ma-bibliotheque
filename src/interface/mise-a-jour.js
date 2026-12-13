'use strict';
// « Aide » → « Mise à jour » (version publique, étape P5) : chercher une mise à jour (Internet seulement quand on clique),
// voir ce qui change, l'installer. Le cœur du logiciel vérifie la signature de l'auteur, fait une sauvegarde, télécharge,
// vérifie l'empreinte, puis lance l'installateur ; le logiciel se ferme et se rouvre tout seul.

(function () {
  const { esc, appeler } = MB;
  const zone = () => document.getElementById('mise-a-jour-zone');
  let etat = { version: '?' };
  let resultat = null;   // ce que la recherche a donné
  let minuterie = null;

  async function rendre() {
    const z = zone();
    if (!z) return;
    const e = await appeler('miseAJourEtat');
    if (e && !e.erreur) etat = e;
    let bas = '';
    if (resultat && resultat.erreur) {
      bas = `<div class="message attention" role="status"><p>${esc(resultat.erreur)}</p></div>`;
    } else if (resultat && resultat.etat === 'a-jour') {
      bas = `<div class="message" role="status"><p>${MB.th('<b>✓ Vous avez la dernière version.</b> Rien à faire.')}</p></div>`;
    } else if (resultat && (resultat.etat === 'refusee' || resultat.etat === 'pas-pret')) {
      bas = `<div class="message attention" role="status"><p>${esc(resultat.message)}</p></div>`;
    } else if (resultat && resultat.etat === 'disponible') {
      const notes = resultat.notes.length ? `<ul>${resultat.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
      bas = `<div class="message" role="status">
        <p>${MB.th('<b>La version {v} est prête.</b> Ce qui change :', { v: esc(resultat.version) })}</p>${notes}
        <p class="aide">${MB.th('Une sauvegarde est faite avant. Le logiciel se ferme, s\'installe, puis se rouvre tout seul.')}</p>
        <div class="boutons"><button type="button" class="principal" data-maj-action="installer">${MB.th('Installer')}</button>
          <button type="button" data-maj-action="plus-tard">${MB.th('Plus tard')}</button></div></div>`;
    } else if (resultat && resultat.etat === 'telechargement') {
      bas = `<div class="message" role="status"><p>${esc(resultat.texte)}</p><progress class="attente" aria-label="${MB.th('Téléchargement en cours')}"${resultat.pourcent != null ? ` max="100" value="${resultat.pourcent}"` : ''}></progress></div>`;
    } else if (resultat && resultat.etat === 'lance') {
      bas = `<div class="message" role="status"><p>${MB.th('<b>✓ C\'est parti.</b> Le logiciel va se fermer, s\'installer, puis se rouvrir.')}</p></div>`;
    }
    z.innerHTML = `<p>${MB.th('Vous avez la version <b>{v}</b>.', { v: esc(etat.version) })}
      <button type="button" data-maj-action="chercher">${MB.th('Chercher une mise à jour')}</button></p>
      <p class="aide">${MB.th('Internet est utilisé seulement quand vous cliquez. Une mise à jour est installée seulement si elle vient bien de l\'auteur du logiciel (elle est vérifiée).')}</p>${bas}`;
  }

  async function suivre() {
    const e = await appeler('miseAJourEtat');
    if (!e || e.erreur || !resultat || resultat.etat !== 'telechargement') return;
    const a = e.avancement;
    if (a && a.total) {
      const mo = x => MB.nbFr(Math.round(x / (1024 * 1024)));
      resultat.texte = MB.t('Téléchargement : {recu} Mo sur {total} Mo…', { recu: mo(a.recu), total: mo(a.total) });
      resultat.pourcent = Math.round((100 * a.recu) / a.total);
      rendre();
    }
  }

  async function agir(b) {
    const action = b.dataset.majAction;
    b.disabled = true;
    try {
      if (action === 'chercher') {
        resultat = { etat: 'telechargement', texte: MB.t('Je cherche une mise à jour…') };
        await rendre();
        resultat = await appeler('miseAJourChercher');
        rendre();
      } else if (action === 'plus-tard') {
        resultat = null;
        rendre();
      } else if (action === 'installer') {
        resultat = { etat: 'telechargement', texte: MB.t('Sauvegarde, puis téléchargement…') };
        await rendre();
        minuterie = setInterval(suivre, 700);
        const r = await appeler('miseAJourInstaller');
        clearInterval(minuterie);
        resultat = r && r.etat === 'lance' ? r : (r && (r.erreur || r.message) ? r : { erreur: MB.t('La mise à jour n\'a pas pu être installée.') });
        rendre();
      }
    } finally {
      if (document.body.contains(b)) b.disabled = false;
    }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-maj-action]');
    if (b && zone() && zone().contains(b)) agir(b);
  });

  // Dessinée à chaque ouverture de l'Aide (app.js), puis à chaque recherche
  MB.miseAJour = { rendre };
})();
