'use strict';
// « Le saviez-vous ? » (étape 13 bis, docs/cadrage/11-statistiques.md) : de petites bêtises calculées sur ses livres,
// pour sourire en haut de « Mes statistiques ». Rien n'est enregistré : tout est recalculé à chaque ouverture.
//
// Chaque bêtise :
//  - { id, sorte: 'phrase', icone, texte, comment } : texte en français ; **…** = en gras ;
//  - { id, sorte: 'duel', titre, nom, a: { nom, icone, n }, b: {…}, gagnant: 'a'|'b'|null, photo, verdict, comment }.
// « comment » dit d'où vient le chiffre (« Comment c'est calculé ? »).
// Une bêtise sans chiffre (une bibliothèque vide, aucun anniversaire aujourd'hui) n'est pas proposée.

const { devineurDeFormat } = require('./protege');
const { t, tn } = require('../interface/langue');

// ---------------------------------------------------------------- les suppositions (un seul endroit)
// Non vérifiées, sauf mention : ce sont des bêtises, le mot « environ » est toujours écrit.
const SUPPOSE = {
  poche: { pages: 250, grammes: 180 },
  grand: { pages: 300, grammes: 400 },
  bd: { pages: 48, grammes: 450 },
  minutesParPage: 1.5,
  arbresParTonne: 17,       // notre-planete.info : 2 à 3 tonnes de bois, environ 17 arbres, pour une tonne de papier
  kWhParKg: 4.2,            // Selectra : bois sec, 4,2 kWh par kg (le papier brûle à peu près comme le bois)
  kWhParJour: 57,           // Selectra, d'après l'ADEME : 12 000 kWh par an au gaz pour 100 m², sur environ 210 jours de chauffe
  litresBaignoire: 200,
  prixBaguette: 110,        // en centimes
  envergure: 1.6,           // en mètres, d'une main à l'autre
  terrainFoot: 7140,        // en m² (105 × 68 m)
  paysOnu: 193,             // les États membres de l'ONU
};
// (MONUMENTS, POIDS et SIGNES sont des fonctions : leurs noms sont traduits au moment du calcul, dans la langue choisie)
const MONUMENTS = () => [
  [t("l'Arc de triomphe"), 50], [t('les tours de Notre-Dame de Paris'), 69], [t('la statue de la Liberté, socle compris'), 93],
  [t('la pyramide de Khéops'), 138], [t('la tour Montparnasse'), 210], [t('la tour Eiffel'), 330],
];
const DISTANCES = [ // à vol d'oiseau, environ
  ['Paris – Rouen', 110], ['Paris – Lille', 205], ['Paris – Nantes', 345], ['Paris – Lyon', 390], ['Paris – Bordeaux', 500], ['Paris – Marseille', 660],
];
const POIDS = () => [[t('un piano à queue'), 400], [t('une vache'), 700], [t('un hippopotame'), 1500], [t('un rhinocéros'), 2300], [t('un éléphant'), 5000]];
const DATES = require('../interface/dates');
const LANGUE = require('../interface/langue');
// Les collections les plus connues (ce qu'on cherche dans sa colonne « édition »)
const COLLECTIONS = [
  ['Le Livre de poche', 'livre de poche'], ['Folio', 'folio'], ['Pocket', 'pocket'], ['Points', 'points'], ['10/18', '10/18'],
  ["J'ai lu", "j'ai lu"], ['Fleuve noir', 'fleuve noir'], ['Babel', 'babel'], ['Le Masque', 'le masque'], ['Librio', 'librio'],
  ['Garnier-Flammarion', 'garnier'], ['Série noire', 'série noire'], ['Rivages', 'rivages'], ['Que sais-je ?', 'que sais-je'],
];
// Les petits mots qu'on ne compte pas dans « les mots de vos titres », et les noms de séries
const PETITS_MOTS = new Set(`les des une dans sur pour par avec sans que qui pas son ses mon mes ton tes notre nos votre vos leur leurs aux
  est sont plus tout tous toute toutes cette ces cet comme mais elle ils elles nous vous chez entre vers sous deux trois tome tomes vol
  the and for with from autres autre suivi suivis précédé précédés lettres oeuvres œuvres complètes choix
  san antonio maigret cycle comédie humaine rougon macquart`.split(/\s+/).filter(Boolean));
const SIGNES = () => [ // le dernier jour de chaque signe, mois par mois
  [19, t('Capricorne'), t('Verseau')], [18, t('Verseau'), t('Poissons')], [20, t('Poissons'), t('Bélier')], [19, t('Bélier'), t('Taureau')],
  [20, t('Taureau'), t('Gémeaux')], [20, t('Gémeaux'), t('Cancer')], [22, t('Cancer'), t('Lion')], [22, t('Lion'), t('Vierge')],
  [22, t('Vierge'), t('Balance')], [22, t('Balance'), t('Scorpion')], [21, t('Scorpion'), t('Sagittaire')], [21, t('Sagittaire'), t('Capricorne')],
];

// ---------------------------------------------------------------- petits outils
const nb = n => Math.round(n).toLocaleString(LANGUE.locale());
const virgule = (n, chiffres = 1) => n.toLocaleString(LANGUE.locale(), { maximumFractionDigits: chiffres });
const euros = c => require('../interface/langue').prix(c);
const plusProche = (liste, valeur) => liste.reduce((m, x) => (Math.abs(Math.log(x[1] / valeur)) < Math.abs(Math.log(m[1] / valeur)) ? x : m));
const dateFr = iso => DATES.dateLongue(iso, { premier: true });
// « 10/12/1830 » → { j, m, a } (seulement les dates complètes, après J.-C.)
function lireDate(s) {
  const x = String(s || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/);
  if (!x) return null;
  const d = { j: Number(x[1]), m: Number(x[2]), a: Number(x[3]) };
  return d.j >= 1 && d.j <= 31 && d.m >= 1 && d.m <= 12 && d.a >= 100 ? d : null;
}
const signe = (d, signes = SIGNES()) => { const [fin, avant, apres] = signes[d.m - 1]; return d.j <= fin ? avant : apres; };
// Un mot entier dans un titre (« chat » ou « chats », pas « château »)
const motEntier = formes => new RegExp(`(^|[^\\p{L}\\p{N}])(${formes})(?=$|[^\\p{L}\\p{N}])`, 'iu');
// « DICKINSON Emily » : son prénom (le dernier mot, s'il en a l'air)
const prenom = nom => { const p = String(nom).trim().split(/\s+/).slice(-1)[0]; return /^\p{Lu}[\p{Ll}'-]+$/u.test(p) ? p : null; };

/**
 * aujourdhui : la date du jour (pour les anniversaires ; les tests en donnent une).
 */
function calculer(db, { aujourdhui = new Date() } = {}) {
  const betises = [];
  const phrase = (id, icone, texte, comment) => betises.push({ id, sorte: 'phrase', icone, texte, comment });
  const tous = (sql, ...p) => db.prepare(sql).all(...p).map(r => ({ ...r }));
  const un = (sql, ...p) => ({ ...db.prepare(sql).get(...p) });
  const ACHETE = "l.type <> 'envie'";
  const PAPIER_DATE = "l.type = 'papier' AND l.date_achat IS NOT NULL AND l.date_achat <> ''";
  const annee = aujourdhui.getFullYear();

  const collection = un(`SELECT COUNT(*) AS n FROM livres l WHERE ${ACHETE}`).n;
  if (!collection) return [];
  const aAcheter = un("SELECT COUNT(*) AS n FROM livres WHERE type = 'envie'").n;
  const titres = tous(`SELECT l.titre FROM livres l WHERE ${ACHETE}`).map(r => r.titre);
  // Les mots cherchés viennent du fichier de langue (« chats?|chattes? » en français, « cats?|kittens? » en anglais) :
  // seulement des lettres, « ? » et « | » (rien qui puisse faire tourner la recherche sans fin) ; sinon, rien n'est compté.
  const compterTitres = formes => {
    if (!/^[\p{L}\p{M}' -]+\??(\|[\p{L}\p{M}' -]+\??)*$/u.test(formes.replace(/(\p{L})\?/gu, '$1'))) return 0;
    const re = motEntier(formes);
    return titres.filter(x => re.test(x)).length;
  };

  // ---------------------------------------------------------------- ses livres papier en vrai : d'après ses formats
  const formats = tous('SELECT id, nom, hauteur, largeur, epaisseur, mots FROM formats ORDER BY ordre, id');
  const sorteDe = f => (/bande|bd|comic/i.test(f.nom) ? 'bd' : /poche|paperback|pocket/i.test(f.nom) ? 'poche' : 'grand');
  const parDefaut = formats.find(f => sorteDe(f) === 'poche') || formats[0];
  // (devines : les livres dont le format est choisi ou deviné, pour le duel des formats)
  const vrai = { livres: 0, epaisseur: 0, pages: 0, longueur: 0, surface: 0, grammes: 0, volume: 0, poche: 0, grand: 0, bd: 0, devines: { poche: 0, grand: 0, bd: 0 } };
  if (parDefaut) {
    const parId = new Map(formats.map(f => [f.id, f]));
    const devine = devineurDeFormat(formats);
    const dejaVu = new Map(); // une même édition n'est devinée qu'une fois
    for (const l of tous("SELECT edition, format_id AS formatId, epaisseur_mm AS epaisseur, pages FROM livres WHERE type = 'papier'")) {
      if (!parId.has(l.formatId) && !dejaVu.has(l.edition)) dejaVu.set(l.edition, devine(l.edition));
      const g = parId.has(l.formatId) ? null : dejaVu.get(l.edition);
      const connu = parId.get(l.formatId) || (g && parId.get(g.id));
      const f = connu || parDefaut;
      const sorte = sorteDe(f);
      if (connu) vrai.devines[sorte]++;
      const e = l.epaisseur || f.epaisseur;
      const p = l.pages || SUPPOSE[sorte].pages;
      vrai.livres++;
      vrai[sorte]++;
      vrai.epaisseur += e;                                       // mm
      vrai.pages += p;
      vrai.longueur += p * f.hauteur / 1000;                     // m : les pages bout à bout
      vrai.surface += p * (f.hauteur / 1000) * (f.largeur / 1000); // m² : les pages posées à plat
      vrai.grammes += SUPPOSE[sorte].grammes;
      vrai.volume += f.hauteur * f.largeur * e / 1e9;            // m³
    }
  }
  if (vrai.livres) {
    const m = vrai.epaisseur / 1000;
    const monuments = MONUMENTS();
    const plusHaut = monuments.find(([, h]) => h >= m);
    const plusBas = [...monuments].reverse().find(([, h]) => h < m);
    const comme = m < 40 ? tn(Math.round(m / 3), "un immeuble d'environ {n} étage", "un immeuble d'environ {n} étages")
      : plusHaut && m >= plusHaut[1] * 0.85 ? t('presque **{monument}** ({h} m)', { monument: plusHaut[0], h: nb(plusHaut[1]) })
        : plusBas ? t('plus haut que **{monument}** ({h} m)', { monument: plusBas[0], h: nb(plusBas[1]) }) : t('presque **{monument}**', { monument: plusHaut[0] });
    phrase('tour', '🗼', t("Empilés les uns sur les autres, vos livres papier feraient une tour d'**environ {m} m** : {comme}.", { m: nb(m), comme }),
      t("L'épaisseur de chacun de vos {n} livres papier, d'après les épaisseurs et les tailles de vos formats (Réglages), mises bout à bout.", { n: nb(vrai.livres) }));
    const km = vrai.longueur / 1000;
    const ville = plusProche(DISTANCES, km);
    phrase('pages-bout-a-bout', '📏', t("Toutes vos pages mises bout à bout feraient **environ {km} km** : à peu près **{trajet}** à vol d'oiseau.", { km: nb(km), trajet: ville[0] }),
      t('Le nombre de pages de chaque livre (supposé : {poche} pour un poche, {grand} pour un grand format, {bd} pour une BD) × la hauteur de son format.',
        { poche: SUPPOSE.poche.pages, grand: SUPPOSE.grand.pages, bd: SUPPOSE.bd.pages }));
    const terrains = vrai.surface / SUPPOSE.terrainFoot;
    if (terrains >= 1) phrase('pages-a-plat', '⚽', tn(Math.round(terrains), 'Toutes vos pages posées à plat couvriraient **environ {n} terrain de football**.',
      'Toutes vos pages posées à plat couvriraient **environ {n} terrains de football**.'),
    t('Les mêmes pages, chacune à la taille de son format ; un terrain de football fait environ 105 × 68 m.'));
    const millions = Math.round(vrai.pages / 1e5) / 10;
    phrase('pages', '📖', millions >= 1
      ? (millions >= 2 ? t('Vos livres papier contiennent **environ {n} millions de pages**.', { n: virgule(millions) })
        : t('Vos livres papier contiennent **environ {n} million de pages**.', { n: virgule(millions) }))
      : t('Vos livres papier contiennent **environ {n} pages**.', { n: nb(Math.round(vrai.pages / 1000) * 1000) }),
    t('Le nombre de pages supposé de chaque livre, selon son format ({poche} pour un poche…).', { poche: SUPPOSE.poche.pages }));
    const kg = vrai.grammes / 1000;
    const bete = plusProche(POIDS(), kg);
    const poids = kg >= 1000 ? (kg >= 2000 ? t('{n} tonnes', { n: virgule(kg / 1000) }) : t('{n} tonne', { n: virgule(kg / 1000) })) : t('{n} kg', { n: nb(kg) });
    phrase('poids', '⚖️', t("Votre bibliothèque pèse **environ {poids}** : à peu près le poids d'**{bete}**.", { poids, bete: bete[0] }),
      t('Un poids supposé par livre : {poche} g pour un poche, {grand} g pour un grand format, {bd} g pour une BD.',
        { poche: SUPPOSE.poche.grammes, grand: SUPPOSE.grand.grammes, bd: SUPPOSE.bd.grammes }));
    const arbres = (kg / 1000) * SUPPOSE.arbresParTonne;
    if (arbres >= 1) {
      phrase('arbres', '🌳', tn(Math.round(arbres), 'Pour fabriquer le papier de vos livres, il a fallu **environ {n} arbre**.',
        'Pour fabriquer le papier de vos livres, il a fallu **environ {n} arbres**.'),
      t("Le poids de vos livres × {n} arbres par tonne de papier (notre-planete.info ; d'autres sources disent 24 pour le papier de bureau).", { n: SUPPOSE.arbresParTonne }));
    }
    const minutes = vrai.pages * SUPPOSE.minutesParPage;
    const ansNonStop = minutes / 60 / 24 / 365;
    const ansADeuxHeures = Math.round(minutes / 60 / 2 / 365);
    phrase('lecture', '⏳', ansNonStop >= 1
      ? t("Pour tout lire sans jamais s'arrêter, ni pour dormir ni pour manger : **plus de {sansArret}**. À 2 heures par jour : **environ {parJour}**.",
        { sansArret: tn(Math.floor(ansNonStop), '{n} an', '{n} ans'), parJour: tn(ansADeuxHeures, '{n} an', '{n} ans') })
      : tn(ansADeuxHeures, 'Pour tout lire à 2 heures par jour : **environ {n} an**.', 'Pour tout lire à 2 heures par jour : **environ {n} ans**.'),
    t('{n} minute par page (une estimation), pour toutes les pages de vos livres papier.', { n: virgule(SUPPOSE.minutesParPage) }));
    const jours = (kg * SUPPOSE.kWhParKg) / SUPPOSE.kWhParJour;
    phrase('chauffage', '🔥', jours >= 90 && jours <= 200
      ? t("Si vous brûliez tous vos livres (n'en faites rien !), votre maison resterait au chaud **environ {n} jours** : un hiver entier.", { n: nb(jours) })
      : tn(Math.round(jours), "Si vous brûliez tous vos livres (n'en faites rien !), votre maison resterait au chaud **environ {n} jour**.",
        "Si vous brûliez tous vos livres (n'en faites rien !), votre maison resterait au chaud **environ {n} jours**."),
    t("Le papier brûle à peu près comme le bois sec : {kwh} kWh par kg (Selectra). Une maison de 100 m² chauffée au gaz : environ 12 000 kWh par an (Selectra, d'après l'ADEME), soit environ {parJour} kWh par jour de chauffe.",
      { kwh: virgule(SUPPOSE.kWhParKg), parJour: SUPPOSE.kWhParJour }));
    const baignoires = (vrai.volume * 1000) / SUPPOSE.litresBaignoire;
    if (baignoires >= 1) {
      phrase('baignoires', '🛁', tn(Math.round(baignoires), 'Vos livres papier rempliraient **environ {n} baignoire**.', 'Vos livres papier rempliraient **environ {n} baignoires**.'),
        t("Le volume de chaque livre, d'après les épaisseurs et les tailles de vos formats (Réglages) ; une baignoire contient environ {litres} litres.", { litres: SUPPOSE.litresBaignoire }));
    }
  }

  // ---------------------------------------------------------------- l'argent
  const argent = un("SELECT COALESCE(SUM(prix_centimes), 0) AS c, SUM(prix_centimes <= 100) AS unEuro, MIN(CASE WHEN prix_centimes > 0 THEN prix_centimes END) AS mini FROM livres WHERE type = 'papier' AND prix_centimes IS NOT NULL");
  if (argent.c > 0) {
    const baguettes = argent.c / SUPPOSE.prixBaguette;
    phrase('baguettes', '🥖', t('Avec tout ce que vous avez dépensé en livres ({somme}), vous auriez pu acheter **environ {baguettes} baguettes** : une par jour pendant **{duree}**.',
      { somme: require('../interface/langue').prix(argent.c, { mode: 'arrondi' }), baguettes: nb(Math.round(baguettes / 100) * 100), duree: tn(Math.round(baguettes / 365), '{n} an', '{n} ans') }),
    t('Le prix noté de vos livres papier ; une baguette à environ {prix} (une estimation).', { prix: euros(SUPPOSE.prixBaguette) }));
  }
  if (argent.unEuro) {
    phrase('bonnes-affaires', '🏷️', argent.mini
      ? tn(Math.round(argent.unEuro), '**{n} livre vous a coûté {unEuro} ou moins**. Le moins cher : **{prix}**. Quelle chineuse !',
        '**{n} livres vous ont coûté {unEuro} ou moins**. Le moins cher : **{prix}**. Quelle chineuse !', { prix: euros(argent.mini), unEuro: euros(100) })
      : tn(Math.round(argent.unEuro), '**{n} livre vous a coûté {unEuro} ou moins**. Quelle chineuse !', '**{n} livres vous ont coûté {unEuro} ou moins**. Quelle chineuse !', { unEuro: euros(100) }),
    t('Le prix noté de vos livres papier.'));
  }

  // ---------------------------------------------------------------- ses achats dans le temps
  const record = un(`SELECT l.date_achat AS d, COUNT(*) AS n FROM livres l WHERE ${PAPIER_DATE} GROUP BY l.date_achat ORDER BY n DESC, l.date_achat LIMIT 1`);
  if (record.n > 1) {
    phrase('jour-record', '🎒', t("Votre jour record : le **{date}**, vous avez rapporté **{n} livres** d'un coup !", { date: dateFr(record.d), n: nb(record.n) }),
      t('Le jour où vous avez noté le plus de livres papier achetés.'));
  }
  const mois = un(`SELECT CAST(substr(l.date_achat, 6, 2) AS INTEGER) AS m, COUNT(*) AS n FROM livres l WHERE ${PAPIER_DATE} GROUP BY m ORDER BY n DESC LIMIT 1`);
  if (mois.n) {
    phrase('mois', '🗓️', tn(Math.round(mois.n), 'Votre mois préféré pour acheter des livres : **{mois}** ({n} livre en tout, toutes années confondues).',
      'Votre mois préféré pour acheter des livres : **{mois}** ({n} livres en tout, toutes années confondues).', { mois: DATES.nomMois(mois.m) }),
    t('Les livres papier achetés, mois par mois, toutes les années ensemble.'));
  }
  const jour = un(`SELECT CAST(strftime('%w', l.date_achat) AS INTEGER) AS j, COUNT(DISTINCT l.date_achat) AS n FROM livres l WHERE ${PAPIER_DATE} GROUP BY j ORDER BY n DESC LIMIT 1`);
  if (jour.n > 1) {
    phrase('jour-semaine', '📅', t('Votre jour préféré pour acheter des livres : **le {jour}** ({n} {jours}).', { jour: DATES.nomJour(jour.j), n: nb(jour.n), jours: DATES.nomJour(jour.j, true) }),
      t('Les jours de la semaine où vous avez noté des achats de livres papier.'));
  }
  const anDernier = un(`SELECT COUNT(*) AS n FROM livres l WHERE ${ACHETE} AND l.date_achat LIKE ?`, `${annee - 1}-%`).n;
  if (aAcheter && anDernier) {
    const ans = aAcheter / anDernier;
    phrase('envies-rythme', '🛒', t("Au rythme de vos achats de {annee} ({livres}), votre liste d'envies serait finie **{quand}**.", {
      annee: annee - 1,
      livres: tn(Math.round(anDernier), '{n} livre', '{n} livres'),
      quand: ans < 1 ? t("en moins d'un an") : tn(Math.round(ans), 'en environ {n} an', 'en environ {n} ans'),
    }),
    t('Vos {n} livres à acheter, divisés par le nombre de livres achetés en {annee}.', { n: nb(aAcheter), annee: annee - 1 }));
  }
  if (aAcheter) {
    const fin = new Date(aujourdhui.getTime() + aAcheter * 7 * 86400000);
    phrase('envies-dimanche', '☕', t("En achetant un livre de votre liste d'envies chaque dimanche, vous l'auriez finie en **{annee}**.", { annee: fin.getFullYear() }),
      t('Vos {n} livres à acheter, un par semaine.', { n: nb(aAcheter) }));
  }
  phrase('un-par-jour', '🌅', t("En lisant un livre par jour à partir d'aujourd'hui, vous auriez tout lu en **{annee}**.", { annee: annee + Math.ceil(collection / 365) }),
    t('Vos {n} livres papier et numériques, un par jour.', { n: nb(collection) }));

  // ---------------------------------------------------------------- ses titres
  const court = tous(`SELECT DISTINCT l.titre FROM livres l WHERE ${ACHETE} AND length(trim(l.titre)) = (SELECT MIN(length(trim(titre))) FROM livres WHERE type <> 'envie') LIMIT 3`).map(r => r.titre.trim());
  const long = un(`SELECT length(l.titre) AS n FROM livres l WHERE ${ACHETE} ORDER BY n DESC LIMIT 1`).n;
  if (court.length && long > 40) {
    // (deux ou trois titres aussi courts : « A » et « B » et « C »)
    const courts = court.map(titre => t('« **{titre}** »', { titre })).reduce((a, b) => t('{a} et {b}', { a, b }));
    phrase('titres', '🔤', t('Votre titre le plus court : {titres}. Le plus long fait **{n} lettres** !', { titres: courts, n: nb(long) }),
      t('Le nombre de lettres des titres de vos livres papier et numériques.'));
  }
  const mots = new Map();
  for (const t of titres) {
    const vus = new Set();
    for (const m of t.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      if (m.length < 3 || /^\d+$/.test(m) || PETITS_MOTS.has(m) || vus.has(m)) continue;
      vus.add(m);
      mots.set(m, (mots.get(m) || 0) + 1);
    }
  }
  const premiers = [...mots].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'fr')).slice(0, 3);
  if (premiers.length === 3 && premiers[2][1] > 1) {
    phrase('mots', '💬', t('Les mots qui reviennent le plus dans vos titres : {mots}.', { mots: premiers.map(([m, n]) => t('« **{mot}** » ({n} fois)', { mot: m, n: nb(n) })).join(', ') }),
      t('Les mots de vos titres, chacun compté une fois par titre, sans les petits mots (le, de, dans…) ni les noms de séries.'));
  }
  const partage = un(`SELECT MIN(l.titre) AS titre, COUNT(DISTINCT l.auteur_id) AS n FROM livres l WHERE ${ACHETE}
                      GROUP BY lower(trim(l.titre)) HAVING n > 2 ORDER BY n DESC, MIN(l.titre) LIMIT 1`);
  if (partage.n) {
    phrase('titre-partage', '👯', t('**{n} auteurs différents** ont écrit un livre intitulé « **{titre}** », et vous avez les {n} !', { n: nb(partage.n), titre: partage.titre }),
      t('Les titres identiques de vos livres, écrits par des auteurs différents.'));
  }
  const collections = COLLECTIONS.map(([nom, cherche]) => [nom, un(`SELECT COUNT(*) AS n FROM livres l WHERE ${ACHETE} AND lower(l.edition) LIKE ?`, `%${cherche}%`).n])
    .sort((x, y) => y[1] - x[1]);
  if (collections[0][1] > 1) {
    phrase('collection', '📚', collections[1][1]
      ? tn(Math.round(collections[0][1]), 'Votre collection préférée : **{collection}** ({n} livre), devant {autre} ({m}).',
        'Votre collection préférée : **{collection}** ({n} livres), devant {autre} ({m}).', { collection: collections[0][0], autre: collections[1][0], m: nb(collections[1][1]) })
      : tn(Math.round(collections[0][1]), 'Votre collection préférée : **{collection}** ({n} livre).', 'Votre collection préférée : **{collection}** ({n} livres).', { collection: collections[0][0] }),
    t('Le nom de la collection cherché dans votre colonne « édition » (« environ » : l\'édition est parfois notée autrement).'));
  }
  const siecles = tous(`SELECT l.periode AS p, COUNT(*) AS n FROM livres l WHERE ${ACHETE} AND l.periode <> '' GROUP BY l.periode ORDER BY n DESC`);
  const siecle = siecles.find(s => /^\d+e$/.test(s.p));
  const antiquite = siecles.find(s => /^antiq/i.test(s.p));
  if (siecle) {
    phrase('siecles', '🏛️', antiquite
      ? tn(Math.round(siecle.n), "**{n} livre du {siecle} siècle**, et **{antiquite} de l'Antiquité** : votre bibliothèque voyage dans le temps.",
        "**{n} livres du {siecle} siècle**, et **{antiquite} de l'Antiquité** : votre bibliothèque voyage dans le temps.", { siecle: siecle.p, antiquite: nb(antiquite.n) })
      : tn(Math.round(siecle.n), '**{n} livre du {siecle} siècle** : votre bibliothèque voyage dans le temps.',
        '**{n} livres du {siecle} siècle** : votre bibliothèque voyage dans le temps.', { siecle: siecle.p }),
    t('Votre colonne « période ».'));
  }
  const pays = un(`SELECT COUNT(DISTINCT l.pays_id) AS n FROM livres l WHERE ${ACHETE}`).n;
  if (pays > 1) {
    phrase('tour-du-monde', '🌍', pays < SUPPOSE.paysOnu
      ? t("Vos livres viennent de **{n} pays et régions** : encore {reste} pour faire le tour des {onu} pays de l'ONU !", { n: nb(pays), reste: nb(SUPPOSE.paysOnu - pays), onu: SUPPOSE.paysOnu })
      : t('Vos livres viennent de **{n} pays et régions** !', { n: nb(pays) }),
    t("Les pays de votre classement ; l'ONU compte {onu} États membres.", { onu: SUPPOSE.paysOnu }));
  }
  const numeriques = un("SELECT COUNT(*) AS n FROM livres WHERE type = 'numerique'").n;
  if (numeriques > 1) {
    phrase('numeriques', '📱', t('Vos **{n} livres numériques** pèseraient **environ {kg} kg** en papier. Dans une liseuse, ils tiennent dans une main.',
      { n: nb(numeriques), kg: nb(numeriques * SUPPOSE.poche.grammes / 1000) }),
    t("Comme s'ils étaient tous des poches de {g} g (une estimation).", { g: SUPPOSE.poche.grammes }));
  }

  // ---------------------------------------------------------------- ses auteurs
  const auteurs = tous(`SELECT a.id, a.nom, a.naissance, a.deces, COUNT(l.id) AS n FROM auteurs a JOIN livres l ON l.auteur_id = a.id
                        WHERE ${ACHETE} AND COALESCE(a.sexe, '') <> 'O' GROUP BY a.id`);
  const seul = auteurs.filter(a => a.n === 1).length;
  if (seul > 1) {
    phrase('un-seul-livre', '🦄', t("**{n} de vos auteurs** n'ont qu'un seul livre chez vous.", { n: nb(seul) }), t('Vos auteurs, et le nombre de leurs livres papier et numériques.'));
  }
  if (auteurs.length > 1) {
    phrase('main-dans-la-main', '🤝', t("Vos **{n} auteurs**, main dans la main, feraient une chaîne d'**environ {km} km**.",
      { n: nb(auteurs.length), km: virgule(auteurs.length * SUPPOSE.envergure / 1000) }),
    t("Environ {m} m par personne, d'une main à l'autre (une estimation).", { m: virgule(SUPPOSE.envergure) }));
  }
  const nes = auteurs.map(a => ({ ...a, d: lireDate(a.naissance), fin: lireDate(a.deces) })).filter(a => a.d);
  const parLivres = (x, y) => y.n - x.n || x.nom.localeCompare(y.nom, 'fr');
  const ceJour = nes.filter(a => a.d.j === aujourdhui.getDate() && a.d.m === aujourdhui.getMonth() + 1).sort(parLivres);
  if (ceJour.length) {
    const noms = ceJour.slice(0, 3).map(a => tn(Math.round(annee - a.d.a), '**{nom}** ({n} an)', '**{nom}** ({n} ans)', { nom: a.nom })).join(', ');
    const date = DATES.jourEtMois(aujourdhui.getDate(), aujourdhui.getMonth() + 1);
    phrase('anniversaires', '🎂', ceJour.length > 3
      ? t("Aujourd'hui, {date}, **{n} de vos auteurs fêteraient leur anniversaire** : {noms}…", { date, n: nb(ceJour.length), noms })
      : tn(ceJour.length, "Aujourd'hui, {date}, **un de vos auteurs fêterait leur anniversaire** : {noms}.",
        "Aujourd'hui, {date}, **{n} de vos auteurs fêteraient leur anniversaire** : {noms}.", { date, noms }),
    t('Les dates de naissance de vos auteurs (leur âge s\'ils étaient encore là).'));
  }
  const noel = nes.filter(a => a.d.j === 25 && a.d.m === 12).sort(parLivres);
  if (noel.length > 1) {
    phrase('noel', '🎄', t('**{n} de vos auteurs sont nés un 25 décembre**, dont **{nom}**.', { n: nb(noel.length), nom: noel[0].nom }), t('Les dates de naissance de vos auteurs.'));
  }
  const avril = nes.filter(a => a.d.j === 1 && a.d.m === 4).sort(parLivres);
  if (avril.length > 1) {
    phrase('premier-avril', '🐟', t("**{n} de vos auteurs sont nés un 1er avril**, dont **{nom}**. Et ce n'est pas une blague !", { n: nb(avril.length), nom: avril[0].nom }),
      t('Les dates de naissance de vos auteurs.'));
  }
  const signes = new Map();
  const lesSignes = SIGNES();
  for (const a of nes) signes.set(signe(a.d, lesSignes), (signes.get(signe(a.d, lesSignes)) || 0) + 1);
  const leSigne = [...signes].sort((x, y) => y[1] - x[1])[0];
  if (leSigne && nes.length > 10) {
    phrase('horoscope', '✨', t("L'horoscope de vos auteurs : le signe le plus fréquent est **{signe}** ({n} sur les {total} dont la date de naissance est connue).",
      { signe: leSigne[0], n: nb(leSigne[1]), total: nb(nes.length) }),
    t('Les dates de naissance de vos auteurs.'));
  }
  const vies = nes.filter(a => a.fin && a.d.a > 1000).map(a => ({ ...a, age: a.fin.a - a.d.a - ((a.fin.m < a.d.m || (a.fin.m === a.d.m && a.fin.j < a.d.j)) ? 1 : 0) }))
    .filter(a => a.age > 0 && a.age < 115);
  if (vies.length > 10) {
    const total = vies.reduce((s, a) => s + a.age, 0);
    const ans = nb(Math.round(total / 1000) * 1000);
    phrase('vies', '🦣', total > 50000
      ? t("Toutes les vies de vos auteurs mises bout à bout : **environ {n} ans**. À l'époque, Néandertal vivait encore en Europe !", { n: ans })
      : t('Toutes les vies de vos auteurs mises bout à bout : **environ {n} ans**.', { n: ans }),
    t('Les {n} auteurs dont vous avez noté la naissance et la mort.', { n: nb(vies.length) }));
    const doyen = [...vies].sort((x, y) => y.age - x.age || parLivres(x, y))[0];
    phrase('doyen', '🎩', tn(Math.round(doyen.age), 'Le doyen de vos auteurs : **{nom}**, qui a vécu **{n} an**.', 'Le doyen de vos auteurs : **{nom}**, qui a vécu **{n} ans**.', { nom: doyen.nom }),
      t('Les dates de naissance et de mort de vos auteurs.'));
  }
  const anciens = auteurs.map(a => ({ ...a, av: String(a.naissance || '').match(/(\d{2,4})\s*av/i) })).filter(a => a.av)
    .sort((x, y) => Number(y.av[1]) - Number(x.av[1]) || parLivres(x, y));
  if (anciens.length) {
    const ne = { nom: anciens[0].nom, annee: nb(Number(anciens[0].av[1])) };
    phrase('ancien', '📜', anciens.length > 1
      ? t('Votre auteur le plus ancien : **{nom}**, né vers **{annee} av. J.-C.** ({n} de vos auteurs sont nés avant J.-C.)', { ...ne, n: nb(anciens.length) })
      : t('Votre auteur le plus ancien : **{nom}**, né vers **{annee} av. J.-C.**', ne),
    t('Les dates de naissance de vos auteurs.'));
  }

  // ---------------------------------------------------------------- les duels
  const duel = (id, titre, nom, a, b, verdicts, comment) => {
    if (!a.n && !b.n) return;
    const gagnant = a.n === b.n ? null : a.n > b.n ? 'a' : 'b';
    const ecart = Math.abs(a.n - b.n);
    const photo = ecart <= Math.max(1, (a.n + b.n) * 0.02);
    const verdict = gagnant ? verdicts[gagnant](ecart) : verdicts.egal;
    betises.push({ id, sorte: 'duel', titre, nom, a, b, gagnant, photo, verdict, comment });
  };
  const TITRES = t('Le grand match de vos titres');
  // (les mots cherchés, et leur liste dans « Comment c'est calculé ? », sont dans le fichier de langue)
  const COMPTE = mots => t('Les titres de vos livres papier et numériques qui contiennent {mots}, chaque titre compté une fois.', { mots });
  duel('chats-chiens', TITRES, t('Chats contre chiens'),
    { nom: t('Les chats'), icone: '🐱', n: compterTitres(t('chats?|chattes?')) }, { nom: t('Les chiens'), icone: '🐶', n: compterTitres(t('chiens?|chiennes?')) },
    { a: e => (e <= 2 ? t('Les chats gagnent d\'une moustache') : t('Les chats gagnent haut la patte')), b: e => (e <= 2 ? t('Les chiens gagnent d\'un museau') : t('Les chiens gagnent haut la patte')), egal: t('Match nul : chats et chiens font la paix') }, COMPTE(t('« chat », « chats », « chatte » ou « chien », « chiens », « chienne »')));
  duel('noir-rouge', TITRES, t('Le noir contre le rouge'),
    { nom: t('Le noir'), icone: '⚫', n: compterTitres(t('noire?s?')) }, { nom: t('Le rouge'), icone: '🔴', n: compterTitres(t('rouges?')) },
    { a: e => (e <= 2 ? t('Le noir l\'emporte d\'un cheveu') : t('Le noir l\'emporte')), b: e => (e <= 2 ? t('Le rouge l\'emporte d\'un cheveu') : t('Le rouge l\'emporte')), egal: t('Match nul : ni rouge ni noir') }, COMPTE(t('« noir », « noire », « noirs », « noires » ou « rouge », « rouges »')));
  duel('nuit-jour', TITRES, t('La nuit contre le jour'),
    { nom: t('La nuit'), icone: '🌙', n: compterTitres(t('nuits?')) }, { nom: t('Le jour'), icone: '☀️', n: compterTitres(t('jours?')) },
    { a: () => t('La nuit tombe sur le jour'), b: () => t('Le jour se lève sur la nuit'), egal: t('Match nul : l\'aube et le crépuscule') }, COMPTE(t('« nuit », « nuits » ou « jour », « jours »')));
  const vie = compterTitres(t('vies?'));
  const amour = compterTitres(t('amours?'));
  const mort = compterTitres(t('morte?s?'));
  const bonusVie = vie > Math.max(amour, mort);
  duel('amour-mort', TITRES, t("L'amour contre la mort"),
    { nom: t("L'amour"), icone: '❤️', n: amour }, { nom: t('La mort'), icone: '🕯️', n: mort },
    { a: () => (bonusVie ? t("L'amour gagne… mais la vie ({n}) les bat tous les deux !", { n: nb(vie) }) : t("L'amour est plus fort que la mort")),
      b: () => (bonusVie ? t('La mort gagne… mais la vie ({n}) les bat tous les deux !', { n: nb(vie) }) : t("La mort l'emporte sur l'amour")),
      egal: t('Match nul entre l\'amour et la mort') }, COMPTE(t('« amour », « amours » ou « mort », « morte », « morts », « mortes » (et « vie », « vies » pour la chute)')));
  const prenoms = new Map();
  for (const a of auteurs) { const p = prenom(a.nom); if (p) prenoms.set(p, (prenoms.get(p) || 0) + 1); }
  const [p1, p2] = [...prenoms].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'fr'));
  if (p1 && p2 && p2[1] > 2) {
    duel('prenoms', t('Le grand dîner de vos auteurs'), t('{a} contre {b}', { a: p1[0], b: p2[0] }),
      { nom: t('Les {prenom}', { prenom: p1[0] }), icone: '🍷', n: p1[1] }, { nom: t('Les {prenom}', { prenom: p2[0] }), icone: '🧀', n: p2[1] },
      { a: () => t('{prenom} gagne le dîner', { prenom: p1[0] }), b: () => t('{prenom} gagne le dîner', { prenom: p2[0] }), egal: t('Match nul : tout le monde à table') },
      t('Les prénoms de vos auteurs (par exemple Pierre ou Jean), chaque auteur compté une fois.'));
  }
  const d = vrai.devines;
  // 4,65 → « près de 5 fois » ; 4,2 → « plus de 4 fois »
  const combienDeFois = r => (r - Math.floor(r) >= 0.5 ? t('près de {n} fois', { n: Math.ceil(r) }) : t('plus de {n} fois', { n: Math.floor(r) }));
  if (d.poche && d.grand) {
    duel('formats', t('Le grand match de vos étagères'), t('Les poches contre les grands formats'),
      { nom: t('Les poches'), icone: '📕', n: d.poche }, { nom: t('Les grands formats'), icone: '📘', n: d.grand },
      { a: () => (d.poche >= 3 * d.grand ? t('Les poches écrasent tout : {combien} plus nombreux', { combien: combienDeFois(d.poche / d.grand) }) : t("Les poches l'emportent")),
        b: () => t('Les grands formats l\'emportent'), egal: t('Match nul sur vos étagères') },
      t("Le format de vos livres papier, d'après leur édition (les mots de vos formats, dans Réglages) ; ceux dont le format n'est pas deviné ne comptent pas."));
  }
  return betises;
}

module.exports = { calculer, SUPPOSE };
