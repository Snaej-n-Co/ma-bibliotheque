'use strict';
// Lit le fichier « correspondances.txt » : son classement de départ (genres, zones, pays, types)
// et les autres façons d'écrire chaque nom dans son tableur.

const fs = require('node:fs');
const path = require('node:path');
const { cle } = require('../logique/texte');
const { t } = require('../interface/langue');

const FICHIER = path.join(__dirname, 'correspondances.txt');

function decouper(ligne) {
  const i = ligne.indexOf('=');
  if (i < 0) return { nom: ligne.trim(), autres: [] };
  return {
    nom: ligne.slice(0, i).trim(),
    autres: ligne.slice(i + 1).split(',').map(s => s.trim()).filter(Boolean),
  };
}

function lireCorrespondances(fichier = FICHIER) {
  const texte = fs.readFileSync(fichier, 'utf8');
  const res = { genres: [], zones: [], types: {} };
  let partie = null;
  let zone = null;
  texte.split(/\r?\n/).forEach((brut, i) => {
    const ligne = brut.trim();
    if (!ligne || ligne.startsWith('#')) return;
    const titre = ligne.match(/^\[(.+)\]$/);
    if (titre) { partie = titre[1].toUpperCase(); zone = null; return; }
    const erreur = msg => { throw new Error(t('correspondances.txt, ligne {ligne} : {message}', { ligne: i + 1, message: msg })); };
    if (partie === 'GENRES') {
      res.genres.push(decouper(ligne));
    } else if (partie === 'ZONES ET PAYS') {
      const z = ligne.match(/^ZONE\s*:\s*(.+)$/i);
      if (z) { zone = { ...decouper(z[1]), pays: [] }; res.zones.push(zone); return; }
      if (!zone) erreur(t('un pays doit venir après une ligne « {zone} »', { zone: 'ZONE :' }));
      zone.pays.push(decouper(ligne));
    } else if (partie === 'TYPES') {
      const { nom, autres } = decouper(ligne);
      const type = { papier: 'papier', numerique: 'numerique', listedenvies: 'envie' }[cle(autres[0] || '')];
      if (!type) erreur(t('type inconnu « {type} »', { type: autres[0] || '' }));
      res.types[nom.toUpperCase()] = type;
    } else {
      erreur(t('ligne en dehors d\'une partie {genres}, {zones} ou {types}', { genres: '[GENRES]', zones: '[ZONES ET PAYS]', types: '[TYPES]' }));
    }
  });
  verifier(res);
  return res;
}

// Deux genres (ou deux pays) ne doivent pas pouvoir se confondre.
function verifier(res) {
  const unique = (liste, quoi) => {
    const vus = new Map();
    for (const e of liste) {
      for (const n of [e.nom, ...e.autres]) {
        const k = cle(n);
        if (vus.has(k) && vus.get(k) !== e.nom) {
          const v = { nom: n, premier: vus.get(k), second: e.nom };
          throw new Error(quoi === 'genres'
            ? t('correspondances.txt : « {nom} » est donné pour deux genres ({premier} et {second})', v)
            : t('correspondances.txt : « {nom} » est donné pour deux pays ({premier} et {second})', v));
        }
        vus.set(k, e.nom);
      }
    }
  };
  unique(res.genres, 'genres');
  unique(res.zones.flatMap(z => z.pays), 'pays');
  if (!res.genres.length) throw new Error(t('correspondances.txt : aucun genre'));
  if (!res.zones.length) throw new Error(t('correspondances.txt : aucune zone'));
}

module.exports = { lireCorrespondances, FICHIER };
