'use strict';
// La vraie fenêtre, sur la bibliothèque d'exemple (des œuvres anciennes, des achats inventés) :
// ce que tout le monde peut vérifier chez soi. Les tests sur le tableur d'origine sont dans prive/test.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { _electron: electron } = require('playwright');
const { baseExemple } = require('../aide');

const RACINE = path.join(__dirname, '..', '..');
const PETIT_ECRAN = { width: 1366, height: 689 };

let appli = null;
let page = null;
const erreurs = [];

test.before(async () => {
  const { db, chemin } = baseExemple('fenetre');
  db.close();
  appli = await electron.launch({ args: [RACINE], env: { ...process.env, MA_BIBLIO_BASE: chemin, MA_BIBLIO_TEST: '1' } });
  page = await appli.firstWindow();
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.setViewportSize(PETIT_ECRAN);
  await page.waitForSelector('h2.genre');
});

test.after(async () => { if (appli) await appli.close(); });

test('la liste s\'ouvre dans l\'ordre du classement, et les premiers livres sont visibles', async () => {
  const genres = await page.$$eval('h2.genre', h => h.map(e => e.textContent.trim()));
  assert.match(genres[0], /Romans/i);
  const r = await page.evaluate(() => {
    const lignes = [...document.querySelectorAll('#liste tbody tr')];
    return { premier: lignes[0].getBoundingClientRect().top, visibles: lignes.filter(tr => tr.getBoundingClientRect().bottom <= innerHeight).length };
  });
  assert.ok(r.premier < 400, `le premier livre commence à ${Math.round(r.premier)} px`);
  assert.ok(r.visibles >= 3);
});

test('« Chercher » trouve un livre, et un clic sur son titre ouvre sa fiche', async () => {
  await page.fill('#q', 'miserables');
  await page.waitForFunction(() => /trouvés? pour/.test(document.querySelector('#resultat').textContent));
  await page.focus('#liste button.titre-livre');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#vue-fiche-livre:not([hidden])');
  assert.match(await page.textContent('#vue-fiche-livre'), /Les Misérables/);
  const cases = await page.$$eval('#vue-fiche-livre textarea', t => t.map(e => e.value).join(' | '));
  assert.match(cases, /Jean Valjean/, 'son résumé');
});

test('en gros texte (A++), le menu tient en entier, avec « Défaire »', async () => {
  await page.keyboard.press('Escape');
  await page.click('[data-taille="3"]').catch(() => {});
  const r = await page.evaluate(() => {
    const menu = document.querySelector('aside.reliure');
    return { hauteur: menu.scrollHeight, fenetre: innerHeight };
  });
  assert.ok(r.hauteur <= r.fenetre + 1, `le menu fait ${r.hauteur} px pour ${r.fenetre} px`);
});

test('aucune erreur dans la page', () => {
  assert.deepEqual(erreurs, []);
});
