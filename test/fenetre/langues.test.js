'use strict';
// La vraie fenêtre d'un nouveau venu, en anglais (version publique, étapes P3 à P5) : le premier lancement, une
// bibliothèque vide avec un classement d'exemple, le menu sans un mot de français, « Settings » et « Help ».

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { _electron: electron } = require('playwright');
const { dossierTemporaire } = require('../aide');

const RACINE = path.join(__dirname, '..', '..');
let appli = null;
let page = null;
const erreurs = [];
const FRANCAIS = /\b(vous|votre|vos|les|des|une|avec|pour|dans|livres?|réglages|aide|sauvegardes?)\b|[éèàçùâêîôû]/i;

test.before(async () => {
  const dossier = dossierTemporaire('fenetre-anglais');
  appli = await electron.launch({ args: [RACINE], env: { ...process.env, MA_BIBLIO_BASE: path.join(dossier, 'bibliotheque.sqlite'),
    MA_BIBLIO_TEST: '1', MA_BIBLIO_LANGUES: 'en-US', MA_BIBLIO_DEPART: 'aucun', MA_BIBLIO_BUREAU_TEST: dossier } });
  page = await appli.firstWindow();
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.setViewportSize({ width: 1366, height: 689 });
});

test.after(async () => { if (appli) await appli.close(); });

test('le premier lancement d\'un nouveau venu : en anglais, avec 3 façons de commencer', async () => {
  await page.waitForSelector('.gros-choix');
  const texte = await page.textContent('#bienvenue-contenu');
  assert.match(texte, /How would you like to start\?/);
  assert.match(texte, /With an empty library/);
  assert.match(texte, /I have filled in the spreadsheet template/);
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
});

test('« With an empty library » : un classement d\'exemple en anglais, puis la liste et un menu sans un mot de français', async () => {
  await page.click('.gros-choix[data-modele-action="vide"]');
  await page.waitForSelector('[data-action="bienvenue-suite"]');
  assert.match(await page.textContent('#bienvenue-contenu'), /Your library is ready/);
  const menu = await page.$$eval('aside.reliure button', b => b.map(x => x.textContent.trim()).filter(Boolean));
  for (const m of menu) assert.doesNotMatch(m, FRANCAIS, `« ${m} » est en anglais`);
});

test('« Settings » : la langue et la monnaie ; « Help » : chercher une mise à jour', async () => {
  await page.evaluate(() => { document.body.classList.remove('premier-lancement'); });
  await page.click('.onglet[data-vue="reglages"]');
  await page.waitForSelector('.reglage-langue');
  assert.match(await page.textContent('.reglage-langue'), /Language and currency/);
  assert.match(await page.textContent('.reglage-langue'), /USD/);
  await page.click('.onglet[data-vue="aide"]');
  await page.waitForSelector('#mise-a-jour-zone button');
  assert.match(await page.textContent('#carte-mise-a-jour'), /Check for an update/);
});

test('« Add a film » : une erreur s\'affiche en anglais sous la case à corriger, même un message qui contient un nombre', async () => {
  await page.click('.onglet[data-vue="films"]');
  await page.click('#btn-ajouter');
  await page.waitForSelector('#fm-titre');
  await page.fill('#fm-titre', 'Zelig');
  await page.fill('#fm-annee', '19');
  await page.click('#form-media button[type="submit"]');
  await page.waitForSelector('#fm-erreur-champ');
  const sousAnnee = await page.$eval('#fm-erreur-champ', p => p.closest('.champ').contains(document.getElementById('fm-annee')));
  assert.ok(sousAnnee, 'le message est sous « Year »');
  assert.doesNotMatch(await page.textContent('#fm-erreur-champ'), FRANCAIS);
  await page.fill('#fm-annee', '1983');
  await page.fill('#fm-acteurs', Array.from({ length: 41 }, (_, i) => `Actor ${i}`).join('\n'));
  await page.click('#form-media button[type="submit"]');
  await page.waitForFunction(() => document.getElementById('fm-erreur-champ')?.closest('.champ')?.contains(document.getElementById('fm-acteurs')));
  assert.match(await page.textContent('#fm-erreur-champ'), /40/);
  assert.equal(await page.isHidden('#fm-erreurs-bas'), true, 'rien en bas du formulaire');
  await page.click('[data-form-media="annuler"]');
});

test('aucune erreur dans la page', () => {
  assert.deepEqual(erreurs, []);
});
