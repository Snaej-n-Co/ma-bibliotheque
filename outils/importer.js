'use strict';
// npm run importer                      → importe la copie de son fichier dans la base de ce PC
// npm run importer -- autre-fichier.ods → importe un autre fichier
// npm run importer -- --remplacer       → la base contient déjà des livres : sauvegarde, puis repart de zéro
//
// La base : %APPDATA%\Ma bibliothèque\bibliotheque.sqlite (ou MA_BIBLIO_BASE).
// Le rapport est écrit à côté de la base, dans « Rapports d'import ».

const fs = require('node:fs');
const path = require('node:path');
const { ouvrirBase, cheminBase, sauvegarder } = require('../src/logique/base');
const { importerEtControler } = require('../src/import');

const FICHIER_PAR_DEFAUT = require('./prive').tableurPrive();

async function principal() {
  const args = process.argv.slice(2);
  const remplacer = args.includes('--remplacer');
  const donne = args.find(a => !a.startsWith('--')) || FICHIER_PAR_DEFAUT;
  if (!donne) throw new Error('Donnez le chemin du tableur : npm run importer -- "C:\\…\\mon tableur.ods"');
  const fichier = path.resolve(donne);
  if (!fs.existsSync(fichier)) throw new Error(`Fichier introuvable : ${fichier}`);
  const chemin = cheminBase();
  console.log(`Fichier : ${fichier}\nBase    : ${chemin}\n`);

  let db = ouvrirBase(chemin);
  const deja = db.prepare('SELECT COUNT(*) AS n FROM livres').get().n;
  if (deja > 0) {
    if (!remplacer) {
      console.log(`La base contient déjà ${deja} livres. Pour la remplacer (après une sauvegarde automatique) :\n  npm run importer -- --remplacer`);
      process.exitCode = 1;
      return;
    }
    const s = await sauvegarder(db, 'avant-import', chemin);
    console.log(`Sauvegarde faite avant l'import : ${s}`);
    db.close();
    for (const f of [chemin, chemin + '-wal', chemin + '-shm']) fs.rmSync(f, { force: true });
    db = ouvrirBase(chemin);
  }

  const res = importerEtControler(db, fichier);
  db.close();

  const dossier = path.join(path.dirname(chemin), 'Rapports d\'import');
  fs.mkdirSync(dossier, { recursive: true });
  const d = new Date();
  const p2 = n => String(n).padStart(2, '0');
  const nomRapport = path.join(dossier, `rapport_${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}h${p2(d.getMinutes())}-${p2(d.getSeconds())}.md`);
  fs.writeFileSync(nomRapport, res.texte, 'utf8');

  const r = res.rapport;
  console.log(`✓ ${r.livres.lus} livres importés : ${r.livres.parType.papier} papier, ${r.livres.parType.numerique} numériques, ${r.livres.parType.envie} sur la liste d'envies.`);
  for (const [filtre, c] of Object.entries(res.recaps)) {
    if (!c.absente) console.log(`  Récap ${filtre} : ${c.totalElle} dans sa feuille, ${c.totalNous} ici, ${c.ecarts.length} case(s) différente(s).`);
  }
  for (const [filtre, c] of Object.entries(res.listes)) {
    if (!c.absente) console.log(`  Liste ${filtre} : ${c.dansLOrdre}/${c.retrouves} dans le même ordre ; ${c.sectionsIdentiques}/${c.sections} sections aux n° identiques.`);
  }
  console.log(`\nRapport complet : ${nomRapport}`);
}

principal().catch(e => { console.error(`\n✗ ${e.message}`); process.exitCode = 1; });
