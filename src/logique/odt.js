'use strict';
// Lire un document LibreOffice Writer (.odt), sans paquet : c'est un zip, et le texte est dans « content.xml ».
// node:zlib décompresse ; un petit lecteur XML suffit pour ce qu'on en tire : les paragraphes, dans l'ordre,
// avec leur surlignage (le jaune et le bleu de ses 4e de couverture). Le fichier n'est jamais modifié.
//
//   paragraphes(octets) → [{ texte, fond, titre }] : texte avec ses retours à la ligne ('\n') ; fond : la couleur
//                         de surlignage qui domine (« #ffff6d »), ou null ; titre : un titre de LibreOffice (text:h).

const zlib = require('node:zlib');

const TAILLE_MAX = 64 * 1024 * 1024; // un content.xml de plus de 64 Mo n'est pas un document normal

// ---------------------------------------------------------------- le zip
/** Le contenu d'un fichier du zip (un Buffer), ou null s'il n'y est pas. */
function lireDansZip(octets, nomCherche) {
  // La fin du zip (« End of central directory ») est dans les derniers 64 Ko
  const min = Math.max(0, octets.length - 65557);
  let fin = -1;
  for (let i = octets.length - 22; i >= min; i--) if (octets.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('ce n\'est pas un document LibreOffice');
  const nombre = octets.readUInt16LE(fin + 10);
  let p = octets.readUInt32LE(fin + 16);
  for (let k = 0; k < nombre; k++) {
    if (p + 46 > octets.length || octets.readUInt32LE(p) !== 0x02014b50) throw new Error('le fichier est abîmé');
    const methode = octets.readUInt16LE(p + 10);
    const taille = octets.readUInt32LE(p + 20);
    const lgNom = octets.readUInt16LE(p + 28);
    const lgExtra = octets.readUInt16LE(p + 30);
    const lgCommentaire = octets.readUInt16LE(p + 32);
    const local = octets.readUInt32LE(p + 42);
    const nom = octets.toString('utf8', p + 46, p + 46 + lgNom);
    if (nom === nomCherche) {
      if (local + 30 > octets.length || octets.readUInt32LE(local) !== 0x04034b50) throw new Error('le fichier est abîmé');
      const debut = local + 30 + octets.readUInt16LE(local + 26) + octets.readUInt16LE(local + 28);
      const donnees = octets.subarray(debut, debut + taille);
      if (methode === 0) return Buffer.from(donnees);
      if (methode === 8) return zlib.inflateRawSync(donnees, { maxOutputLength: TAILLE_MAX });
      throw new Error('le fichier est compressé d\'une façon inconnue');
    }
    p += 46 + lgNom + lgExtra + lgCommentaire;
  }
  return null;
}

// ---------------------------------------------------------------- le XML
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decoder = s => s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, e) => {
  if (e[0] !== '#') return ENTITES[e] ?? m;
  const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});

/** Un arbre très simple : { nom, attrs, enfants: [nœud | texte] }. */
function lireXml(texte) {
  const racine = { nom: '#racine', attrs: {}, enfants: [] };
  const pile = [racine];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<![^>]*>|<(\/?)([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(texte))) {
    const haut = pile[pile.length - 1];
    if (m[6] !== undefined) { haut.enfants.push(decoder(m[6])); continue; }
    if (m[1] !== undefined) { haut.enfants.push(m[1]); continue; }
    if (!m[3]) continue; // un commentaire, une déclaration
    if (m[2] === '/') { if (pile.length > 1) pile.pop(); continue; }
    const attrs = {};
    for (const a of m[4].matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decoder(a[2] ?? a[3]);
    const n = { nom: m[3], attrs, enfants: [] };
    haut.enfants.push(n);
    if (!m[5]) pile.push(n);
  }
  return racine;
}

const trouver = (n, nom) => {
  if (typeof n !== 'object') return null;
  if (n.nom === nom) return n;
  for (const e of n.enfants) { const r = trouver(e, nom); if (r) return r; }
  return null;
};

// ---------------------------------------------------------------- les paragraphes
const SANS_FOND = new Set([undefined, null, '', 'transparent']);

// Le surlignage de chaque style automatique (celui du paragraphe ou d'un morceau de texte)
function lireStyles(racine) {
  const fonds = new Map();
  const auto = trouver(racine, 'office:automatic-styles');
  if (!auto) return fonds;
  for (const s of auto.enfants) {
    if (typeof s !== 'object' || s.nom !== 'style:style') continue;
    let fond = null;
    for (const p of s.enfants) {
      if (typeof p !== 'object') continue;
      if ((p.nom === 'style:text-properties' || p.nom === 'style:paragraph-properties') && !SANS_FOND.has(p.attrs['fo:background-color'])) {
        fond = fond || p.attrs['fo:background-color'].toLowerCase();
      }
    }
    fonds.set(s.attrs['style:name'], fond);
  }
  return fonds;
}

// Ce qu'on ne lit pas : les commentaires, les notes, les images, les changements suivis, les repères
const IGNORES = new Set(['office:annotation', 'office:annotation-end', 'text:note', 'draw:frame', 'draw:a', 'text:tracked-changes',
  'text:bookmark', 'text:bookmark-start', 'text:bookmark-end', 'text:soft-page-break', 'text:sequence-decls', 'office:forms']);

function morceaux(n, fonds, fond, sortie) {
  for (const e of n.enfants) {
    if (typeof e === 'string') { sortie.push({ t: e, fond }); continue; }
    if (IGNORES.has(e.nom)) continue;
    if (e.nom === 'text:s') sortie.push({ t: ' '.repeat(Math.min(100, Number(e.attrs['text:c']) || 1)), fond });
    else if (e.nom === 'text:tab') sortie.push({ t: ' ', fond });
    else if (e.nom === 'text:line-break') sortie.push({ t: '\n', fond: null });
    else if (e.nom === 'text:span') {
      const f = fonds.get(e.attrs['text:style-name']);
      morceaux(e, fonds, f || fond, sortie);
    } else morceaux(e, fonds, fond, sortie);
  }
}

// Le surlignage d'un paragraphe : celui de son style, sinon celui qui couvre au moins 80 % de ses lettres
function fondDominant(fondParagraphe, liste) {
  if (fondParagraphe) return fondParagraphe;
  const parFond = new Map();
  let total = 0;
  for (const { t, fond } of liste) {
    const n = t.replace(/\s/g, '').length;
    total += n;
    parFond.set(fond, (parFond.get(fond) || 0) + n);
  }
  let meilleur = null;
  let max = 0;
  for (const [f, n] of parFond) if (n > max) { max = n; meilleur = f; }
  return meilleur && max >= 0.8 * total ? meilleur : null;
}

/** Les paragraphes d'un .odt (ses octets), dans l'ordre. */
function paragraphes(octets) {
  const contenu = lireDansZip(octets, 'content.xml');
  if (!contenu) throw new Error('le texte du document est introuvable');
  const racine = lireXml(contenu.toString('utf8'));
  const fonds = lireStyles(racine);
  const corps = trouver(racine, 'office:text');
  const sortie = [];
  if (!corps) return sortie;
  const parcourir = (n, avant = '') => {
    for (const e of n.enfants) {
      if (typeof e !== 'object' || IGNORES.has(e.nom)) continue;
      if (e.nom === 'text:p' || e.nom === 'text:h') {
        const liste = [];
        morceaux(e, fonds, null, liste);
        const texte = liste.map(x => x.t).join('').replace(/[  \t]+\n/g, '\n').replace(/\n[  \t]+/g, '\n');
        if (!texte.trim()) continue;
        sortie.push({ texte: avant + texte.trim(), fond: fondDominant(fonds.get(e.attrs['text:style-name']), liste), titre: e.nom === 'text:h' });
      } else if (e.nom === 'text:list') {
        for (const item of e.enfants) if (typeof item === 'object') parcourir(item, '- ');
      } else {
        parcourir(e, avant);
      }
    }
  };
  parcourir(corps);
  return sortie;
}

module.exports = { paragraphes, lireDansZip, lireXml };
