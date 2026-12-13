'use strict';
// Préparer une mise à jour (pour l'auteur du logiciel, sur son PC) :
//
//   node outils/mise-a-jour.js cle
//       Fabrique la clé de signature, une seule fois. La clé PRIVÉE est écrite HORS du projet
//       (%USERPROFILE%\.ma-bibliotheque\cle-privee-mises-a-jour.pem, ou MA_BIBLIO_CLE) : gardez-en une copie sur une
//       clé USB ; perdue, la mise à jour suivante devra s'installer à la main. La clé PUBLIQUE va dans
//       src/logique/cle-publique.js (elle, on la publie).
//
//   node outils/mise-a-jour.js preparer "dist\Ma-bibliotheque-1.2.0-installateur.exe"
//       Écrit dans dist\mise-a-jour\ : l'installateur, mise-a-jour.json (la version, l'empreinte, ce qui change, lu dans
//       versions.json) et mise-a-jour.sig (la signature). Ces 3 fichiers se déposent dans une nouvelle version
//       (« Release ») du dépôt GitHub, avec l'étiquette v1.2.0.
//
//   node outils/mise-a-jour.js verifier
//       Relit dist\mise-a-jour\ comme le ferait le logiciel (signature, empreinte).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const RACINE = path.join(__dirname, '..');
const CLE_PRIVEE = process.env.MA_BIBLIO_CLE || path.join(os.homedir(), '.ma-bibliotheque', 'cle-privee-mises-a-jour.pem');
const FICHIER_CLE_PUBLIQUE = path.join(RACINE, 'src', 'logique', 'cle-publique.js');
const SORTIE = path.join(RACINE, 'dist', 'mise-a-jour');

function cle() {
  if (fs.existsSync(CLE_PRIVEE)) throw new Error(`Une clé existe déjà : ${CLE_PRIVEE}\nElle n'est pas remplacée (les versions déjà installées ne reconnaîtraient plus vos mises à jour).`);
  if (CLE_PRIVEE.startsWith(RACINE)) throw new Error('La clé privée ne doit jamais être dans le projet.');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(path.dirname(CLE_PRIVEE), { recursive: true });
  fs.writeFileSync(CLE_PRIVEE, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const pem = publicKey.export({ type: 'spki', format: 'pem' });
  const texte = fs.readFileSync(FICHIER_CLE_PUBLIQUE, 'utf8').replace(/PEM: [^\n]*\n(?:[^\n]*\n)*?(?=\};)/, `PEM: ${JSON.stringify(pem)},\n`);
  fs.writeFileSync(FICHIER_CLE_PUBLIQUE, texte);
  console.log(`Clé privée : ${CLE_PRIVEE}\n  → copiez-la sur une clé USB, et ne la donnez à personne.\nClé publique : écrite dans src/logique/cle-publique.js.`);
}

function preparer(installateur) {
  if (!installateur || !fs.existsSync(installateur)) throw new Error('Donnez le chemin de l\'installateur (dans dist\\).');
  if (!fs.existsSync(CLE_PRIVEE)) throw new Error(`Pas de clé privée (${CLE_PRIVEE}) : lancez d'abord « node outils/mise-a-jour.js cle ».`);
  const { version } = require(path.join(RACINE, 'package.json'));
  const versions = JSON.parse(fs.readFileSync(path.join(RACINE, 'versions.json'), 'utf8'));
  const notes = versions[version];
  if (!notes) throw new Error(`versions.json ne dit pas ce qui change dans la version ${version}.`);
  const octets = fs.readFileSync(installateur);
  const fichier = `Ma-bibliotheque-${version}-installateur.exe`;
  const annonce = {
    version, fichier, taille: octets.length, sha256: crypto.createHash('sha256').update(octets).digest('hex'),
    date: new Date().toISOString().slice(0, 10), notes,
  };
  fs.rmSync(SORTIE, { recursive: true, force: true });
  fs.mkdirSync(SORTIE, { recursive: true });
  fs.copyFileSync(installateur, path.join(SORTIE, fichier));
  const json = Buffer.from(`${JSON.stringify(annonce, null, 2)}\n`, 'utf8');
  fs.writeFileSync(path.join(SORTIE, 'mise-a-jour.json'), json);
  const signature = crypto.sign(null, json, crypto.createPrivateKey(fs.readFileSync(CLE_PRIVEE)));
  fs.writeFileSync(path.join(SORTIE, 'mise-a-jour.sig'), signature.toString('base64'));
  console.log(`Prêt dans ${SORTIE} :\n  ${fichier}\n  mise-a-jour.json\n  mise-a-jour.sig\nDéposez ces 3 fichiers dans une nouvelle version (« Release ») du dépôt, étiquette v${version}.`);
}

function verifier() {
  const { signatureValide, lireAnnonce } = require('../src/logique/mise-a-jour');
  const { PEM } = require('../src/logique/cle-publique');
  const json = fs.readFileSync(path.join(SORTIE, 'mise-a-jour.json'));
  const ok = signatureValide(json, fs.readFileSync(path.join(SORTIE, 'mise-a-jour.sig'), 'utf8'), PEM);
  const a = lireAnnonce(json);
  const octets = fs.readFileSync(path.join(SORTIE, a.fichier));
  const empreinte = crypto.createHash('sha256').update(octets).digest('hex') === a.sha256;
  console.log(`Signature : ${ok ? 'bonne' : 'MAUVAISE'} ; empreinte de l'installateur : ${empreinte ? 'bonne' : 'MAUVAISE'} ; version ${a.version}.`);
  process.exitCode = ok && empreinte ? 0 : 1;
}

const [quoi, ...reste] = process.argv.slice(2);
try {
  if (quoi === 'cle') cle();
  else if (quoi === 'preparer') preparer(reste[0]);
  else if (quoi === 'verifier') verifier();
  else console.log('node outils/mise-a-jour.js cle | preparer <installateur.exe> | verifier');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
