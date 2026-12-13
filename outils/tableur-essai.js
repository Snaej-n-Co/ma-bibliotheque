'use strict';
// Un « tableur à jour » d'essai, pour les tests et pour l'aperçu du testeur : la copie de son tableur, avec un
// livre de plus, d'un genre qu'elle n'avait pas encore (« polar nordique »). Ce genre n'est pas dans son
// classement : la reprise doit le ranger « à classer », sans rien perdre.
// Le livre est ajouté directement dans le fichier .ods (content.xml), à la fin de sa feuille « biblio idéale alpha » :
// SheetJS ne sait pas réécrire son tableur (ses noms de feuilles dépassent 31 caractères).

const fs = require('node:fs');
const path = require('node:path');

const LIVRE_EN_PLUS = ['NESBØ Jo', 'Le léopard', 'Folio policier - 2012', 'Norvège', 'EUROPE DU NORD', 'polar nordique',
  '_', '', '2009', 'X', 'H', '21e'];
const FEUILLE = 'biblio idéale alpha';

const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cellule = v => (v === '' ? '<table:table-cell/>'
  : `<table:table-cell office:value-type="string" calcext:value-type="string"><text:p>${xml(v)}</text:p></table:table-cell>`);

function creerTableurAJour(source, destination, livre = LIVRE_EN_PLUS) {
  const { CFB } = require('xlsx');
  const zip = CFB.read(fs.readFileSync(source), { type: 'buffer' });
  const entree = CFB.find(zip, 'content.xml');
  let contenu = Buffer.from(entree.content).toString('utf8');
  const debut = contenu.indexOf(`table:name="${FEUILLE}"`);
  if (debut < 0) throw new Error(`Feuille « ${FEUILLE} » introuvable`);
  const fin = contenu.indexOf('</table:table>', debut);
  const dernierTexte = contenu.lastIndexOf('<text:p>', fin);
  const finLigne = contenu.indexOf('</table:table-row>', dernierTexte) + '</table:table-row>'.length;
  const ligne = `<table:table-row table:style-name="ro1">${livre.map(cellule).join('')}</table:table-row>`;
  contenu = contenu.slice(0, finLigne) + ligne + contenu.slice(finLigne);
  entree.content = Buffer.from(contenu, 'utf8');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, CFB.write(zip, { fileType: 'zip', type: 'buffer' }));
  return destination;
}

module.exports = { creerTableurAJour, LIVRE_EN_PLUS };
