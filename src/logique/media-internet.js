'use strict';
// « Chercher les infos sur Internet » pour un film ou un album, et ses images (étape 17, docs/cadrage/12-films-musique.md).
// Comme pour ses livres (src/logique/internet.js) :
//   1. chercher : les films ou les albums trouvés (src/internet/medias.js), gardés ici le temps de son choix ;
//   2. proposer : pour celui qu'elle a choisi, ce qui sera ajouté (l'avant / après), avec l'image refaite ;
//   3. garder : seulement ce qu'elle a laissé coché. Ses cases à elle ne changent jamais (titre, réalisateur, acteurs,
//      artiste…), son résumé n'est jamais remplacé, ses morceaux restent (seule leur durée s'ajoute ; ceux d'Internet
//      seulement si elle n'en a noté aucun). Tout se défait (« media » dans l'historique, la ligne entière) ;
//   4. effacer : « Effacer les infos d'Internet » (défaisable aussi).
// Ses images : « Coller une image », « Choisir une image sur l'ordinateur… », « Effacer l'image » (src/logique/images.js).
// La page ne reçoit que du texte (et l'image refaite, en « data: ») ; elle ne renvoie que des choix.

const fs = require('node:fs');
const path = require('node:path');
const L = require('./livres');
const P = require('./protege');
const media = require('./media');
const films = require('./films');
const musique = require('./musique');
const images = require('./images');
const M = require('../internet/medias');
const T = require('../internet/texte');
const { ErreurInternet } = require('../internet/transport');
const { dateDuJour } = require('../internet/chercher');
// trad : ce fichier a déjà des « t » (le nom d'une table, un titre)
const { t: trad } = require('../interface/langue');

const { ErreurSaisie } = L;
const dateFr = le => le.split('-').reverse().join('/');
const minutes = m => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`);
const duree = s => `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`;

function verifierInternet(db, transport) {
  if (!transport) throw new ErreurSaisie(trad('Internet n\'est pas possible ici.'));
  if (P.lireReglages(db).internet === 'non') throw new ErreurSaisie(trad('Internet est coupé dans les Réglages (« Internet : jamais »).'));
}
const lireMedia = (db, sorte, id) => {
  if (sorte !== 'film' && sorte !== 'album') throw new ErreurSaisie(trad('Ce n\'est ni un album ni un film.'));
  const x = sorte === 'film' ? films.lireUn(db, id) : musique.lireUn(db, id);
  if (!x) throw new ErreurSaisie(sorte === 'album' ? trad('Cet album est introuvable : il a peut-être été supprimé.') : trad('Ce film est introuvable : il a peut-être été supprimé.'));
  return x;
};

/** Le livre dont un film est tiré, s'il est dans ses livres : { id, titre, auteur, type } ou null. */
function livrePour(db, adapteDe) {
  if (!adapteDe || !adapteDe.titre) return null;
  const nom = T.norm(String(adapteDe.auteur || '').split(/\s+/).pop());
  const candidats = db.prepare('SELECT l.id, l.titre, a.nom AS auteur, l.type FROM livres l JOIN auteurs a ON a.id = l.auteur_id').all()
    .filter(l => T.memeTitre(l.titre, adapteDe.titre) && (!nom || ` ${T.norm(l.auteur)} `.includes(` ${nom} `)));
  const l = candidats.find(x => x.type !== 'envie') || candidats[0];
  return l ? { id: l.id, titre: l.titre, auteur: l.auteur, type: l.type } : null;
}

// Les durées d'Internet sur ses morceaux à elle : par le titre ; et dans l'ordre, s'il y en a autant
function dureesSur(siens, internet) {
  const parTitre = new Map();
  for (const m of internet) if (m.duree && !parTitre.has(T.sansArticle(m.titre))) parTitre.set(T.sansArticle(m.titre), m.duree);
  const memeNombre = siens.length === internet.length;
  return siens.map((m, i) => ({
    titre: m.titre,
    duree: m.duree ?? parTitre.get(T.sansArticle(m.titre)) ?? (memeNombre && internet[i].duree ? internet[i].duree : null),
  }));
}

function creerMediaInternet(db, transport, refaire = images.refaireSimple) {
  let recherche = null;    // { sorte, id, candidats }
  let proposition = null;  // { sorte, id, infos, resume, morceaux, image, imageSource }

  async function enInternet(faire) {
    try {
      return await faire();
    } catch (e) {
      if (e instanceof ErreurInternet) throw new ErreurSaisie(e.raison === 'hors-ligne' ? trad('Pas de réponse d\'Internet. Vérifiez qu\'Internet marche, puis réessayez. Tout le reste du logiciel marche.') : e.message);
      throw e;
    }
  }
  // Une image d'Internet : vérifiée et refaite ; rien (null) si elle ne va pas, sans bloquer le reste
  async function imageDe(url) {
    try {
      const o = url ? await transport.obtenirImage(url) : null;
      return o ? images.preparer(o, refaire) : null;
    } catch {
      return null;
    }
  }

  /** 1. Les films ou les albums trouvés. */
  async function chercher(sorte, id) {
    verifierInternet(db, transport);
    const x = lireMedia(db, sorte, id);
    return enInternet(async () => {
      let candidats;
      if (sorte === 'film') {
        const titres = [x.titre, x.titreOriginal].filter((t, i, tous) => t && tous.findIndex(u => T.norm(u) === T.norm(t)) === i);
        candidats = M.lireCandidatsFilms(await transport.obtenirJson(M.adresseRechercheFilms(titres)), x);
      } else {
        if (!x.titre) throw new ErreurSaisie(trad('Cet album n\'a pas de titre : ajoutez-le d\'abord (« Modifier cet album »), pour le chercher sur Internet.'));
        candidats = M.lireCandidatsAlbums(await transport.obtenirJson(M.adresseRechercheAlbum(x.artiste, x.titre)), x);
      }
      // « Sûrement le vôtre » : un seul, le premier (Le Parrain de 1972 et sa version restaurée, un album et ses « demos »)
      const premier = candidats.findIndex(c => c.probable);
      candidats = candidats.map((c, i) => ({ ...c, probable: i === premier }));
      recherche = { sorte, id: x.id, candidats };
      proposition = null;
      return {
        sorte, id: x.id, source: sorte === 'film' ? 'Wikidata' : 'MusicBrainz',
        candidats: candidats.map((c, i) => (sorte === 'film'
          ? { i, titre: c.titre, autreTitre: c.titreAnglais, annee: c.annee, qui: c.realisateurs.slice(0, 3).join(', '), probable: !!c.probable }
          : { i, titre: c.titre, qui: c.artiste, annee: c.annee, sorte: c.sorte, probable: !!c.probable })),
      };
    });
  }

  /** 2. Ce qui sera ajouté, pour celui qu'elle a choisi (son numéro dans la liste). */
  async function proposer(sorte, id, index) {
    verifierInternet(db, transport);
    const x = lireMedia(db, sorte, id);
    if (!recherche || recherche.sorte !== sorte || recherche.id !== x.id) throw new ErreurSaisie(trad('La recherche est périmée : cherchez de nouveau.'));
    const c = recherche.candidats[Number(index)];
    if (!c) throw new ErreurSaisie(trad('Il n\'est plus dans la liste.'));
    const le = dateDuJour();
    return enInternet(async () => {
      const elements = [];
      let p;
      if (sorte === 'film') {
        const d = M.lireDetailsFilm(await transport.obtenirJson(M.adresseDetailsFilm(c.wikidata))) || { genres: [], scenaristes: [], compositeurs: [], recompenses: [] };
        const aDejaUnResume = !!String(x.resume || '').trim();
        let resume = null;
        if (!aDejaUnResume && d.articleFr) {
          try { resume = M.lireResumeFilm(await transport.obtenirJson(M.adresseResumeFilm(d.articleFr))); } catch { resume = null; }
        }
        let image = null;
        if (d.articleEn) {
          let url = null;
          try { url = M.lireAffiche(await transport.obtenirJson(M.adresseAffiche(d.articleEn))); } catch { url = null; }
          image = await imageDe(url);
        }
        const infos = {
          duree: d.duree, genres: d.genres.join(', '), scenaristes: d.scenaristes.join(', '), compositeurs: d.compositeurs.join(', '),
          recompenses: JSON.stringify(d.recompenses), adapte_de: d.adapteDe ? JSON.stringify(d.adapteDe) : '', wikidata: c.wikidata,
          infos_source: trad('Wikidata, consulté le {date}', { date: dateFr(le) }),
        };
        const lignes = [
          d.duree && [trad('Durée'), minutes(d.duree)], d.genres.length && [trad('Genre'), d.genres.join(', ')],
          d.scenaristes.length && [trad('Scénario'), d.scenaristes.join(', ')], d.compositeurs.length && [trad('Musique'), d.compositeurs.join(', ')],
          d.recompenses.length && [trad('Récompenses'), d.recompenses.join(' · ')],
          d.adapteDe && [trad('Adapté de'), d.adapteDe.auteur ? trad('« {titre} », de {auteur}', { titre: d.adapteDe.titre, auteur: d.adapteDe.auteur })
            : trad('« {titre} »', { titre: d.adapteDe.titre })],
        ].filter(Boolean);
        if (lignes.length) elements.push({ cle: 'infos', titre: trad('Les infos du film'), lignes, source: trad('Wikidata, consulté le {date}', { date: dateFr(le) }) });
        const resumeValeurs = resume ? {
          resume: resume.texte,
          // (sans l'adresse en clair : trop longue, elle faisait déborder la page)
          resume_source: resume.raccourci
            ? trad('Wikipédia, « {titre} » (extrait), licence CC BY-SA, consulté le {date}', { titre: resume.titre, date: dateFr(le) })
            : trad('Wikipédia, « {titre} », licence CC BY-SA, consulté le {date}', { titre: resume.titre, date: dateFr(le) }),
        } : null;
        if (resumeValeurs) elements.push({ cle: 'resume', titre: trad('Le résumé'), texte: resume.texte, source: resumeValeurs.resume_source });
        const imageSource = image ? trad('Wikipédia en anglais, « {article} », consultée le {date}', { article: d.articleEn, date: dateFr(le) }) : '';
        if (image) elements.push({ cle: 'image', titre: trad('L\'affiche'), url: images.pourEcran(image), source: imageSource, remplace: !!x.aImage });
        p = { sorte, id: x.id, infos: lignes.length ? infos : null, resume: resumeValeurs, image, imageSource, aDejaUnResume };
      } else {
        const e = M.lireEdition(await transport.obtenirJson(M.adresseEditions(c.mbid)), x);
        const image = await imageDe(M.adresseJaquette(c.mbid));
        const internetMorceaux = e ? e.morceaux : [];
        const infos = { annee: c.annee, sorte: c.sorte || '', label: e ? e.label : '', musicbrainz: c.mbid, infos_source: trad('MusicBrainz, consulté le {date}', { date: dateFr(le) }) };
        const lignes = [c.annee && [trad('1re sortie'), String(c.annee)], c.sorte && [trad('Sorte'), c.sorte], infos.label && [trad('Maison de disques'), infos.label]].filter(Boolean);
        if (lignes.length) elements.push({ cle: 'infos', titre: trad('Les infos de l\'album'), lignes, source: trad('MusicBrainz, consulté le {date}', { date: dateFr(le) }) });
        // Ses morceaux : leur durée ; ou ceux d'Internet, si elle n'en a noté aucun
        let morceaux = null;
        if (internetMorceaux.length) {
          if (!x.morceaux.length) {
            morceaux = internetMorceaux;
            elements.push({ cle: 'morceaux', titre: trad('Les morceaux ({n}), avec leur durée', { n: internetMorceaux.length }), liste: internetMorceaux.map(m => `${m.titre}${m.duree ? ` (${duree(m.duree)})` : ''}`) });
          } else {
            morceaux = dureesSur(x.morceaux, internetMorceaux);
            const trouvees = morceaux.filter((m, i) => m.duree != null && x.morceaux[i].duree == null).length;
            if (trouvees) elements.push({ cle: 'morceaux', titre: trad('La durée de vos morceaux ({n} sur {total})', { n: trouvees, total: x.morceaux.length }), liste: morceaux.map(m => `${m.titre}${m.duree ? ` (${duree(m.duree)})` : ''}`), vosMorceaux: true });
            else morceaux = null;
          }
        }
        const imageSource = image ? trad('Cover Art Archive (MusicBrainz), consultée le {date}', { date: dateFr(le) }) : '';
        if (image) elements.push({ cle: 'image', titre: trad('La jaquette'), url: images.pourEcran(image), source: imageSource, remplace: !!x.aImage });
        p = { sorte, id: x.id, infos: lignes.length ? infos : null, morceaux, image, imageSource };
      }
      proposition = p;
      return { sorte, id: x.id, titre: c.titre, elements, aDejaUnResume: !!p.aDejaUnResume, le };
    });
  }

  /** 3. Garder ce qu'elle a laissé coché : { infos, resume, morceaux, image } (vrai ou faux). */
  function garder(sorte, id, choix) {
    const x = lireMedia(db, sorte, id);
    const p = proposition;
    if (!p || p.sorte !== sorte || p.id !== x.id) throw new ErreurSaisie(trad('Rien à garder : cherchez de nouveau.'));
    const c = choix && typeof choix === 'object' ? choix : {};
    const t = sorte === 'film' ? 'films' : 'albums';
    const r = media.changer(db, sorte, x.id, 'internet', avant => {
      const cols = {};
      if (c.infos && p.infos) Object.assign(cols, p.infos);
      // Son résumé n'est jamais remplacé : seulement s'il est vide
      if (c.resume && p.resume && !String(avant.resume || '').trim()) Object.assign(cols, p.resume);
      if (c.morceaux && p.morceaux) {
        // Ses morceaux ont pu changer entre-temps : on ne pose que les durées sur les siens, sauf s'ils sont toujours vides
        const siens = JSON.parse(avant.morceaux || '[]');
        cols.morceaux = JSON.stringify(siens.length ? dureesSur(siens, p.morceaux) : p.morceaux);
      }
      if (c.image && p.image) { cols.image = p.image; cols.image_source = p.imageSource; }
      if (!Object.keys(cols).length) return;
      cols.modifie_le = new Date().toISOString();
      db.prepare(`UPDATE ${t} SET ${Object.keys(cols).map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(cols), x.id);
    });
    proposition = null;
    return r;
  }

  return { chercher, proposer, garder };
}

/** 4. « Effacer les infos d'Internet » : ce qu'Internet a ajouté (pas ses images ni ses morceaux ; leur durée, si). */
function effacer(db, sorte, id) {
  const x = lireMedia(db, sorte, id);
  return media.changer(db, sorte, x.id, 'internet-efface', avant => {
    const maintenant = new Date().toISOString();
    if (sorte === 'film') {
      const resume = avant.resume_source ? ", resume = '', resume_source = ''" : '';
      db.prepare(`UPDATE films SET duree = NULL, genres = '', scenaristes = '', compositeurs = '', recompenses = '[]', adapte_de = '',
        wikidata = '', infos_source = ''${resume}, modifie_le = ? WHERE id = ?`).run(maintenant, x.id);
    } else {
      const morceaux = JSON.parse(avant.morceaux || '[]').map(m => ({ titre: m.titre, duree: null }));
      db.prepare(`UPDATE albums SET annee = NULL, sorte = '', label = '', musicbrainz = '', infos_source = '', morceaux = ?, modifie_le = ?
        WHERE id = ?`).run(JSON.stringify(morceaux), maintenant, x.id);
    }
  });
}

// ---------------------------------------------------------------- ses images
const TABLE = sorte => (sorte === 'film' ? 'films' : 'albums');

/** L'image d'un album ou d'un film, pour l'écran : { url, source } ou null. */
function image(db, sorte, id) {
  lireMedia(db, sorte, id);
  const r = db.prepare(`SELECT image, image_source AS source FROM ${TABLE(sorte)} WHERE id = ?`).get(Number(id));
  return r && r.image ? { url: images.pourEcran(r.image), source: r.source || '' } : null;
}

/** Garder une image déjà vérifiée et refaite (images.preparer), avec sa source. */
function mettreImage(db, sorte, id, jpeg, source) {
  const x = lireMedia(db, sorte, id);
  return media.changer(db, sorte, x.id, 'image', () => {
    db.prepare(`UPDATE ${TABLE(sorte)} SET image = ?, image_source = ?, modifie_le = ? WHERE id = ?`).run(jpeg, source, new Date().toISOString(), x.id);
  });
}

function effacerImage(db, sorte, id) {
  const x = lireMedia(db, sorte, id);
  return media.changer(db, sorte, x.id, 'image-effacee', () => {
    db.prepare(`UPDATE ${TABLE(sorte)} SET image = NULL, image_source = '', modifie_le = ? WHERE id = ?`).run(new Date().toISOString(), x.id);
  });
}

/** Une image choisie sur l'ordinateur : lue (au plus 20 Mo), vérifiée, refaite, gardée. */
function imageDuFichier(db, sorte, id, chemin, refaire) {
  let taille;
  try {
    taille = fs.statSync(chemin).size;
  } catch {
    throw new ErreurSaisie(trad('Ce fichier est introuvable.'));
  }
  if (taille > images.MAX_OCTETS) throw new ErreurSaisie(trad('Cette image est trop lourde (plus de 20 Mo) : choisissez-en une plus petite.'));
  const jpeg = images.preparer(fs.readFileSync(chemin), refaire);
  return mettreImage(db, sorte, id, jpeg, trad('Votre image (« {fichier} »), ajoutée le {date}', { fichier: T.nettoyer(path.basename(chemin), 120), date: dateFr(dateDuJour()) }));
}

/** Une image collée : ce que le presse-papiers contient ({ octets } ou { texte }). */
function imageCollee(db, sorte, id, contenu, refaire) {
  if (!contenu || !contenu.octets) {
    throw new ErreurSaisie(contenu && contenu.texte
      ? trad('Ce n\'est pas une image : faites un clic droit sur l\'image, puis « Copier l\'image », et revenez ici.')
      : trad('Il n\'y a pas d\'image à coller : faites d\'abord un clic droit sur une image, puis « Copier l\'image ».'));
  }
  const jpeg = images.preparer(contenu.octets, refaire);
  return mettreImage(db, sorte, id, jpeg, trad('Votre image, collée le {date}', { date: dateFr(dateDuJour()) }));
}

module.exports = { creerMediaInternet, effacer, image, mettreImage, effacerImage, imageDuFichier, imageCollee, livrePour, dureesSur };
