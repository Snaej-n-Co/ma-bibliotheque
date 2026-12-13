'use strict';
// Remplacer les images des réponses d'Internet enregistrées pour les tests publics (test/internet/) par de petites
// images faites ici : les affiches et les jaquettes ont des droits d'auteur, et elles ne vont pas dans le dépôt public.
//   npx electron outils/images-essai.js       (Electron, pour fabriquer un vrai JPEG)

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { app, nativeImage } = require('electron');

app.whenReady().then(() => {
  // 120 × 180 : un dégradé vert, puis une bande claire (une « affiche » d'essai)
  const L = 120;
  const H = 180;
  const pixels = Buffer.alloc(L * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < L; x++) {
      const i = (y * L + x) * 4;
      const bande = y > 70 && y < 110;
      pixels[i] = bande ? 230 : 40 + y / 3;     // B
      pixels[i + 1] = bande ? 235 : 90 + x / 2; // G
      pixels[i + 2] = bande ? 225 : 50;         // R
      pixels[i + 3] = 255;
    }
  }
  const jpeg = nativeImage.createFromBitmap(pixels, { width: L, height: H }).toJPEG(80);
  const dossier = path.join(__dirname, '..', 'test', 'internet');
  let n = 0;
  for (const f of fs.existsSync(dossier) ? fs.readdirSync(dossier) : []) {
    const chemin = path.join(dossier, f);
    const r = JSON.parse(zlib.gunzipSync(fs.readFileSync(chemin)).toString('utf8'));
    if (!r.binaire) continue;
    r.corps = jpeg.toString('base64');
    r.type = 'image/jpeg';
    fs.writeFileSync(chemin, zlib.gzipSync(JSON.stringify(r)));
    n++;
  }
  console.log(`${n} image(s) remplacée(s) par une image d'essai (${jpeg.length} octets).`);
  app.quit();
});
