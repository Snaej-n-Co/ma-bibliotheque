'use strict';
// Le modèle de tableur (étape P4) : un fichier Excel vide, dans la langue choisie, à remplir (soi-même ou avec une IA),
// puis à importer. Ses colonnes sont reconnues dans toutes les langues installées : un modèle rempli en anglais
// s'importe dans le logiciel en français.
//   fabriquer(locale)        → le classeur (SheetJS) : « Livres », « Musique », « Films », « Comment remplir »
//   lire(fichier, locales)   → { donnees (pour remplirBase), rapport } : rien n'est écrit dans la base
//   texteIA()                → le texte à donner à une IA pour qu'elle remplisse le modèle à partir d'un autre fichier

const XLSX = require('xlsx');
const { t, tn } = require('../interface/langue');
const { reconnaisseur, nomsDesPays, zoneDuCode } = require('../logique/zones');

const VERSION_MODELE = 1;

// Les colonnes : la clé (pour le code) et l'en-tête (en français dans le code, traduit à l'écriture).
// Écrites en toutes lettres pour que l'outil des langues les trouve.
function colonnes() {
  return {
    livres: [
      { cle: 'titre', entete: t('Titre'), obligatoire: true },
      { cle: 'auteur', entete: t('Auteur (NOM Prénom)'), obligatoire: true },
      { cle: 'genre', entete: t('Genre'), obligatoire: true },
      { cle: 'pays', entete: t('Pays'), obligatoire: true },
      { cle: 'zone', entete: t('Zone') },
      { cle: 'sorte', entete: t('Sorte (papier, numérique, à acheter)'), obligatoire: true },
      { cle: 'dateAchat', entete: t('Date d\'achat') },
      { cle: 'prix', entete: t('Prix') },
      { cle: 'edition', entete: t('Édition') },
      { cle: 'resume', entete: t('Résumé') },
      { cle: 'notes', entete: t('Mes notes') },
    ],
    musique: [
      { cle: 'genre', entete: t('Genre'), obligatoire: true },
      { cle: 'artiste', entete: t('Artiste'), obligatoire: true },
      { cle: 'titre', entete: t('Album'), obligatoire: true },
      { cle: 'support', entete: t('Support') },
      { cle: 'annee', entete: t('Année') },
      { cle: 'morceaux', entete: t('Morceaux (un par ligne)') },
      { cle: 'sorte', entete: t('Sorte (je l\'ai, à acheter)') },
    ],
    films: [
      { cle: 'titre', entete: t('Titre'), obligatoire: true },
      { cle: 'realisateurs', entete: t('Réalisateur (Prénom NOM)') },
      { cle: 'annee', entete: t('Année') },
      { cle: 'titreOriginal', entete: t('Titre original') },
      { cle: 'pays', entete: t('Pays') },
      { cle: 'groupe', entete: t('Groupe') },
      { cle: 'acteurs', entete: t('Acteurs (Prénom NOM (rôle), un par ligne)') },
      { cle: 'sorte', entete: t('Sorte (je l\'ai, à acheter)') },
      { cle: 'dateAchat', entete: t('Date d\'achat') },
    ],
  };
}
const nomsFeuilles = () => ({ livres: t('Livres'), musique: t('Musique'), films: t('Films'), aide: t('Comment remplir') });

function fabriquer() {
  const c = colonnes();
  const f = nomsFeuilles();
  const wb = XLSX.utils.book_new();
  const exemples = {
    livres: [t('Les Misérables'), 'HUGO Victor', t('Romans'), nomsDesPays(require('../interface/langue').locale())('FR'), t('Europe'), t('papier'), '2019-03-14', 12.5, 'Folio classique - 1999', '', ''],
    musique: [t('Classique'), 'ANTONIO VIVALDI', t('Les Quatre Saisons'), 'CD', 1725, [t('Le Printemps'), t('L\'Été'), t('L\'Automne'), t('L\'Hiver')].join('\n'), t('je l\'ai')],
    films: ['NOSFERATU', 'Friedrich Wilhelm MURNAU', 1922, 'NOSFERATU, EINE SYMPHONIE DES GRAUENS', nomsDesPays(require('../interface/langue').locale())('DE'), '', 'Max SCHRECK (Orlok)', t('je l\'ai'), ''],
  };
  for (const sorte of ['livres', 'musique', 'films']) {
    const ws = XLSX.utils.aoa_to_sheet([c[sorte].map(x => x.entete), exemples[sorte]]);
    ws['!cols'] = c[sorte].map(x => ({ wch: Math.max(12, Math.min(40, x.entete.length + 2)) }));
    XLSX.utils.book_append_sheet(wb, ws, f[sorte]);
  }
  const aide = [
    [t('Ma bibliothèque : le modèle de tableur (version {v})', { v: VERSION_MODELE })],
    [''],
    [t('Une ligne par livre (feuille « {f} »), par album (« {m} ») ou par film (« {fi} »). La 2e ligne de chaque feuille est un exemple : remplacez-la.', { f: f.livres, m: f.musique, fi: f.films })],
    [t('Les colonnes marquées dans ce texte d\'une étoile sont obligatoires : Livres : Titre*, Auteur*, Genre*, Pays*, Sorte*. Musique : Genre*, Artiste*, Album*. Films : Titre*.')],
    [t('Auteur : le NOM en majuscules, puis le prénom (« HUGO Victor »). Un ouvrage collectif ou anonyme : « - ».')],
    [t('Sorte d\'un livre : « papier », « numérique » ou « à acheter » (votre liste d\'envies).')],
    [t('Genre, Pays, Zone : votre classement. Les genres et les pays sont rangés dans l\'ordre où ils apparaissent ; vous changerez l\'ordre ensuite dans « Mon classement ». Sans zone, elle est trouvée d\'après le pays.')],
    [t('Date d\'achat : une date (14/03/2019) ou rien. Prix : un nombre (12,50).')],
    [t('Ne changez pas les titres des colonnes. Vous pouvez laisser vides les feuilles dont vous n\'avez pas besoin.')],
  ];
  const wsAide = XLSX.utils.aoa_to_sheet(aide);
  wsAide['!cols'] = [{ wch: 110 }];
  XLSX.utils.book_append_sheet(wb, wsAide, f.aide);
  return wb;
}

// ------------------------------------------------------------------ la lecture
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\(.*?\)/g, '').replace(/[^a-z0-9Ѐ-ӿͰ-Ͽ぀-ヿ一-鿿]+/g, ' ').trim();

// Les mots de chaque langue installée, pour reconnaître les en-têtes et les valeurs (« papier », « paper », « Papier »)
function dansToutesLesLangues(source, dictionnaires) {
  const r = new Set([norm(source)]);
  for (const d of dictionnaires) if (d && typeof d[source] === 'string') r.add(norm(d[source]));
  return r;
}

function lireDate(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return s ? undefined : null; // undefined : une date illisible
}
function lirePrix(v) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/[^\d,.-]/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
const lignes = v => String(v ?? '').split(/\r?\n|;/).map(x => x.trim()).filter(Boolean);

/**
 * Lire un modèle rempli. dictionnaires : ceux des langues installées (pour reconnaître les mots), locales : leurs codes.
 * Renvoie { donnees, rapport } ; rapport.refusees donne chaque ligne refusée avec sa raison.
 */
function lire(fichier, { dictionnaires = [], locales = [] } = {}) {
  const wb = XLSX.readFile(fichier, { cellDates: true });
  const c = colonnes();
  const rapport = { feuilles: [], lignes: { livres: 0, musique: 0, films: 0 }, refusees: [], parGenre: [], livres: 0, albums: 0, films: 0 };
  const donnees = { genres: [], zones: [], livres: [], albums: [], films: [] };

  // Les feuilles : par leur nom (dans n'importe quelle langue), sinon une seule feuille = les livres
  const noms = { livres: 'Livres', musique: 'Musique', films: 'Films' };
  const trouverFeuille = sorte => {
    const attendus = dansToutesLesLangues(noms[sorte], dictionnaires);
    attendus.add(norm(nomsFeuilles()[sorte]));
    const nom = wb.SheetNames.find(n => attendus.has(norm(n)));
    if (nom) return nom;
    return sorte === 'livres' && wb.SheetNames.length === 1 ? wb.SheetNames[0] : null;
  };

  const SOURCES_ENTETES = {
    titre: ['Titre', 'Album'], auteur: ['Auteur (NOM Prénom)', 'Auteur'], genre: ['Genre'], pays: ['Pays'], zone: ['Zone'],
    sorte: ['Sorte (papier, numérique, à acheter)', 'Sorte (je l\'ai, à acheter)', 'Sorte'], dateAchat: ['Date d\'achat'], prix: ['Prix'],
    edition: ['Édition'], resume: ['Résumé'], notes: ['Mes notes', 'Notes'], artiste: ['Artiste'], support: ['Support'], annee: ['Année'],
    morceaux: ['Morceaux (un par ligne)', 'Morceaux'], realisateurs: ['Réalisateur (Prénom NOM)', 'Réalisateur'], titreOriginal: ['Titre original'],
    groupe: ['Groupe'], acteurs: ['Acteurs (Prénom NOM (rôle), un par ligne)', 'Acteurs'],
  };
  const entetes = cles => {
    const carte = new Map();
    for (const cle of cles) for (const s of SOURCES_ENTETES[cle] || []) for (const n of dansToutesLesLangues(s, dictionnaires)) if (!carte.has(n)) carte.set(n, cle);
    return carte;
  };
  const valeurs = sources => { const s = new Set(); for (const x of sources) for (const n of dansToutesLesLangues(x, dictionnaires)) s.add(n); return s; };
  const PAPIER = valeurs(['papier', 'livre', 'livre papier']);
  const NUMERIQUE = valeurs(['numérique', 'numerique', 'ebook', 'e-book', 'liseuse', 'livre numérique']);
  const ENVIE = valeurs(['à acheter', 'envie', 'liste d\'envies', 'souhait']);
  const POSSEDE = valeurs(['je l\'ai', 'possédé', 'oui']);
  const pays = reconnaisseur(locales);
  const nomPays = nomsDesPays(require('../interface/langue').locale());
  const NOMS_ZONES = { Europe: t('Europe'), Amériques: t('Amériques'), Afrique: t('Afrique'), Asie: t('Asie'), Océanie: t('Océanie') };
  const AUTRES = t('Autres pays');

  const genres = new Map();   // nom normalisé → nom (le premier écrit)
  const zones = new Map();    // nom normalisé → { nom, pays: Map }
  const paysVus = new Map();  // nom normalisé → nom
  const refuser = (feuille, ligne, texte, raison) => rapport.refusees.push({ feuille, ligne, texte, raison });

  function parcourir(sorte, faire) {
    const nom = trouverFeuille(sorte);
    if (!nom) return;
    const tab = XLSX.utils.sheet_to_json(wb.Sheets[nom], { header: 1, raw: true, defval: '' });
    if (!tab.length) return;
    const carte = entetes(c[sorte].map(x => x.cle).concat(sorte === 'musique' ? ['titre'] : []));
    const colonnesTrouvees = tab[0].map(h => carte.get(norm(h)) || null);
    rapport.feuilles.push({ sorte, nom, colonnes: colonnesTrouvees.filter(Boolean).length });
    for (let i = 1; i < tab.length; i++) {
      const brut = tab[i];
      if (!brut.some(v => String(v ?? '').trim() !== '')) continue;
      const v = {};
      colonnesTrouvees.forEach((cle, j) => { if (cle && v[cle] === undefined) v[cle] = brut[j]; });
      rapport.lignes[sorte]++;
      faire(v, i + 1, nom);
    }
  }

  parcourir('livres', (v, ligne, feuille) => {
    const texte = s => String(s ?? '').trim();
    const titre = texte(v.titre);
    const auteur = texte(v.auteur);
    const genre = texte(v.genre);
    const paysEcrit = texte(v.pays);
    const resume = `${auteur} — ${titre}`.trim();
    if (!titre) return refuser(feuille, ligne, resume, t('pas de titre'));
    if (!auteur) return refuser(feuille, ligne, resume, t('pas d\'auteur (pour un ouvrage collectif : « - »)'));
    if (!genre) return refuser(feuille, ligne, resume, t('pas de genre'));
    if (!paysEcrit) return refuser(feuille, ligne, resume, t('pas de pays'));
    const s = norm(v.sorte);
    const type = PAPIER.has(s) ? 'papier' : NUMERIQUE.has(s) ? 'numerique' : ENVIE.has(s) ? 'envie' : null;
    if (!type) return refuser(feuille, ligne, resume, t('« {sorte} » n\'est pas une sorte connue (papier, numérique ou à acheter)', { sorte: texte(v.sorte) }));
    const dateAchat = lireDate(v.dateAchat);
    if (dateAchat === undefined) return refuser(feuille, ligne, resume, t('« {date} » n\'est pas une date (par exemple 14/03/2019)', { date: texte(v.dateAchat) }));
    const prix = lirePrix(v.prix);
    if (prix === undefined) return refuser(feuille, ligne, resume, t('« {prix} » n\'est pas un prix (par exemple 12,50)', { prix: texte(v.prix) }));
    // Le classement : dans l'ordre d'apparition ; la zone écrite, sinon celle du pays, sinon « Autres pays »
    if (!genres.has(norm(genre))) genres.set(norm(genre), genre);
    const code = pays(paysEcrit);
    let zone = texte(v.zone);
    if (!zone) zone = code && zoneDuCode(code) ? NOMS_ZONES[zoneDuCode(code).nom] : AUTRES;
    if (!zones.has(norm(zone))) zones.set(norm(zone), { nom: zone, pays: new Map() });
    const k = norm(paysEcrit);
    if (!paysVus.has(k)) {
      paysVus.set(k, paysEcrit);
      zones.get(norm(zone)).pays.set(k, paysEcrit);
    }
    donnees.livres.push({
      auteur, titre, genre: genres.get(norm(genre)), pays: paysVus.get(k), type, dateAchat, prix,
      edition: texte(v.edition), resume: texte(v.resume), notes: texte(v.notes),
    });
  });

  parcourir('musique', (v, ligne, feuille) => {
    const texte = s => String(s ?? '').trim();
    const resume = `${texte(v.artiste)} — ${texte(v.titre)}`;
    if (!texte(v.genre) || !texte(v.artiste) || !texte(v.titre)) return refuser(feuille, ligne, resume, t('il faut le genre, l\'artiste et l\'album'));
    const annee = Number(v.annee) || null;
    donnees.albums.push({ genre: texte(v.genre), artiste: texte(v.artiste), titre: texte(v.titre), support: texte(v.support), annee,
      morceaux: lignes(v.morceaux), type: ENVIE.has(norm(v.sorte)) ? 'envie' : 'possede' });
  });

  parcourir('films', (v, ligne, feuille) => {
    const texte = s => String(s ?? '').trim();
    if (!texte(v.titre)) return refuser(feuille, ligne, texte(v.realisateurs), t('pas de titre'));
    // « Prénom NOM » : le dernier mot est le nom ; plusieurs réalisateurs séparés par « , »
    const realisateurs = String(v.realisateurs ?? '').split(/,|\r?\n/).map(x => x.trim()).filter(Boolean).map(r => {
      const mots = r.split(/\s+/);
      return mots.length > 1 ? { prenom: mots.slice(0, -1).join(' '), nom: mots[mots.length - 1] } : { prenom: '', nom: r };
    });
    const acteurs = lignes(v.acteurs).map(a => {
      const m = a.match(/^(.*?)\s*\((.*)\)\s*$/);
      return m ? { nom: m[1], role: m[2] } : { nom: a, role: '' };
    });
    const dateAchat = lireDate(v.dateAchat);
    donnees.films.push({ titre: texte(v.titre), realisateurs, annee: Number(v.annee) || null, titreOriginal: texte(v.titreOriginal),
      origineFilm: texte(v.pays), groupe: texte(v.groupe), sorte: texte(v.groupe) ? 'animation' : 'film', acteurs,
      type: ENVIE.has(norm(v.sorte)) ? 'envie' : 'possede', dateAchat: dateAchat || null });
  });

  donnees.genres = [...genres.values()];
  donnees.zones = [...zones.values()].map(z => ({ nom: z.nom, pays: [...z.pays.values()] }));
  rapport.livres = donnees.livres.length;
  rapport.albums = donnees.albums.length;
  rapport.films = donnees.films.length;
  const parGenre = new Map();
  for (const l of donnees.livres) parGenre.set(l.genre, (parGenre.get(l.genre) || 0) + 1);
  rapport.parGenre = [...parGenre].map(([genre, n]) => ({ genre, n }));
  void nomPays;
  return { donnees, rapport };
}

// Le texte pour une IA : il décrit le modèle, et demande de tout garder sans rien inventer
function texteIA() {
  const c = colonnes();
  const f = nomsFeuilles();
  const liste = sorte => c[sorte].map(x => `${x.entete}${x.obligatoire ? '*' : ''}`).join(' | ');
  return [
    t('Je joins le fichier de ma bibliothèque. Transforme-le en un tableur Excel (.xlsx) au format « Ma bibliothèque, modèle {v} », que je pourrai importer dans mon logiciel.', { v: VERSION_MODELE }),
    '',
    t('Le fichier rendu doit avoir ces feuilles, avec exactement ces colonnes, dans cet ordre, sur la première ligne (* = obligatoire) :'),
    `- ${f.livres} : ${liste('livres')}`,
    `- ${f.musique} : ${liste('musique')}`,
    `- ${f.films} : ${liste('films')}`,
    '',
    t('Les règles :'),
    `- ${t('Auteur : le NOM en majuscules, puis le prénom (« HUGO Victor »). Un ouvrage collectif ou anonyme : « - ».')}`,
    `- ${t('Sorte d\'un livre : seulement « {papier} », « {numerique} » ou « {acheter} ». Pour un album ou un film : « {jelai} » ou « {acheter} ».', { papier: t('papier'), numerique: t('numérique'), acheter: t('à acheter'), jelai: t('je l\'ai') })}`,
    `- ${t('Genre et Pays : reprends ceux de mon fichier, tels quels. Si mon fichier a un ordre de rangement, garde les lignes dans cet ordre.')}`,
    `- ${t('Date d\'achat au format JJ/MM/AAAA, prix en nombre (12,50), ou vides.')}`,
    `- ${t('Garde TOUTES les lignes de mon fichier. N\'invente rien : une case que tu ne connais pas reste vide.')}`,
    `- ${t('Mets les lignes douteuses dans une feuille en plus, « À vérifier », avec la raison.')}`,
    `- ${t('À la fin, dis-moi : le nombre de lignes de mon fichier, et le nombre de lignes de chaque feuille rendue.')}`,
  ].join('\n');
}

module.exports = { fabriquer, lire, texteIA, colonnes, VERSION_MODELE, lireDate, lirePrix };
