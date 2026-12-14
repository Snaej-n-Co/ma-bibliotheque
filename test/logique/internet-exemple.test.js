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

test('un livre très édité : ses éditions à la BnF par paquets de 50, puis celles de son année, et un résumé, avec sa source', async () => {
  // 474 éditions des « Misérables » : 200 d'un coup prenaient plus de 10 secondes, et la BnF semblait ne pas répondre ;
  // la BnF met les plus récentes en premier : son Folio de 1999 vient avec la demande des éditions de 1999
  const livre = { titre: 'Les Misérables', auteur: 'HUGO Victor', edition: 'Folio classique - 1999' };
  const t = rejouer();
  const r = await chercherEditions(t, livre);
  assert.equal(r.source, 'bnf');
  assert.equal(r.total, 474);
  assert.deepEqual([r.editions[0].collection, r.editions[0].annee, r.editions[0].probable], ['Folio', 1999, true]);
  const paquets = t.envoyees.filter(u => u.startsWith('https://catalogue.bnf.fr/'));
  assert.equal(paquets.length, 2);
  assert.match(decodeURIComponent(paquets[1]), /bib\.date all "1999"/);
  assert.ok(paquets.every(u => /maximumRecords=50(&|$)/.test(u)));
  const resume = await chercherResume(t, livre, r, null);
  assert.equal(resume.source.nom, 'BnF');
  assert.ok(resume.texte.length > 50);
});

test('un livre sans rien dans sa case « Édition » : un seul paquet (elle choisit dans la liste)', async () => {
  const t = rejouer();
  const r = await chercherEditions(t, { titre: 'Les Misérables', auteur: 'HUGO Victor', edition: '' });
  assert.ok(r.editions.length > 0);
  assert.equal(t.envoyees.filter(u => u.startsWith('https://catalogue.bnf.fr/')).length, 1);
});

test('un livre qui n\'existe nulle part : rien, sans erreur', async () => {
  const r = await chercherEditions(rejouer(), { titre: 'Un livre qui n\'existe nulle part', auteur: 'NULLEPART Zéphyrin', edition: '' });
  assert.equal(r.editions.length, 0);
});

test('un auteur : la bonne personne à la BnF, ce qu\'il a écrit (Wikidata), qui il est (Wikipédia)', async () => {
  const t = rejouer();
  const p = (await A.chercherPersonnes(t, 'VERNE Jules'))[0];
  assert.equal(p.naissance, '08/02/1828');
  const oeuvres = A.fusionnerOeuvres(await t.obtenirJson(A.adresseOeuvresBnf(p.ark)), await t.obtenirJson(A.adresseWikidata(p.idBnf)));
  assert.ok(oeuvres.length > 20);
  const { article } = A.lireWikidata(await t.obtenirJson(A.adresseWikidata(p.idBnf)));
  const wiki = A.lireWikipedia(await t.obtenirJson(A.adresseWikipedia(article)));
  assert.match(wiki.texte, /Jules Verne/);
});

test('HUGO Victor : le vrai en tête (la BnF le mettait 32e sur 32 avec « tous les mots », après 31 « Víctor Hugo »)', async () => {
  const t = rejouer();
  const liste = await A.chercherPersonnes(t, 'HUGO Victor');
  assert.equal(liste[0].naissance, '26/02/1802');
  assert.match(t.envoyees[0], /aut\.accesspoint%20adj%20%22hugo%20victor%22/);
  assert.equal(t.envoyees.length, 1, 'la demande précise a suffi');
  const personne = await A.chercherPersonnes(t, 'NULLEPART Zéphyrin');
  assert.deepEqual(personne, []);
  assert.match(t.envoyees.at(-1), /aut\.accesspoint%20all%20/, 'personne : la demande large, ensuite');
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
