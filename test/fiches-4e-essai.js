'use strict';
// Des fichiers de 4e de couverture inventés (LibreOffice .odt), pour les tests et l'aperçu (étape 18) : la même forme
// que les siens (le pays surligné en bleu, une ligne « AUTEUR Prénom / titre » surlignée en jaune, puis le texte),
// sur la bibliothèque d'exemple, avec des textes écrits pour l'occasion. Aucun de ses textes à elle.

const fs = require('node:fs');
const path = require('node:path');
const { zip } = require('../src/logique/odg');

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" '
  + 'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" '
  + 'xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"';

/**
 * Un .odt : paragraphes = [{ texte, fond: 'jaune' | 'bleu' | 'jaune-mots' | null, titre: bool }]
 * (« jaune-mots » : le jaune est sur les mots, pas sur le paragraphe ; un « \n » dans le texte : un retour à la ligne).
 */
function odt(paragraphes) {
  const corps = paragraphes.map(p => {
    const lignes = String(p.texte).split('\n').map(esc).join('<text:line-break/>');
    if (p.titre) return `<text:h text:style-name="P3" text:outline-level="2">${lignes}</text:h>`;
    if (p.fond === 'jaune') return `<text:p text:style-name="P1">${lignes}</text:p>`;
    if (p.fond === 'bleu') return `<text:p text:style-name="P2">${lignes}</text:p>`;
    if (p.fond === 'jaune-mots') return `<text:p text:style-name="P3"><text:span text:style-name="T1">${lignes}</text:span></text:p>`;
    return `<text:p text:style-name="P3">${lignes}</text:p>`;
  }).join('');
  const contenu = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS} office:version="1.2"><office:automatic-styles>`
    + '<style:style style:name="P1" style:family="paragraph"><style:text-properties fo:background-color="#ffff6d"/></style:style>'
    + '<style:style style:name="P2" style:family="paragraph"><style:text-properties fo:background-color="#dee6ef"/></style:style>'
    + '<style:style style:name="P3" style:family="paragraph"><style:text-properties fo:font-size="9pt"/></style:style>'
    + '<style:style style:name="T1" style:family="text"><style:text-properties fo:background-color="#ffff6d"/></style:style>'
    + `</office:automatic-styles><office:body><office:text><text:sequence-decls/>${corps}</office:text></office:body></office:document-content>`;
  const manifeste = '<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">'
    + '<manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>'
    + '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>';
  return zip([
    { nom: 'mimetype', donnees: 'application/vnd.oasis.opendocument.text', stocke: true },
    { nom: 'content.xml', donnees: contenu },
    { nom: 'META-INF/manifest.xml', donnees: manifeste },
  ]);
}

// Les textes : écrits pour les tests (des résumés très courts d'œuvres anciennes)
const TEXTES = {
  notreDame: ['Paris, 1482 : sous les tours de la cathédrale, Esmeralda danse, Frollo la guette et Quasimodo veille.',
    'Un grand roman sur la ville, la foule et la fatalité.'],
  strogoff: 'Un courrier du tsar traverse la Sibérie en guerre pour porter un message à Irkoutsk.',
  germinal: 'Dans les mines du Nord, Étienne Lantier découvre la misère des mineurs et la grève.',
  bonheur: 'Denise arrive à Paris et entre au grand magasin « Au Bonheur des Dames ».',
  mousquetaires: "D'Artagnan monte à Paris et se lie d'amitié avec Athos, Porthos et Aramis.",
  miserables: 'Un texte de son fichier, différent du résumé déjà écrit dans le logiciel.',
  illusions: 'Lucien de Rubempré quitte Angoulême pour conquérir Paris.',
  inconnu: 'Un livre qui n\'est pas dans la bibliothèque.',
  legende: 'Un livre de cet auteur qui n\'est pas dans la bibliothèque.',
  constant: 'Une comédie de quiproquos autour d\'un prénom.',
  fleurs: 'Un recueil de poèmes publié en 1857.',
};

/**
 * Écrire le dossier d'essai ; variante « changee » : le texte de « Michel Strogoff » a changé dans le fichier,
 * et une fiche de plus (« Vingt ans après »). Renvoie le dossier.
 */
function ecrireDossierEssai(dossier, { variante = null } = {}) {
  fs.rmSync(dossier, { recursive: true, force: true });
  fs.mkdirSync(path.join(dossier, 'ROMANS'), { recursive: true });
  const romans = [
    { texte: 'ROMANS', titre: true },
    { texte: 'FRANCE', fond: 'bleu' },
    { texte: 'HUGO Victor / Les Misérables', fond: 'jaune' },
    { texte: TEXTES.miserables },
    { texte: 'HUGO Victor / notre-dame de paris', fond: 'jaune' },
    { texte: TEXTES.notreDame[0] },
    { texte: TEXTES.notreDame[1] },
    { texte: 'VERNE Jules / michel strogoff', fond: 'jaune-mots' },
    { texte: variante === 'changee' ? `${TEXTES.strogoff} (texte corrigé)` : TEXTES.strogoff },
    { texte: 'ZOLA Émile/ germinal' }, // pas surlignée : reconnue quand même
    { texte: TEXTES.germinal },
    { texte: `ZOLA Émile / Au bonheur des dames\n${TEXTES.bonheur}`, fond: 'jaune' }, // le texte sur la 2e ligne du même paragraphe
    { texte: 'FLAUBERT Gustave / madame bovary', fond: 'jaune' }, // pas encore de texte
    { texte: 'DUMAS Alexandre / Les trois mousquetaires – tome 1', fond: 'jaune' },
    { texte: TEXTES.mousquetaires },
    { texte: 'BALZAC Honoré de / les illusions perdues de Lucien', fond: 'jaune' }, // presque sûre : à vérifier
    { texte: TEXTES.illusions },
    { texte: 'DUPONT Jean / Un livre inconnu', fond: 'jaune' }, // l'auteur n'est pas dans la bibliothèque
    { texte: TEXTES.inconnu },
    { texte: 'HUGO Victor / La légende des siècles', fond: 'jaune' }, // le titre n'est pas dans la bibliothèque
    { texte: TEXTES.legende },
  ];
  if (variante === 'changee') romans.push({ texte: 'DUMAS Alexandre / vingt ans après', fond: 'jaune' }, { texte: 'La suite des aventures des mousquetaires.' });
  fs.writeFileSync(path.join(dossier, 'ROMANS', '_ROMANS FRANCE.odt'), odt(romans));
  fs.writeFileSync(path.join(dossier, 'THEATRE.odt'), odt([
    { texte: 'IRLANDE', fond: 'bleu' },
    { texte: "WILDE Oscar / L'importance d'être constant", fond: 'jaune' },
    { texte: TEXTES.constant },
  ]));
  fs.writeFileSync(path.join(dossier, 'POESIE.odt'), odt([
    { texte: 'FRANCE', fond: 'bleu' },
    { texte: 'BAUDELAIRE Charles / les fleurs du mal', fond: 'jaune' },
    { texte: TEXTES.fleurs },
  ]));
  fs.writeFileSync(path.join(dossier, 'pas un document.odt'), 'ceci n\'est pas un fichier LibreOffice');
  return dossier;
}

module.exports = { odt, ecrireDossierEssai, TEXTES };
