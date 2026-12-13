'use strict';
// Ses films (étape 15, docs/cadrage/12-films-musique.md), rangés comme dans ses feuilles :
//   - « films » : par réalisateur (le nom de A à Z), puis l'année ;
//   - « films animation » : dans ses groupes (« CLASSIQUES DISNEY »…) et dans l'ordre de ses lignes.
// Les noms des réalisateurs et des acteurs s'affichent « Prénom NOM » (« Woody ALLEN ») : sa demande du 10/12/2026.
// Pas de place n°.

const { comparerTexte, cle } = require('./texte');

const lireJson = (texte, defaut) => {
  try {
    const v = JSON.parse(texte || '');
    return v ?? defaut;
  } catch {
    return defaut;
  }
};

// « WOODY » → « Woody » (un prénom, mots et traits d'union)
const enPrenom = p => String(p || '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

// Un réalisateur : { prenom: 'Woody', nom: 'ALLEN' } → « Woody ALLEN »
const nomRealisateur = r => [r.prenom, r.nom].filter(Boolean).join(' ');

// Un acteur, tel qu'elle l'a noté (« JEFF DANIELS ») → « Jeff DANIELS » : le dernier mot est le nom.
// Une case de 3 mots ou plus sans rôle à part (« MIA FARROW CECILIA ») mélange sûrement le nom et le rôle :
// elle reste comme elle l'a tapée.
function nomActeur(a) {
  const mots = String(a.nom || '').trim().split(/\s+/).filter(Boolean);
  if (!mots.length) return '';
  if (mots.length === 1 || (mots.length >= 3 && !a.role)) return mots.join(' ');
  if (mots.some(m => /\p{Ll}/u.test(m))) return mots.join(' '); // déjà écrit avec des minuscules : on n'y touche pas
  return `${enPrenom(mots.slice(0, -1).join(' '))} ${mots[mots.length - 1]}`;
}

// Un acteur noté avec son rôle collé au nom, sans parenthèses (« MIA FARROW CECILIA ») : si ses 2 premiers mots sont un
// acteur qu'elle a noté ailleurs en 2 mots (« MIA FARROW »), le reste est son rôle. Ses vrais noms longs (« HELENA BONHAM
// CARTER », « JEAN LOUIS TRINTIGNANT ») ne bougent pas. Sa ligne n'est pas changée : seulement ce qui est affiché.
function acteursConnus(db) {
  const connus = new Set();
  for (const f of db.prepare('SELECT acteurs FROM films').all()) {
    for (const a of lireJson(f.acteurs, [])) {
      const mots = String((a && a.nom) || '').trim().split(/\s+/).filter(Boolean);
      if (mots.length === 2) connus.add(cle(mots.join(' ')));
    }
  }
  return connus;
}
function separerRole(a, connus) {
  if (!connus || a.role) return a;
  const mots = String(a.nom || '').trim().split(/\s+/).filter(Boolean);
  if (mots.length < 3 || !connus.has(cle(mots.slice(0, 2).join(' ')))) return a;
  return { nom: mots.slice(0, 2).join(' '), role: mots.slice(2).join(' ') };
}

function preparer(f, connus = null) {
  const realisateurs = lireJson(f.realisateurs, []).filter(r => r && (r.nom || r.prenom))
    .map(r => ({ prenom: String(r.prenom || ''), nom: String(r.nom || ''), affiche: nomRealisateur(r) }));
  const acteurs = lireJson(f.acteurs, []).filter(a => a && a.nom)
    .map(a => separerRole({ nom: String(a.nom), role: String(a.role || '') }, connus))
    .map(a => ({ ...a, affiche: nomActeur(a) }));
  return { ...f, realisateurs, acteurs, recompenses: lireJson(f.recompenses, []), adapteDe: lireJson(f.adapteDe, null), aImage: !!f.aImage };
}

const COLONNES = `id, sorte, groupe, realisateurs, titre, titre_original AS titreOriginal, annee, origine_realisateur AS origineRealisateur,
  origine_film AS origineFilm, acteurs, support, type, date_achat AS dateAchat, notes, ordre, duree, genres, scenaristes,
  compositeurs, recompenses, resume, resume_source AS resumeSource, adapte_de AS adapteDe, infos_source AS infosSource,
  image_source AS imageSource, (image IS NOT NULL) AS aImage`;

/** Tout ce qu'il faut pour afficher « Mes films » : ses films, puis ses films d'animation, déjà rangés. */
function lire(db) {
  const connus = acteursConnus(db);
  const tous = db.prepare(`SELECT ${COLONNES} FROM films`).all().map(f => preparer({ ...f }, connus));
  const premier = f => f.realisateurs[0] || { nom: '', prenom: '' };
  const films = tous.filter(f => f.sorte === 'film').sort((a, b) => {
    const ra = premier(a);
    const rb = premier(b);
    return (!ra.nom) - (!rb.nom) // sans réalisateur : à la fin
      || comparerTexte(ra.nom, rb.nom) || comparerTexte(ra.prenom, rb.prenom)
      || (a.annee ?? 9999) - (b.annee ?? 9999) || (a.ordre ?? 1e9) - (b.ordre ?? 1e9) || a.id - b.id;
  });
  const animation = tous.filter(f => f.sorte === 'animation').sort((a, b) => (a.ordre ?? 1e9) - (b.ordre ?? 1e9) || a.id - b.id);
  // Ses groupes de films d'animation, dans l'ordre où ils viennent
  const groupes = [];
  for (const f of animation) if (!groupes.includes(f.groupe)) groupes.push(f.groupe);
  return { films, animation, groupes };
}

/** La fiche détaillée d'un film. */
function lireUn(db, id) {
  const f = db.prepare(`SELECT ${COLONNES} FROM films WHERE id = ?`).get(Number(id));
  return f ? preparer({ ...f }, acteursConnus(db)) : null;
}

const compter = db => db.prepare('SELECT COUNT(*) AS n FROM films').get().n;

module.exports = { lire, lireUn, compter, nomActeur, nomRealisateur, enPrenom };
