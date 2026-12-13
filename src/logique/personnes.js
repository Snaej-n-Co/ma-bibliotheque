'use strict';
// La fiche d'une personne (étape 16 bis, docs/cadrage/12-films-musique.md) : un réalisateur, un acteur, un artiste,
// et son œuvre dans ce qu'elle a. Comme la fiche d'un auteur pour ses livres.
// Rien n'est enregistré : tout est recalculé à l'ouverture. Les noms sont reconnus sans accents ni ponctuation
// (« Jean-Pierre JEUNET » = « Jean Pierre JEUNET ») ; un nom mélangé à son rôle dans son tableur reste à part.

const films = require('./films');
const musique = require('./musique');
const { cle } = require('./texte');
const { t } = require('../interface/langue');

const vers = f => ({ id: f.id, titre: f.titre, titreOriginal: f.titreOriginal || '', annee: f.annee ?? null, type: f.type, sorte: f.sorte, groupe: f.groupe || '' });
const parAnnee = (a, b) => (a.annee ?? 9999) - (b.annee ?? 9999) || a.titre.localeCompare(b.titre, 'fr');

/**
 * Une personne du cinéma : les films qu'elle a réalisés et ceux où elle joue (avec son rôle).
 * nom : tel qu'il s'affiche (« Woody ALLEN »). Renvoie null si aucun de ses films n'en parle plus.
 */
function cinema(db, nom) {
  const k = cle(nom);
  if (!k) return null;
  const { films: f, animation } = films.lire(db);
  let affiche = '';
  const realisation = [];
  const roles = [];
  for (const x of [...f, ...animation]) {
    const r = x.realisateurs.find(y => cle(y.affiche) === k);
    if (r) {
      affiche = affiche || r.affiche;
      realisation.push({ ...vers(x), avec: x.realisateurs.filter(y => y !== r).map(y => y.affiche) });
    }
    const a = x.acteurs.find(y => cle(y.affiche) === k);
    if (a) {
      affiche = affiche || a.affiche;
      roles.push({ ...vers(x), role: a.role, realisateurs: x.realisateurs.map(y => y.affiche) });
    }
  }
  if (!realisation.length && !roles.length) return null;
  realisation.sort(parAnnee);
  roles.sort(parAnnee);
  // Ses films, comptés une fois (un film qu'elle ou il a réalisé et où elle ou il joue)
  const tous = new Map([...realisation, ...roles].map(x => [x.id, x.type]));
  const envie = [...tous.values()].filter(t => t === 'envie').length;
  return { sorte: 'cinema', nom: affiche, realisation, roles, nbFilms: tous.size, possede: tous.size - envie, envie };
}

/** Un artiste : ses albums, dans l'ordre de « Ma musique ». Renvoie null s'il n'en a plus. */
function artiste(db, nom) {
  const k = cle(nom);
  if (!k) return null;
  const { genres, albums } = musique.lire(db);
  const nomGenre = new Map(genres.map(g => [g.id, g.nom || t('Sans genre')]));
  const siens = albums.filter(a => cle(a.artiste) === k).map(a => ({
    id: a.id, titre: a.titre || '', support: a.support || '', type: a.type, genre: nomGenre.get(a.genreId) || t('Sans genre'),
    morceaux: a.morceaux.length, annee: a.annee ?? null,
  }));
  if (!siens.length) return null;
  const listeGenres = [...new Set(siens.map(a => a.genre))];
  const envie = siens.filter(a => a.type === 'envie').length;
  return {
    sorte: 'artiste', nom: albums.find(a => cle(a.artiste) === k).artiste, albums: siens, genres: listeGenres,
    morceaux: siens.reduce((s, a) => s + a.morceaux, 0), possede: siens.length - envie, envie,
  };
}

module.exports = { cinema, artiste };
