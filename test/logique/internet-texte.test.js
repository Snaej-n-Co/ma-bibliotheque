'use strict';
// Ce qui est envoyé à la BnF et la façon de reconnaître son édition : des règles simples, sans Internet.

const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../src/internet/texte');
const bnf = require('../../src/internet/bnf');

test('le n° de tome ne part pas dans la demande d\'un livre (la plupart des notices ne l\'ont pas dans leur titre)', () => {
  assert.equal(T.titreDuLivre('Les misérables - tome I'), 'Les misérables');
  assert.equal(T.titreDuLivre('Les Rougon-Macquart - t. 2'), 'Les Rougon-Macquart');
  assert.equal(T.titreDuLivre('Mémoires, volume 3'), 'Mémoires');
  assert.equal(T.titreDuLivre('Pedigree – 10/1948'), 'Pedigree');
  assert.equal(T.titreDuLivre('Le tome des tomes'), 'Le tome des tomes');
  assert.equal(T.titreDuLivre('Atome 3'), 'Atome 3');
  assert.deepEqual(T.motsDuTitre('Les misérables - tome I'), ['les', 'miserables']);
  assert.match(decodeURIComponent(bnf.adresse('Les misérables - tome I', 'HUGO Victor')), /bib\.title all "les miserables" and/);
  assert.equal(T.titrePrincipal('KILL BILL VOL. 2'), 'KILL BILL VOL. 2', 'les films gardent leur « vol. 2 »');
});

test('sa case « Édition » : un numéro qui ressemble à une année, avant la vraie date, compte aussi comme numéro', () => {
  assert.deepEqual(T.lireEdition('le livre de poche - 2025 - juillet 2005'), { annee: 2005, nombres: ['2025'], mots: ['livre', 'poche'] });
  assert.deepEqual(T.lireEdition('gallimard - folio - 5981 – décembre 2015'), { annee: 2015, nombres: ['5981'], mots: ['gallimard', 'folio'] });
});

test('les éditions par paquets : 50 à la fois, et les éditions d\'une année seulement si on le demande', () => {
  const u = decodeURIComponent(bnf.adresse('Les Misérables', 'HUGO Victor'));
  assert.match(u, /maximumRecords=50$/);
  assert.match(decodeURIComponent(bnf.adresse('Les Misérables', 'HUGO Victor', { debut: 51 })), /maximumRecords=50&startRecord=51$/);
  assert.match(decodeURIComponent(bnf.adresse('Les Misérables', 'HUGO Victor', { annee: 1985 })), /and bib\.date all "1985" and/);
  assert.doesNotMatch(decodeURIComponent(bnf.adresse('Les Misérables', 'HUGO Victor', { annee: '19"85' })), /bib\.date/);
});

test('son édition reconnue : un tome d\'une suite « 964-968 » a bien son numéro 968', () => {
  const notice = (editeur, collection, numero, annee) => ({ ark: `ark:/${numero}-${annee}`, titre: 'Les misérables', langue: 'fre', illustre: false,
    auteurs: [{ nom: 'Hugo', prenom: 'Victor', role: '070' }], editeur, collection, numero, annee });
  const livre = { titre: 'Les misérables - tome III', auteur: 'HUGO Victor', edition: 'le livre de poche - 968 – octobre 1985' };
  const r = bnf.sesEditions([notice('Nathan', 'Nathan poche', '38', 1985), notice('Librairie générale française', 'Le Livre de poche', '964-968', 1985)], livre);
  assert.equal(r[0].numero, '964-968');
  assert.deepEqual(r[0].raisons, ['même collection', 'même numéro', 'même année']);
  assert.equal(r[0].probable, true);
  assert.equal(r[1].probable, false);
});

test('« poche » seul ne fait pas « même collection », et une seule édition est « sûrement la vôtre », même après plusieurs paquets', () => {
  const notice = (editeur, collection, numero, annee) => ({ ark: `ark:/${collection}-${numero}-${annee}`, titre: 'Le tour du monde en 80 jours', langue: 'fre',
    illustre: false, auteurs: [{ nom: 'Verne', prenom: 'Jules', role: '070' }], editeur, collection, numero, annee });
  const livre = { titre: 'Le tour du monde en 80 jours', auteur: 'VERNE Jules', edition: 'le livre de poche - 2025 - juillet 2005' };
  const nathan = notice('Nathan', 'Nathan poche', '38', 2005);
  const premier = bnf.sesEditions([nathan, notice('Hetzel', '', '', 1873)], livre);
  assert.deepEqual(premier[0].raisons, ['même année'], 'Nathan poche : seulement la même année');
  // Le paquet suivant apporte son Livre de poche n° 2025 (imprimé en 1988) : lui seul est marqué
  const ldp = notice('Librairie générale française', 'Le Livre de poche', '2025', 1988);
  const r = bnf.sesEditions([nathan, notice('Hetzel', '', '', 1873), ldp], livre);
  assert.equal(r[0], ldp);
  assert.deepEqual(r[0].raisons, ['même collection', 'même numéro', 'une autre impression (la vôtre : 2005)']);
  assert.deepEqual(r.filter(x => x.probable), [ldp]);
  // Un mot qui distingue suffit toujours (« folio », « gallimard »)
  const folio = bnf.sesEditions([notice('Gallimard', 'Folio', '2', 1971)], { ...livre, edition: 'folio - 2 - 1971' });
  assert.deepEqual(folio[0].raisons, ['même collection', 'même numéro', 'même année']);
});
