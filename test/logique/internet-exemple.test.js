'use strict';
// Internet, rejoué sur des œuvres de la bibliothèque d'exemple : les vraies réponses enregistrées dans test/internet/
// (node outils/internet.js --enregistrer). Rien ne part sur Internet.

const test = require('node:test');
const assert = require('node:assert/strict');
const { creerTransport, REPONSES } = require('../../src/internet/transport');
const { chercherEditions, chercherResume } = require('../../src/internet/chercher');
const A = require('../../src/internet/auteurs');
const { creerMediaInternet } = require('../../src/logique/media-internet');
const { baseExemple } = require('../aide');

const rejouer = () => creerTransport({ mode: 'rejouer', dossier: [REPONSES] }); // seulement les réponses publiques

test('un livre : ses éditions (Open Library) et un résumé (Wikipédia), avec sa source', async () => {
  const livre = { titre: 'Les Misérables', auteur: 'HUGO Victor', edition: 'Folio classique - 1999' };
  const t = rejouer();
  const r = await chercherEditions(t, livre);
  assert.ok(r.editions.length > 0);
  const resume = await chercherResume(t, livre, r, null);
  assert.equal(resume.type, 'wikipedia');
  assert.match(resume.texte, /Victor Hugo/);
  assert.equal(resume.source.licence, 'CC BY-SA');
});

test('un livre qui n\'existe nulle part : rien, sans erreur', async () => {
  const r = await chercherEditions(rejouer(), { titre: 'Un livre qui n\'existe nulle part', auteur: 'NULLEPART Zéphyrin', edition: '' });
  assert.equal(r.editions.length, 0);
});

test('un auteur : la bonne personne à la BnF, ce qu\'il a écrit (Wikidata), qui il est (Wikipédia)', async () => {
  const t = rejouer();
  const p = A.lirePersonnes(await t.obtenir(A.adressePersonnes('VERNE Jules')), 'VERNE Jules')[0];
  assert.equal(p.naissance, '08/02/1828');
  const oeuvres = A.fusionnerOeuvres(await t.obtenirJson(A.adresseOeuvresBnf(p.ark)), await t.obtenirJson(A.adresseWikidata(p.idBnf)));
  assert.ok(oeuvres.length > 20);
  const { article } = A.lireWikidata(await t.obtenirJson(A.adresseWikidata(p.idBnf)));
  const wiki = A.lireWikipedia(await t.obtenirJson(A.adresseWikipedia(article)));
  assert.match(wiki.texte, /Jules Verne/);
});

test('un film de l\'exemple : trouvé sur Wikidata, avec sa durée, son genre et « Adapté de »', async () => {
  // Le film tel que l'outil l'a demandé en enregistrant (outils/internet-listes.js)
  const f = require('../../outils/internet-listes').FILMS[0];
  const { db } = baseExemple('internet-film');
  const id = Number(db.prepare('INSERT INTO films (sorte, realisateurs, titre, titre_original, annee, acteurs, type, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, \'[]\', \'possede\', \'x\', \'x\')')
    .run('film', JSON.stringify(f.realisateurs), f.titre, f.titreOriginal, f.annee).lastInsertRowid);
  const net = creerMediaInternet(db, rejouer());
  const r = await net.chercher('film', id);
  const i = r.candidats.findIndex(c => c.probable);
  assert.ok(i >= 0, 'le sien est reconnu');
  const p = await net.proposer('film', id, i);
  const infos = p.elements.find(e => e.cle === 'infos');
  assert.ok(infos.lignes.some(l => /Dracula/.test(l[1])), '« Adapté de » Dracula');
});
