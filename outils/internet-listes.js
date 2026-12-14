'use strict';
// Des œuvres de la bibliothèque d'exemple (anciennes, libres de droits) pour vérifier les sources d'Internet
// et enregistrer leurs réponses pour les tests publics (node outils/internet.js [--enregistrer]).

const LIVRES = [
  { titre: 'Les Misérables', auteur: 'HUGO Victor', edition: 'Folio classique - 1999', attendu: { resume: true } },
  { titre: 'Le Tour du monde en quatre-vingts jours', auteur: 'VERNE Jules', edition: 'Le Livre de Poche - 2000', attendu: { resume: true } },
  { titre: 'Un livre qui n\'existe nulle part', auteur: 'NULLEPART Zéphyrin', edition: '', attendu: { source: null } },
];

const AUTEURS = [
  // (le vrai Victor Hugo est en tête depuis la demande précise du 14/12/2026 : avant, la BnF mettait son fils)
  { nom: 'HUGO Victor', attendu: { naissance: '26/02/1802', oeuvresMin: 20, wiki: true } },
  { nom: 'VERNE Jules', attendu: { naissance: '08/02/1828', oeuvresMin: 20, wiki: true } },
  { nom: 'NULLEPART Zéphyrin', attendu: { personnes: 0 } },
];

const FILMS = [
  { titre: 'NOSFERATU LE VAMPIRE', titreOriginal: 'Nosferatu, eine Symphonie des Grauens', annee: 1922, realisateurs: [{ prenom: 'Friedrich Wilhelm', nom: 'MURNAU' }], attendu: { titre: /Nosferatu/ } },
  { titre: 'LE KID', titreOriginal: 'The Kid', annee: 1921, realisateurs: [{ prenom: 'Charlie', nom: 'CHAPLIN' }], attendu: { titre: /Kid/ } },
  { titre: 'UN FILM QUI N\'EXISTE NULLE PART', annee: 2031, realisateurs: [{ prenom: 'Zéphyrin', nom: 'NULLEPART' }], attendu: { rien: true } },
];

const ALBUMS = [
  { artiste: 'ANTONIO VIVALDI', titre: 'LES QUATRE SAISONS', support: 'VINYLE33', morceaux: [], attendu: {} },
  { artiste: 'NULLEPART ZEPHYRIN', titre: 'UN ALBUM QUI N\'EXISTE PAS', support: 'CD', morceaux: [], attendu: { rien: true } },
];

module.exports = { LIVRES, AUTEURS, FILMS, ALBUMS };
