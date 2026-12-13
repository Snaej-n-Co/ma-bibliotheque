'use strict';
// Une image (la jaquette d'un album, l'affiche d'un film ; étape 17) : qu'elle vienne d'Internet, du presse-papiers ou
// d'un fichier, elle fait le même chemin, et rien d'autre que l'image ne passe :
//   1. elle est vérifiée : ses premiers octets disent que c'est une image (JPEG, PNG, GIF, WebP ou BMP), moins de 20 Mo ;
//   2. elle est lue et refaite par le cœur d'Electron (`nativeImage`, aucun paquet) : réduite à 400 pixels de haut au
//      plus, et réenregistrée en JPEG (environ 30 Ko) ;
//   3. elle est gardée dans sa base (donc dans ses sauvegardes) et affichée depuis là, sans Internet.
// Hors d'Electron (les tests, l'aperçu du testeur), « refaire » est remplacé par une version simple qui n'accepte
// que le JPEG, tel quel.

const { ErreurSaisie } = require('./livres');
const { t } = require('../interface/langue');

const MAX_OCTETS = 20 * 1024 * 1024;
const HAUTEUR = 400;

/** La sorte d'image, d'après ses premiers octets ; null si ce n'est pas une image. */
function sorteImage(o) {
  if (!Buffer.isBuffer(o) || o.length < 12) return null;
  if (o[0] === 0xFF && o[1] === 0xD8 && o[2] === 0xFF) return 'jpeg';
  if (o.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))) return 'png';
  if (o.subarray(0, 4).toString('latin1') === 'GIF8') return 'gif';
  if (o.subarray(0, 4).toString('latin1') === 'RIFF' && o.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (o[0] === 0x42 && o[1] === 0x4D) return 'bmp';
  return null;
}

// Hors d'Electron : le JPEG seulement, tel quel
const refaireSimple = octets => (sorteImage(octets) === 'jpeg' ? { jpeg: octets } : null);

/**
 * Vérifier et refaire une image. refaire(octets) → { jpeg } ou null : fourni par le cœur d'Electron (main.js).
 * Renvoie les octets du JPEG à garder.
 */
function preparer(octets, refaire = refaireSimple) {
  if (!Buffer.isBuffer(octets) || !octets.length) throw new ErreurSaisie(t('Ce n\'est pas une image.'));
  if (octets.length > MAX_OCTETS) throw new ErreurSaisie(t('Cette image est trop lourde (plus de 20 Mo) : choisissez-en une plus petite.'));
  if (!sorteImage(octets)) throw new ErreurSaisie(t('Ce n\'est pas une image (JPEG ou PNG).'));
  let r = null;
  try {
    r = refaire(octets);
  } catch {
    r = null;
  }
  if (!r || !Buffer.isBuffer(r.jpeg) || sorteImage(r.jpeg) !== 'jpeg') {
    throw new ErreurSaisie(t('Cette image n\'a pas pu être lue. Ouvrez-la dans votre navigateur, faites un clic droit dessus, « Copier l\'image », puis « Coller une image ».'));
  }
  if (r.jpeg.length > 2 * 1024 * 1024) throw new ErreurSaisie(t('Cette image reste trop lourde, même réduite.'));
  return r.jpeg;
}

/** Ce que la page affiche : l'image en « data: » (la seule forme d'image que la page accepte, avec les siennes). */
const pourEcran = jpeg => (jpeg ? `data:image/jpeg;base64,${Buffer.from(jpeg).toString('base64')}` : null);

module.exports = { preparer, pourEcran, sorteImage, refaireSimple, HAUTEUR, MAX_OCTETS };
