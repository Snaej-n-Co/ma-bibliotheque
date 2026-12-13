'use strict';
// Les sources d'Internet des étapes 9, 10 et 17 (BnF, Open Library, Wikipédia, data.bnf.fr, Wikidata, MusicBrainz,
// Cover Art Archive), sur quelques œuvres de la bibliothèque d'exemple (ou, avec --prive, du tableur d'origine).
//   node outils/internet.js              : `npm run test:internet` : interroge les vraies sources (une demande par
//                                          seconde) et dit si elles répondent toujours comme prévu ;
//   node outils/internet.js --medias      : seulement ses films et ses albums (étape 17), avec ou sans --enregistrer ;
//   node outils/internet.js --enregistrer : la même chose, et garde chaque réponse dans test/internet/, pour que les
//                                          tests et l'aperçu du testeur les rejouent sans aller sur Internet.
// Seuls le titre et l'auteur de ces livres sont envoyés.
//   --prive : les listes privées (prive/internet-listes.js) et le dossier prive/test/internet.

const path = require('node:path');
const { creerTransport, REPONSES, REPONSES_PRIVEES } = require('../src/internet/transport');
const { chercherEditions, chercherResume } = require('../src/internet/chercher');

// --prive : les listes du tableur d'origine (prive/internet-listes.js), enregistrées dans prive/test/internet ;
// sinon : des œuvres de la bibliothèque d'exemple, enregistrées dans test/internet (publiées avec le code).
const PRIVE = process.argv.includes('--prive');
const { LIVRES, AUTEURS, FILMS, ALBUMS } = PRIVE ? require(path.join(__dirname, '..', 'prive', 'internet-listes.js')) : require('./internet-listes');

async function auteurs(transport) {
  const A = require('../src/internet/auteurs');
  let problemes = 0;
  for (const auteur of AUTEURS) {
    process.stdout.write(`\nL'auteur ${auteur.nom} :\n`);
    try {
      const liste = A.lirePersonnes(await transport.obtenir(A.adressePersonnes(auteur.nom)), auteur.nom);
      const p = liste[0];
      process.stdout.write(`  ${liste.length} personne(s)${p ? ` ; en tête : ${p.prenom} ${p.nom}, ${p.naissance} – ${p.deces}, ${p.note.slice(0, 50)}` : ''}\n`);
      const a = auteur.attendu;
      const ecarts = [];
      if (a.personnes !== undefined && liste.length !== a.personnes) ecarts.push(`il devait y avoir ${a.personnes} personne(s)`);
      if (a.personnesMin && liste.length < a.personnesMin) ecarts.push(`il devait y avoir au moins ${a.personnesMin} personnes`);
      if (a.naissance && !(p && p.naissance === a.naissance)) ecarts.push(`la bonne personne n'est plus en tête (née le ${a.naissance})`);
      if (p) {
        const [bnf, wd] = [await transport.obtenirJson(A.adresseOeuvresBnf(p.ark)), await transport.obtenirJson(A.adresseWikidata(p.idBnf))];
        const oeuvres = A.fusionnerOeuvres(bnf, wd);
        const { article } = A.lireWikidata(wd);
        const wiki = article ? A.lireWikipedia(await transport.obtenirJson(A.adresseWikipedia(article))) : null;
        process.stdout.write(`  ${oeuvres.length} œuvres ; Wikipédia : ${wiki ? wiki.texte.slice(0, 70) : 'rien'}…\n`);
        if (a.oeuvresMin && oeuvres.length < a.oeuvresMin) ecarts.push(`moins de ${a.oeuvresMin} œuvres`);
        if (a.wiki && !wiki) ecarts.push('l\'article de Wikipédia a disparu');
      }
      for (const x of ecarts) { process.stdout.write(`  ⚠ ${x}\n`); problemes++; }
    } catch (err) {
      process.stdout.write(`  ⚠ ${err.message}\n`);
      problemes++;
    }
  }
  return problemes;
}


async function medias(transport) {
  const { ouvrirBase } = require('../src/logique/base');
  const MI = require('../src/logique/media-internet');
  const db = ouvrirBase(':memory:');
  const net = MI.creerMediaInternet(db, transport);
  let problemes = 0;
  const essayer = async (sorte, id, nom, a) => {
    process.stdout.write(`\n${sorte === 'film' ? 'Le film' : 'L\'album'} ${nom} :\n`);
    try {
      const r = await net.chercher(sorte, id);
      const i = r.candidats.findIndex(c => c.probable);
      process.stdout.write(`  ${r.candidats.length} trouvé(s) ; en tête : ${r.candidats[0] ? `${r.candidats[0].titre} (${r.candidats[0].annee}, ${r.candidats[0].qui})${r.candidats[0].probable ? ' (sûrement le sien)' : ''}` : 'rien'}\n`);
      const ecarts = [];
      if (a.rien && i >= 0) ecarts.push('il ne devait rien y avoir');
      if (!a.rien && i < 0) ecarts.push('le sien n\'est plus reconnu');
      if (a.titre && i >= 0 && !(a.titre instanceof RegExp ? a.titre.test(r.candidats[i].titre) : r.candidats[i].titre === a.titre)) ecarts.push(`le sien devait s'appeler ${a.titre}`);
      if (i >= 0) {
        const p = await net.proposer(sorte, id, i);
        const el = Object.fromEntries(p.elements.map(e => [e.cle, e]));
        process.stdout.write(`  ajouté : ${p.elements.map(e => e.cle === 'infos' ? e.lignes.map(l => `${l[0]} ${l[1].slice(0, 40)}`).join(' ; ') : e.titre).join(' | ')}\n`);
        if (a.image && !el.image) ecarts.push('l\'image a disparu');
        if (a.resume && !el.resume) ecarts.push('le résumé a disparu');
        if (a.adapte && !(el.infos && el.infos.lignes.some(l => l[0] === 'Adapté de' && a.adapte.test(l[1])))) ecarts.push('« Adapté de » a disparu');
        if (a.morceaux && !(el.morceaux && el.morceaux.liste.length >= a.morceaux)) ecarts.push(`il devait y avoir au moins ${a.morceaux} morceaux`);
        if (a.durees && !(el.morceaux && Number((el.morceaux.titre.match(/\((\d+) sur/) || [])[1]) >= a.durees)) ecarts.push(`au moins ${a.durees} durées devaient être trouvées`);
      }
      for (const x of ecarts) { process.stdout.write(`  ⚠ ${x}\n`); problemes++; }
    } catch (err) {
      if (a.rien && /Rien trouvé/.test(err.message)) { process.stdout.write('  rien trouvé (c\'est prévu)\n'); return; }
      process.stdout.write(`  ⚠ ${err.message}\n`);
      problemes++;
    }
  };
  // --sans-films : seulement ses albums (MusicBrainz est parfois occupé : on les refait à part)
  for (const f of process.argv.includes('--sans-films') ? [] : FILMS) {
    const id = Number(db.prepare('INSERT INTO films (sorte, realisateurs, titre, titre_original, annee, acteurs, type, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, \'[]\', \'possede\', \'x\', \'x\')')
      .run(f.sorte || 'film', JSON.stringify(f.realisateurs), f.titre, f.titreOriginal || '', f.annee).lastInsertRowid);
    await essayer('film', id, f.titre, f.attendu);
    // Wikimédia : 10 demandes par minute au plus sans adresse e-mail ; un film en fait 2 ou 3 : on souffle entre deux
    await new Promise(r => setTimeout(r, 15000));
  }
  for (const al of ALBUMS) {
    const id = Number(db.prepare('INSERT INTO albums (artiste, titre, support, morceaux, type, cree_le, modifie_le) VALUES (?, ?, ?, ?, \'possede\', \'x\', \'x\')')
      .run(al.artiste, al.titre, al.support, JSON.stringify(al.morceaux.map(titre => ({ titre, duree: null })))).lastInsertRowid);
    await essayer('album', id, `${al.artiste} – ${al.titre}`, al.attendu);
  }
  db.close();
  return problemes;
}

async function main() {
  const enregistrer = process.argv.includes('--enregistrer');
  const transport = creerTransport({ mode: enregistrer ? 'enregistrer' : 'vrai', dossier: PRIVE ? REPONSES_PRIVEES : REPONSES, journal: t => process.stdout.write(`    ${t}\n`) });
  let problemes = 0;
  // --medias : seulement ses films et ses albums (les réponses déjà gardées pour ses livres ne changent pas)
  const seulementMedias = process.argv.includes('--medias');
  for (const livre of seulementMedias ? [] : LIVRES) {
    process.stdout.write(`\n« ${livre.titre} » (${livre.auteur}) :\n`);
    try {
      const r = await chercherEditions(transport, livre);
      const e = r.editions[0];
      process.stdout.write(`  ${r.source || 'rien trouvé'} : ${r.editions.length} éditions de ce livre sur ${r.total}`
        + (e ? ` ; en tête : ${[e.editeur, e.collection, e.numero, e.annee, e.pages && `${e.pages} p.`, e.hauteurCm && `${e.hauteurCm} cm`].filter(Boolean).join(', ')}${e.probable ? ' (sûrement la sienne)' : ''}` : '') + '\n');
      const resume = await chercherResume(transport, livre, r, e && e.probable ? e : null);
      process.stdout.write(`  résumé : ${resume ? `${resume.type}, ${resume.source.nom} : ${resume.texte.slice(0, 80)}…` : 'aucun'}\n`);
      const a = livre.attendu;
      const ecarts = [];
      if (a.source !== undefined && r.source !== a.source) ecarts.push(`la source devait être ${a.source}`);
      if (a.premiere && !(e && a.premiere.test(`${e.collection} ${e.numero} ${e.annee}`))) ecarts.push('son édition n\'est plus en tête');
      if (a.probable && !(e && e.probable)) ecarts.push('son édition n\'est plus reconnue');
      if (a.resume && !resume) ecarts.push('le résumé a disparu');
      if (a.pasUnFilm && resume && /\best un (film|téléfilm)\b/.test(resume.texte)) ecarts.push('le résumé parle du film, pas du livre');
      for (const x of ecarts) { process.stdout.write(`  ⚠ ${x}\n`); problemes++; }
    } catch (err) {
      process.stdout.write(`  ⚠ ${err.message}\n`);
      problemes++;
    }
  }
  if (!seulementMedias) problemes += await auteurs(transport);
  problemes += await medias(transport);
  process.stdout.write(problemes ? `\n⚠ ${problemes} écart(s) : une source a peut-être changé (voir src/internet/).\n` : '\n✓ Les sources répondent comme prévu.\n');
  if (enregistrer) process.stdout.write(`Les réponses sont gardées dans ${PRIVE ? 'prive/test/internet' : 'test/internet'}/.\n`);
  process.exitCode = problemes ? 1 : 0;
}

main();
