'use strict';
// Le fichier des correspondances (son classement de départ) se lit sans erreur et ne se contredit pas.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { lireCorrespondances } = require('../../src/import/correspondances');
const { creerReconnaissance } = require('../../src/import/reconnaitre');
const { ouvrirBase } = require('../../src/logique/base');
const { cle } = require('../../src/logique/texte');
const { dossierTemporaire } = require('../aide');

test('son classement : 25 genres et 11 zones, dans l\'ordre de ses feuilles « récap »', () => {
  const c = lireCorrespondances();
  assert.equal(c.genres.length, 25);
  assert.equal(c.genres[0].nom, 'littér. générale');
  assert.equal(c.genres[3].nom, 'policier – espionnage');
  assert.equal(c.genres.at(-1).nom, 'divers');
  assert.deepEqual(c.zones.map(z => z.nom), [
    'Sans pays', 'France', 'Europe occidentale', 'Europe du Nord', 'Europe de l\'Est', 'Orient, Moyen-Orient, Israël',
    'Amérique du Nord', 'Amérique du Sud', 'Asie', 'Afrique noire', 'DOM-TOM, Océanie, îles diverses',
  ]);
  assert.deepEqual(c.types, { X: 'papier', N: 'numerique', O: 'envie' });
});

test('les pays de chaque zone sont dans l\'ordre de ses étagères', () => {
  const c = lireCorrespondances();
  const europe = c.zones.find(z => z.nom === 'Europe occidentale').pays.map(p => p.nom);
  assert.deepEqual(europe.slice(0, 4), ['Albanie', 'Allemagne', 'Autriche', 'Belgique']);
  const afrique = c.zones.find(z => z.nom === 'Afrique noire').pays.map(p => p.nom);
  assert.equal(afrique[0], 'divers pays d\'Afrique'); // « divers » d'abord, comme dans ses récap
});

test('un nom en double dans deux genres est refusé, avec la ligne en cause', () => {
  const f = path.join(dossierTemporaire('corr'), 'c.txt');
  fs.writeFileSync(f, '[GENRES]\npolicier\nespionnage = policier\n[ZONES ET PAYS]\nZONE : France\nFrance\n');
  assert.throws(() => lireCorrespondances(f), /deux genres/);
  fs.writeFileSync(f, '[GENRES]\npolicier\n[ZONES ET PAYS]\nFrance\n');
  assert.throws(() => lireCorrespondances(f), /ligne 4/);
});

test('ses façons d\'écrire les pays sont reconnues (y compris plusieurs pays : le premier)', () => {
  const db = ouvrirBase(':memory:');
  const c = lireCorrespondances();
  const insZ = db.prepare('INSERT INTO zones (nom, ordre, autres_noms) VALUES (?, ?, ?)');
  const insP = db.prepare('INSERT INTO pays (nom, zone_id, ordre, autres_noms) VALUES (?, ?, ?, ?)');
  const insG = db.prepare('INSERT INTO genres (nom, ordre, autres_noms) VALUES (?, ?, ?)');
  c.genres.forEach((g, i) => insG.run(g.nom, i, g.autres.join('|')));
  c.zones.forEach((z, i) => {
    const zid = Number(insZ.run(z.nom, i, z.autres.join('|')).lastInsertRowid);
    z.pays.forEach((p, j) => insP.run(p.nom, zid, j, p.autres.join('|')));
  });
  const reco = creerReconnaissance(db);
  const nom = id => db.prepare('SELECT nom FROM pays WHERE id = ?').get(id).nom;
  const cas = {
    USA: 'U.S.A.', 'Grande Bretagne': 'Grande-Bretagne', Ecosse: 'Grande-Bretagne', Rome: 'Italie',
    'Belgique – France': 'Belgique', 'France - G B': 'France', 'Serbie - Chili': 'Yougoslavie / Serbie / Croatie / Bosnie',
    Estonie: 'Lituanie / Lettonie / Estonie (pays baltes)', "Côte d'Ivoire": "Côte d'Ivoire", 'Côte d’Ivoire': "Côte d'Ivoire",
    '-': 'div. pays / sans nationalité', '': 'div. pays / sans nationalité', 'Viet-Nam': 'Viet Nam',
  };
  for (const [ecrit, attendu] of Object.entries(cas)) assert.equal(nom(reco.pays(ecrit).id), attendu, ecrit);
  assert.equal(reco.pays('Atlantide'), null);
  const genre = n => db.prepare('SELECT nom FROM genres WHERE id = ?').get(reco.genre(n)).nom;
  assert.equal(genre('espionnage'), 'policier – espionnage');
  assert.equal(genre('S-F'), 'fantastique – S-F');
  assert.equal(genre('manuel anglais'), 'guides / dico / manuels');
  assert.equal(genre('sc.po./socio/philo'), 'sc. po./socio/philo');
  assert.equal(cle('Grande-Bretagne'), cle('GRANDE bretagne'));
  db.close();
});
