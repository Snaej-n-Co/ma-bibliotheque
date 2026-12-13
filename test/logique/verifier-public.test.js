'use strict';
// « Rien de privé » dans ce qui serait publié (outils/verifier-public.js).

const test = require('node:test');
const assert = require('node:assert/strict');
const { verifier } = require('../../outils/verifier-public');

test('rien de privé dans ce qui serait publié : ni tableur, ni base, ni adresse e-mail, ni mot de la liste privée', () => {
  const problemes = verifier();
  assert.deepEqual(problemes.map(p => `${p.fichier}${p.ligne ? `:${p.ligne}` : ''} : ${p.raison}`), []);
});

test('la vérification attrape bien un tableur, une base et une adresse e-mail', () => {
  const p = verifier({ fichiers: ['docs/cadrage/donnees/x.ods', 'a.sqlite', 'prive/notes.md', 'modele/modele.xlsx'], enAttente: [] });
  assert.deepEqual(p.map(x => x.fichier), ['docs/cadrage/donnees/x.ods', 'a.sqlite', 'prive/notes.md']);
});
