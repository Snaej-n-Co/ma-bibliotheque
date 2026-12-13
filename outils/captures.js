'use strict';
// Les captures d'écran du README, sur la bibliothèque d'exemple (jamais sur de vraies données) :
//   node outils/captures.js [fr|en]      → docs/captures/<langue>-liste.png, -ajout.png, -chiffres.png
// La vraie fenêtre (Electron), à la taille d'un petit écran de portable (1366 × 689).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron: electron } = require('playwright');
const { ouvrirBase } = require('../src/logique/base');
const { remplirExemple } = require('../test/exemple');

const RACINE = path.join(__dirname, '..');
const SORTIE = path.join(RACINE, 'docs', 'captures');

async function principal(langue = 'fr') {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-biblio-captures-'));
  const chemin = path.join(dossier, 'bibliotheque.sqlite');
  const db = ouvrirBase(chemin);
  remplirExemple(db);
  db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('langue', ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur").run(langue);
  db.close();
  fs.mkdirSync(SORTIE, { recursive: true });
  const appli = await electron.launch({ args: [RACINE], env: { ...process.env, MA_BIBLIO_BASE: chemin, MA_BIBLIO_TEST: '1' } });
  try {
    const page = await appli.firstWindow();
    await page.setViewportSize({ width: 1366, height: 689 });
    await page.waitForSelector('h2.genre');
    await page.screenshot({ path: path.join(SORTIE, `${langue}-liste.png`) });
    await page.click('#btn-ajouter');
    await page.fill('#f-auteur', 'ZOLA Émile');
    await page.press('#f-auteur', 'Tab');
    await page.fill('#f-titre', 'La Fortune des Rougon');
    await page.press('#f-titre', 'Tab');
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SORTIE, `${langue}-ajout.png`) });
    await page.click('#f-annuler').catch(() => page.keyboard.press('Escape'));
    await page.waitForTimeout(300);
    await page.click('.onglet[data-vue="chiffres"]');
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SORTIE, `${langue}-chiffres.png`) });
    console.log(`Captures écrites dans ${SORTIE}`);
  } finally {
    await appli.close();
    fs.rmSync(dossier, { recursive: true, force: true });
  }
}

principal(process.argv[2]).catch(e => { console.error(e); process.exitCode = 1; });
