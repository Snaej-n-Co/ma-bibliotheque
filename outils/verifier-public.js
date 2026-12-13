'use strict';
// « Rien de privé » : ce qui serait publié (les fichiers suivis par Git, et les nouveaux qui ne sont pas exclus)
// ne doit contenir ni un vrai tableur, ni une base, ni une adresse e-mail, ni un mot de la liste privée
// (prive/mots-interdits.txt, un mot ou une expression par ligne : ce fichier-là n'est jamais publié).
//   node outils/verifier-public.js
// Lancé aussi par les tests (test/logique/verifier-public.test.js).

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const RACINE = path.join(__dirname, '..');

// Les fichiers qui seront réécrits avant la publication (étape P6 : le README, le cadrage anonymisé, les règles
// pour Claude). Tant qu'ils sont ici, ils ne sont pas vérifiés. Cette liste doit être vide avant la publication.
const EN_ATTENTE = []; // vidée à l'étape P6 (le 11/12/2026) : tout est vérifié

// Jamais publiés, quel que soit leur contenu
const CHEMINS_INTERDITS = [
  { motif: /^prive\//, raison: 'le dossier privé' },
  { motif: /^docs\/cadrage\/donnees\//, raison: 'ses vraies données' },
  { motif: /\.(sqlite|sqlite-journal|sqlite-wal|sqlite-shm)$/i, raison: 'une base de données' },
  { motif: /\.(ods|xls|xlsx|csv)$/i, raison: 'un tableur', sauf: /^modele\// },
  { motif: /^dist\//, raison: 'un installateur' },
];

const BINAIRES = /\.(png|jpe?g|gif|webp|ico|icns|gz|zip|pdf|exe|woff2?|ttf)$/i;
// Une adresse e-mail, sauf l'adresse masquée de GitHub et les exemples
const EMAIL = /[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com\b)(?!exemple\.(?:fr|org|com)\b)(?!example\.(?:org|com)\b)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/;

function fichiersPublies(racine = RACINE) {
  const lister = args => execFileSync('git', ['ls-files', '-z', ...args], { cwd: racine, encoding: 'utf8' }).split('\0').filter(Boolean);
  const supprimes = new Set(lister(['--deleted']));
  return [...new Set([...lister([]), ...lister(['--others', '--exclude-standard'])])].filter(f => !supprimes.has(f)).sort();
}

function motsInterdits(racine = RACINE) {
  const f = path.join(racine, 'prive', 'mots-interdits.txt');
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
}

function verifier({ racine = RACINE, enAttente = EN_ATTENTE, fichiers = null } = {}) {
  const problemes = [];
  const mots = motsInterdits(racine).map(m => ({ m, bas: m.toLowerCase() }));
  for (const f of fichiers || fichiersPublies(racine)) {
    const interdit = CHEMINS_INTERDITS.find(c => c.motif.test(f) && !(c.sauf && c.sauf.test(f)));
    if (interdit) { problemes.push({ fichier: f, raison: interdit.raison }); continue; }
    if (enAttente.some(m => m.test(f)) || BINAIRES.test(f)) continue;
    const chemin = path.join(racine, f);
    if (!fs.existsSync(chemin) || fs.statSync(chemin).isDirectory()) continue;
    const texte = fs.readFileSync(chemin, 'utf8');
    const lignes = texte.split(/\r?\n/);
    lignes.forEach((ligne, i) => {
      const e = f === 'package-lock.json' ? null : ligne.match(EMAIL); // les auteurs des paquets, publics
      if (e) problemes.push({ fichier: f, ligne: i + 1, raison: `une adresse e-mail (${e[0]})` });
      const bas = ligne.toLowerCase();
      for (const { m, bas: b } of mots) if (bas.includes(b)) problemes.push({ fichier: f, ligne: i + 1, raison: `un mot de la liste privée (« ${m} »)` });
    });
  }
  return problemes;
}

if (require.main === module) {
  const tout = process.argv.includes('--tout');
  const problemes = verifier(tout ? { enAttente: [] } : {});
  if (!problemes.length) {
    console.log(`Rien de privé dans ce qui serait publié${tout ? '' : ` (sauf les fichiers en attente de l'étape P6 : ${EN_ATTENTE.length} motifs)`}.`);
    if (!motsInterdits().length) console.log('(Pas de liste privée de mots : prive/mots-interdits.txt est absent.)');
    process.exit(0);
  }
  for (const p of problemes) console.log(`${p.fichier}${p.ligne ? `:${p.ligne}` : ''} : ${p.raison}`);
  console.log(`\n${problemes.length} problème(s).`);
  process.exit(1);
}

module.exports = { verifier, fichiersPublies, EN_ATTENTE };
