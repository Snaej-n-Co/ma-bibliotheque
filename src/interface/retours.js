'use strict';
// « ← Revenir » pas à pas (étape 16 bis) : de sa liste à une fiche, puis d'une fiche à une autre
// (un film → un acteur → un autre film…). Chaque « Revenir » (ou Échap) ramène à la fiche d'avant,
// puis à sa liste, au même endroit.

(function () {
  let pile = []; // [{ type: 'liste' | 'media' | 'personne', …, y }]
  const LISTES = ['musique', 'films'];

  // Où elle est maintenant
  function ici() {
    const e = MB.app.ecran();
    if (LISTES.includes(e)) return { type: 'liste', ecran: e, cle: `liste:${e}` };
    const m = e === 'fiche-media' && MB.ficheMedia.courant();
    if (m) return { type: 'media', sorte: m.sorte, id: m.id, titre: m.titre, cle: `media:${m.sorte}:${m.id}` };
    const p = e === 'fiche-personne' && MB.fichePersonne.courant();
    if (p) return { type: 'personne', sorte: p.sorte, nom: p.nom, titre: p.nom, cle: `personne:${p.sorte}:${p.cle}` };
    return null;
  }

  /**
   * Avant d'ouvrir une fiche : retenir d'où elle vient.
   * cible : la clé de la fiche qui s'ouvre ; liste : sa liste (« films » ou « musique ») ; bouton : ce qu'elle a cliqué.
   */
  function entrer(cible, liste, bouton) {
    const d = ici();
    if (d && d.type === 'liste') pile = [{ ...d, y: window.scrollY, bouton, attributs: bouton && bouton.dataset ? { ...bouton.dataset } : null }];
    else if (d && d.cle !== cible) pile.push({ ...d, y: window.scrollY, attributs: bouton && bouton.dataset ? { ...bouton.dataset } : null });
    // Ailleurs (un formulaire, « Défaire »…) : on garde le chemin tel qu'il est
    if (!pile.length) pile = [{ type: 'liste', ecran: liste, cle: `liste:${liste}`, y: 0 }];
    if (pile.length > 40) pile.splice(1, 1); // un très long chemin : on oublie le plus ancien après sa liste
  }

  // Le bouton d'où elle était partie, si la liste a été refaite : le même titre ou le même nom
  function retrouver(r) {
    const d = r.attributs;
    if (!d || !Object.keys(d).length) return null;
    return document.querySelector(`#vue-${r.ecran} ${Object.entries(d).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}="${CSS.escape(v)}"]`).join('')}`);
  }

  // « ← Revenir » : la fiche d'avant, ou sa liste au même endroit (la ligne d'où elle était partie, surlignée un instant)
  async function revenir() {
    const r = pile.pop() || { type: 'liste', ecran: 'films', y: 0 };
    if (r.type === 'media' || r.type === 'personne') {
      if (r.type === 'media') await MB.ficheMedia.ouvrir(r.sorte, r.id, null, { retour: true });
      else await MB.fichePersonne.ouvrir(r.sorte, r.nom, { retour: true });
      const b = retrouver({ ecran: r.type === 'media' ? 'fiche-media' : 'fiche-personne', attributs: r.attributs });
      if (b) b.focus({ preventScroll: true });
    } else {
      MB[r.ecran].oublierMessage(); // un message d'avant n'a plus lieu d'être
      await MB[r.ecran].rafraichir(); // ce qui a changé entre-temps (« Défaire », un achat…)
      MB.app.montrerEcran(r.ecran);
      const b = r.bouton && r.bouton.isConnected ? r.bouton : retrouver(r);
      const ligne = b && b.closest('tr, h4');
      if (ligne) {
        ligne.classList.add('vu');
        setTimeout(() => ligne.classList.remove('vu'), 3000);
      }
      if (b) b.focus({ preventScroll: true });
    }
    window.scrollTo({ top: r.y });
    requestAnimationFrame(() => window.scrollTo({ top: r.y }));
  }

  // Le texte du bouton : « ← Revenir à ma liste » ou « ← Revenir à « Clint EASTWOOD » »
  function libelle() {
    const r = pile[pile.length - 1];
    return !r || r.type === 'liste' ? MB.t('← Revenir à ma liste') : MB.t('← Revenir à «\u00a0{titre}\u00a0»', { titre: MB.court(r.titre, 40) });
  }

  MB.retours = { entrer, revenir, libelle };
})();
