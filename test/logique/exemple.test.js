'use strict';
// Les tests publics : sur la bibliothèque d'exemple (des œuvres anciennes, des achats inventés).
// Les tests sur le tableur d'origine sont dans prive/test (jamais publiés).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('xlsx');
const { baseExemple, dossierTemporaire } = require('../aide');
const { ouvrirBase } = require('../../src/logique/base');
const { lireCatalogue } = require('../../src/logique/catalogue');
const L = require('../../src/logique/livres');
const S = require('../../src/logique/sauvegardes');
const { exporter } = require('../../src/logique/export');
const statistiques = require('../../src/logique/statistiques');
const betises = require('../../src/logique/betises');
const musique = require('../../src/logique/musique');
const films = require('../../src/logique/films');
const personnes = require('../../src/logique/personnes');
const { remplirExemple, donnees } = require('../exemple');

const idDe = (db, table, nom) => db.prepare(`SELECT id FROM ${table} WHERE nom = ?`).get(nom).id;
const tout = db => ({
  livres: db.prepare('SELECT * FROM livres ORDER BY id').all().map(r => ({ ...r })),
  auteurs: db.prepare('SELECT * FROM auteurs ORDER BY id').all().map(r => ({ ...r })),
});

test('la bibliothèque d\'exemple se remplit : ses livres, ses auteurs, ses disques et ses films', () => {
  const { db, rapport } = baseExemple('remplir');
  assert.equal(rapport.livres, donnees.livres.length);
  assert.deepEqual(rapport.parType, { papier: 70, numerique: 11, envie: 20 });
  assert.equal(rapport.albums, donnees.albums.length);
  assert.equal(rapport.films, donnees.films.length);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM genres').get().n, donnees.genres.length);
  // Un auteur absent de la liste des auteurs est créé avec le pays de son livre
  const natsume = db.prepare('SELECT a.*, p.nom AS pays FROM auteurs a JOIN pays p ON p.id = a.pays_id WHERE a.nom = ?').get('NATSUME Sōseki');
  assert.equal(natsume.pays, 'Japon');
  // L'import est la première ligne de l'historique : « Défaire » ne va jamais plus loin
  assert.equal(db.prepare('SELECT action FROM historique').get().action, 'import');
  // Une bibliothèque qui n'est pas vide ne se remplit pas
  assert.throws(() => remplirExemple(db), /pas vide/);
});

test('la place n° repart de 1 dans chaque pays de chaque genre, pour les livres papier seulement', () => {
  const { db } = baseExemple('places');
  const livres = lireCatalogue(db).livres;
  const parCase = new Map();
  for (const l of livres) {
    if (l.type !== 'papier') { assert.ok(!l.n || l.n.papier == null, `${l.titre} n'a pas de place`); continue; }
    const k = `${l.genreId}-${l.paysId}`;
    if (!parCase.has(k)) parCase.set(k, []);
    parCase.get(k).push(l.n.papier);
  }
  for (const [k, places] of parCase) assert.deepEqual(places, places.map((_, i) => i + 1), `les places de ${k} se suivent`);
  // Chez un même auteur, ses titres sont de A à Z
  const zola = livres.filter(l => l.auteur === 'ZOLA Émile' && l.type === 'papier').map(l => l.titre);
  assert.deepEqual(zola, ['Au Bonheur des Dames', 'Germinal', 'L\'Assommoir']);
});

test('ajouter un livre : l\'aperçu donne sa place avant de valider, puis « Défaire » remet tout comme avant', () => {
  const { db } = baseExemple('ajouter');
  const debut = tout(db);
  const romans = idDe(db, 'genres', 'Romans');
  const france = idDe(db, 'pays', 'France');
  const livre = { auteur: 'ZOLA Émile', titre: 'La Fortune des Rougon', genreId: romans, paysId: france, type: 'papier' };
  const apercu = L.apercuPlace(db, livre);
  assert.equal(apercu.complet, true);
  assert.equal(apercu.avant.auteur, 'ZOLA Émile', 'il se range parmi les titres de Zola');
  const { id } = L.ajouter(db, livre);
  const range = lireCatalogue(db).livres.find(l => l.id === id);
  assert.equal(range.n.papier, apercu.n);
  const r = L.defaire(db);
  assert.equal(r.action, 'ajout');
  assert.deepEqual(tout(db), debut);
});

test('« Je l\'ai acheté » sort un livre de la liste d\'envies, et se défait', () => {
  const { db } = baseExemple('achete');
  const nana = db.prepare('SELECT id FROM livres WHERE titre = ?').get('Nana').id;
  L.marquerAchete(db, nana, { type: 'papier', dateAchat: '2026-12-11', prix: 690 });
  const l = db.prepare('SELECT type, date_achat, prix_centimes FROM livres WHERE id = ?').get(nana);
  assert.equal(l.type, 'papier');
  assert.equal(l.date_achat, '2026-12-11');
  L.defaire(db);
  assert.equal(db.prepare('SELECT type FROM livres WHERE id = ?').get(nana).type, 'envie');
});

test('une sauvegarde, puis revenir à cette sauvegarde : rien n\'est perdu', async () => {
  const { db, chemin } = baseExemple('sauvegarde');
  const s = await S.sauvegarderPartout(db, 'manuelle', chemin);
  assert.ok(fs.existsSync(path.join(S.dossierLocal(chemin), s.nom)));
  const copie = ouvrirBase(path.join(S.dossierLocal(chemin), s.nom));
  assert.equal(copie.prepare('SELECT COUNT(*) AS n FROM livres').get().n, donnees.livres.length);
  copie.close();
});

test('l\'export vers un tableur contient tous les livres', () => {
  const { db } = baseExemple('export');
  const docs = dossierTemporaire('export-docs');
  const r = exporter(db, 'xlsx', docs);
  const wb = XLSX.readFile(r.fichier);
  const lignes = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }).filter(l => l.length);
  assert.equal(lignes.length - 1, donnees.livres.length);
});

test('« Mes statistiques » et « Le saviez-vous ? » se calculent sur l\'exemple', () => {
  const { db } = baseExemple('chiffres');
  const s = statistiques.calculer(db);
  assert.ok(s);
  const liste = betises.calculer(db, { aujourdhui: new Date('2026-12-11T12:00:00') });
  assert.ok(Array.isArray(liste) && liste.length > 5, 'plusieurs bêtises');
});

test('sa musique, ses films, et la fiche d\'une personne', () => {
  const { db } = baseExemple('medias');
  assert.ok(musique.compter(db));
  const chaplin = personnes.cinema(db, 'Charlie CHAPLIN');
  assert.equal(chaplin.realisation.length, 2);
  assert.equal(chaplin.roles.length, 2);
  const vivaldi = personnes.artiste(db, 'ANTONIO VIVALDI');
  assert.equal(vivaldi.albums.length, 1);
  assert.ok(films.lire(db));
});
