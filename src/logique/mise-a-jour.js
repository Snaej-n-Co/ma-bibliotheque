'use strict';
// Les mises à jour : « Aide » → « Chercher une mise à jour » (Internet seulement quand on clique).
//   1. La dernière version publiée sur GitHub : son annonce (mise-a-jour.json) et la signature de l'annonce (mise-a-jour.sig).
//   2. La signature est vérifiée avec la clé publique de l'auteur (cle-publique.js, Ed25519, node:crypto) : sans elle, rien.
//   3. Une version plus ancienne ou égale à celle qu'on a est refusée.
//   4. « Installer » (api.js) : une sauvegarde, le téléchargement, l'empreinte SHA-256 de l'installateur comparée à celle de
//      l'annonce ; puis main.js lance l'installateur sans question et ferme le logiciel, qui se rouvre tout seul.
// L'annonce : { "version": "1.2.0", "fichier": "Ma-bibliotheque-1.2.0-installateur.exe", "taille": 131234567,
//               "sha256": "…", "date": "2027-01-15", "notes": { "fr": ["…", "…"], "en": ["…"] } }

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { t } = require('../interface/langue');
const { telecharger } = require('../internet/telecharger');
const CLE = require('./cle-publique');

const VERSION = /^\d+\.\d+\.\d+$/;
const NOM_FICHIER = /^[A-Za-z0-9._-]+\.exe$/;

// Le dépôt GitHub, lu dans package.json (« repository »)
function depot() {
  try {
    const p = require('../../package.json');
    const url = String((p.repository && (p.repository.url || p.repository)) || '');
    const m = url.match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
    return m ? `${m[1]}/${m[2]}` : null;
  } catch { return null; }
}

function comparerVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}

function signatureValide(octets, signature, clePublique) {
  if (!clePublique) return false;
  try {
    return crypto.verify(null, octets, crypto.createPublicKey(clePublique), Buffer.from(String(signature).trim(), 'base64'));
  } catch { return false; }
}

function lireAnnonce(octets) {
  let a;
  try { a = JSON.parse(octets.toString('utf8')); } catch { return null; }
  if (!a || typeof a !== 'object' || !VERSION.test(a.version) || !NOM_FICHIER.test(a.fichier || '')
    || !/^[0-9a-f]{64}$/.test(a.sha256 || '') || !(Number(a.taille) > 0)) return null;
  return a;
}

// Ce qui change, dans la langue choisie (sinon l'anglais, sinon le français) : une liste de phrases, affichées comme du texte
function notesDans(notes, langue) {
  if (!notes || typeof notes !== 'object') return [];
  const n = notes[langue] || notes[String(langue).split('-')[0]] || notes.en || notes.fr || [];
  return (Array.isArray(n) ? n : [n]).filter(x => typeof x === 'string').map(x => x.slice(0, 300)).slice(0, 20);
}

/**
 * Chercher une mise à jour. Renvoie { etat: 'a-jour' | 'disponible' | 'refusee' | 'pas-pret', … }.
 * 'disponible' garde de quoi l'installer (l'adresse, l'empreinte) : api.js le garde de son côté, la page ne le renvoie jamais.
 */
async function chercher({ transport, versionActuelle, langue = 'fr', clePublique = CLE.PEM, depotGithub = depot() }) {
  if (!clePublique || !depotGithub) {
    return { etat: 'pas-pret', message: t('Les mises à jour automatiques ne sont pas encore prêtes : celle-ci s\'installera à la main.') };
  }
  const derniere = await transport.obtenirJson(`https://api.github.com/repos/${depotGithub}/releases/latest`);
  const fichiers = Array.isArray(derniere && derniere.assets) ? derniere.assets : [];
  const fichier = nom => fichiers.find(f => f && f.name === nom && typeof f.browser_download_url === 'string'
    && /^https:\/\/github\.com\//.test(f.browser_download_url));
  const annonce = fichier('mise-a-jour.json');
  const sig = fichier('mise-a-jour.sig');
  if (!annonce || !sig) return { etat: 'a-jour', version: versionActuelle };
  const octets = await transport.obtenir(annonce.browser_download_url, true);
  const signature = (await transport.obtenir(sig.browser_download_url, true)).toString('utf8');
  if (!signatureValide(octets, signature, clePublique)) {
    return { etat: 'refusee', message: t('Cette mise à jour a été refusée : elle n\'est pas signée par l\'auteur du logiciel. Rien n\'a été installé ; votre version marche toujours.') };
  }
  const a = lireAnnonce(octets);
  if (!a) return { etat: 'refusee', message: t('Cette mise à jour a été refusée : son annonce est illisible. Rien n\'a été installé.') };
  if (comparerVersions(a.version, versionActuelle) <= 0) return { etat: 'a-jour', version: versionActuelle };
  const installateur = fichier(a.fichier);
  if (!installateur) return { etat: 'refusee', message: t('Cette mise à jour a été refusée : son installateur est introuvable. Rien n\'a été installé.') };
  return {
    etat: 'disponible', version: a.version, date: a.date || '', notes: notesDans(a.notes, langue), taille: Number(a.taille),
    secret: { url: installateur.browser_download_url, sha256: a.sha256, taille: Number(a.taille), fichier: a.fichier, version: a.version },
  };
}

/** Télécharger l'installateur et vérifier son empreinte. Renvoie le chemin du fichier prêt à lancer. */
async function preparer(secret, dossier, { avancement, faireFetch } = {}) {
  fs.mkdirSync(dossier, { recursive: true });
  const destination = path.join(dossier, path.basename(secret.fichier));
  const r = await telecharger(secret.url, destination, { avancement, tailleAttendue: secret.taille, faireFetch });
  if (r.sha256 !== secret.sha256 || r.taille !== secret.taille) {
    fs.rmSync(destination, { force: true });
    return { etat: 'refusee', message: t('Le fichier téléchargé n\'est pas celui annoncé : il a été effacé. Rien n\'a été installé.') };
  }
  return { etat: 'pret', fichier: destination };
}

module.exports = { chercher, preparer, comparerVersions, signatureValide, lireAnnonce, notesDans, depot };
