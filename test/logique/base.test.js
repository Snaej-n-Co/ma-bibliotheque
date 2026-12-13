'use strict';
// La base : les migrations numérotées, et la sauvegarde faite par SQLite.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { ouvrirBase, versionBase, sauvegarder } = require('../../src/logique/base');
const MIGRATIONS = require('../../src/logique/migrations');
const { dossierTemporaire } = require('../aide');

const DERNIERE = MIGRATIONS[MIGRATIONS.length - 1].numero;

test('les migrations sont numérotées 1, 2, 3… sans trou', () => {
  MIGRATIONS.forEach((m, i) => assert.equal(m.numero, i + 1));
});

test('une base neuve reçoit toutes les migrations et ses tables', () => {
  const db = ouvrirBase(':memory:');
  assert.equal(versionBase(db), DERNIERE);
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map(t => t.name);
  for (const t of ['auteurs', 'genres', 'historique', 'livres', 'pays', 'reglages', 'zones']) assert.ok(tables.includes(t), t);
  db.close();
});

test('rouvrir une base ne rejoue pas les migrations et ne perd rien', () => {
  const chemin = path.join(dossierTemporaire('base'), 'b.sqlite');
  let db = ouvrirBase(chemin);
  db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('taille', '2')").run();
  db.close();
  db = ouvrirBase(chemin);
  assert.equal(versionBase(db), DERNIERE);
  assert.equal(db.prepare("SELECT valeur FROM reglages WHERE cle = 'taille'").get().valeur, '2');
  db.close();
});

test('une base venue d\'une version plus récente est refusée, sans être abîmée', () => {
  const chemin = path.join(dossierTemporaire('base'), 'future.sqlite');
  const brute = new DatabaseSync(chemin);
  brute.exec(`PRAGMA user_version = ${DERNIERE + 1}`);
  brute.close();
  assert.throws(() => ouvrirBase(chemin), /version plus récente/);
});

test('un livre ne peut pas avoir un type inconnu', () => {
  const db = ouvrirBase(':memory:');
  db.exec(`INSERT INTO genres (id, nom, ordre) VALUES (1, 'g', 1);
           INSERT INTO zones (id, nom, ordre) VALUES (1, 'z', 1);
           INSERT INTO pays (id, nom, zone_id, ordre) VALUES (1, 'p', 1, 1);
           INSERT INTO auteurs (id, nom) VALUES (1, 'A');`);
  const ajouter = type => db.prepare(`INSERT INTO livres (auteur_id, titre, genre_id, pays_id, type, cree_le, modifie_le)
                                      VALUES (1, 't', 1, 1, ?, 'x', 'x')`).run(type);
  ajouter('papier');
  assert.throws(() => ajouter('cd'));
  db.close();
});

test('la sauvegarde est faite par SQLite, dans le dossier « Sauvegardes », et se relit', async () => {
  const chemin = path.join(dossierTemporaire('sauvegarde'), 'bibliotheque.sqlite');
  const db = ouvrirBase(chemin);
  db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('vue', 'auteurs')").run();
  const fichier = await sauvegarder(db, 'essai', chemin);
  db.close();
  assert.equal(path.basename(path.dirname(fichier)), 'Sauvegardes');
  assert.ok(fs.existsSync(fichier));
  const copie = new DatabaseSync(fichier);
  assert.equal(copie.prepare("SELECT valeur FROM reglages WHERE cle = 'vue'").get().valeur, 'auteurs');
  copie.close();
});
