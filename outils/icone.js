'use strict';
// Fabrique l'icône du logiciel (build/icon.png, 256 × 256) à partir d'un dessin : des livres sur une étagère.
// À lancer avec Electron (aucun outil de plus) : npx electron outils/icone.js
// electron-builder en tire l'icône de Windows (.ico) du bureau et de l'installateur.

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect x="8" y="8" width="240" height="240" rx="44" fill="#1d5b46"/>
  <rect x="40" y="62" width="34" height="138" rx="5" fill="#f4efe4"/>
  <rect x="80" y="48" width="30" height="152" rx="5" fill="#e0a100"/>
  <rect x="116" y="70" width="38" height="130" rx="5" fill="#f4efe4"/>
  <rect x="160" y="58" width="28" height="142" rx="5" fill="#9b1c2e" transform="rotate(12 174 200)"/>
  <rect x="44" y="84" width="26" height="6" fill="#1d5b46"/><rect x="44" y="170" width="26" height="6" fill="#1d5b46"/>
  <rect x="120" y="92" width="30" height="6" fill="#1d5b46"/><rect x="120" y="168" width="30" height="6" fill="#1d5b46"/>
  <rect x="30" y="200" width="196" height="14" rx="4" fill="#13402f"/>
</svg>`;

app.whenReady().then(async () => {
  const f = new BrowserWindow({ width: 256, height: 256, show: false, frame: false, transparent: true, useContentSize: true,
    webPreferences: { offscreen: true } });
  await f.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<html><body style="margin:0;background:transparent">${SVG}</body></html>`)}`);
  await new Promise(r => setTimeout(r, 300));
  const image = await f.webContents.capturePage({ x: 0, y: 0, width: 256, height: 256 });
  const sortie = path.join(__dirname, '..', 'build', 'icon.png');
  fs.mkdirSync(path.dirname(sortie), { recursive: true });
  fs.writeFileSync(sortie, image.resize({ width: 256, height: 256 }).toPNG());
  console.log(`Icône écrite : ${sortie}`);
  app.quit();
});
