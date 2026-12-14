'use strict';
// « Chercher les infos sur Internet » (étape 9), du côté du logiciel :
//   1. chercher : les éditions de son livre (src/internet/chercher.js), gardées ici le temps de son choix ;
//   2. proposer : pour l'édition qu'elle a choisie (ou aucune), ce qui sera ajouté (avant / après), avec le résumé ;
//   3. garder : seulement ce qu'elle a laissé coché ; ses cases à elle ne changent jamais (titre, auteur, édition,
//      genre, pays) et son résumé n'est jamais remplacé. Tout se défait (« internet » dans l'historique) ;
//   4. effacer : « Effacer les infos d'Internet » (défaisable aussi).
// La page ne reçoit que du texte, et ne renvoie que des choix (des numéros, des cases cochées) : jamais un texte à garder.

const L = require('./livres');
const P = require('./protege');
const { chercherEditions, chercherResume, phraseSource, dateDuJour } = require('../internet/chercher');
const { ErreurInternet } = require('../internet/transport');
const { t } = require('../interface/langue');

const { ErreurSaisie, enTransaction, noter } = L;
const AFFICHEES = 80; // au plus, dans la liste des éditions

function verifierInternet(db, transport) {
  if (!transport) throw new ErreurSaisie(t('Internet n\'est pas possible ici.'));
  if (P.lireReglages(db).internet === 'non') throw new ErreurSaisie(t('Internet est coupé dans les Réglages (« Internet : jamais »).'));
}

// Ce que la page affiche d'une édition (du texte seulement)
const pourEcran = (e, i) => ({
  i, editeur: e.editeur, annee: e.annee, collection: e.collection, numero: e.numero, pages: e.pages, hauteurCm: e.hauteurCm,
  isbn: e.isbn, probable: !!e.probable, raisons: e.raisons || [], aUnResume: !!e.resume,
});

function creerInternet(db, transport) {
  let recherche = null;    // { livreId, resultat }
  let proposition = null;  // { livreId, valeurs, resume }

  async function enInternet(faire) {
    try {
      return await faire();
    } catch (e) {
      if (e instanceof ErreurInternet) throw new ErreurSaisie(e.raison === 'hors-ligne' ? t('Pas de réponse d\'Internet. Vérifiez qu\'Internet marche, puis réessayez. Tout le reste du logiciel marche.') : e.message);
      throw e;
    }
  }

  /** 1. Les éditions de son livre. */
  async function chercher(livreId) {
    verifierInternet(db, transport);
    const l = L.lireLivre(db, livreId);
    const resultat = await enInternet(() => chercherEditions(transport, l));
    recherche = { livreId: l.id, resultat };
    proposition = null;
    return {
      livreId: l.id, source: resultat.source, total: resultat.total, demande: resultat.demande, edition: l.edition,
      editions: resultat.editions.slice(0, AFFICHEES).map(pourEcran), autres: Math.max(0, resultat.editions.length - AFFICHEES),
    };
  }

  /** 2. Ce qui sera ajouté, pour l'édition choisie (index), ou aucune (null). */
  async function proposer(livreId, index) {
    verifierInternet(db, transport);
    const id = L.idOuErreur(livreId);
    if (!recherche || recherche.livreId !== id) throw new ErreurSaisie(t('La recherche est périmée : cherchez de nouveau.'));
    const r = recherche.resultat;
    const choisie = index === null ? null : r.editions[Number(index)];
    if (index !== null && !choisie) throw new ErreurSaisie(t('Cette édition n\'est plus dans la liste.'));
    const l = L.lireLivre(db, id);
    const resume = await enInternet(() => chercherResume(transport, l, r, choisie));
    const le = dateDuJour();
    // (« Open Library » n'est pas traduit : l'écran le reconnaît, src/interface/internet.js)
    const nomSource = r.source === 'bnf' ? t('BnF, catalogue général') : 'Open Library';
    const valeurs = choisie ? {
      editeur: choisie.editeur || '',
      annee_edition: choisie.annee || null,
      collection: [choisie.collection, choisie.numero && t('n° {numero}', { numero: choisie.numero })].filter(Boolean).join(' '),
      isbn: choisie.isbn || '',
      pages: choisie.pages || null,
      hauteur_cm: choisie.hauteurCm || null,
      ark_bnf: choisie.ark || '',
      infos_source: t('{source}, consulté le {date}', {
        source: `${nomSource}${choisie.ark ? `, https://catalogue.bnf.fr/${choisie.ark}` : ''}`, date: le.split('-').reverse().join('/'),
      }),
    } : null;
    // Le format du protège-livre, d'après la hauteur (information)
    let format = null;
    let formatProche = null;
    if (valeurs && valeurs.hauteur_cm) {
      const formats = P.lire(db).formats;
      const f = P.formatParHauteur(formats, valeurs.hauteur_cm * 10);
      format = f ? f.nom : null;
      const p = !f ? P.formatLePlusProche(formats, valeurs.hauteur_cm * 10) : null;
      formatProche = p ? { nom: p.nom, hauteur: p.hauteur } : null;
    }
    const aDejaUnResume = !!String(l.resume || '').trim();
    proposition = { livreId: id, valeurs, resume: resume && !aDejaUnResume ? { texte: resume.texte, source: phraseSource(resume.source, le) } : null };
    return {
      livreId: id,
      avant: { editeur: l.editeur, anneeEdition: l.anneeEdition, collection: l.collection, isbn: l.isbn, pages: l.pages, hauteurCm: l.hauteurCm },
      apres: valeurs ? { editeur: valeurs.editeur, anneeEdition: valeurs.annee_edition, collection: valeurs.collection, isbn: valeurs.isbn, pages: valeurs.pages, hauteurCm: valeurs.hauteur_cm } : null,
      format,
      formatProche,
      sourceInfos: valeurs ? nomSource : null,
      resume: resume ? { texte: resume.texte, type: resume.type, source: resume.source, phrase: phraseSource(resume.source, le) } : null,
      aDejaUnResume,
      le,
    };
  }

  /** 3. Garder ce qu'elle a laissé coché : { edition: bool, resume: bool }. */
  function garder(livreId, choix) {
    const id = L.idOuErreur(livreId);
    if (!proposition || proposition.livreId !== id) throw new ErreurSaisie(t('Rien à garder : cherchez de nouveau.'));
    const c = choix && typeof choix === 'object' ? choix : {};
    const cols = {};
    if (c.edition && proposition.valeurs) Object.assign(cols, proposition.valeurs);
    const r = enTransaction(db, () => {
      const avant = L.ligne(db, id);
      if (!avant) throw new ErreurSaisie(t('Ce livre est introuvable : il a peut-être été supprimé.'));
      // Son résumé n'est jamais remplacé : seulement s'il est vide
      if (c.resume && proposition.resume && !String(avant.resume || '').trim()) {
        cols.resume = proposition.resume.texte;
        cols.resume_source = proposition.resume.source;
      }
      if (!Object.keys(cols).length) return { change: false };
      db.prepare(`UPDATE livres SET ${Object.keys(cols).map(k => `${k} = ?`).join(', ')}, modifie_le = ? WHERE id = ?`)
        .run(...Object.values(cols), new Date().toISOString(), id);
      const apres = L.ligne(db, id);
      noter(db, 'internet', t('Infos d\'Internet gardées : « {titre} »', { titre: avant.titre }), { livre: avant }, { livre: apres, auteur: L.nomAuteur(db, avant.auteur_id) });
      return { change: true, edition: !!(c.edition && proposition.valeurs), resume: 'resume' in cols };
    });
    proposition = null;
    return { id, ...r };
  }

  return { chercher, proposer, garder };
}

/** 4. « Effacer les infos d'Internet » : l'édition trouvée, et le résumé s'il venait d'Internet. */
function effacer(db, livreId) {
  const id = L.idOuErreur(livreId);
  return enTransaction(db, () => {
    const avant = L.ligne(db, id);
    if (!avant) throw new ErreurSaisie(t('Ce livre est introuvable : il a peut-être été supprimé.'));
    // Un résumé venu de ses fichiers de 4e de couverture n'est pas d'Internet : il reste (fiches-4e.js)
    const resumeInternet = !!avant.resume_source && !require('./fiches-4e').estDuFichier(db, avant);
    if (!avant.infos_source && !resumeInternet) return { id, change: false };
    db.prepare(`UPDATE livres SET editeur = '', annee_edition = NULL, collection = '', isbn = '', pages = NULL, hauteur_cm = NULL,
        ark_bnf = '', infos_source = ''${resumeInternet ? ", resume = '', resume_source = ''" : ''}, modifie_le = ? WHERE id = ?`)
      .run(new Date().toISOString(), id);
    noter(db, 'internet', t('Infos d\'Internet effacées : « {titre} »', { titre: avant.titre }), { livre: avant }, { livre: L.ligne(db, id), auteur: L.nomAuteur(db, avant.auteur_id) });
    return { id, change: true };
  });
}

module.exports = { creerInternet, effacer };
