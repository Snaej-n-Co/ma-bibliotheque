'use strict';
// Seulement pour l'aperçu dans le navigateur (npm run apercu) : remplace le pont sécurisé d'Electron
// par des appels au petit serveur local de l'aperçu. Dans le vrai logiciel, ce fichier n'est pas chargé.

if (!window.biblio) {
  window.biblio = {
    async appeler(nom, ...args) {
      const r = await fetch(`/api/${encodeURIComponent(nom)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erreur || 'Erreur de l\'aperçu');
      return d.resultat;
    },
  };
}
