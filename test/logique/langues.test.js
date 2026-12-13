'use strict';
// Les langues (version publique, étape P3) : les fichiers de langue, le choix de la langue, l'anglais complet,
// les dates et les prix, une langue ajoutée (et piégée), et une bibliothèque neuve (étape P4).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('xlsx');
const { ouvrirBase } = require('../../src/logique/base');
const { creerApi } = require('../../src/logique/api');
const langues = require('../../src/logique/langues');
const langue = require('../../src/interface/langue');
const dates = require('../../src/interface/dates');
const outil = require('../../outils/langue');
const { dossierTemporaire, baseExemple } = require('../aide');
const { ecrireModeleExemple } = require('../exemple');

// Chaque test remet le français à la fin (le moteur des langues est partagé par tout le processus)
const enFrancais = fn => async () => { try { await fn(); } finally { langue.definir('fr'); langue.definirMonnaie('EUR'); } };
const baseNeuve = nom => {
  const chemin = path.join(dossierTemporaire(nom), 'bibliotheque.sqlite');
  return { db: ouvrirBase(chemin), chemin };
};

test('la liste des textes livrée avec le logiciel est à jour (node outils/langue.js liste)', () => {
  const livree = JSON.parse(fs.readFileSync(path.join(outil.LANGUES, 'textes.json'), 'utf8'));
  assert.deepEqual([...livree].sort(), [...outil.textes().keys()].sort());
});

test('l\'anglais est complet, avec les mêmes {variables} que le français', () => {
  const r = outil.verifier(outil.lireDictionnaire('en'));
  assert.deepEqual(r.manquants, []);
  assert.deepEqual(r.variablesFausses.map(v => v.source), []);
});

test('la langue : celle choisie ; sinon le français pour une bibliothèque qui a des livres ; sinon celle de Windows', () => {
  const { db, chemin } = baseExemple('langue-active');
  assert.equal(langues.langueActive(db, chemin, ['en-US']), 'fr', 'ses livres restent en français');
  langues.choisir(db, chemin, 'en');
  assert.equal(langues.langueActive(db, chemin, ['fr-FR']), 'en');
  const neuve = baseNeuve('langue-neuve');
  assert.equal(langues.langueActive(neuve.db, neuve.chemin, ['en-GB', 'fr']), 'en');
  assert.equal(langues.langueActive(neuve.db, neuve.chemin, ['fr-CA']), 'fr');
  assert.equal(langues.langueActive(neuve.db, neuve.chemin, ['xx']), 'en', 'une langue qu\'on n\'a pas : l\'anglais');
  assert.equal(langues.langueActive(neuve.db, neuve.chemin, []), 'fr', 'sans Windows (les tests) : le français');
});

test('en anglais : les messages de la logique, les dates, les prix, les pluriels', enFrancais(() => {
  const { db } = baseNeuve('en');
  const api = creerApi(db, { preferencesLangue: ['en-US'], monnaieParDefaut: 'USD' });
  assert.equal(api.textesLangue().code, 'en');
  assert.equal(langue.t('Mes livres'), 'My books');
  assert.equal(langue.tn(1, '{n} livre', '{n} livres'), '1 book');
  assert.equal(langue.tn(1234, '{n} livre', '{n} livres'), '1,234 books');
  assert.equal(langue.prix(1250), '$12.50');
  assert.equal(dates.dateLongue('2019-03-14'), 'March 14, 2019');
  assert.equal(dates.ordinal(21), '21st');
  assert.match(api.ajouterLivre({ auteur: '', titre: '' }).erreur, /^[A-Z][a-z]/, 'un message d\'erreur en anglais');
  assert.doesNotMatch(api.ajouterLivre({ auteur: '', titre: '' }).erreur, /[éèàç]|\b(le|la|les|du)\b/i);
}));

test('en français, rien n\'a changé : les dates, les prix, les heures', enFrancais(() => {
  langue.definir('fr');
  assert.equal(langue.prix(1250), '12,50 €');
  assert.equal(langue.prix(2389373, { mode: 'arrondi' }), '23 894 €');
  assert.equal(dates.dateLongue('2019-03-01', { premier: true }), '1er mars 2019');
  assert.equal(dates.quand('2026-12-07T17:15:00', 'du'), 'du lundi 7 décembre 2026, 17 h 15');
  assert.equal(dates.quand('2026-12-07T17:15:00', 'court'), 'le 7 décembre 2026');
}));

test('ajouter une langue : un fichier vérifié et copié ; un fichier cassé ou piégé est refusé ou neutralisé', enFrancais(async () => {
  const dossier = dossierTemporaire('langue-ajout');
  const { db, chemin } = baseNeuve('langue-ajout');
  const pt = path.join(dossier, 'pt.json');
  fs.writeFileSync(pt, JSON.stringify({ _nom: 'Português', 'Mes livres': 'Os meus livros', 'Aide': '<img src=x onerror=alert(1)>Ajuda',
    '{n} livre|{n} livres': { one: '{n} livro', other: '{n} livros', piege: 'x' }, 'Réglages': 42 }));
  const api = creerApi(db, { chemin, preferencesLangue: ['fr'], choisirFichierLangue: async () => pt });
  const r = await api.langueAjouter();
  assert.equal(r.code, 'pt');
  assert.equal(r.nom, 'Português');
  assert.ok(r.manquants > 1000, 'presque tout manque : il s\'affichera en anglais');
  assert.ok(api.langues().liste.some(l => l.code === 'pt' && l.source === 'ajoutee'));
  api.langueChoisir('pt');
  assert.equal(langue.t('Mes livres'), 'Os meus livros');
  assert.equal(langue.t('Réglages'), 'Settings', 'un texte qui manque (ou qui n\'est pas du texte) : l\'anglais');
  assert.equal(langue.th('Aide'), '&lt;img src=x onerror=alert(1)&gt;Ajuda', 'une balise venue d\'un fichier reste du texte');
  // Un fichier cassé : un message clair, rien ne change
  const casse = path.join(dossier, 'de.json');
  fs.writeFileSync(casse, '{ "Mes livres": "Meine Bücher", }');
  const api2 = creerApi(db, { chemin, choisirFichierLangue: async () => casse });
  assert.match((await api2.langueAjouter()).erreur, /n'a pas pu être lu|could not be read|não/i);
  // Retirer la langue ajoutée : on revient à la langue de Windows (le français ici)
  api.langueRetirer('pt');
  assert.ok(!api.langues().liste.some(l => l.code === 'pt'));
}));

test('une bibliothèque neuve : vide, avec un classement d\'exemple dans sa langue', enFrancais(() => {
  const { db, chemin } = baseNeuve('neuve-vide');
  const api = creerApi(db, { chemin, preferencesLangue: ['en'], region: 'US' });
  const r = api.commencerVide();
  assert.ok(r.genres >= 10 && r.pays >= 40);
  const zones = db.prepare('SELECT nom FROM zones ORDER BY ordre').all().map(z => z.nom);
  assert.equal(zones[0], 'Americas', 'la zone de la personne d\'abord');
  assert.equal(db.prepare('SELECT nom FROM pays ORDER BY zone_id, ordre').get().nom, 'United States');
  assert.equal(db.prepare('SELECT nom FROM genres ORDER BY ordre').get().nom, 'Novels');
  assert.ok(api.commencerVide().erreur, 'une seule fois');
}));

test('le modèle rempli : lu d\'abord (rien n\'est écrit), puis rangé ; dans une bibliothèque pleine, une sauvegarde avant', enFrancais(async () => {
  const dossier = dossierTemporaire('modele-api');
  const rempli = ecrireModeleExemple(path.join(dossier, 'remplie.xlsx'));
  const { db, chemin } = baseExemple('modele-api');
  const api = creerApi(db, { chemin, preferencesLangue: ['fr'], choisirFichierModele: async () => rempli, documents: () => dossier });
  const lu = await api.modeleChoisir();
  assert.equal(lu.vide, false);
  assert.deepEqual([lu.rapport.livres, lu.rapport.albums, lu.rapport.films, lu.rapport.refusees.length], [101, 7, 8, 2]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM livres').get().n, 101, 'rien n\'est écrit avant « Ranger »');
  const r = await api.modeleRanger();
  assert.equal(r.livres, 101);
  assert.ok(require('../../src/logique/sauvegardes').liste(db, chemin).length >= 1, 'une sauvegarde a été faite avant');
  // Le modèle vide s'enregistre dans les Documents
  const m = api.modeleEnregistrer();
  assert.ok(fs.existsSync(path.join(dossier, m.nom)));
  assert.deepEqual(XLSX.readFile(path.join(dossier, m.nom)).SheetNames, ['Livres', 'Musique', 'Films', 'Comment remplir']);
  assert.match(api.texteIA().texte, /N'invente rien/);
}));

test('le tableur d\'origine choisi à la place du modèle est reconnu (son import à elle s\'en charge)', enFrancais(async () => {
  const dossier = dossierTemporaire('son-format');
  const f = path.join(dossier, 'sien.ods');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['x']]), 'biblio idéale alpha');
  XLSX.writeFile(wb, f);
  const { db, chemin } = baseNeuve('son-format');
  const api = creerApi(db, { chemin, choisirFichierModele: async () => f });
  const r = await api.modeleChoisir();
  assert.equal(r.sonFormat, true);
}));
