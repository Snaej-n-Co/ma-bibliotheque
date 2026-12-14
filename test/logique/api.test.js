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
    'auteurInternetLire', 'auteurInternetProposer', 'betises', 'changerFiche', 'changerReglage', 'chercherAuteurs', 'chercherResumes', 'choisirDossierSauvegarde',
    'choisirTableur', 'classementAjouter', 'classementChangerZone', 'classementDeplacer', 'classementRenommer', 'classementSupprimer', 'commencerVide', 'defaire',
    'demarrage', 'enregistrerOdg', 'etatSauvegardes', 'exporterTableur', 'fiches4eAVerifier', 'fiches4eChercherLivres', 'fiches4eChoisir', 'fiches4eEcrire', 'fiches4eEtat', 'fiches4eLire', 'fiches4eMontrerRapport', 'fiches4ePasser', 'films', 'formatAjouter', 'formatDeplacer', 'formatModifier', 'formatSupprimer',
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

test('une erreur de saisie d\'un album ou d\'un film dit aussi quelle case corriger, dans toutes les langues', () => {
  for (const code of ['fr', 'en']) {
    const api = creerApi(ouvrirBase(':memory:'), { preferencesLangue: [code] });
    const sansTitre = api.ajouterMedia('film', { titre: '', realisateurs: [] });
    assert.equal(sansTitre.champ, 'titre', code);
    if (code === 'en') assert.doesNotMatch(sansTitre.erreur, /Il manque/, 'le message est dans la langue choisie');
    assert.equal(api.ajouterMedia('film', { titre: 'X', annee: '19' }).champ, 'annee', code);
    const acteurs = Array.from({ length: 41 }, (_, i) => `Acteur ${i}`).join('\n');
    assert.equal(api.ajouterMedia('film', { titre: 'X', acteurs }).champ, 'acteurs', code);
    assert.equal(api.ajouterMedia('film', { titre: 'X', realisateurs: [{ prenom: 'A', nom: 'B'.repeat(101) }] }).champ, 'realisateurs', code);
    assert.equal(api.ajouterMedia('film', { titre: 'X', dateAchat: '2026-13-45' }).champ, 'dateAchat', code);
    assert.equal(api.ajouterMedia('film', { titre: 'X', dateAchat: '2999-01-01' }).champ, 'dateAchat', code);
    assert.equal(api.ajouterMedia('film', { titre: 'X', dateAchat: '2026-02-30' }).champ, 'dateAchat', code);
    assert.equal(api.ajouterMedia('album', { artiste: '', titre: '' }).champ, 'artiste', code);
    assert.equal(api.ajouterMedia('album', { artiste: 'A', titre: 'B', genreId: '' }).champ, 'genreId', code);
    assert.equal(api.ajouterMedia('album', { artiste: 'A', titre: 'B', morceaux: 'x'.repeat(301) }).champ, 'morceaux', code);
  }
  creerApi(ouvrirBase(':memory:'), { preferencesLangue: ['fr'] }); // la suite des tests en français
});

test('les 3 formats de départ suivent la langue choisie dans « Réglages », sauf celui qu\'elle a renommé', () => {
  const db = ouvrirBase(':memory:');
  const api = creerApi(db, { preferencesLangue: ['fr'] });
  const noms = () => db.prepare('SELECT nom FROM formats ORDER BY id').all().map(f => f.nom);
  assert.deepEqual(noms(), ['Poche', 'Grand format', 'Bande dessinée']);
  db.prepare("UPDATE formats SET nom = 'Mes BD' WHERE id = 3").run();
  assert.equal(api.langueChoisir('en').code, 'en');
  assert.deepEqual(noms(), ['Paperback', 'Large format', 'Mes BD']);
  assert.equal(api.langueChoisir('fr').code, 'fr');
  assert.deepEqual(noms(), ['Poche', 'Grand format', 'Mes BD']);
});
