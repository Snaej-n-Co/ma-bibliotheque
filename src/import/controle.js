'use strict';
// Contrôler l'import en le comparant à ses propres feuilles :
//   - ses 3 feuilles « récap » (nombre de livres par genre et par pays) ;
//   - ses 3 listes numérotées « … par genre et pays » (l'ordre et la place n° de chaque livre).

const XLSX = require('xlsx');
const { FEUILLES, feuille, cellule, texteCellule, cleLivre, lireListe } = require('./feuilles');
const { creerReconnaissance } = require('./reconnaitre');
const { cle } = require('../logique/texte');
const { FILTRES } = require('../logique/classement');
const { t } = require('../interface/langue');

// Lus au moment de les écrire (dans la langue choisie à ce moment-là)
const NOMS_LISTES = {
  get papier() { return t('livres papier'); },
  get papiernum() { return t('livres papier et numériques'); },
  get tout() { return t('tout, avec la liste d\'envies'); },
};

// ------------------------------------------------------------------ ses feuilles « récap »
// Deux blocs l'un sous l'autre : une ligne de pays, une ligne par genre, une ligne de totaux.
function lireRecap(ws) {
  const plage = XLSX.utils.decode_range(ws['!ref']);
  const comptes = []; // { genre, pays, n }
  let enTete = null;
  for (let r = 0; r <= plage.e.r; r++) {
    const premiere = texteCellule(cellule(ws, r, 0));
    const deuxieme = texteCellule(cellule(ws, r, 1));
    const estNombre = c => { const x = cellule(ws, r, c); return !!x && typeof x.v === 'number'; };
    if (!estNombre(1) && deuxieme && !premiere) { // une ligne de noms de pays
      enTete = [];
      for (let c = 1; c <= plage.e.c; c++) enTete[c] = texteCellule(cellule(ws, r, c));
      continue;
    }
    if (!enTete) continue;
    if (!estNombre(1)) { enTete = null; continue; } // fin du bloc (le bas de la feuille est un autre tableau)
    if (!premiere) continue;                        // la ligne des totaux par pays
    for (let c = 1; c < enTete.length; c++) {
      const pays = enTete[c];
      if (!pays || cle(pays) === 'total') continue;
      const x = cellule(ws, r, c);
      comptes.push({ genre: premiere, pays, n: x && typeof x.v === 'number' ? x.v : 0 });
    }
  }
  return comptes;
}

function comparerRecaps(db, classeur, catalogue) {
  const reco = creerReconnaissance(db);
  const nomGenre = new Map(catalogue.genres.map(g => [g.id, g.nom]));
  const nomPays = new Map(catalogue.pays.map(p => [p.id, p.nom]));
  const res = {};
  for (const [filtre, nomFeuille] of Object.entries(FEUILLES.recap)) {
    const ws = feuille(classeur, nomFeuille, false);
    if (!ws) { res[filtre] = { absente: nomFeuille }; continue; }
    const elle = new Map();
    const nonReconnus = new Set();
    for (const { genre, pays, n } of lireRecap(ws)) {
      const g = reco.genre(genre);
      const p = reco.pays(pays);
      if (!g || !p) { if (n) nonReconnus.add(`${genre} × ${pays}`); continue; }
      const k = g + '|' + p.id;
      elle.set(k, (elle.get(k) || 0) + n);
    }
    const nous = new Map();
    for (const l of catalogue.livres) {
      if (!FILTRES[filtre].includes(l.type)) continue;
      const k = l.genreId + '|' + l.paysId;
      nous.set(k, (nous.get(k) || 0) + 1);
    }
    // Un troisième avis : ce que compte sa liste numérotée de la même liste.
    const saListe = new Map();
    const wsListe = feuille(classeur, FEUILLES.listes[filtre], false);
    if (wsListe) {
      for (const l of lireListe(wsListe)) {
        const g = reco.genre(l.genre);
        const p = reco.pays(l.origine);
        if (!g || !p) continue;
        const k = g + '|' + p.id;
        saListe.set(k, (saListe.get(k) || 0) + 1);
      }
    }
    const ecarts = [];
    for (const k of new Set([...elle.keys(), ...nous.keys()])) {
      const a = elle.get(k) || 0;
      const b = nous.get(k) || 0;
      if (a === b) continue;
      const [g, p] = k.split('|').map(Number);
      ecarts.push({ genre: nomGenre.get(g), pays: nomPays.get(p), elle: a, nous: b, liste: wsListe ? (saListe.get(k) || 0) : null });
    }
    const somme = m => [...m.values()].reduce((s, n) => s + n, 0);
    res[filtre] = {
      feuille: nomFeuille, totalElle: somme(elle), totalNous: somme(nous), ecarts,
      confirmesParListe: ecarts.filter(e => e.liste === e.nous).length,
      nonReconnus: [...nonReconnus],
    };
  }
  return res;
}

// ------------------------------------------------------------------ l'ordre et la place n°
// Chaque livre de sa liste est retrouvé dans la nôtre ; on compare son n°, et on compte
// les livres qui sont dans le même ordre que chez elle.
function comparerListes(classeur, catalogue) {
  const res = {};
  for (const [filtre, nomFeuille] of Object.entries(FEUILLES.listes)) {
    const ws = feuille(classeur, nomFeuille, false);
    if (!ws) { res[filtre] = { absente: nomFeuille }; continue; }
    const siens = lireListe(ws);
    const nos = catalogue.livres.filter(l => l.n[filtre] != null);
    const file = new Map();
    nos.forEach((l, i) => {
      const k = cleLivre(l.auteur, l.titre);
      if (!file.has(k)) file.set(k, []);
      file.get(k).push(i);
    });
    // Par section (genre × pays) : une section est « identique » quand elle a le même nombre de livres
    // et que chacun a le même n°. Un seul livre en plus ou en moins au début décale tous les n° suivants :
    // c'est pourquoi on compte les sections plutôt que les livres.
    const nomGenre = new Map(catalogue.genres.map(g => [g.id, g.nom]));
    const nomPays = new Map(catalogue.pays.map(p => [p.id, p.nom]));
    const sections = new Map(); // genre|pays → { nos, siens, differents, premier }
    const section = l => {
      const k = l.genreId + '|' + l.paysId;
      if (!sections.has(k)) sections.set(k, { nom: `${nomGenre.get(l.genreId)} › ${nomPays.get(l.paysId)}`, nos: 0, siens: 0, differents: 0, premier: null });
      return sections.get(k);
    };
    for (const l of nos) section(l).nos++;
    const positions = [];
    let memeNumero = 0;
    let introuvables = 0;
    for (const s of siens) {
      const q = file.get(cleLivre(s.auteur, s.titre));
      if (!q || !q.length) { introuvables++; continue; }
      const i = q.shift();
      positions.push(i);
      const sec = section(nos[i]);
      sec.siens++;
      const notre = nos[i].n[filtre];
      if (notre === s.n) memeNumero++;
      else { sec.differents++; if (!sec.premier) sec.premier = { ...s, notre }; }
    }
    const toutes = [...sections.values()];
    const differentes = toutes.filter(s => s.differents || s.nos !== s.siens).sort((a, b) => b.nos - a.nos);
    res[filtre] = {
      feuille: nomFeuille, siens: siens.length, nos: nos.length, retrouves: positions.length, introuvables,
      memeNumero, dansLOrdre: plusLongueSuiteCroissante(positions),
      sections: toutes.length, sectionsIdentiques: toutes.length - differentes.length, sectionsDifferentes: differentes,
    };
  }
  return res;
}

// Le nombre de livres déjà dans le bon ordre (la plus longue suite croissante).
function plusLongueSuiteCroissante(t) {
  const fins = [];
  for (const x of t) {
    let bas = 0;
    let haut = fins.length;
    while (bas < haut) { const m = (bas + haut) >> 1; if (fins[m] < x) bas = m + 1; else haut = m; }
    fins[bas] = x;
  }
  return fins.length;
}

module.exports = { comparerRecaps, comparerListes, lireRecap, NOMS_LISTES };
