'use strict';
// Ses 4e de couverture (version 1.2), la vraie fenêtre : « Sauvegardes » → « Reprendre mes 4e de couverture », sur la bibliothèque
// d'exemple et des fichiers d'essai inventés : ce qui va se passer, « Oui », le texte dans la fiche du livre,
// « ↶ Défaire » ; au clavier ; en A++ sur son écran (1366 × 689), rien ne déborde.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { _electron: electron } = require('playwright');
const { baseExemple, dossierTemporaire } = require('../aide');
const { ecrireDossierEssai, TEXTES } = require('../fiches-4e-essai');

const RACINE = path.join(__dirname, '..', '..');
const PETIT_ECRAN = { width: 1366, height: 689 };

let appli = null;
let page = null;
const erreurs = [];

test.before(async () => {
  const { db, chemin } = baseExemple('fenetre-4e');
  db.close();
  const dossier = ecrireDossierEssai(path.join(dossierTemporaire('fenetre-4e-odt'), '4e de couverture'));
  appli = await electron.launch({
    args: [RACINE],
    env: { ...process.env, MA_BIBLIO_BASE: chemin, MA_BIBLIO_TEST: '1', MA_BIBLIO_DOSSIER_4E_TEST: dossier, MA_BIBLIO_DOCUMENTS: dossierTemporaire('fenetre-4e-docs') },
  });
  page = await appli.firstWindow();
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.setViewportSize(PETIT_ECRAN);
  await page.waitForSelector('h2.genre');
});

test.after(async () => { if (appli) await appli.close(); });

const deborde = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

test('« Sauvegardes » : le bloc « Vos 4e de couverture », puis ce qui va se passer, avant d\'écrire', async () => {
  await page.click('button[data-vue="sauvegardes"]');
  await page.waitForSelector('#vue-sauvegardes:not([hidden])');
  assert.match(await page.textContent('#f4e-carte'), /Vos 4e de couverture/);
  assert.equal(await page.textContent('#f4e-reprendre'), 'Reprendre mes 4e de couverture…');
  await page.click('#f4e-reprendre');
  await page.waitForSelector('#f4e-zone [data-action="f4e-oui"]');
  const texte = await page.textContent('#f4e-zone');
  assert.match(texte, /4 fichiers lus, 12 fiches/);
  assert.match(texte, /7 résumés vont être ajoutés/);
  assert.match(texte, /1 résumé que vous avez écrit ici ne change pas/);
  assert.match(texte, /1 fiche est presque sûre/);
  assert.match(texte, /2 fiches n'ont pas retrouvé leur livre/);
  assert.match(texte, /Le fichier « pas un document » n'a pas pu être lu/);
  assert.match(texte, /Une sauvegarde est faite juste avant/);
  // Le dossier est retenu ; « Annuler » n'écrit rien
  assert.match(await page.textContent('#f4e-dossier'), /Dossier : .*4e de couverture/);
  await page.click('#f4e-zone [data-action="f4e-non"]');
  assert.equal(await page.innerHTML('#f4e-zone'), '');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'f4e-reprendre');
});

test('au clavier : Entrée lit le dossier retenu, Échap ferme la question', async () => {
  assert.equal(await page.textContent('#f4e-reprendre'), 'Reprendre mes 4e de couverture', 'le dossier est retenu : plus de « … »');
  assert.equal(await page.isVisible('#f4e-autre'), true);
  await page.focus('#f4e-reprendre');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#f4e-zone [data-action="f4e-oui"]');
  await page.keyboard.press('Escape');
  assert.equal(await page.innerHTML('#f4e-zone'), '');
});

test('« Oui » : les résumés sont écrits ; « ↶ Défaire » le dit ; la sauvegarde d\'avant est dans la liste', async () => {
  await page.click('#f4e-reprendre');
  await page.click('#f4e-zone [data-action="f4e-oui"]');
  await page.waitForFunction(() => /maintenant dans vos livres/.test(document.querySelector('#f4e-zone').textContent));
  const texte = await page.textContent('#f4e-zone');
  assert.match(texte, /✓ 7 résumés sont maintenant dans vos livres/);
  assert.match(texte, /Dans le rapport : 1 fiche à vérifier et 2 fiches qui n'ont pas retrouvé leur livre/);
  assert.match(await page.textContent('#btn-defaire'), /↶ Défaire : vos 4e de couverture/);
  assert.match(await page.getAttribute('#btn-defaire', 'title'), /7 résumés/);
  await page.waitForFunction(() => /avant de reprendre vos 4e de couverture/.test(document.querySelector('#sauv-liste').textContent));
  assert.match(await page.textContent('#f4e-dossier'), /7 de vos livres ont déjà leur texte venu de vos fichiers/);
});

test('la fiche du livre : le texte, sa source, et ce qui arrive si elle le change', async () => {
  await page.fill('#q', 'notre-dame');
  await page.waitForFunction(() => /trouvés? pour/.test(document.querySelector('#resultat').textContent));
  await page.click('#liste button.titre-livre');
  await page.waitForSelector('#vue-fiche-livre:not([hidden])');
  assert.equal(await page.inputValue('#fiche-resume'), TEXTES.notreDame.join('\n'));
  const source = await page.textContent('#fiche-resume-source');
  assert.match(source, /Source du résumé : votre fichier « ROMANS FRANCE », repris le/);
  assert.match(source, /Si vous le changez ici, il devient le vôtre/);
  assert.equal(await page.isVisible('#fiche-internet-effacer'), false, 'ce n\'est pas une info d\'Internet');
  await page.keyboard.press('Escape');
});

test('« ↶ Défaire » : tous les résumés reviennent comme avant, en une fois, et le message est dans « Sauvegardes »', async () => {
  await page.click('#btn-defaire');
  await page.waitForSelector('#vue-sauvegardes:not([hidden])');
  await page.waitForFunction(() => /vos 4e de couverture sont retirées/.test(document.querySelector('#message-sauvegardes').textContent));
  await page.fill('#q', 'notre-dame');
  await page.waitForFunction(() => /trouvés? pour/.test(document.querySelector('#resultat').textContent));
  await page.click('#liste button.titre-livre');
  await page.waitForSelector('#vue-fiche-livre:not([hidden])');
  assert.equal(await page.inputValue('#fiche-resume'), '');
  await page.keyboard.press('Escape');
});

test('en A++ sur son écran : le bloc et la question tiennent, rien ne déborde sur le côté', async () => {
  await page.click('[data-taille="3"]');
  await page.click('button[data-vue="sauvegardes"]');
  await page.waitForSelector('#vue-sauvegardes:not([hidden])');
  await page.click('#f4e-reprendre');
  await page.waitForSelector('#f4e-zone [data-action="f4e-oui"]');
  assert.equal(await deborde(), false);
  const r = await page.evaluate(() => {
    const b = document.querySelector('#f4e-zone [data-action="f4e-oui"]').getBoundingClientRect();
    return { droite: b.right, largeur: innerWidth };
  });
  assert.ok(r.droite <= r.largeur, `le bouton « Oui » dépasse : ${Math.round(r.droite)} px pour ${r.largeur} px`);
  await page.click('#f4e-zone [data-action="f4e-non"]');
  await page.click('[data-taille="1"]');
  assert.deepEqual(erreurs, []);
});

test('après la mise à jour : « Nouveau : vos 4e de couverture… » une seule fois ; « Voir comment » mène au bloc', async () => {
  const { db, chemin } = baseExemple('fenetre-4e-nouveau');
  db.close();
  const lancer = () => electron.launch({ args: [RACINE], env: { ...process.env, MA_BIBLIO_BASE: chemin, MA_BIBLIO_TEST: '1', MA_BIBLIO_NOUVEAUTES_TEST: '1' } });
  let a = await lancer();
  try {
    const p = await a.firstWindow();
    await p.setViewportSize(PETIT_ECRAN);
    await p.waitForSelector('h2.genre');
    await p.waitForSelector('#message-haut [data-action="voir-4e"]');
    assert.match(await p.textContent('#message-haut'), /Nouveau : vos 4e de couverture écrites dans LibreOffice/);
    await p.click('#message-haut [data-action="voir-4e"]');
    await p.waitForSelector('#vue-sauvegardes:not([hidden])');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'f4e-reprendre');
  } finally {
    await a.close();
  }
  a = await lancer();
  try {
    const p = await a.firstWindow();
    await p.waitForSelector('h2.genre');
    await p.waitForTimeout(300);
    assert.equal(await p.$('#message-haut [data-action="voir-4e"]'), null, 'pas une deuxième fois');
  } finally {
    await a.close();
  }
});

test('« Vérifier mes 4e de couverture » : une fiche à la fois, chercher un livre, laisser de côté, « ↶ Défaire », Échap', async () => {
  const { db, chemin } = baseExemple('fenetre-4e-verifier');
  db.close();
  const dossier = ecrireDossierEssai(path.join(dossierTemporaire('fenetre-4e-verifier-odt'), '4e de couverture'));
  const a = await electron.launch({ args: [RACINE], env: { ...process.env, MA_BIBLIO_BASE: chemin, MA_BIBLIO_TEST: '1', MA_BIBLIO_DOSSIER_4E_TEST: dossier } });
  const erreursIci = [];
  try {
    const p = await a.firstWindow();
    p.on('pageerror', e => erreursIci.push(e.message));
    await p.setViewportSize(PETIT_ECRAN);
    await p.waitForSelector('h2.genre');
    await p.click('button[data-vue="sauvegardes"]');
    await p.click('#f4e-reprendre');
    await p.click('#f4e-zone [data-action="f4e-oui"]');
    await p.click('#f4e-zone [data-action="f4e-verifier"]');
    await p.waitForSelector('#vue-f4e [data-action="v-oui"]');
    // 1. La fiche presque sûre : le livre proposé, déjà coché
    assert.match(await p.textContent('.f4e-v-progression'), /Encore 3 fiches à vérifier/);
    assert.match(await p.textContent('#vue-f4e'), /BALZAC Honoré de \/ les illusions perdues de Lucien/);
    assert.match(await p.textContent('#vue-f4e'), /Le livre trouvé/);
    assert.equal(await p.textContent('[data-action="v-oui"]'), 'Oui, c\'est ce livre');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await p.click('[data-action="v-oui"]');
    await p.waitForFunction(() => /maintenant dans « Illusions perdues »/.test(document.querySelector('#f4e-v-message').textContent));
    assert.equal(await p.evaluate(() => window.scrollY), 0, 'la page est remontée : le message et la fiche suivante sont en vue');
    assert.match(await p.textContent('#btn-defaire'), /Défaire le choix/);
    // 2. L'auteur pas reconnu : la recherche est ouverte d'elle-même ; « Oui » attend qu'un livre soit coché
    assert.match(await p.textContent('#vue-f4e'), /DUPONT Jean \/ Un livre inconnu/);
    assert.equal(await p.isVisible('#f4e-v-q'), true);
    assert.equal(await p.isDisabled('[data-action="v-oui"]'), true);
    assert.equal(await p.isVisible('#f4e-v-indice'), true);
    await p.waitForSelector('#f4e-v-resultats p'); // la recherche est faite toute seule, avec le titre de la fiche
    await p.fill('#f4e-v-q', 'contemplations');
    await p.press('#f4e-v-q', 'Enter');
    await p.click('#f4e-v-resultats [data-action="v-prendre"]');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.action), 'v-oui');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => /maintenant dans « Les Contemplations »/.test(document.querySelector('#f4e-v-message').textContent));
    // 3. Le titre pas reconnu : les livres de cet auteur, aucun coché ; « Laisser de côté »
    assert.match(await p.textContent('#vue-f4e'), /HUGO Victor \/ La légende des siècles/);
    assert.match(await p.textContent('#vue-f4e'), /Les livres de cet auteur/);
    assert.match(await p.textContent('#vue-f4e'), /Il a déjà un résumé écrit par vous : il sera gardé/, 'Les Misérables');
    await p.click('[data-action="v-laisser"]');
    await p.waitForFunction(() => /Toutes vos fiches sont vérifiées/.test(document.querySelector('#f4e-v-contenu').textContent));
    // « ↶ Défaire » : la fiche laissée revient, on reste sur l'écran
    await p.click('#btn-defaire');
    await p.waitForFunction(() => /le choix pour la fiche/.test(document.querySelector('#f4e-v-message').textContent));
    assert.equal(await p.isVisible('#vue-f4e'), true);
    assert.match(await p.textContent('#vue-f4e'), /HUGO Victor \/ La légende des siècles/);
    // « Passer » : la fiche revient après les autres (ici, c'est la seule) ; la page est remontée
    await p.click('[data-action="v-passer"]');
    await p.waitForFunction(() => /est passée : elle reviendra après les autres/.test(document.querySelector('#f4e-v-message').textContent));
    assert.match(await p.textContent('#f4e-v-contenu'), /vous l'aviez passée/);
    assert.match(await p.textContent('.f4e-v-progression'), /passées : 1/);
    assert.equal(await p.evaluate(() => window.scrollY), 0);
    // Échap : « Sauvegardes », sur le bloc, avec une phrase qui dit que ses choix sont gardés
    await p.keyboard.press('Escape');
    await p.waitForSelector('#vue-sauvegardes:not([hidden])');
    await p.waitForFunction(() => /Vos choix sont gardés/.test(document.querySelector('#f4e-zone').textContent));
    assert.match(await p.textContent('#f4e-zone'), /Il reste 1 fiche à vérifier/);
    // En A++ : rien ne déborde, le bouton « Vérifier les fiches une à une… » est là
    await p.click('[data-taille="3"]');
    await p.click('#f4e-verifier');
    await p.waitForSelector('#vue-f4e [data-action="v-oui"]');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    assert.deepEqual(erreursIci, []);
  } finally {
    await a.close();
  }
});

test('« Chercher » trouve aussi dans les résumés ; « Raccourcir le texte du dos » d\'un protège-livre', async () => {
  const { db, chemin } = baseExemple('fenetre-4e-ter');
  db.close();
  const a = await electron.launch({ args: [RACINE], env: { ...process.env, MA_BIBLIO_BASE: chemin, MA_BIBLIO_TEST: '1' } });
  const erreursIci = [];
  try {
    const p = await a.firstWindow();
    p.on('pageerror', e => erreursIci.push(e.message));
    await p.setViewportSize(PETIT_ECRAN);
    await p.waitForSelector('h2.genre');
    // « valjean » n'est dans aucun titre, mais dans le résumé des Misérables : le bloc est ouvert
    await p.fill('#q', 'valjean');
    await p.waitForSelector('#dans-resumes:not([hidden]) details[open]');
    assert.match(await p.textContent('#dans-resumes summary'), /Mais « valjean » est dans le résumé de 1 livre/);
    assert.equal(await p.textContent('#dans-resumes mark'), 'Valjean');
    await p.click('#dans-resumes button.titre-livre');
    await p.waitForSelector('#vue-fiche-livre:not([hidden])');
    assert.match(await p.textContent('#vue-fiche-livre'), /Les Misérables/);
    await p.keyboard.press('Escape');
    // Une autre recherche, puis plus rien quand on efface : le bloc des résumés disparaît
    await p.fill('#q', 'jean');
    await p.waitForFunction(() => /trouvés? pour « jean »/.test(document.querySelector('#resultat').textContent));
    await p.fill('#q', '');
    await p.waitForFunction(() => document.querySelector('#dans-resumes').hidden);
    // Un résumé très long sur un livre de poche : trop long pour le dos
    const id = await p.evaluate(async () => {
      const r = await window.biblio.appeler('chercherResumes', 'valjean');
      const nd = (await window.biblio.appeler('fiches4eChercherLivres', 'notre dame paris'))[0].id;
      await window.biblio.appeler('changerFiche', nd, { resume: Array.from({ length: 60 }, (_, i) => `Le paragraphe ${i + 1} de ce très long résumé.`).join('\n') });
      await window.biblio.appeler('protegeAjouter', [nd]);
      return r.total ? nd : null;
    });
    assert.ok(id);
    await p.click('button[data-vue="protege"]');
    await p.waitForSelector('#vue-protege [data-action="raccourcir"]');
    assert.match(await p.textContent('#vue-protege'), /Le résumé est trop long pour le dos : il est coupé\. \(\d+ lignes de trop\)/);
    assert.match(await p.textContent('#pl-resume-dos-etat'), /Encore \d+ lignes de trop pour le dos/);
    await p.click('#vue-protege [data-action="raccourcir"]');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'pl-resume-dos');
    await p.fill('#pl-resume-dos', 'Paris, 1482 : un résumé raccourci pour le dos.');
    await p.waitForFunction(() => /Le texte tient au dos/.test(document.querySelector('#pl-resume-dos-etat').textContent));
    await p.press('#pl-resume-dos', 'Tab'); // la retouche est gardée en quittant la case
    await p.waitForSelector('#vue-protege [data-action="remettre"][data-cle="resumeDos"]');
    assert.match(await p.textContent('#vue-protege'), /Raccourci pour ce protège-livre : le résumé de la fiche ne change pas/);
    const resume = await p.evaluate(async nd => (await window.biblio.appeler('lireLivre', nd)).resume, id);
    assert.match(resume, /Le paragraphe 60/, 'le résumé de la fiche est entier');
    assert.deepEqual(erreursIci, []);
  } finally {
    await a.close();
  }
});
