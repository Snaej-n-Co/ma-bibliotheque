'use strict';
// Lancer les tests : les tests publics (sur la bibliothèque d'exemple), et, s'il existe, le dossier privé
// prive/test (les tests sur un vrai tableur, jamais publiés).
//   node outils/tests.js logique | fenetre | tout

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const racine = path.join(__dirname, '..');
const quoi = process.argv[2] || 'logique';
const sortes = quoi === 'tout' ? ['logique', 'fenetre'] : [quoi];
const fichiers = [];
for (const sorte of sortes) {
  for (const dossier of [path.join(racine, 'test', sorte), path.join(racine, 'prive', 'test', sorte)]) {
    if (!fs.existsSync(dossier)) continue;
    for (const f of fs.readdirSync(dossier).sort()) if (f.endsWith('.test.js')) fichiers.push(path.relative(racine, path.join(dossier, f)));
  }
}
if (!fichiers.length) { console.log('Aucun test trouvé.'); process.exit(0); }
const options = sortes.includes('fenetre') ? ['--test-concurrency=1'] : [];
const r = spawnSync(process.execPath, ['--test', ...options, ...fichiers], { cwd: racine, stdio: 'inherit' });
process.exit(r.status ?? 1);
