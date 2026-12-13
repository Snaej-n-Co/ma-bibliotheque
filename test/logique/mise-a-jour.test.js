'use strict';
// Les mises à jour signées (src/logique/mise-a-jour.js) : avec une clé d'essai fabriquée pour le test,
// un faux GitHub et un faux téléchargement. Rien ne part sur Internet.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const M = require('../../src/logique/mise-a-jour');
const { dossierTemporaire } = require('../aide');

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const PUBLIQUE = publicKey.export({ type: 'spki', format: 'pem' });
const AUTRE = crypto.generateKeyPairSync('ed25519').privateKey;
const INSTALLATEUR = Buffer.from('MZ… un faux installateur, pour le test');

function annonce(o = {}) {
  return Buffer.from(JSON.stringify({
    version: '1.2.0', fichier: 'Ma-bibliotheque-1.2.0-installateur.exe', taille: INSTALLATEUR.length,
    sha256: crypto.createHash('sha256').update(INSTALLATEUR).digest('hex'), date: '2027-01-15',
    notes: { fr: ['L\'espagnol', 'Le papier « Letter »'], en: ['Spanish', 'Letter paper'] }, ...o,
  }), 'utf8');
}

// Un faux GitHub : la dernière version et ses fichiers
function fauxGithub({ json = annonce(), cle = privateKey, sansAnnonce = false } = {}) {
  const sig = crypto.sign(null, json, cle).toString('base64');
  const base = 'https://github.com/Snaej-n-Co/ma-bibliotheque/releases/download/v1.2.0/';
  const fichiers = { 'mise-a-jour.json': json, 'mise-a-jour.sig': Buffer.from(sig), 'Ma-bibliotheque-1.2.0-installateur.exe': INSTALLATEUR };
  const demandes = [];
  return {
    demandes,
    obtenirJson: async url => {
      demandes.push(url);
      assert.equal(url, 'https://api.github.com/repos/Snaej-n-Co/ma-bibliotheque/releases/latest');
      return { tag_name: 'v1.2.0', assets: Object.keys(fichiers).filter(n => !(sansAnnonce && n.startsWith('mise-a-jour'))).map(name => ({ name, browser_download_url: base + name })) };
    },
    obtenir: async url => { demandes.push(url); return fichiers[url.slice(base.length)]; },
  };
}
const options = transport => ({ transport, versionActuelle: '1.1.0', langue: 'fr', clePublique: PUBLIQUE, depotGithub: 'Snaej-n-Co/ma-bibliotheque' });

test('une mise à jour signée par l\'auteur et plus récente est proposée, avec ce qui change dans sa langue', async () => {
  const r = await M.chercher(options(fauxGithub()));
  assert.equal(r.etat, 'disponible');
  assert.equal(r.version, '1.2.0');
  assert.deepEqual(r.notes, ['L\'espagnol', 'Le papier « Letter »']);
  assert.equal(r.secret.fichier, 'Ma-bibliotheque-1.2.0-installateur.exe');
  const en = await M.chercher({ ...options(fauxGithub()), langue: 'en-GB' });
  assert.deepEqual(en.notes, ['Spanish', 'Letter paper']);
});

test('une annonce qui n\'est pas signée par l\'auteur est refusée, et rien n\'est téléchargé', async () => {
  const g = fauxGithub({ cle: AUTRE });
  const r = await M.chercher(options(g));
  assert.equal(r.etat, 'refusee');
  assert.match(r.message, /pas signée par l'auteur/);
  assert.ok(!g.demandes.some(u => u.endsWith('.exe')));
});

test('une annonce modifiée après la signature est refusée', async () => {
  const g = fauxGithub();
  const vrai = g.obtenir;
  g.obtenir = async url => (url.endsWith('mise-a-jour.json') ? annonce({ sha256: 'f'.repeat(64) }) : vrai(url));
  assert.equal((await M.chercher(options(g))).etat, 'refusee');
});

test('une version plus ancienne ou égale n\'est pas proposée ; sans annonce, on est à jour', async () => {
  assert.equal((await M.chercher({ ...options(fauxGithub()), versionActuelle: '1.2.0' })).etat, 'a-jour');
  assert.equal((await M.chercher(options(fauxGithub({ json: annonce({ version: '1.0.5' }) })))).etat, 'a-jour');
  assert.equal((await M.chercher(options(fauxGithub({ sansAnnonce: true })))).etat, 'a-jour');
  assert.equal(M.comparerVersions('1.10.0', '1.9.3') > 0, true);
});

test('sans clé publique (pas encore de clé), on ne cherche rien sur Internet', async () => {
  const g = fauxGithub();
  const r = await M.chercher({ ...options(g), clePublique: null });
  assert.equal(r.etat, 'pas-pret');
  assert.equal(g.demandes.length, 0);
});

// Un faux téléchargement : la réponse d'un fetch, en morceaux
const fauxFetch = octets => async () => ({
  ok: true, headers: new Map([['content-length', String(octets.length)]]),
  body: (async function* () { yield octets.subarray(0, 10); yield octets.subarray(10); })(),
});

test('l\'installateur téléchargé est gardé seulement si son empreinte est celle de l\'annonce', async () => {
  const { secret } = await M.chercher(options(fauxGithub()));
  const dossier = dossierTemporaire('maj');
  const vus = [];
  const bon = await M.preparer(secret, dossier, { faireFetch: fauxFetch(INSTALLATEUR), avancement: a => vus.push(a.recu) });
  assert.equal(bon.etat, 'pret');
  assert.deepEqual(fs.readFileSync(bon.fichier), INSTALLATEUR);
  assert.deepEqual(vus, [10, INSTALLATEUR.length]);
  const faux = Buffer.from(INSTALLATEUR);
  faux[3] ^= 1;
  const mauvais = await M.preparer(secret, dossier, { faireFetch: fauxFetch(faux) });
  assert.equal(mauvais.etat, 'refusee');
  assert.equal(fs.existsSync(path.join(dossier, secret.fichier)), false, 'le mauvais fichier est effacé');
});
