'use strict';
// Télécharger un gros fichier (l'installateur d'une mise à jour, environ 130 Mo) : écrit au fur et à mesure dans un
// fichier, avec son empreinte SHA-256 calculée en même temps, et l'avancement pour l'écran.
// Comme le reste d'Internet : seulement quand la personne clique, sans nom ni adresse e-mail.

const fs = require('node:fs');
const crypto = require('node:crypto');
const { ErreurInternet, AGENT } = require('./transport');
const { t } = require('../interface/langue');

const TAILLE_MAX = 400 * 1024 * 1024;
const SILENCE_MAX = 30000; // 30 secondes sans rien recevoir : on arrête

async function telecharger(url, destination, { avancement = () => {}, tailleAttendue = null, faireFetch = fetch } = {}) {
  const controle = new AbortController();
  let minuterie = setTimeout(() => controle.abort(), SILENCE_MAX);
  const relancer = () => { clearTimeout(minuterie); minuterie = setTimeout(() => controle.abort(), SILENCE_MAX); };
  const empreinte = crypto.createHash('sha256');
  let recu = 0;
  let sortie = null;
  try {
    let r;
    try {
      r = await faireFetch(url, { headers: { 'User-Agent': AGENT, Accept: '*/*' }, signal: controle.signal, redirect: 'follow' });
    } catch {
      throw new ErreurInternet(t('Pas de réponse d\'Internet. Réessayez plus tard.'), 'hors-ligne');
    }
    if (!r.ok || !r.body) throw new ErreurInternet(t('Le fichier de la mise à jour n\'a pas pu être téléchargé. Réessayez plus tard.'), 'refus');
    const total = Number(r.headers.get('content-length')) || tailleAttendue || 0;
    if (total > TAILLE_MAX) throw new ErreurInternet(t('Ce fichier est trop gros pour être une mise à jour.'), 'refus');
    sortie = fs.createWriteStream(destination);
    for await (const morceau of r.body) {
      relancer();
      recu += morceau.length;
      if (recu > TAILLE_MAX) throw new ErreurInternet(t('Ce fichier est trop gros pour être une mise à jour.'), 'refus');
      empreinte.update(morceau);
      if (!sortie.write(morceau)) await new Promise(ok => sortie.once('drain', ok));
      avancement({ recu, total });
    }
    await new Promise((ok, ko) => sortie.end(e => (e ? ko(e) : ok())));
    return { taille: recu, sha256: empreinte.digest('hex') };
  } catch (e) {
    if (sortie) sortie.destroy();
    fs.rmSync(destination, { force: true });
    if (e instanceof ErreurInternet) throw e;
    throw new ErreurInternet(t('Le téléchargement s\'est arrêté. Réessayez plus tard.'), 'delai');
  } finally {
    clearTimeout(minuterie);
  }
}

module.exports = { telecharger, TAILLE_MAX };
