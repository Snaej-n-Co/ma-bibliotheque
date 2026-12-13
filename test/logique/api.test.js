'use strict';
// Ce que l'écran peut demander : seulement ce qui est prévu, et des réglages contrôlés.

const test = require('node:test');
const assert = require('node:assert/strict');
const { ouvrirBase } = require('../../src/logique/base');
const { creerApi } = require('../../src/logique/api');

test('une bibliothèque vide s\'ouvre quand même, avec les réglages par défaut', () => {
  const api = creerApi(ouvrirBase(':memory:'));
  const d = api.demarrage();
  assert.deepEqual(d.livres, []);
  assert.deepEqual(d.compteurs, { papier: 0, numerique: 0, envie: 0 });
  assert.deepEqual(d.reglages, { taille: '1', filtre: 'tout', vue: 'classement', palette: 'verte' });
});

test('les réglages sont gardés, et une valeur inattendue est refusée', () => {
  const api = creerApi(ouvrirBase(':memory:'));
  api.changerReglage('taille', '3');
  api.changerReglage('filtre', 'papier');
  assert.deepEqual(api.demarrage().reglages, { taille: '3', filtre: 'papier', vue: 'classement', palette: 'verte' });
  assert.equal(api.changerReglage('filtre', 'envie').filtre, 'envie');
  assert.throws(() => api.changerReglage('taille', '9'));
  assert.throws(() => api.changerReglage('chemin', 'C:\\'));
  assert.throws(() => api.changerReglage('constructor', 'x'));
});

test('les couleurs de l\'écran : une palette prévue, ou 3 couleurs en #RRVVBB, rien d\'autre', () => {
  const api = creerApi(ouvrirBase(':memory:'));
  assert.equal(api.changerReglage('palette', 'bordeaux').palette, 'bordeaux');
  assert.throws(() => api.changerReglage('palette', 'rose-bonbon'));
  api.changerReglage('palette', 'perso');
  api.changerReglage('couleur-menu', '#44202A');
  api.changerReglage('couleur-action', '#7a2436');
  api.changerReglage('couleur-etiquette', '#D4B06A');
  const r = api.demarrage().reglages;
  assert.equal(r.palette, 'perso');
  assert.equal(r['couleur-menu'], '#44202A');
  assert.equal(r['couleur-action'], '#7a2436');
  for (const mauvais of ['red', '#FFF', '#12345G', 'url(x)', '#1234567', '']) {
    assert.throws(() => api.changerReglage('couleur-menu', mauvais), `refusé : ${mauvais}`);
  }
});

test('l\'écran ne peut appeler que les fonctions prévues', () => {
  const api = creerApi(ouvrirBase(':memory:'));
  const attendues = ['acheterMedia', 'ajouterLivre', 'ajouterMedia', 'apercuPlace', 'auteurEnvie', 'auteurInternetChercher', 'auteurInternetEffacer', 'auteurInternetGarder',
    'auteurInternetLire', 'auteurInternetProposer', 'betises', 'changerFiche', 'changerReglage', 'chercherAuteurs', 'choisirDossierSauvegarde',
    'choisirTableur', 'classementAjouter', 'classementChangerZone', 'classementDeplacer', 'classementRenommer', 'classementSupprimer', 'commencerVide', 'defaire',
    'demarrage', 'enregistrerOdg', 'etatSauvegardes', 'exporterTableur', 'films', 'formatAjouter', 'formatDeplacer', 'formatModifier', 'formatSupprimer',
    'garderBrouillon', 'historique', 'importerDepart', 'imprimer',
    'internetChercher', 'internetEffacer', 'internetEtat', 'internetGarder', 'internetProposer',
    'langueAjouter', 'langueChoisir', 'langueManquants', 'langueRetirer', 'langues',
    'lireAlbum', 'lireAuteur', 'lireFilm', 'lireLivre', 'listeSauvegardes',
    'marquerAchete', 'mediaImage', 'mediaImageChoisir', 'mediaImageColler', 'mediaImageEffacer', 'mediaInternetChercher', 'mediaInternetEffacer', 'mediaInternetGarder', 'mediaInternetProposer',
    'miseAJourChercher', 'miseAJourEtat', 'miseAJourInstaller', 'modeleChoisir', 'modeleEnregistrer', 'modeleRanger', 'modifierAuteur', 'modifierLivre', 'modifierMedia',
    'monnaieChoisir', 'montrerExport', 'montrerOdg', 'montrerRapport', 'musique', 'ouvrirOdg', 'personne', 'preparerRapport',
    'protegeAjouter', 'protegeChangerLivre', 'protegeImprimes', 'protegeLire', 'protegeLivre', 'protegeReglage',
    'protegeRetirer', 'protegeRetoucher', 'protegeVider', 'reprendreTableur',
    'restaurerSauvegarde', 'sauvegarderMaintenant', 'sauvegardesSurLeBureau', 'statistiques', 'supprimerLivre', 'supprimerMedia', 'texteIA', 'textesLangue'];
  assert.deepEqual(Object.keys(api).sort(), attendues.sort());
});

test('une erreur de saisie revient à l\'écran comme un message, sans rien casser', () => {
  const api = creerApi(ouvrirBase(':memory:'));
  assert.match(api.ajouterLivre({ titre: 'x' }).erreur, /Il manque le nom de l'auteur/);
  assert.equal(api.defaire().erreur, 'Il n\'y a plus rien à défaire.');
  assert.equal(api.demarrage().defaire, null);
  assert.deepEqual(api.historique(), []);
});
