'use strict';
// Importer ses feuilles « films » et « films animation » (étape 15, docs/cadrage/12-films-musique.md).
// Ses colonnes : (O ou N), REALISATEUR (prénom, puis nom dans la colonne suivante), TITRE, TITRE ORIGINAL,
// ORIGINE REALISATEUR, ORIGINE FILM, ANNEE, ACTEUR 1… (le nom, puis le rôle à la ligne), DATE ACHAT.
// Plusieurs réalisateurs : un par ligne dans la case (« JAMES / SAMUEL / FORD » et « ALGAR / ARMSTRONG / BEEBE »).
// « films animation » a des lignes de groupe (« CLASSIQUES DISNEY ») : les films suivants en font partie.
// « O » / « N » : hypothèse du 10/12/2026 (à confirmer avec elle) : « O » = je l'ai, « N » = pas encore (liste d'envies).

const { feuille, plage, cellule, texteCellule } = require('./feuilles');
const { nettoyer } = require('../logique/texte');

const FEUILLES_FILMS = [['films', 'film'], ['films animation', 'animation']];
const p2 = n => String(n).padStart(2, '0');
const dateIso = d => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
// Les lignes d'une case (le texte brut, sans remplacer les retours à la ligne)
const lignesDe = c => (c ? String(c.w ?? c.v ?? '').split(/\r?\n/).map(x => nettoyer(x)).filter(Boolean) : []);
// « WOODY » → « Woody », « JEAN-PIERRE » → « Jean-Pierre » (son prénom ; le nom reste comme elle l'a écrit)
const prenom = p => p.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

function realisateurs(cPrenoms, cNoms) {
  const prenoms = lignesDe(cPrenoms);
  const noms = lignesDe(cNoms);
  const n = Math.max(prenoms.length, noms.length);
  const r = [];
  for (let i = 0; i < n; i++) {
    const nom = noms[i] || '';
    const pr = prenoms[i] ? prenom(prenoms[i]) : '';
    if (nom || pr) r.push({ prenom: pr, nom });
  }
  return r;
}

// Un acteur : « NOAH HUNTLEY » puis « PETER » à la ligne (son rôle) ; sans retour à la ligne, tout est le nom
function acteur(c) {
  const l = lignesDe(c);
  if (!l.length) return null;
  return { nom: l[0], role: l.slice(1).join(' ') };
}

/**
 * Appelé par importerOds, dans la même transaction que ses livres. Renvoie le rapport des films.
 */
function importerFilms(db, classeur, maintenant) {
  const rapport = { films: 0, animation: 0, parType: { possede: 0, envie: 0 }, groupes: [], dates: 0, feuilles: 0 };
  const ins = db.prepare(`INSERT INTO films (sorte, groupe, realisateurs, titre, titre_original, annee, origine_realisateur, origine_film,
                            acteurs, type, date_achat, ordre, cree_le, modifie_le)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  FEUILLES_FILMS.forEach(([nomFeuille, sorte], f) => {
    const ws = feuille(classeur, nomFeuille, false);
    if (!ws) return;
    rapport.feuilles++;
    const r = plage(ws);
    const entete = [];
    for (let j = 0; j <= r.e.c; j++) entete.push(texteCellule(cellule(ws, 0, j)).toUpperCase());
    const col = nom => entete.indexOf(nom);
    const cReal = col('REALISATEUR');
    const cTitre = col('TITRE');
    const cActeurs = entete.map((e, j) => (/^ACTEUR \d+$/.test(e) ? j : -1)).filter(j => j >= 0);
    let groupe = '';
    for (let i = 1; i <= r.e.r; i++) {
      const c = j => (j >= 0 ? cellule(ws, i, j) : null);
      const t = j => texteCellule(c(j));
      const titre = t(cTitre);
      if (!titre) {
        // Une ligne de groupe (« CLASSIQUES DISNEY »), ou une ligne vide
        const g = t(cReal) || t(cReal + 1);
        if (g && !t(0)) { groupe = g; rapport.groupes.push(g); }
        continue;
      }
      const marque = t(0).toUpperCase();
      const type = marque === 'N' ? 'envie' : 'possede';
      const cAnnee = c(col('ANNEE'));
      const annee = cAnnee && typeof cAnnee.v === 'number' ? Math.round(cAnnee.v) : (Number(t(col('ANNEE'))) || null);
      const cDate = c(col('DATE ACHAT'));
      const date = cDate && cDate.v instanceof Date ? dateIso(cDate.v) : null;
      if (date) rapport.dates++;
      const acteurs = cActeurs.map(j => acteur(c(j))).filter(Boolean);
      ins.run(sorte, sorte === 'animation' ? groupe : '', JSON.stringify(realisateurs(c(cReal), c(cReal + 1))), titre,
        t(col('TITRE ORIGINAL')), annee, t(col('ORIGINE REALISATEUR')), t(col('ORIGINE FILM')), JSON.stringify(acteurs),
        type, date, (f + 1) * 10000 + i, maintenant, maintenant);
      rapport[sorte === 'film' ? 'films' : 'animation']++;
      rapport.parType[type]++;
    }
  });
  return rapport;
}

module.exports = { importerFilms, realisateurs, acteur, prenom, FEUILLES_FILMS };
