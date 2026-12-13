'use strict';
// La porte de sortie : tous ses livres dans un tableur (.ods pour LibreOffice, .xlsx pour Excel), avec les
// colonnes de son fichier (« biblio idéale alpha ») et ses 3 listes numérotées « … par genre et pays ».

const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('xlsx');
const { lireCatalogue } = require('./catalogue');
const { lire: lireMusique } = require('./musique');
const { lire: lireFilms } = require('./films');
const { t } = require('../interface/langue');

const FORMATS = { ods: 'ods', xlsx: 'xlsx' };
// La colonne sans titre de son fichier : X = papier, N = numérique, O = à acheter (src/import/correspondances.txt)
const LETTRE_TYPE = { papier: 'X', numerique: 'N', envie: 'O' };
// Les titres des colonnes et les noms des feuilles sont traduits au moment de l'export (la langue peut changer pendant
// que le logiciel est ouvert). Un même titre (« AUTEUR », « TITRE »…) est le même texte partout : une seule traduction.
// Ses colonnes, puis (à la fin, pour ne rien déranger dans les siennes) ce qu'elle écrit dans la fiche du livre
const colonnes = () => [t('AUTEUR'), t('TITRE'), t('REF.'), t('ORIGINE AUTEUR'), t('CONTINENT'), t('GENRE'), t('DATE ACHAT'), t('PRIX'),
  t('1ERE EDIT°'), '', t('H/F'), t('période'),
  t('RÉSUMÉ (4e de couverture)'), t('MES NOTES'),
  // Étape 9 : ce qui a été trouvé sur Internet (à la fin, pour ne rien déranger dans ses colonnes)
  t('SOURCE DU RÉSUMÉ'), t('ÉDITEUR'), t("ANNÉE DE L'ÉDITION"), t('COLLECTION'), t('PAGES'), t('HAUTEUR (cm)'), t('ISBN'), t('SOURCE DES INFOS')];
// Ses 3 feuilles « … par genre et pays » (un nom de feuille a 31 caractères au plus, même traduit)
const LISTES = () => [
  [t('papier par genre et pays'), 'papier'],
  [t('papier et numérisés par pays'), 'papiernum'],
  [t('idéale par genre et pays'), 'tout'],
];
const FORMAT_DATE = 'dd" "mmmm" "yyyy';
const formatPrix = () => `#,##0.00" ${require('../interface/langue').symboleMonnaie()}"`;

// Une date AAAA-MM-JJ, à midi (pour qu'aucun fuseau horaire ne la fasse changer de jour)
const date = iso => { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j, 12); };

function classeur(db) {
  const { genres, zones, pays, livres } = lireCatalogue(db);
  const nomGenre = new Map(genres.map(g => [g.id, g.nom]));
  const zoneDe = new Map(pays.map(p => [p.id, zones.find(z => z.id === p.zoneId)?.nom ?? '']));
  const nomPays = new Map(pays.map(p => [p.id, p.nom]));
  const details = new Map(db.prepare(`SELECT l.id, l.genre_detail AS genreDetail, l.origine, l.prix_centimes AS prix,
      l.premiere_edition AS premiere, l.periode, a.sexe, l.resume, l.notes, l.resume_source AS resumeSource,
      l.editeur, l.annee_edition AS anneeEdition, l.collection, l.pages, l.hauteur_cm AS hauteurCm, l.isbn, l.infos_source AS infosSource
    FROM livres l JOIN auteurs a ON a.id = l.auteur_id`).all().map(d => [d.id, d]));

  const wb = XLSX.utils.book_new();
  // 1. Comme sa feuille « biblio idéale alpha » : par auteur, de A à Z
  const parAuteur = [...livres].sort((a, b) => a.rangAuteur - b.rangAuteur);
  const lignes = parAuteur.map(l => {
    const d = details.get(l.id);
    return [
      l.auteur, l.titre, l.edition, d.origine || nomPays.get(l.paysId), String(zoneDe.get(l.paysId)).toUpperCase(),
      d.genreDetail || nomGenre.get(l.genreId), l.dateAchat ? date(l.dateAchat) : '', d.prix != null ? d.prix / 100 : '',
      d.premiere, LETTRE_TYPE[l.type], d.sexe, d.periode, d.resume, d.notes,
      d.resumeSource, d.editeur, d.anneeEdition ?? '', d.collection, d.pages ?? '', d.hauteurCm ?? '', d.isbn, d.infosSource,
    ];
  });
  const ws = XLSX.utils.aoa_to_sheet([colonnes(), ...lignes], { cellDates: true });
  for (let r = 1; r <= lignes.length; r++) {
    const c = ws[XLSX.utils.encode_cell({ r, c: 6 })];
    if (c && c.t === 'd') c.z = FORMAT_DATE;
    const p = ws[XLSX.utils.encode_cell({ r, c: 7 })];
    if (p && p.t === 'n') p.z = formatPrix();
  }
  ws['!cols'] = [{ wch: 28 }, { wch: 50 }, { wch: 30 }, { wch: 16 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 9 }, { wch: 9 }, { wch: 3 }, { wch: 4 }, { wch: 8 }, { wch: 60 }, { wch: 40 }, { wch: 40 }, { wch: 24 }, { wch: 8 }, { wch: 20 }, { wch: 7 }, { wch: 8 }, { wch: 18 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, ws, t('biblio idéale alpha'));

  // 2. Ses 3 listes numérotées, dans l'ordre de son classement (le n° repart de 1 à chaque pays)
  for (const [nom, filtre] of LISTES()) {
    const l2 = livres.filter(l => l.n[filtre] != null)
      .map(l => [l.n[filtre], nomGenre.get(l.genreId), l.auteur, l.titre, nomPays.get(l.paysId)]);
    const w = XLSX.utils.aoa_to_sheet([[t('N°'), t('GENRE'), t('AUTEUR'), t('TITRE'), t('PAYS')], ...l2]);
    w['!cols'] = [{ wch: 6 }, { wch: 22 }, { wch: 28 }, { wch: 50 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, w, nom);
  }

  // 3. Sa musique (étape 14), comme sa feuille « musique » : GENRE, NOM, SUPPORT, ALBUM, TITRE 1, TITRE 2…
  const { genres: genresMusique, albums } = lireMusique(db);
  if (albums.length) {
    const nomGenreMusique = new Map(genresMusique.map(g => [g.id, g.nom]));
    const max = Math.max(1, ...albums.map(a => a.morceaux.length));
    const entete = [t('GENRE'), t('NOM'), t('SUPPORT'), t('ALBUM'), ...Array.from({ length: max }, (_, i) => t('TITRE {n}', { n: i + 1 }))];
    const lignesMusique = albums.map(a => [nomGenreMusique.get(a.genreId) || '-', a.artiste, a.support, a.titre || '-', ...a.morceaux.map(m => m.titre)]);
    const w = XLSX.utils.aoa_to_sheet([entete, ...lignesMusique]);
    w['!cols'] = [{ wch: 14 }, { wch: 26 }, { wch: 10 }, { wch: 36 }, ...Array.from({ length: max }, () => ({ wch: 28 }))];
    XLSX.utils.book_append_sheet(wb, w, t('musique'));
  }
  // 4. Ses films (étape 15), comme ses feuilles « films » et « films animation » (O = je l'ai, N = pas encore)
  const { films, animation } = lireFilms(db);
  const ligneFilm = f => [
    f.type === 'envie' ? 'N' : 'O',
    f.realisateurs.map(r => r.prenom.toUpperCase()).join('\n'), f.realisateurs.map(r => r.nom).join('\n'),
    f.titre, f.titreOriginal, f.origineRealisateur, f.origineFilm, f.annee ?? '',
    ...Array.from({ length: 7 }, (_, i) => (f.acteurs[i] ? [f.acteurs[i].nom, f.acteurs[i].role].filter(Boolean).join('\n') : '')),
    f.dateAchat ? date(f.dateAchat) : '',
  ];
  const enteteFilms = ['', t('REALISATEUR'), '', t('TITRE'), t('TITRE ORIGINAL'), t('ORIGINE REALISATEUR'), t('ORIGINE FILM'), t('ANNEE'),
    ...Array.from({ length: 7 }, (_, i) => t('ACTEUR {n}', { n: i + 1 })), t('DATE ACHAT')];
  for (const [nomFeuille, liste, avecGroupes] of [[t('films'), films, false], [t('films animation'), animation, true]]) {
    if (!liste.length) continue;
    const lignesFilms = [];
    let groupe = null;
    for (const f of liste) {
      if (avecGroupes && f.groupe !== groupe) { groupe = f.groupe; if (groupe) lignesFilms.push(['', groupe]); }
      lignesFilms.push(ligneFilm(f));
    }
    const w = XLSX.utils.aoa_to_sheet([enteteFilms, ...lignesFilms], { cellDates: true });
    for (let r = 1; r <= lignesFilms.length; r++) {
      const c = w[XLSX.utils.encode_cell({ r, c: enteteFilms.length - 1 })];
      if (c && c.t === 'd') c.z = FORMAT_DATE;
    }
    w['!cols'] = [{ wch: 3 }, { wch: 14 }, { wch: 16 }, { wch: 40 }, { wch: 30 }, { wch: 14 }, { wch: 14 }, { wch: 7 }, ...Array.from({ length: 7 }, () => ({ wch: 22 })), { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, w, nomFeuille);
  }
  return { wb, nb: livres.length, albums: albums.length, films: films.length + animation.length };
}

/**
 * Écrire le tableur dans le dossier donné (ses Documents), sans jamais écraser un fichier.
 * Renvoie { nom, fichier, livres }.
 */
function exporter(db, format, dossier) {
  const type = FORMATS[format];
  if (!type) throw new Error(`Format inconnu : ${format}`);
  fs.mkdirSync(dossier, { recursive: true });
  const d = new Date();
  const base = t('Ma bibliothèque - {date}', { date: require('../interface/dates').dateLongue(require('../interface/dates').isoDuJour(d)) });
  let nom = `${base}.${type}`;
  for (let i = 2; fs.existsSync(path.join(dossier, nom)); i++) nom = `${base} (${i}).${type}`;
  const { wb, nb, albums, films } = classeur(db);
  const fichier = path.join(dossier, nom);
  XLSX.writeFile(wb, fichier, { bookType: type, cellDates: true, compression: true });
  return { nom, fichier, livres: nb, albums, films };
}

module.exports = { exporter, classeur, get COLONNES() { return colonnes(); }, LETTRE_TYPE };
