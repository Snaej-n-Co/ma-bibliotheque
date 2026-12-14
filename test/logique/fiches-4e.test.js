'use strict';
// Ses 4e de couverture (version 1.2), reprises de ses fichiers LibreOffice. Sur la bibliothèque d'exemple et des
// fichiers d'essai inventés (test/fiches-4e-essai.js) : la lecture, les livres retrouvés, ce qui va se passer,
// l'écriture, relancer, ses résumés jamais remplacés, Internet, « Défaire », la sauvegarde avant, le rapport.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { baseExemple, dossierTemporaire } = require('../aide');
const { ecrireDossierEssai, odt, TEXTES } = require('../fiches-4e-essai');
const f4 = require('../../src/logique/fiches-4e');
const L = require('../../src/logique/livres');
const { creerApi } = require('../../src/logique/api');

const idDe = (db, titre) => db.prepare('SELECT id FROM livres WHERE titre = ?').get(titre).id;
const livre = (db, titre) => db.prepare('SELECT * FROM livres WHERE titre = ?').get(titre);

async function preparer(nom, options) {
  const { db, chemin } = baseExemple(nom);
  const dossier = ecrireDossierEssai(path.join(dossierTemporaire(`${nom}-odt`), '4e de couverture'), options);
  return { db, chemin, dossier, lecture: await f4.lireDossier(dossier) };
}

test('reconnaître une ligne « AUTEUR Prénom / titre », surlignée ou non', () => {
  assert.ok(f4.estEntete('A.D.G./ les panadeux', false));
  assert.ok(f4.estEntete('ZOLA Émile/ germinal', false));
  assert.ok(f4.estEntete('CAILLOIS Roger : L’homme et le sacré', true), 'jaune, avec « : »');
  assert.ok(f4.estEntete('anonyme / la chanson de Roland', true), 'jaune, avec « / »');
  assert.ok(!f4.estEntete("L'Amour fou est un récit écrit entre 1934 et 1936, et publié en 1937.", true), 'une phrase surlignée');
  assert.ok(!f4.estEntete('Le Testament français est un roman publié en 1995.', false));
  assert.deepEqual(f4.couper('HUGO Victor / Les Misérables'), ['HUGO Victor', 'Les Misérables']);
  assert.deepEqual(f4.couper('ENARD Mathias : Parle-leur de batailles'), ['ENARD Mathias', 'Parle-leur de batailles']);
  assert.equal(f4.ressemblance('abcd', 'abcd'), 1);
  assert.equal(f4.ressemblance('abcd', 'bcde'), 0.75);
  assert.equal(f4.ressemblance('abc', 'xyz'), 0);
});

test('lire un dossier : les sous-dossiers, les fiches, le texte sur plusieurs paragraphes, un fichier illisible', async () => {
  const { lecture } = await preparer('4e-lire');
  assert.equal(lecture.fichiers, 4);
  assert.deepEqual(lecture.illisibles, ['pas un document']);
  assert.equal(lecture.fiches.length, 12);
  const parEntete = Object.fromEntries(lecture.fiches.map(f => [f.entete, f]));
  const nd = parEntete['HUGO Victor / notre-dame de paris'];
  assert.equal(nd.texte, TEXTES.notreDame.join('\n'), 'deux paragraphes, un retour à la ligne entre eux');
  assert.equal(nd.section, 'FRANCE');
  assert.equal(nd.nomFichier, 'ROMANS FRANCE');
  assert.equal(nd.chemin, 'ROMANS › ROMANS FRANCE');
  assert.equal(parEntete['ZOLA Émile/ germinal'].texte, TEXTES.germinal, 'une ligne-titre pas surlignée');
  assert.equal(parEntete['ZOLA Émile / Au bonheur des dames'].texte, TEXTES.bonheur, 'le texte sur la 2e ligne du même paragraphe');
  assert.equal(parEntete['VERNE Jules / michel strogoff'].texte, TEXTES.strogoff, 'le jaune sur les mots');
  assert.equal(parEntete['FLAUBERT Gustave / madame bovary'].texte, '');
  assert.equal(parEntete["WILDE Oscar / L'importance d'être constant"].section, 'IRLANDE');
  assert.ok(!lecture.fiches.some(f => f.entete === 'ROMANS'), 'le titre du fichier n\'est pas une fiche');
});

test('ce qui va se passer : trouvés, presque sûrs, pas retrouvés, sans texte, et son résumé déjà écrit', async () => {
  const { db, lecture } = await preparer('4e-analyse');
  const a = f4.analyser(db, lecture);
  assert.deepEqual(a.compteurs, { nouveaux: 7, majs: 0, identiques: 0, siens: 1, internet: 0 });
  assert.deepEqual(a.douteux.map(d => d.livre.titre), ['Illusions perdues']);
  assert.deepEqual(a.introuvables.map(d => d.raison).sort(), ['auteur', 'titre']);
  assert.equal(a.sansTexte, 1);
  assert.ok(a.aEcrire.some(e => e.titre === 'Les Trois Mousquetaires'), '« – tome 1 » en plus : trouvé quand même');
  assert.ok(!a.aEcrire.some(e => e.titre === 'Les Misérables'), 'son résumé à elle n\'est pas dans ce qui sera écrit');
});

test('écrire : les résumés, leur source ; son résumé jamais remplacé ; relancer n\'ajoute rien ; « Défaire » remet tout', async () => {
  const { db, lecture } = await preparer('4e-ecrire');
  const miserablesAvant = livre(db, 'Les Misérables');
  const n = f4.ecrire(db, f4.analyser(db, lecture));
  assert.deepEqual(n, { ajoutes: 7, majs: 0, internet: 0 });
  const nd = livre(db, 'Notre-Dame de Paris');
  assert.equal(nd.resume, TEXTES.notreDame.join('\n'));
  assert.match(nd.resume_source, /votre fichier « ROMANS FRANCE », repris le \d\d\/\d\d\/\d{4}/);
  assert.ok(f4.estDuFichier(db, nd));
  assert.equal(livre(db, 'Les Misérables').resume, miserablesAvant.resume, 'son résumé à elle ne change pas');
  assert.equal(f4.combien(db), 7);
  const d = L.etatDefaire(db);
  assert.equal(d.action, '4e');
  assert.equal(d.titre, '7 résumés');

  // Relancer avec les mêmes fichiers : rien à écrire
  const b = f4.analyser(db, lecture);
  assert.equal(b.compteurs.identiques, 7);
  assert.equal(b.aEcrire.length, 0);

  // « Défaire » : tous les résumés d'avant, en une fois ; et ce qui était retenu
  const r = L.defaire(db, {});
  assert.equal(r.action, '4e');
  assert.equal(livre(db, 'Notre-Dame de Paris').resume, '');
  assert.equal(livre(db, 'Notre-Dame de Paris').resume_source, '');
  assert.equal(livre(db, 'Les Misérables').resume, miserablesAvant.resume);
  assert.equal(f4.combien(db), 0);
  assert.deepEqual(f4.lireRetenu(db).livres, {});
});

test('relancer après un changement dans son fichier : mis à jour ; un texte qu\'elle a retouché ici n\'est plus touché', async () => {
  const { db, lecture } = await preparer('4e-relancer');
  f4.ecrire(db, f4.analyser(db, lecture));
  // Elle retouche « Germinal » dans la fiche du livre : il devient le sien
  L.changerFiche(db, idDe(db, 'Germinal'), { resume: 'Mon propre texte sur Germinal.' });
  assert.ok(!f4.estDuFichier(db, livre(db, 'Germinal')));
  // Son fichier change : Strogoff corrigé, une fiche de plus ; Germinal aussi « changé » (son texte d'ici diffère)
  const dossier2 = ecrireDossierEssai(path.join(dossierTemporaire('4e-relancer-2'), '4e'), { variante: 'changee' });
  const a = f4.analyser(db, await f4.lireDossier(dossier2));
  assert.equal(a.compteurs.majs, 1, 'Strogoff');
  assert.equal(a.compteurs.nouveaux, 1, 'Vingt ans après');
  assert.equal(a.compteurs.siens, 2, 'Les Misérables et Germinal, écrits par elle');
  const n = f4.ecrire(db, a);
  assert.deepEqual(n, { ajoutes: 1, majs: 1, internet: 0 });
  assert.match(livre(db, 'Michel Strogoff').resume, /texte corrigé/);
  assert.equal(livre(db, 'Germinal').resume, 'Mon propre texte sur Germinal.');
});

test('un résumé trouvé sur Internet : remplacé seulement si elle le dit ; « Effacer les infos d\'Internet » ne touche pas aux siens', async () => {
  const { db, lecture } = await preparer('4e-internet');
  db.prepare("UPDATE livres SET resume = 'Un résumé de Wikipédia.', resume_source = 'Wikipédia, consulté le 10/12/2026' WHERE titre = 'Germinal'").run();
  let a = f4.analyser(db, lecture);
  assert.equal(a.compteurs.internet, 1);
  assert.equal(f4.ecrire(db, a).internet, 0);
  assert.equal(livre(db, 'Germinal').resume, 'Un résumé de Wikipédia.');
  a = f4.analyser(db, lecture);
  assert.deepEqual(f4.ecrire(db, a, { remplacerInternet: true }), { ajoutes: 0, majs: 0, internet: 1 });
  assert.equal(livre(db, 'Germinal').resume, TEXTES.germinal);
  // « Effacer les infos d'Internet » sur ce livre : son texte reste
  require('../../src/logique/internet').effacer(db, idDe(db, 'Germinal'));
  assert.equal(livre(db, 'Germinal').resume, TEXTES.germinal);
});

test('un choix déjà fait (« laisser de côté », ou le bon livre) est repris la fois suivante', async () => {
  const { db, lecture } = await preparer('4e-choix');
  const douteuse = lecture.fiches.find(f => f.entete.startsWith('BALZAC'));
  const inconnue = lecture.fiches.find(f => f.entete.startsWith('DUPONT'));
  const cle = f => `${f.fichier}|${f4.norm(f.entete)}`;
  db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('fiches-4e', ?)").run(JSON.stringify({
    livres: {}, choix: { [cle(douteuse)]: idDe(db, 'Illusions perdues'), [cle(inconnue)]: 'laisse' },
  }));
  const a = f4.analyser(db, lecture);
  assert.equal(a.douteux.length, 0);
  assert.equal(a.introuvables.length, 1, 'seulement « La légende des siècles »');
  assert.equal(a.compteurs.nouveaux, 8);
});

test('par l\'écran (api.js) : choisir le dossier, ce qui va se passer, une sauvegarde avant, le rapport, le dossier retenu', async () => {
  const { db, chemin, dossier } = await preparer('4e-api');
  const montres = [];
  const api = creerApi(db, { chemin, choisirDossier4e: async () => dossier, montrerFichier: f => montres.push(f) });
  assert.equal(api.fiches4eEtat().dossier, null);
  assert.ok((await api.fiches4eEcrire({})).erreur, 'rien n\'a été lu');
  const r = await api.fiches4eLire(false);
  assert.equal(r.fichiers, 4);
  assert.equal(r.fiches, 12);
  assert.equal(r.nouveaux, 7);
  assert.equal(r.siens, 1);
  assert.equal(r.douteux, 1);
  assert.equal(r.introuvables, 2);
  assert.ok(r.rapport, 'un rapport, à cause des fiches pas retrouvées');
  const rapport = fs.readFileSync(path.join(path.dirname(chemin), "Rapports d'import", r.rapport), 'utf8');
  assert.match(rapport, /DUPONT Jean \/ Un livre inconnu/);
  assert.match(rapport, /les illusions perdues de Lucien » → « Illusions perdues »/);
  assert.equal(api.fiches4eEtat().dossier, dossier, 'le dossier est retenu');
  const e = await api.fiches4eEcrire({});
  assert.equal(e.ajoutes, 7);
  assert.equal(e.defaire.action, '4e');
  const sauvegardes = fs.readdirSync(path.join(path.dirname(chemin), 'Sauvegardes'));
  assert.ok(sauvegardes.some(n => n.endsWith('_avant-resumes.sqlite')), 'une sauvegarde juste avant');
  assert.ok(!(await api.fiches4eEcrire({})).ajoutes, 'une seule fois');
  // La fiche du livre sait que son résumé vient de ses fichiers
  assert.equal(api.lireLivre(idDe(db, 'Notre-Dame de Paris')).resume4e, true);
  assert.equal(api.lireLivre(idDe(db, 'Les Misérables')).resume4e, false);
  // Relancer : le dossier retenu, sans le choisir de nouveau
  const r2 = await api.fiches4eLire(false);
  assert.equal(r2.identiques, 7);
  assert.equal(r2.nouveaux, 0);
  api.fiches4eMontrerRapport();
  assert.equal(montres.length, 1);
  // Un dossier sans .odt
  const vide = dossierTemporaire('4e-vide');
  const api2 = creerApi(db, { chemin, choisirDossier4e: async () => vide });
  assert.match((await api2.fiches4eLire(true)).erreur, /aucun fichier LibreOffice/);
  // « Reprendre mon tableur à jour » dit combien de résumés viennent de ses fichiers
  assert.equal(f4.combien(db), 7);
});

test('un fichier abîmé ou étrange : les autres sont lus ; une image, un commentaire, une note ne sont pas du texte', async () => {
  const dossier = dossierTemporaire('4e-etrange');
  // Le texte du document est retouché à la main, puis le zip refait
  const { zip } = require('../../src/logique/odg');
  const { lireDansZip } = require('../../src/logique/odt');
  const xml = lireDansZip(odt([{ texte: 'FRANCE', fond: 'bleu' }, { texte: 'HUGO Victor / Hernani', fond: 'jaune' }, { texte: 'Un drame.' }]), 'content.xml').toString('utf8')
    .replace('Un drame.', 'Un <office:annotation><text:p>un commentaire</text:p></office:annotation>drame<text:note><text:note-body><text:p>une note</text:p></text:note-body></text:note> &amp; <draw:frame><draw:image/></draw:frame>vers.');
  fs.writeFileSync(path.join(dossier, 'THEATRE.odt'), zip([{ nom: 'mimetype', donnees: 'application/vnd.oasis.opendocument.text', stocke: true }, { nom: 'content.xml', donnees: xml }]));
  fs.writeFileSync(path.join(dossier, 'vide.odt'), Buffer.alloc(0));
  const lecture = await f4.lireDossier(dossier);
  assert.deepEqual(lecture.illisibles, ['vide']);
  assert.equal(lecture.fiches.length, 1);
  assert.equal(lecture.fiches[0].texte, 'Un drame & vers.');
});


// ---------------------------------------------------------------- étape 18 bis : « À vérifier »
test('« À vérifier » : les fiches presque sûres d\'abord, puis celles pas retrouvées, avec les livres de l\'auteur', async () => {
  const { db, lecture } = await preparer('4e-verifier');
  const paires = f4.apparier(db, lecture);
  f4.ecrire(db, f4.analyser(db, lecture, paires));
  const v = f4.aVerifier(db, paires);
  assert.deepEqual(v.liste.map(x => x.entete), ['BALZAC Honoré de / les illusions perdues de Lucien', 'DUPONT Jean / Un livre inconnu', 'HUGO Victor / La légende des siècles']);
  assert.equal(v.douteux, 1);
  const [balzac, dupont, hugo] = v.liste;
  assert.equal(balzac.propose.titre, 'Illusions perdues');
  assert.equal(balzac.propose.ou, 'Romans › France');
  assert.equal(balzac.chemin, 'ROMANS › ROMANS FRANCE');
  assert.equal(dupont.raison, 'auteur');
  assert.deepEqual(dupont.autres, []);
  assert.equal(hugo.propose, null);
  assert.equal(hugo.raison, 'titre');
  assert.equal(hugo.autres.length, 6, 'tous les livres de cet auteur');
  assert.equal(hugo.autres.find(l => l.titre === 'Les Misérables').resume, 'sien');
  assert.equal(hugo.autres.find(l => l.titre === 'Notre-Dame de Paris').resume, 'fichier');
  assert.deepEqual(f4.chercherLivres(db, 'hugo contemplations').map(l => l.titre), ['Les Contemplations']);
  assert.deepEqual(f4.chercherLivres(db, 'x'), [], 'un seul caractère : rien');
});

test('un choix : une fiche dans deux livres (des tomes) ; son propre résumé gardé ; « laisser de côté » ; « Défaire »', async () => {
  const { db, lecture } = await preparer('4e-choisir');
  const paires = f4.apparier(db, lecture);
  f4.ecrire(db, f4.analyser(db, lecture, paires));
  const [balzac, , hugo] = f4.aVerifier(db, paires).liste;
  // Deux livres pour la fiche de Balzac
  const r = f4.choisir(db, lecture, paires, balzac.cle, [idDe(db, 'Illusions perdues'), idDe(db, 'Le Père Goriot')]);
  assert.equal(r.ecrits, 2);
  assert.deepEqual(r.titres, ['Illusions perdues', 'Le Père Goriot']);
  assert.equal(livre(db, 'Le Père Goriot').resume, TEXTES.illusions);
  assert.ok(f4.estDuFichier(db, livre(db, 'Le Père Goriot')));
  assert.equal(L.etatDefaire(db).action, '4e-choix');
  assert.equal(L.etatDefaire(db).titre, balzac.entete);
  // La fiche de Hugo, dans « Les Misérables » : son résumé à elle est gardé
  const r2 = f4.choisir(db, lecture, paires, hugo.cle, [idDe(db, 'Les Misérables')]);
  assert.equal(r2.ecrits, 0);
  assert.deepEqual(r2.gardes, ['Les Misérables']);
  assert.notEqual(livre(db, 'Les Misérables').resume, TEXTES.legende);
  // Ce qui reste à vérifier, et ce que dit la relance
  assert.deepEqual(f4.aVerifier(db, paires).liste.map(x => x.entete), ['DUPONT Jean / Un livre inconnu']);
  const a = f4.analyser(db, lecture, paires);
  assert.equal(a.plusieurs, 1);
  assert.equal(a.douteux.length, 0);
  assert.equal(a.aEcrire.length, 0, 'tout est déjà écrit');
  // « Laisser de côté »
  const dupont = f4.aVerifier(db, paires).liste[0];
  assert.deepEqual(f4.choisir(db, lecture, paires, dupont.cle, 'laisse'), { ecrits: 0, gardes: [], titres: [], laisse: true });
  assert.equal(f4.aVerifier(db, paires).liste.length, 0);
  assert.equal(f4.analyser(db, lecture, paires).laissees, 1);
  // « Défaire », trois fois : la fiche laissée revient, puis celle de Hugo, puis Balzac et ses deux livres
  L.defaire(db, {});
  assert.equal(f4.aVerifier(db, paires).liste.length, 1);
  L.defaire(db, {});
  L.defaire(db, {});
  assert.equal(livre(db, 'Le Père Goriot').resume, '');
  assert.equal(livre(db, 'Illusions perdues').resume, '');
  assert.equal(f4.aVerifier(db, paires).liste.length, 3);
  // Les erreurs
  assert.throws(() => f4.choisir(db, lecture, paires, 'inconnue', 'laisse'), /n'est plus dans vos fichiers/);
  assert.throws(() => f4.choisir(db, lecture, paires, balzac.cle, [999999]), /Cochez d'abord/);
  assert.throws(() => f4.choisir(db, lecture, paires, balzac.cle, []), /Cochez d'abord/);
});

test('« À vérifier » par l\'écran (api.js) : relit le dossier retenu si besoin ; choisir ; chercher', async () => {
  const { db, chemin, dossier } = await preparer('4e-api-verifier');
  const api = creerApi(db, { chemin, choisirDossier4e: async () => dossier });
  assert.match((await api.fiches4eAVerifier()).erreur, /Reprenez d'abord/);
  await api.fiches4eLire(false);
  await api.fiches4eEcrire({});
  // Un autre lancement du logiciel : rien en mémoire, le dossier retenu est relu
  const api2 = creerApi(db, { chemin });
  const v = await api2.fiches4eAVerifier();
  assert.equal(v.liste.length, 3);
  assert.match(api2.fiches4eChoisir('inconnue', 'laisse').erreur, /n'est plus dans vos fichiers/);
  const r = api2.fiches4eChoisir(v.liste[0].cle, v.liste[0].propose.id);
  assert.equal(r.ecrits, 1);
  assert.equal(r.defaire.action, '4e-choix');
  assert.equal((await api2.fiches4eAVerifier()).faites, 1);
  assert.deepEqual(api2.fiches4eChercherLivres('verne strogoff').map(l => l.titre), ['Michel Strogoff']);
});

test('« Passer » : la fiche va à la fin de la liste, et n\'est plus « passée » une fois décidée', async () => {
  const { db, lecture } = await preparer('4e-passer');
  const paires = f4.apparier(db, lecture);
  f4.ecrire(db, f4.analyser(db, lecture, paires));
  const [balzac] = f4.aVerifier(db, paires).liste;
  f4.passer(db, balzac.cle);
  const v = f4.aVerifier(db, paires);
  assert.deepEqual(v.liste.map(x => x.entete.split(' ')[0]), ['DUPONT', 'HUGO', 'BALZAC']);
  assert.equal(v.passees, 1);
  assert.equal(v.liste[2].passee, true);
  f4.choisir(db, lecture, paires, balzac.cle, 'laisse');
  assert.equal(f4.aVerifier(db, paires).passees, 0);
});

test('les chiffres de « ce qui va se passer » et de « À vérifier » se recoupent (une fiche douteuse sans texte n\'est pas « à vérifier »)', async () => {
  const { db } = baseExemple('4e-recoupe');
  const dossier = dossierTemporaire('4e-recoupe-odt');
  fs.writeFileSync(path.join(dossier, 'ROMANS.odt'), odt([
    { texte: 'FRANCE', fond: 'bleu' },
    { texte: 'BALZAC Honoré de / les illusions perdues de Lucien', fond: 'jaune' }, // presque sûre, mais sans texte
    { texte: 'DUPONT Jean / Un livre inconnu', fond: 'jaune' }, { texte: 'Un texte.' },
  ]));
  const lecture = await f4.lireDossier(dossier);
  const paires = f4.apparier(db, lecture);
  const a = f4.analyser(db, lecture, paires);
  assert.equal(a.douteux.length, 0);
  assert.equal(a.sansTexte, 1);
  assert.equal(a.douteux.length + a.introuvables.length, f4.aVerifier(db, paires).liste.length);
});

// ---------------------------------------------------------------- étape 18 ter : chercher dans les résumés, le texte du dos
test('« Chercher » dans les résumés : sans accents, au début des mots, les mots qui se suivent en tête ; à jour après un changement', () => {
  const RR = require('../../src/logique/recherche-resumes');
  const { db } = baseExemple('4e-chercher-resumes');
  // Les Misérables : « Jean Valjean, ancien forçat, cherche à se racheter, poursuivi par l'inspecteur Javert. »
  assert.deepEqual(RR.chercher(db, 'valjean').livres.map(l => l.titre), ['Les Misérables']);
  assert.equal(RR.chercher(db, 'FORCAT').total, 1, 'sans accents ni majuscules');
  assert.equal(RR.chercher(db, 'jav').total, 1, 'le début d\'un mot');
  assert.equal(RR.chercher(db, 'cat').total, 0, 'pas le milieu d\'un mot (« forçat »)');
  assert.equal(RR.chercher(db, 'va').total, 0, 'trop court');
  assert.match(RR.chercher(db, 'inspecteur').livres[0].extrait, /l'inspecteur Javert/);
  // Un autre résumé, écrit maintenant : trouvé tout de suite ; les mots qui se suivent passent devant
  L.changerFiche(db, idDe(db, 'Germinal'), { resume: 'Un mineur, et Javert inspecteur, et Valjean.' });
  assert.equal(RR.chercher(db, 'valjean').total, 2);
  assert.deepEqual(RR.chercher(db, 'inspecteur javert').livres.map(l => l.titre), ['Les Misérables', 'Germinal']);
  assert.deepEqual(RR.chercher(db, 'javert inspecteur').livres.map(l => l.titre), ['Germinal', 'Les Misérables']);
  L.defaire(db, {});
  assert.equal(RR.chercher(db, 'valjean').total, 1, 'après « Défaire »');
  // Un long résumé : le bout de texte autour du mot, coupé entre deux mots
  const long = `${'mot '.repeat(60)}Qumran ${'suite '.repeat(60)}`;
  const e = RR.extrait(long, 'qumran');
  assert.match(e, /^… (mot )+Qumran (suite )+…$/);
  assert.ok(e.length < 230);
});

test('le texte du dos d\'un protège-livre : raccourci pour lui seul, le résumé de la fiche ne change pas ; « Remettre »', () => {
  const protege = require('../../src/logique/protege');
  const { db } = baseExemple('4e-dos');
  const id = idDe(db, 'Les Misérables');
  const resume = livre(db, 'Les Misérables').resume;
  protege.ajouter(db, [id]);
  assert.equal(protege.retoucher(db, id, { resumeDos: 'Un texte plus court.' }).retouches.resumeDos, 'Un texte plus court.');
  assert.equal(livre(db, 'Les Misérables').resume, resume);
  assert.throws(() => protege.retoucher(db, id, { resumeDos: 'x'.repeat(15001) }), /pas possible/);
  assert.throws(() => protege.retoucher(db, id, { resumeDos: 42 }), /pas possible/);
  assert.equal(protege.retoucher(db, id, { resumeDos: null }).retouches.resumeDos, undefined);
});

test('« Nouveau : vos 4e de couverture… » : après une mise à jour depuis une version d\'avant la 1.2, pas après une installation neuve', () => {
  const { ouvrirBase } = require('../../src/logique/base');
  // Une bibliothèque d'une version d'avant (sans « version-vue ») : le message, une fois
  const { db } = baseExemple('4e-nouveau-maj');
  const api = creerApi(db, { version: '1.2.0' });
  assert.equal(api.demarrage().nouveau4e, true);
  assert.equal(api.demarrage().nouveau4e, false, 'la version est notée : pas une deuxième fois');
  // Une installation neuve : vide au premier lancement, puis remplie : jamais
  const chemin = path.join(dossierTemporaire('4e-nouveau-neuf'), 'bibliotheque.sqlite');
  const neuve = ouvrirBase(chemin);
  const api2 = creerApi(neuve, { version: '1.2.0', chemin });
  assert.equal(api2.demarrage().nouveau4e, false);
  require('../exemple').remplirExemple(neuve);
  assert.equal(api2.demarrage().nouveau4e, false);
  // Une mise à jour suivante (1.3.0) : plus rien sur les 4e de couverture
  const { db: db3 } = baseExemple('4e-nouveau-13');
  db3.prepare("INSERT INTO reglages (cle, valeur) VALUES ('version-vue', '1.2.0')").run();
  assert.equal(creerApi(db3, { version: '1.3.0' }).demarrage().nouveau4e, false);
});
