'use strict';
// « Enregistrer pour retoucher dans LibreOffice » (étape 8) : un fichier .odg (LibreOffice Draw), une page par
// protège-livre (et par feuille d'étiquettes), à la taille réelle, avec des cadres de texte qu'elle peut déplacer,
// agrandir et réécrire, et les plis en pointillés.
// Un .odg est un zip : « mimetype » d'abord et sans compression, puis content.xml, styles.xml, meta.xml et
// META-INF/manifest.xml. Le zip est écrit ici (zlib de Node : deflate et crc32), sans aucun paquet.
//
// Le plan des pages vient de l'écran (MB.dessin.planOdg) : il est vérifié ici, nombre par nombre.
// Dans LibreOffice Draw, toutes les pages d'un fichier ont la même taille (vu le 10/12/2026 avec LibreOffice 26.8.3) :
// d'où un fichier par papier (A4 couchée, A3 couchée, étiquettes sur une feuille debout).

const zlib = require('node:zlib');
const { ErreurSaisie } = require('./livres');
const { t } = require('../interface/langue');

// ---------------------------------------------------------------- le zip
function dateDos(d) {
  return {
    heure: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    jour: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/** fichiers : [{ nom, donnees: Buffer|string, stocke: bool }] → le zip, dans cet ordre */
function zip(fichiers, quand = new Date()) {
  const { heure, jour } = dateDos(quand);
  const morceaux = [];
  const central = [];
  let position = 0;
  for (const f of fichiers) {
    const nom = Buffer.from(f.nom, 'utf8');
    const brut = Buffer.isBuffer(f.donnees) ? f.donnees : Buffer.from(f.donnees, 'utf8');
    const methode = f.stocke ? 0 : 8;
    const donnees = f.stocke ? brut : zlib.deflateRawSync(brut, { level: 9 });
    const crc = zlib.crc32(brut) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);          // version nécessaire
    local.writeUInt16LE(0x0800, 6);      // les noms sont en UTF-8
    local.writeUInt16LE(methode, 8);
    local.writeUInt16LE(heure, 10);
    local.writeUInt16LE(jour, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(donnees.length, 18);
    local.writeUInt32LE(brut.length, 22);
    local.writeUInt16LE(nom.length, 26);
    local.writeUInt16LE(0, 28);
    morceaux.push(local, nom, donnees);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(methode, 10);
    c.writeUInt16LE(heure, 12);
    c.writeUInt16LE(jour, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(donnees.length, 20);
    c.writeUInt32LE(brut.length, 24);
    c.writeUInt16LE(nom.length, 28);
    c.writeUInt32LE(position, 42);
    central.push(c, nom);
    position += 30 + nom.length + donnees.length;
  }
  const tailleCentral = central.reduce((n, b) => n + b.length, 0);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(fichiers.length, 8);
  fin.writeUInt16LE(fichiers.length, 10);
  fin.writeUInt32LE(tailleCentral, 12);
  fin.writeUInt32LE(position, 16);
  return Buffer.concat([...morceaux, ...central, fin]);
}

// ---------------------------------------------------------------- vérifier le plan venu de l'écran
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const nombre = (v, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new ErreurSaisie(t('Le fichier pour LibreOffice n\'a pas pu être préparé.'));
  return Math.round(n * 100) / 100;
};
const TAILLES = { '297x210': 'A4l', '420x297': 'A3l', '210x297': 'A4p', '297x420': 'A3p' };

function verifierPlan(plan) {
  if (!Array.isArray(plan) || !plan.length || plan.length > 300) throw new ErreurSaisie(t('Il n\'y a rien à enregistrer.'));
  return plan.map(p => {
    const largeur = nombre(p && p.largeur, 100, 500);
    const hauteur = nombre(p && p.hauteur, 100, 500);
    const format = TAILLES[`${largeur}x${hauteur}`];
    if (!format) throw new ErreurSaisie(t('Ce papier n\'est pas possible.'));
    if (!Array.isArray(p.formes) || p.formes.length > 200) throw new ErreurSaisie(t('Le fichier pour LibreOffice n\'a pas pu être préparé.'));
    const formes = p.formes.map(f => {
      if (f && f.type === 'ligne') {
        return { type: 'ligne', x1: nombre(f.x1, 0, largeur), y1: nombre(f.y1, 0, hauteur), x2: nombre(f.x2, 0, largeur), y2: nombre(f.y2, 0, hauteur), style: f.style === 'cadre' ? 'cadre' : 'pli' };
      }
      if (f && f.type === 'texte') {
        return {
          type: 'texte', x: nombre(f.x, -50, largeur + 50), y: nombre(f.y, -50, hauteur + 50), l: nombre(f.l, 1, 500), h: nombre(f.h, 1, 500),
          texte: String(f.texte ?? '').slice(0, 10000), taille: nombre(f.taille, 0.5, 40), gras: !!f.gras,
          rotation: [0, 90, -90].includes(f.rotation) ? f.rotation : 0, align: ['gauche', 'centre'].includes(f.align) ? f.align : 'centre',
        };
      }
      throw new ErreurSaisie(t('Le fichier pour LibreOffice n\'a pas pu être préparé.'));
    });
    return { largeur, hauteur, format, nom: String(p.nom ?? '').slice(0, 200), formes };
  });
}

// ---------------------------------------------------------------- le document
const mmCm = n => `${(Math.round(n * 100) / 1000).toString()}cm`; // en cm : la forme que LibreOffice écrit lui-même
const PT_PAR_MM = 72 / 25.4;

function contenu(pages) {
  // Un style de paragraphe par taille de texte (et gras), un style de cadre par alignement
  const stylesTexte = new Map();
  const styleDe = (taille, gras) => {
    const cle = `${Math.round(taille * PT_PAR_MM * 10) / 10}-${gras ? 'g' : 'n'}`;
    if (!stylesTexte.has(cle)) stylesTexte.set(cle, `T${stylesTexte.size + 1}`);
    return stylesTexte.get(cle);
  };
  const corps = pages.map((p, i) => {
    const formes = p.formes.map(f => {
      if (f.type === 'ligne') {
        return `<draw:line draw:style-name="${f.style === 'cadre' ? 'gr-cadre' : 'gr-pli'}" draw:layer="layout" svg:x1="${mmCm(f.x1)}" svg:y1="${mmCm(f.y1)}" svg:x2="${mmCm(f.x2)}" svg:y2="${mmCm(f.y2)}"><text:p/></draw:line>`;
      }
      const style = styleDe(f.taille, f.gras);
      const para = `P-${f.align}`;
      const lignes = f.texte.split('\n').map(x => `<text:p text:style-name="${para}"><text:span text:style-name="${style}">${xml(x)}</text:span></text:p>`).join('');
      // Un texte tourné : le cadre est décrit couché (largeur = sa longueur), puis tourné autour de son coin, puis placé
      let place;
      if (f.rotation === 0) {
        place = `svg:x="${mmCm(f.x)}" svg:y="${mmCm(f.y)}" svg:width="${mmCm(f.l)}" svg:height="${mmCm(f.h)}"`;
      } else {
        // (f.x, f.y, f.l, f.h) : le rectangle à l'écran (debout) ; le cadre couché fait f.h de long et f.l d'épaisseur
        const angle = f.rotation === 90 ? Math.PI / 2 : -Math.PI / 2; // 90 : se lit de bas en haut
        const tx = f.rotation === 90 ? f.x : f.x + f.l;
        const ty = f.rotation === 90 ? f.y + f.h : f.y;
        place = `svg:width="${mmCm(f.h)}" svg:height="${mmCm(f.l)}" draw:transform="rotate (${angle.toFixed(10)}) translate (${mmCm(tx)} ${mmCm(ty)})"`;
      }
      return `<draw:frame draw:style-name="${f.align === 'gauche' ? 'gr-texte-haut' : 'gr-texte'}" draw:layer="layout" ${place}><draw:text-box>${lignes}</draw:text-box></draw:frame>`;
    }).join('');
    return `<draw:page draw:name="${xml(p.nom || t('Page {n}', { n: i + 1 }))}" draw:style-name="dp1" draw:master-page-name="${p.format}">${formes}</draw:page>`;
  }).join('');
  const auto = [...stylesTexte.entries()].map(([cle, nom]) => {
    const [pt, g] = cle.split('-');
    return `<style:style style:name="${nom}" style:family="text"><style:text-properties fo:font-family="Georgia" style:font-family-generic="roman" fo:font-size="${pt}pt"${g === 'g' ? ' fo:font-weight="bold"' : ''}/></style:style>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content ${NS} office:version="1.3">
<office:automatic-styles>
<style:style style:name="dp1" style:family="drawing-page"/>
<style:style style:name="gr-pli" style:family="graphic" style:parent-style-name="standard"><style:graphic-properties draw:stroke="dash" draw:stroke-dash="Pointilles" svg:stroke-width="0.03cm" svg:stroke-color="#9a9a9a" draw:fill="none"/></style:style>
<style:style style:name="gr-cadre" style:family="graphic" style:parent-style-name="standard"><style:graphic-properties draw:stroke="solid" svg:stroke-width="0.03cm" svg:stroke-color="#555555" draw:fill="none"/></style:style>
<style:style style:name="gr-texte" style:family="graphic" style:parent-style-name="standard"><style:graphic-properties draw:stroke="none" draw:fill="none" draw:textarea-horizontal-align="center" draw:textarea-vertical-align="middle" draw:auto-grow-height="false" draw:auto-grow-width="false" fo:padding-top="0cm" fo:padding-bottom="0cm" fo:padding-left="0cm" fo:padding-right="0cm" fo:min-height="0cm"/></style:style>
<style:style style:name="gr-texte-haut" style:family="graphic" style:parent-style-name="standard"><style:graphic-properties draw:stroke="none" draw:fill="none" draw:textarea-horizontal-align="left" draw:textarea-vertical-align="top" draw:auto-grow-height="false" draw:auto-grow-width="false" fo:padding-top="0cm" fo:padding-bottom="0cm" fo:padding-left="0cm" fo:padding-right="0cm" fo:min-height="0cm"/></style:style>
<style:style style:name="P-centre" style:family="paragraph"><style:paragraph-properties fo:text-align="center"/></style:style>
<style:style style:name="P-gauche" style:family="paragraph"><style:paragraph-properties fo:text-align="start"/></style:style>
${auto}
</office:automatic-styles>
<office:body><office:drawing>${corps}</office:drawing></office:body>
</office:document-content>`;
}

const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" '
  + 'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" '
  + 'xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" '
  + 'xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/"';

function styles() {
  const mise = (nom, l, h) => `<style:page-layout style:name="PM-${nom}"><style:page-layout-properties fo:margin-top="0cm" fo:margin-bottom="0cm" fo:margin-left="0cm" fo:margin-right="0cm" fo:page-width="${mmCm(l)}" fo:page-height="${mmCm(h)}" style:print-orientation="${l > h ? 'landscape' : 'portrait'}"/></style:page-layout>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles ${NS} office:version="1.3">
<office:styles>
<draw:stroke-dash draw:name="Pointilles" draw:display-name="${xml(t('Pointillés'))}" draw:style="rect" draw:dots1="1" draw:dots1-length="0.2cm" draw:distance="0.15cm"/>
<style:default-style style:family="graphic"><style:text-properties fo:font-family="Georgia" fo:language="fr" fo:country="FR"/></style:default-style>
<style:style style:name="standard" style:family="graphic"><style:graphic-properties draw:stroke="solid" svg:stroke-width="0cm" svg:stroke-color="#000000" draw:fill="none"/></style:style>
</office:styles>
<office:automatic-styles>
${mise('A4l', 297, 210)}${mise('A3l', 420, 297)}${mise('A4p', 210, 297)}${mise('A3p', 297, 420)}
</office:automatic-styles>
<office:master-styles>
<style:master-page style:name="A4l" style:page-layout-name="PM-A4l"/>
<style:master-page style:name="A3l" style:page-layout-name="PM-A3l"/>
<style:master-page style:name="A4p" style:page-layout-name="PM-A4p"/>
<style:master-page style:name="A3p" style:page-layout-name="PM-A3p"/>
</office:master-styles>
</office:document-styles>`;
}

const MANIFESTE = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3">
<manifest:file-entry manifest:full-path="/" manifest:version="1.3" manifest:media-type="application/vnd.oasis.opendocument.graphics"/>
<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
<manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
<manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;

const meta = quand => `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta ${NS} office:version="1.3"><office:meta><meta:generator>Ma bibliothèque</meta:generator><dc:title>${xml(t('Mes protège-livres'))}</dc:title><meta:creation-date>${quand.toISOString().slice(0, 19)}</meta:creation-date></office:meta></office:document-meta>`;

function unFichier(pages, quand) {
  return zip([
    { nom: 'mimetype', donnees: 'application/vnd.oasis.opendocument.graphics', stocke: true },
    { nom: 'content.xml', donnees: contenu(pages) },
    { nom: 'styles.xml', donnees: styles() },
    { nom: 'meta.xml', donnees: meta(quand) },
    { nom: 'META-INF/manifest.xml', donnees: MANIFESTE },
  ], quand);
}

// Le nom de chaque papier, pour le nom du fichier (traduit au moment de l'enregistrer)
const NOMS = () => ({ A4l: 'A4', A3l: 'A3', A4p: t('étiquettes A4'), A3p: t('étiquettes A3') });

/** Les fichiers .odg, un par papier, d'après le plan des pages venu de l'écran : [{ papier, pages, donnees }] */
function fabriquer(plan, quand = new Date()) {
  const pages = verifierPlan(plan);
  const groupes = new Map();
  for (const p of pages) {
    if (!groupes.has(p.format)) groupes.set(p.format, []);
    groupes.get(p.format).push(p);
  }
  return [...groupes].map(([format, ps]) => ({ papier: NOMS()[format], pages: ps.length, donnees: unFichier(ps, quand) }));
}

module.exports = { fabriquer, zip, verifierPlan };
