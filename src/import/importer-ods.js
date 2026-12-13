'use strict';
// Importer son tableur (.ods) : son classement de départ, ses auteurs (feuille « auteurs alpha »),
// ses livres (feuille « biblio idéale alpha ») et sa musique (feuille « musique », importer-musique.js).
// Renvoie un rapport de tout ce qui a été fait.

const path = require('node:path');
const { lireCorrespondances } = require('./correspondances');
const { creerReconnaissance } = require('./reconnaitre');
const { FEUILLES, lireClasseur, feuille, plage, cellule, texteCellule, cleLivre, lireListe } = require('./feuilles');
const { cle, comparerTexte } = require('../logique/texte');
const { importerMusique } = require('./importer-musique');
const { importerFilms } = require('./importer-films');
const { t: trad } = require('../interface/langue');

const p2 = n => String(n).padStart(2, '0');
// SheetJS donne les dates à minuit UTC : on lit le jour en UTC pour ne pas tomber la veille.
const dateIso = d => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
const dateCourte = d => `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;

// Le nom d'un auteur dans « auteurs alpha » porte parfois des précisions :
// « ZORN Fritz pseudo de ANGST Fritz », « ANDREVON Jean-Pierre écrit aussi sous… », « ALEXIS id VALLET… ».
const PRECISIONS = /\s+(pseudo|pseudonyme|alias|al\.?|id|dit|dite|écrit|ecrit|nom de|née?|voir|vrai nom|connu)\b.*$|\s*[(,].*$/i;
const cleAuteur = nom => cle(String(nom).replace(PRECISIONS, ''));

function compter(map, k, n = 1) { map.set(k, (map.get(k) || 0) + n); }
const plusFrequent = map => [...map.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

/**
 * @param db       la base, vide (l'appelant fait une sauvegarde et repart d'une base vide, si besoin)
 * @param fichier  le chemin de son .ods
 * @param options  { classeur } pour réutiliser un fichier déjà lu
 */
function importerOds(db, fichier, options = {}) {
  const debut = Date.now();
  const corr = lireCorrespondances();
  const classeur = options.classeur || lireClasseur(fichier);
  const wsLivres = feuille(classeur, FEUILLES.livres);
  const wsAuteurs = feuille(classeur, FEUILLES.auteurs, false);

  if (db.prepare('SELECT COUNT(*) AS n FROM livres').get().n > 0
    || db.prepare('SELECT COUNT(*) AS n FROM genres').get().n > 0) {
    throw new Error(trad('La bibliothèque n\'est pas vide : l\'import se fait seulement dans une bibliothèque vide.'));
  }

  const rapport = {
    fichier: path.basename(fichier),
    date: new Date().toISOString(),
    livres: { lus: 0, parType: { papier: 0, numerique: 0, envie: 0 }, lignesVides: 0 },
    types: { inconnus: new Map() },
    genres: { correspondances: new Map(), inconnus: new Map() },
    pays: { correspondances: new Map(), inconnus: new Map(), continentDifferent: new Map() },
    dates: { connues: 0, inconnues: 0, vides: 0, autres: new Map() },
    prix: { connus: 0, vides: 0 },
    auteurs: { feuille: 0, relies: 0, crees: 0, sansLivre: 0, doublonsFeuille: [] },
    ordreTitres: { listeComplete: 0, autresListes: 0, alphabetique: 0 },
    duree: 0,
  };

  const maintenant = new Date().toISOString();
  const ins = {
    genre: db.prepare('INSERT INTO genres (nom, ordre, autres_noms) VALUES (?, ?, ?)'),
    zone: db.prepare('INSERT INTO zones (nom, ordre, autres_noms) VALUES (?, ?, ?)'),
    pays: db.prepare('INSERT INTO pays (nom, zone_id, ordre, autres_noms) VALUES (?, ?, ?, ?)'),
    auteur: db.prepare(`INSERT INTO auteurs (nom, nom_complet, pays_id, sexe, naissance, lieu_naissance, deces, lieu_deces, nationalite)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    livre: db.prepare(`INSERT INTO livres (auteur_id, titre, edition, genre_id, genre_detail, pays_id, origine, type,
                         date_achat, prix_centimes, premiere_edition, periode, cree_le, modifie_le)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    ordre: db.prepare('UPDATE livres SET ordre_titre = ? WHERE id = ?'),
    historique: db.prepare('INSERT INTO historique (quand, action, resume) VALUES (?, ?, ?)'),
  };

  db.exec('BEGIN');
  try {
    // ---------------------------------------------------------------- 1. son classement
    corr.genres.forEach((g, i) => ins.genre.run(g.nom, (i + 1) * 10, g.autres.join('|')));
    corr.zones.forEach((z, i) => {
      const zoneId = Number(ins.zone.run(z.nom, (i + 1) * 10, z.autres.join('|')).lastInsertRowid);
      z.pays.forEach((p, j) => ins.pays.run(p.nom, zoneId, (j + 1) * 10, p.autres.join('|')));
    });
    const reco = creerReconnaissance(db);
    const nomGenre = new Map(db.prepare('SELECT id, nom FROM genres').all().map(g => [g.id, g.nom]));
    const nomPays = new Map(db.prepare('SELECT id, nom FROM pays').all().map(p => [p.id, p.nom]));
    const zoneDuPays = new Map();
    for (const p of db.prepare('SELECT p.id, z.nom, z.autres_noms FROM pays p JOIN zones z ON z.id = p.zone_id').all()) {
      zoneDuPays.set(p.id, { nom: p.nom, cles: new Set([p.nom, ...p.autres_noms.split('|')].filter(Boolean).map(cle)) });
    }

    // Ce qui n'est pas reconnu va dans un genre ou une zone « à classer », à la fin : rien n'est perdu.
    let genreAClasser = null;
    let zoneAClasser = null;
    const paysACreer = new Map();
    const genreInconnu = () => {
      if (!genreAClasser) {
        genreAClasser = Number(ins.genre.run('à classer', 100000, '').lastInsertRowid);
        nomGenre.set(genreAClasser, 'à classer');
      }
      return genreAClasser;
    };
    const paysInconnu = nom => {
      const k = cle(nom);
      if (paysACreer.has(k)) return paysACreer.get(k);
      if (!zoneAClasser) zoneAClasser = Number(ins.zone.run('À classer', 100000, '').lastInsertRowid);
      const id = Number(ins.pays.run(nom || 'pays inconnu', zoneAClasser, (paysACreer.size + 1) * 10, '').lastInsertRowid);
      paysACreer.set(k, id);
      nomPays.set(id, nom || 'pays inconnu');
      return id;
    };

    // ---------------------------------------------------------------- 2. ses livres, lus d'abord
    const lignes = [];
    for (let r = 2; r <= plage(wsLivres).e.r; r++) { // ligne 1 : les titres ; ligne 2 : vide
      const c = i => cellule(wsLivres, r, i);
      const valeurs = Array.from({ length: 12 }, (_, i) => texteCellule(c(i)));
      if (valeurs.every(v => v === '')) { rapport.livres.lignesVides++; continue; }
      valeurs[0] = valeurs[0] || '-'; // pas d'auteur : son « - »
      lignes.push({ c, valeurs });
    }

    // ---------------------------------------------------------------- 3. les auteurs
    // Les fiches de « auteurs alpha », retrouvées par leur nom sans les précisions.
    const fiches = new Map();
    if (wsAuteurs) {
      for (let r = 3; r <= plage(wsAuteurs).e.r; r++) { // lignes 1 à 3 : les titres
        const nom = texteCellule(cellule(wsAuteurs, r, 0));
        if (!nom) continue;
        const date = i => {
          const x = cellule(wsAuteurs, r, i);
          if (!x) return '';
          if (x.v instanceof Date) return dateCourte(x.v);
          const t = texteCellule(x);
          return /^[,.\s_-]*$/.test(t) ? '' : t; // « ,,, » = pas de date
        };
        rapport.auteurs.feuille++;
        const k = cleAuteur(nom);
        if (fiches.has(k)) { rapport.auteurs.doublonsFeuille.push(nom); continue; }
        fiches.set(k, {
          nomComplet: nom, naissance: date(1), lieuNaissance: texteCellule(cellule(wsAuteurs, r, 2)),
          deces: date(3), lieuDeces: texteCellule(cellule(wsAuteurs, r, 4)), nationalite: texteCellule(cellule(wsAuteurs, r, 5)),
          utilisee: false,
        });
      }
    }

    // Pour chaque auteur de ses livres : son pays et son sexe les plus fréquents.
    const parAuteur = new Map(); // nom → { pays: Map, sexe: Map }
    for (const { valeurs } of lignes) {
      const nom = valeurs[0];
      if (!parAuteur.has(nom)) parAuteur.set(nom, { pays: new Map(), sexe: new Map() });
      const a = parAuteur.get(nom);
      const p = reco.pays(valeurs[3]);
      if (p) compter(a.pays, p.id);
      if (valeurs[10]) compter(a.sexe, valeurs[10].toUpperCase());
    }
    const idAuteur = new Map();
    for (const [nom, a] of parAuteur) {
      const fiche = fiches.get(cleAuteur(nom));
      if (fiche) { fiche.utilisee = true; rapport.auteurs.relies++; } else { rapport.auteurs.crees++; }
      const f = fiche || {};
      const id = ins.auteur.run(nom, f.nomComplet || '', plusFrequent(a.pays) ?? null, plusFrequent(a.sexe) || '',
        f.naissance || '', f.lieuNaissance || '', f.deces || '', f.lieuDeces || '', f.nationalite || '').lastInsertRowid;
      idAuteur.set(nom, Number(id));
    }
    // Les fiches sans livre au même nom sont gardées aussi (rien n'est perdu) : on les rapprochera
    // dans la fiche auteur (étape 5).
    const nomsPris = new Set(idAuteur.keys());
    for (const f of fiches.values()) {
      if (f.utilisee) continue;
      let nom = f.nomComplet;
      if (nomsPris.has(nom)) nom += ' (fiche)';
      nomsPris.add(nom);
      const p = reco.pays(f.nationalite);
      ins.auteur.run(nom, f.nomComplet, p ? p.id : null, '', f.naissance, f.lieuNaissance, f.deces, f.lieuDeces, f.nationalite);
      rapport.auteurs.sansLivre++;
    }

    // ---------------------------------------------------------------- 4. on range les livres
    const livresParAuteur = new Map(); // nom → [{ id, titre }]
    for (const { c, valeurs } of lignes) {
      const [auteur, titre, edition, origine, continent, genre] = valeurs;
      // Le type (X, N, O)
      let type = corr.types[valeurs[9].toUpperCase()];
      if (!type) { compter(rapport.types.inconnus, valeurs[9] || trad('(vide)')); type = 'papier'; }
      // Le genre
      let genreId = reco.genre(genre);
      if (!genreId) { compter(rapport.genres.inconnus, genre || trad('(vide)')); genreId = genreInconnu(); }
      compter(rapport.genres.correspondances, `${genre || trad('(vide)')}\u0000${nomGenre.get(genreId)}`);
      // Le pays de rangement
      let p = reco.pays(origine);
      if (!p) { compter(rapport.pays.inconnus, origine || trad('(vide)')); p = { id: paysInconnu(origine) }; }
      if (cle(origine) !== cle(nomPays.get(p.id))) compter(rapport.pays.correspondances, `${origine || trad('(vide)')}\u0000${nomPays.get(p.id)}`);
      const zone = zoneDuPays.get(p.id);
      if (zone && cle(continent) && !zone.cles.has(cle(continent))) {
        compter(rapport.pays.continentDifferent, `${origine} (${continent})\u0000${zone.nom}`);
      }
      // La date d'achat
      const cd = c(6);
      let dateAchat = null;
      if (cd && cd.v instanceof Date) { dateAchat = dateIso(cd.v); rapport.dates.connues++; }
      else if (!texteCellule(cd)) rapport.dates.vides++;
      else if (/^_+$/.test(texteCellule(cd))) rapport.dates.inconnues++;
      else compter(rapport.dates.autres, texteCellule(cd));
      // Le prix
      const cp = c(7);
      let prix = null;
      if (cp && typeof cp.v === 'number') { prix = Math.round(cp.v * 100); rapport.prix.connus++; } else rapport.prix.vides++;
      // Première édition : le texte tel qu'elle le voit ; « _ » = inconnue
      const premiere = /^_+$/.test(valeurs[8]) ? '' : valeurs[8];

      const id = Number(ins.livre.run(idAuteur.get(auteur), titre, edition, genreId, genre, p.id, origine, type,
        dateAchat, prix, premiere, valeurs[11], maintenant, maintenant).lastInsertRowid);
      if (!livresParAuteur.has(auteur)) livresParAuteur.set(auteur, []);
      livresParAuteur.get(auteur).push({ id, titre });
      rapport.livres.lus++;
      rapport.livres.parType[type]++;
    }

    // ---------------------------------------------------------------- 5. l'ordre de ses titres
    ordonnerTitres(classeur, livresParAuteur, rapport, (ordre, id) => ins.ordre.run(ordre, id));

    // ---------------------------------------------------------------- 6. sa musique (étape 14)
    rapport.musique = importerMusique(db, classeur, maintenant);
    // ---------------------------------------------------------------- 7. ses films (étape 15)
    rapport.films = importerFilms(db, classeur, maintenant);

    // Les nombres restent bruts (« 9764 livres ») : l'écran les écrit à sa façon (app.js, « Mes dernières actions »)
    const contenu = [trad('{n} livres', { n: rapport.livres.lus })];
    if (rapport.musique.albums) contenu.push(trad('{n} albums', { n: rapport.musique.albums }));
    if (rapport.films.films + rapport.films.animation) contenu.push(trad('{n} films', { n: rapport.films.films + rapport.films.animation }));
    ins.historique.run(maintenant, 'import', trad('Import du tableur « {fichier} » : {contenu}.', { fichier: path.basename(fichier), contenu: contenu.join(', ') }));
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  rapport.duree = Date.now() - debut;
  return { rapport, classeur };
}

// Chez un même auteur, ses titres suivent SON ordre, celui de ses listes numérotées
// (souvent pas alphabétique : Balzac dans l'ordre de La Comédie humaine, les séries par tome).
//   1. l'ordre de sa liste complète (« biblio idéale par genre et pays ») ;
//   2. un titre absent de cette liste, mais présent dans une autre de ses listes, se met juste après
//      le titre qui le précède dans cette autre liste ;
//   3. sinon, à sa place alphabétique.
function ordonnerTitres(classeur, livresParAuteur, rapport, enregistrer) {
  const ordreListes = ['tout', 'papiernum', 'papier'];
  const listes = {};
  for (const f of ordreListes) {
    const ws = feuille(classeur, FEUILLES.listes[f], false);
    const lignes = ws ? lireListe(ws) : [];
    const index = new Map(); // clé du livre → [n° de ligne dans la liste]
    lignes.forEach((l, i) => {
      l.cleAuteur = cle(l.auteur);
      const k = cleLivre(l.auteur, l.titre);
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(i);
    });
    listes[f] = { lignes, index, livreDeLaLigne: new Map() };
  }

  for (const [auteur, livres] of livresParAuteur) {
    // Chaque livre retrouvé dans chacune de ses listes
    for (const l of livres) {
      l.pos = {};
      for (const f of ordreListes) {
        const q = listes[f].index.get(cleLivre(auteur, l.titre));
        if (q && q.length) { l.pos[f] = q.shift(); listes[f].livreDeLaLigne.set(l.pos[f], l); }
      }
    }
    const suite = livres.filter(l => l.pos.tout != null).sort((a, b) => a.pos.tout - b.pos.tout);
    rapport.ordreTitres.listeComplete += suite.length;
    const restes = livres.filter(l => l.pos.tout == null).sort((a, b) => comparerTexte(a.titre, b.titre));
    for (const l of restes) {
      if (placerSelonUneAutreListe(l, auteur, suite, listes)) { rapport.ordreTitres.autresListes++; continue; }
      const i = suite.findIndex(x => comparerTexte(x.titre, l.titre) > 0);
      suite.splice(i < 0 ? suite.length : i, 0, l);
      rapport.ordreTitres.alphabetique++;
    }
    suite.forEach((l, i) => enregistrer((i + 1) * 10, l.id));
  }
}

function placerSelonUneAutreListe(livre, auteur, suite, listes) {
  const k = cle(auteur);
  for (const f of ['papiernum', 'papier']) {
    const pos = livre.pos[f];
    if (pos == null) continue;
    const { lignes, livreDeLaLigne } = listes[f];
    // Le titre qui le précède chez le même auteur dans cette liste, et qui est déjà placé
    for (let i = pos - 1; i >= 0 && lignes[i].cleAuteur === k; i--) {
      const j = suite.indexOf(livreDeLaLigne.get(i));
      if (j >= 0) { suite.splice(j + 1, 0, livre); return true; }
    }
    // … ou celui qui le suit
    for (let i = pos + 1; i < lignes.length && lignes[i].cleAuteur === k; i++) {
      const j = suite.indexOf(livreDeLaLigne.get(i));
      if (j >= 0) { suite.splice(j, 0, livre); return true; }
    }
  }
  return false;
}

module.exports = { importerOds, cleAuteur };
