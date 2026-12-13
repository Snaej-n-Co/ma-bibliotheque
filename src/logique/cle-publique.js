'use strict';
// La clé publique de l'auteur du logiciel : elle vérifie la signature de chaque mise à jour (src/logique/mise-a-jour.js).
// La clé PRIVÉE qui va avec n'est jamais dans le projet : elle reste chez l'auteur (voir outils/mise-a-jour.js).
// Tant que PEM est vide, les mises à jour automatiques sont refusées (elles s'installent alors à la main).
module.exports = {
  PEM: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAbm10VeHlmTKH3lNLMX9x2DRm88HJIOK2NJ65oRJrl98=\n-----END PUBLIC KEY-----\n",
};
