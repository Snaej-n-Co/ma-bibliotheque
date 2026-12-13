'use strict';
// Fabriquer la bibliothèque d'exemple dans une base vide (pour les tests, l'aperçu et les captures).

const donnees = require('./donnees');

function remplirExemple(db, options = {}) {
  const { remplirBase } = require('../../src/import/remplir');
  return remplirBase(db, donnees, { nomFichier: 'bibliothèque d\'exemple', ...options });
}

// Le modèle de tableur rempli avec la bibliothèque d'exemple (dans la langue du moment), et 2 lignes fautives
// pour voir le rapport : une sans auteur, une avec une sorte inconnue.
function ecrireModeleExemple(fichier, { fautes = true } = {}) {
  const XLSX = require('xlsx');
  const { colonnes } = require('../../src/import/modele');
  const { t } = require('../../src/interface/langue');
  const c = colonnes();
  const zoneDe = new Map(donnees.zones.flatMap(z => z.pays.map(p => [p, z.nom])));
  const sorte = { papier: t('papier'), numerique: t('numérique'), envie: t('à acheter') };
  const valeurLivre = (l, cle) => ({ titre: l.titre, auteur: l.auteur, genre: l.genre, pays: l.pays, zone: zoneDe.get(l.pays) || '',
    sorte: sorte[l.type], dateAchat: l.dateAchat || '', prix: l.prix ?? '', edition: l.edition || '', resume: l.resume || '', notes: l.notes || '' })[cle];
  const livres = donnees.livres.map(l => c.livres.map(x => valeurLivre(l, x.cle)));
  if (fautes) {
    livres.push(c.livres.map(x => ({ titre: 'Le Chien des Baskerville (2e exemplaire)', genre: 'Policiers', pays: 'Royaume-Uni', sorte: sorte.papier })[x.cle] ?? ''));
    livres.push(c.livres.map(x => ({ titre: 'Emma', auteur: 'AUSTEN Jane', genre: 'Romans', pays: 'Royaume-Uni', sorte: 'occasion' })[x.cle] ?? ''));
  }
  const albums = donnees.albums.map(a => c.musique.map(x => ({ genre: a.genre, artiste: a.artiste, titre: a.titre, support: a.support, annee: a.annee || '',
    morceaux: (a.morceaux || []).join('\n'), sorte: a.type === 'envie' ? t('à acheter') : t('je l\'ai') })[x.cle] ?? ''));
  const films = donnees.films.map(f => c.films.map(x => ({ titre: f.titre, realisateurs: (f.realisateurs || []).map(r => `${r.prenom} ${r.nom}`).join(', '),
    annee: f.annee || '', titreOriginal: f.titreOriginal || '', pays: f.origineFilm || '', groupe: f.groupe || '',
    acteurs: (f.acteurs || []).map(a => (a.role ? `${a.nom} (${a.role})` : a.nom)).join('\n'), sorte: f.type === 'envie' ? t('à acheter') : t('je l\'ai'), dateAchat: '' })[x.cle] ?? ''));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([c.livres.map(x => x.entete), ...livres]), t('Livres'));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([c.musique.map(x => x.entete), ...albums]), t('Musique'));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([c.films.map(x => x.entete), ...films]), t('Films'));
  XLSX.writeFile(wb, fichier);
  return fichier;
}

module.exports = { remplirExemple, ecrireModeleExemple, donnees };
