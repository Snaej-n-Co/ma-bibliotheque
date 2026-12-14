'use strict';
// Ce que l'écran peut demander. La même liste sert à la fenêtre Electron (par le « pont » sécurisé)
// et à l'aperçu dans le navigateur (npm run apercu). Rien d'autre n'est accessible à l'écran.
//
// env (fourni par la fenêtre Electron ou par l'aperçu) :
//   chemin          : le fichier de la base (les sauvegardes vont à côté, dans « Sauvegardes ») ;
//   choisirDossier  : ouvre la fenêtre de Windows « Choisir un dossier » ; renvoie le dossier, ou null ;
//   documents       : le dossier « Documents » (où vont les exports vers un tableur) ;
//   montrerFichier  : montre un fichier dans l'Explorateur de Windows ;
//   fichierDepart   : son tableur de départ, livré avec le logiciel : { fichier, nom, date } (ou null) ;
//   choisirFichier  : ouvre la fenêtre de Windows « Ouvrir » pour choisir son tableur ; renvoie le fichier, ou null ;
//   lancerImport    : async (fichier, travail) → résumé : importe un tableur dans une base de travail, sans figer
//                     la fenêtre (par défaut : ici même) ;
//   version         : la version du logiciel (pour le rapport de dépannage) ;
//   bureau          : le dossier du bureau de Windows (où vont ses sauvegardes au premier lancement, par défaut) ;
//   imprimer        : async ({ papier: 'A4'|'A3', paysage }) → la fenêtre d'impression de Windows, pour les pages préparées ;
//   ouvrirFichier   : async (chemin) → '' si le fichier s'est ouvert avec son logiciel (le .odg : LibreOffice Draw) ;
//   transport       : le passage vers Internet (src/internet/transport.js) : le vrai, ou des réponses enregistrées.

const fs = require('node:fs');
const path = require('node:path');
const { lireCatalogue, compterParType } = require('./catalogue');
const livres = require('./livres');
const sauvegardes = require('./sauvegardes');
const { exporter } = require('./export');
const auteurs = require('./auteurs');
const monClassement = require('./mon-classement');
const reprise = require('./reprise');
const depannage = require('./depannage');
const protege = require('./protege');
const odg = require('./odg');
const internet = require('./internet');
const auteursInternet = require('./auteurs-internet');
const statistiques = require('./statistiques');
const betises = require('./betises');
const musique = require('./musique');
const films = require('./films');
const personnes = require('./personnes');
const media = require('./media');
const mediaInternet = require('./media-internet');
const langue = require('../interface/langue');
const { t } = langue;
const langues = require('./langues');
const zones = require('./zones');
const fiches4e = require('./fiches-4e');

// Les couleurs de l'écran (refonte du 10/12/2026) : une palette, ou ses 3 couleurs (#RRVVBB)
const COULEUR = v => /^#[0-9A-Fa-f]{6}$/.test(v);
const REGLAGES = {
  taille: ['1', '2', '3'],
  filtre: ['papier', 'papiernum', 'tout', 'envie'],
  vue: ['classement', 'auteurs'],
  palette: ['verte', 'bordeaux', 'prusse', 'ardoise', 'contraste', 'perso'],
  'couleur-menu': COULEUR,
  'couleur-action': COULEUR,
  'couleur-etiquette': COULEUR,
  monnaie: v => /^[A-Z]{3}$/.test(v),
  'vu-nouveau-4e': ['oui'], // le message « Nouveau : vos 4e de couverture… » a été montré
};
const reglageValide = (cle, valeur) => {
  const r = Object.hasOwn(REGLAGES, cle) ? REGLAGES[cle] : null;
  return typeof r === 'function' ? r(String(valeur)) : !!r && r.includes(String(valeur));
};
const REGLAGES_PAR_DEFAUT = { taille: '1', filtre: 'tout', vue: 'classement', palette: 'verte' };
const BROUILLONS = ['ajout', 'pile', 'media'];
const TAILLE_MAX_BROUILLON = 200000;

// Une erreur de saisie (« Il manque le titre ») revient à l'écran comme { erreur: "…" } :
// l'écran l'affiche telle quelle. Toute autre erreur est un vrai problème : elle est lancée.
const enMessage = e => {
  if (e instanceof livres.ErreurSaisie) return e.champ ? { erreur: e.message, champ: e.champ } : { erreur: e.message };
  throw e;
};
const avecErreurs = fn => (...args) => {
  try {
    const r = fn(...args);
    return r instanceof Promise ? r.catch(enMessage) : r;
  } catch (e) {
    return enMessage(e);
  }
};

function creerApi(db, env = {}) {
  let dernierExport = null;
  let dernierRapport = null;
  let dernierOdg = null;
  // Une page à imprimer : A4 ou A3, couchée ou debout (rien d'autre ne vient de l'écran)
  const page = o => {
    if (!o || !['A4', 'A3'].includes(o.papier)) throw new livres.ErreurSaisie(t("Ce papier n'est pas possible."));
    return { papier: o.papier, paysage: !!o.paysage };
  };
  const avecDefaire = r => ({ ...r, defaire: livres.etatDefaire(db) });
  const recherches = internet.creerInternet(db, env.transport || null);
  // Étape 17 : les infos d'un film ou d'un album sur Internet ; refaireImage : le cœur d'Electron refait les images
  const rechMedias = mediaInternet.creerMediaInternet(db, env.transport || null, env.refaireImage || undefined);
  const rechAuteurs = auteursInternet.creerAuteursInternet(db, env.transport || null);
  let tableurChoisi = null; // le fichier choisi dans la fenêtre de Windows : il ne vient jamais de l'écran

  // La langue : choisie dans « Réglages », sinon celle de Windows (voir langues.langueActive). Le cœur du logiciel
  // l'utilise aussi (les messages, l'export, l'historique) ; l'écran reçoit ses textes une fois, au lancement.
  const cheminLangues = env.chemin && env.chemin !== ':memory:' ? env.chemin : null;
  let textesLangue = null;
  let modeleLu = null;
  // Les 3 formats de départ (créés en français par la migration n° 3) : dans la langue choisie, pour une bibliothèque
  // neuve, puis à chaque changement de langue, tant qu'ils portent encore leur nom de départ (s'il a été changé, il reste)
  const FORMATS_DEPART = ['Poche', 'Grand format', 'Bande dessinée'];
  const nomsFormats = () => [t('Poche'), t('Grand format'), t('Bande dessinée')]; // dans la langue choisie
  const renommerFormats = avant => nomsFormats().forEach((nom, i) => {
    if (nom !== avant[i] && !db.prepare('SELECT 1 FROM formats WHERE nom = ?').get(nom)) db.prepare('UPDATE formats SET nom = ? WHERE nom = ?').run(nom, avant[i]);
  });
  const traduireFormats = () => renommerFormats(FORMATS_DEPART);
  let miseAJour = { trouvee: null, avancement: null, enCours: false }; // la mise à jour trouvée : elle ne vient jamais de l'écran // le modèle de tableur lu, en attente de « Ranger » : il ne vient jamais de l'écran
  const appliquerLangue = () => {
    textesLangue = langues.charger(langues.langueActive(db, cheminLangues, env.preferencesLangue || []), cheminLangues);
    langue.definir(textesLangue.code, textesLangue.dico, textesLangue.secours);
    langue.definirMonnaie(db.prepare("SELECT valeur FROM reglages WHERE cle = 'monnaie'").get()?.valeur || env.monnaieParDefaut || 'EUR');
  };
  appliquerLangue();
  let importEnCours = false;
  const fichierDepart = () => (env.fichierDepart ? env.fichierDepart() : null);
  // Un import à la fois ; la fenêtre reste utilisable pendant qu'il se fait
  const reprendre = async fichier => {
    if (importEnCours) throw new livres.ErreurSaisie(t("Un tableur est déjà en train d'être lu : patientez un instant."));
    importEnCours = true;
    try {
      return await reprise.remplacerParTableur(db, chemin(), fichier, env.lancerImport);
    } finally {
      importEnCours = false;
    }
  };
  const lireReglages = () => {
    const r = { ...REGLAGES_PAR_DEFAUT };
    for (const { cle, valeur } of db.prepare('SELECT cle, valeur FROM reglages').all()) {
      if (reglageValide(cle, valeur)) r[cle] = valeur;
    }
    return r;
  };
  const lireBrouillon = cle => {
    try {
      const v = db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(`brouillon-${cle}`)?.valeur;
      const o = v ? JSON.parse(v) : null;
      return o && typeof o === 'object' ? o : null;
    } catch {
      return null; // un brouillon abîmé est oublié
    }
  };
  const avecFichier = () => !!env.chemin && env.chemin !== ':memory:';
  const chemin = () => {
    if (!avecFichier()) throw new livres.ErreurSaisie(t('Les sauvegardes ne sont pas disponibles ici.'));
    return env.chemin;
  };

  // « Nouveau : vos 4e de couverture… » (version 1.2) : seulement après une mise à jour depuis une version d'avant la 1.2,
  // pas pour quelqu'un qui vient d'installer le logiciel. La dernière version ouverte est notée (« version-vue ») ; une
  // bibliothèque qui a des livres sans cette note vient d'une version d'avant (la note n'existait pas).
  const nouveaute4e = () => {
    const reglage = cle => db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(cle)?.valeur ?? null;
    const noter = v => db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('version-vue', ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur").run(v);
    const vue = reglage('version-vue');
    const vide = reprise.estVide(db);
    const avant12 = !vide && (!vue || require('./mise-a-jour').comparerVersions(vue, '1.2.0') < 0);
    if (env.version && !vide && vue !== env.version) noter(env.version);
    else if (env.version && vide && !vue) noter(env.version); // une installation neuve : pas de « Nouveau »
    return env.nouveautes !== false && avant12 && !reglage('vu-nouveau-4e') && !reglage('fiches-4e');
  };

  return {
    // Tout ce qu'il faut pour afficher la liste (au lancement, et après chaque action).
    demarrage() {
      const { genres, zones, pays, livres: tries } = lireCatalogue(db);
      const nouveau4e = nouveaute4e();
      return {
        genres, zones, pays,
        livres: tries.map(l => ({
          id: l.id, auteur: l.auteur, auteurId: l.auteurId, sexe: l.sexe, titre: l.titre, edition: l.edition, type: l.type, dateAchat: l.dateAchat,
          genreId: l.genreId, paysId: l.paysId, n: l.n, rangAuteur: l.rangAuteur,
        })),
        // Les auteurs qui ont au moins un livre : pour remplir leur pays (et leur genre le plus fréquent)
        // tout seuls, et proposer « Vouliez-vous dire ».
        auteurs: db.prepare(`SELECT a.nom, a.pays_id AS paysId, a.sexe, COUNT(l.id) AS nb,
                               (SELECT l2.genre_id FROM livres l2 WHERE l2.auteur_id = a.id
                                GROUP BY l2.genre_id ORDER BY COUNT(*) DESC, MIN(l2.id) LIMIT 1) AS genreId
                             FROM auteurs a JOIN livres l ON l.auteur_id = a.id GROUP BY a.id`).all().map(a => ({ ...a })),
        compteurs: compterParType(db),
        reglages: lireReglages(),
        defaire: livres.etatDefaire(db),
        sauvegarde: avecFichier() ? sauvegardes.etat(db, env.chemin) : null,
        // Ce qu'elle avait commencé (un ajout, une pile) : repris même après une coupure
        brouillons: { ajout: lireBrouillon('ajout'), pile: lireBrouillon('pile'), media: lireBrouillon('media') },
        // Le premier lancement chez elle : la bibliothèque est vide, son tableur de départ attend d'être lu
        premierLancement: reprise.estVide(db),
        depart: (({ nom, date } = {}) => (nom ? { nom, date } : null))(fichierDepart() || undefined),
        // Ses 4e de couverture (étape 18) : « Nouveau » une seule fois, après la mise à jour (pas si elle les a déjà reprises)
        nouveau4e,
      };
    },

    // ---------------------------------------------------------------- les langues (étape P3 de la version publique)
    // Les textes de la langue, pour l'écran (une fois, au lancement) : { code, nom, dico, secours, monnaie }
    textesLangue: () => ({ ...textesLangue, monnaie: langue.monnaie() }),
    langues: () => ({ active: textesLangue.code, liste: langues.langues(cheminLangues) }),
    langueChoisir: avecErreurs(code => {
      const avant = nomsFormats();
      try { langues.choisir(db, cheminLangues, String(code)); } catch (e) { throw new livres.ErreurSaisie(e.message); }
      appliquerLangue();
      renommerFormats(avant);
      return { code: textesLangue.code };
    }),
    async langueAjouter() {
      if (!cheminLangues) return { erreur: t('Ajouter une langue n\'est pas possible ici.') };
      if (!env.choisirFichierLangue) return { erreur: t('Choisir un fichier n\'est pas possible ici.') };
      const fichier = await env.choisirFichierLangue();
      if (!fichier) return { annule: true };
      try { return langues.ajouter(cheminLangues, fichier); } catch (e) {
        if (e instanceof langues.ErreurLangue) return { erreur: e.message };
        throw e;
      }
    },
    langueRetirer: avecErreurs(code => {
      try { langues.retirer(cheminLangues, String(code)); } catch (e) { throw new livres.ErreurSaisie(e.message); }
      if (textesLangue.code === code) { db.prepare("DELETE FROM reglages WHERE cle = 'langue'").run(); appliquerLangue(); }
      return { code: textesLangue.code };
    }),
    langueManquants: avecErreurs(code => langues.textesManquants(String(code), cheminLangues)),
    monnaieChoisir: avecErreurs(code => {
      const c = String(code || '').toUpperCase().trim();
      if (!REGLAGES.monnaie(c)) throw new livres.ErreurSaisie(t('Écrivez le code de la monnaie en 3 lettres, par exemple EUR, USD ou CHF.'));
      db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('monnaie', ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur").run(c);
      langue.definirMonnaie(c);
      return { monnaie: c };
    }),

    // ---------------------------------------------------------------- une bibliothèque neuve (étape P4 de la version publique)
    // Commencer vide, avec un classement d'exemple dans la langue choisie (le pays de la personne en premier)
    commencerVide: avecErreurs(() => {
      if (!reprise.estVide(db)) throw new livres.ErreurSaisie(t('Votre bibliothèque n\'est pas vide.'));
      const c = zones.classementExemple(langue.locale(), env.region || null);
      require('../import/remplir').remplirBase(db, { genres: c.genres, zones: c.zones },
        { nomFichier: '', resume: t('Une bibliothèque neuve, avec un classement d\'exemple.') });
      traduireFormats();
      return { genres: c.genres.length, pays: c.zones.reduce((n, z) => n + z.pays.length, 0) };
    }),
    // Le modèle de tableur vide, enregistré dans les Documents (puis montré dans l'Explorateur)
    modeleEnregistrer: avecErreurs(() => {
      if (!env.documents) throw new livres.ErreurSaisie(t("L'enregistrement n'est pas possible ici."));
      const XLSX = require('xlsx');
      const dossier = env.documents();
      const base = t('Ma bibliothèque - modèle de tableur');
      let nom = `${base}.xlsx`;
      for (let i = 2; fs.existsSync(path.join(dossier, nom)); i++) nom = `${base} (${i}).xlsx`;
      const fichier = path.join(dossier, nom);
      XLSX.writeFile(require('../import/modele').fabriquer(), fichier);
      if (env.montrerFichier) env.montrerFichier(fichier);
      return { nom, dossier };
    }),
    texteIA: () => ({ texte: require('../import/modele').texteIA() }),
    // Choisir un tableur rempli : le modèle (lu, rien n'est écrit), ou le tableur d'origine (son format à elle)
    async modeleChoisir() {
      const choisir = env.choisirFichierModele || env.choisirFichier;
      if (!choisir) return { erreur: t("Choisir un fichier n'est pas possible ici.") };
      const fichier = await choisir();
      if (!fichier) return { annule: true };
      const nom = path.basename(fichier);
      try {
        const XLSX = require('xlsx');
        const { FEUILLES } = require('../import/feuilles');
        const { cle } = require('./texte');
        const feuilles = XLSX.readFile(fichier, { bookSheets: true }).SheetNames.map(cle);
        if (feuilles.includes(cle(FEUILLES.livres))) { tableurChoisi = fichier; return { nom, sonFormat: true }; }
        const { dictionnaires, locales } = langues.tousLesDictionnaires(cheminLangues);
        const { donnees, rapport } = require('../import/modele').lire(fichier, { dictionnaires, locales });
        modeleLu = { fichier, nom, donnees };
        return { nom, rapport, vide: reprise.estVide(db) };
      } catch (e) {
        return { erreur: t('Ce fichier n\'a pas pu être lu ({raison}). Rien n\'a changé.', { raison: String(e.message || e).slice(0, 160) }) };
      }
    },
    // Ranger ce qui a été lu : dans une bibliothèque vide, directement ; sinon, tout est remplacé après une sauvegarde
    async modeleRanger() {
      if (!modeleLu) return { erreur: t('Choisissez d\'abord votre tableur.') };
      const { donnees, nom } = modeleLu;
      if (!donnees.livres.length && !donnees.albums.length && !donnees.films.length) return { erreur: t('Ce tableur ne contient aucune ligne à ranger : rien n\'a changé.') };
      const { remplirBase } = require('../import/remplir');
      let r;
      if (reprise.estVide(db)) {
        r = remplirBase(db, donnees, { nomFichier: nom });
      } else {
        const travail = path.join(path.dirname(chemin()), `tableur-en-cours-${Date.now()}.sqlite`);
        try {
          const dbT = require('./base').ouvrirBase(travail);
          try { r = remplirBase(dbT, donnees, { nomFichier: nom }); } finally { dbT.close(); }
          await sauvegardes.remplacerPar(db, chemin(), travail, { raison: 'avant-import', garder: ['formats'] });
        } finally {
          for (const x of [travail, `${travail}-wal`, `${travail}-shm`, `${travail}-journal`]) fs.rmSync(x, { force: true });
        }
      }
      modeleLu = null;
      traduireFormats();
      return { ...r, apres: db.prepare('SELECT COUNT(*) AS n FROM livres').get().n, defaire: livres.etatDefaire(db) };
    },

    // ---------------------------------------------------------------- les mises à jour (étape P5 de la version publique)
    miseAJourEtat: () => ({ version: env.version || '?', avancement: miseAJour.avancement, enCours: miseAJour.enCours }),
    async miseAJourChercher() {
      if (!env.transport) return { erreur: t('Internet n\'est pas disponible ici.') };
      if (protege.lireReglages(db).internet === 'non') return { erreur: t('Internet est coupé dans les Réglages (« Internet : jamais »).') };
      try {
        const r = await require('./mise-a-jour').chercher({ transport: env.transport, versionActuelle: env.version || '0.0.0', langue: langue.langue() });
        miseAJour.trouvee = r.etat === 'disponible' ? r.secret : null;
        const { secret, ...pourLEcran } = r;
        return pourLEcran;
      } catch (e) {
        if (e && e.raison) return { erreur: e.message };
        throw e;
      }
    },
    // Installer : une sauvegarde, le téléchargement, l'empreinte ; puis main.js lance l'installateur et ferme le logiciel
    async miseAJourInstaller() {
      if (!miseAJour.trouvee) return { erreur: t('Cherchez d\'abord une mise à jour.') };
      if (!env.lancerInstallateur || !env.dossierMiseAJour) return { erreur: t('L\'installation n\'est pas possible ici.') };
      if (miseAJour.enCours) return { erreur: t('Une mise à jour est déjà en cours.') };
      miseAJour.enCours = true;
      try {
        if (avecFichier()) await sauvegardes.sauvegarderPartout(db, 'avant-mise-a-jour', env.chemin);
        const r = await require('./mise-a-jour').preparer(miseAJour.trouvee, env.dossierMiseAJour(), {
          avancement: a => { miseAJour.avancement = a; },
        });
        if (r.etat !== 'pret') return r;
        env.lancerInstallateur(r.fichier);
        return { etat: 'lance' };
      } catch (e) {
        if (e && e.raison) return { erreur: e.message };
        throw e;
      } finally {
        miseAJour.enCours = false;
        miseAJour.avancement = null;
      }
    },

    // Ses 4e de couverture (étape 18) : lire ses fichiers, dire ce qui va se passer, écrire les résumés
    ...fiches4e.creerFiches4e(db, env, { chemin, avecFichier, sauvegarder: raison => sauvegardes.sauvegarderPartout(db, raison, chemin()) }),

    changerReglage(cle, valeur) {
      if (!reglageValide(cle, valeur)) throw new Error(`Réglage refusé : ${cle}`);
      db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur')
        .run(cle, String(valeur));
      return lireReglages();
    },

    // resume4e : son résumé vient de ses fichiers de 4e de couverture (fiches-4e.js), sans retouche depuis
    // « Chercher » trouve aussi un mot dans les résumés (étape 18 ter)
    chercherResumes: avecErreurs(q => require('./recherche-resumes').chercher(db, String(q ?? '').slice(0, 100))),
    lireLivre: avecErreurs(id => {
      const l = livres.lireLivre(db, id);
      if (l && typeof l === 'object') l.resume4e = fiches4e.estDuFichier(db, livres.ligne(db, l.id));
      return l;
    }),
    apercuPlace: avecErreurs((donnees, idExclu) => livres.apercuPlace(db, donnees, idExclu)),
    ajouterLivre: avecErreurs((donnees, options) => livres.ajouter(db, donnees, options)),
    modifierLivre: avecErreurs((id, donnees) => livres.modifier(db, id, donnees)),
    supprimerLivre: avecErreurs(id => livres.supprimer(db, id)),
    marquerAchete: avecErreurs((id, details, groupe) => livres.marquerAchete(db, id, details, groupe)),
    // La fiche du livre : son résumé (sa 4e de couverture) et ses notes, gardés tout de suite
    changerFiche: avecErreurs((id, champs, options) => ({ ...livres.changerFiche(db, id, champs, options), defaire: livres.etatDefaire(db) })),
    defaire: avecErreurs(options => livres.defaire(db, options)),
    historique: avecErreurs(() => livres.historique(db)),

    // La fiche d'un auteur
    chercherAuteurs: avecErreurs(q => auteurs.chercher(db, q)),
    lireAuteur: avecErreurs(id => auteurs.lire(db, id)),
    modifierAuteur: avecErreurs((id, d, options) => auteurs.modifier(db, id, d, { deplacerLivres: !!(options && options.deplacerLivres) })),

    // « Mon classement » (sorte : genre, zone ou pays)
    classementRenommer: avecErreurs((sorte, id, nom) => monClassement.renommer(db, sorte, id, nom)),
    classementDeplacer: avecErreurs((sorte, id, sens) => monClassement.deplacer(db, sorte, id, sens)),
    classementAjouter: avecErreurs((sorte, d) => monClassement.ajouter(db, sorte, d)),
    classementSupprimer: avecErreurs((sorte, id) => monClassement.supprimer(db, sorte, id)),
    classementChangerZone: avecErreurs((paysId, zoneId) => monClassement.changerZone(db, paysId, zoneId)),

    // Garder ce qu'elle a commencé (cle : « ajout » ou « pile » ; contenu null pour l'oublier)
    garderBrouillon: avecErreurs((cle, contenu) => {
      if (!BROUILLONS.includes(cle)) throw new livres.ErreurSaisie(t('Brouillon inconnu.'));
      const texte = contenu == null ? null : JSON.stringify(contenu);
      if (texte != null && (typeof contenu !== 'object' || texte.length > TAILLE_MAX_BROUILLON)) {
        throw new livres.ErreurSaisie(t('Ce brouillon est trop long.'));
      }
      if (texte == null) db.prepare('DELETE FROM reglages WHERE cle = ?').run(`brouillon-${cle}`);
      else db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur')
        .run(`brouillon-${cle}`, texte);
      return { ok: true };
    }),

    // Les sauvegardes
    etatSauvegardes: avecErreurs(() => sauvegardes.etat(db, chemin())),
    listeSauvegardes: avecErreurs(() => sauvegardes.liste(db, chemin())),
    sauvegarderMaintenant: avecErreurs(() => sauvegardes.sauvegarderPartout(db, 'manuelle', chemin())),
    choisirDossierSauvegarde: avecErreurs(async () => {
      if (!env.choisirDossier) throw new livres.ErreurSaisie(t('Choisir un dossier n\'est pas possible ici.'));
      const dossier = await env.choisirDossier();
      if (!dossier) return { annule: true };
      sauvegardes.choisirDossier(db, dossier);
      // Une première sauvegarde tout de suite dans ce dossier, pour vérifier qu'il marche
      const s = await sauvegardes.sauvegarderPartout(db, 'manuelle', chemin());
      return { dossier, sauvegarde: s };
    }),
    restaurerSauvegarde: avecErreurs(choix => sauvegardes.restaurer(db, chemin(), choix)),
    // Au premier lancement, sans rien lui demander : ses sauvegardes vont aussi dans un dossier
    // « Ma bibliothèque (sauvegardes) » sur le bureau (elle peut en choisir un autre ensuite)
    sauvegardesSurLeBureau: avecErreurs(async () => {
      const bureau = env.bureau ? env.bureau() : null;
      if (!bureau) throw new livres.ErreurSaisie(t("Le bureau n'a pas été trouvé."));
      sauvegardes.choisirDossier(db, bureau);
      const s = await sauvegardes.sauvegarderPartout(db, 'manuelle', chemin());
      return { dossier: bureau, sousDossier: sauvegardes.SOUS_DOSSIER, sauvegarde: s };
    }),

    // Son tableur : au premier lancement (le fichier de départ), puis « Reprendre mon tableur à jour »
    importerDepart: avecErreurs(async () => {
      if (!reprise.estVide(db)) throw new livres.ErreurSaisie(t('Votre bibliothèque contient déjà des livres.'));
      const d = fichierDepart();
      if (!d) throw new livres.ErreurSaisie(t('Le tableur de départ est introuvable. Choisissez votre tableur vous-même.'));
      return reprendre(d.fichier);
    }),
    choisirTableur: avecErreurs(async () => {
      if (!env.choisirFichier) throw new livres.ErreurSaisie(t("Choisir un fichier n'est pas possible ici."));
      const f = await env.choisirFichier();
      if (!f) return { annule: true };
      tableurChoisi = f;
      return { nom: require('node:path').basename(f), ...reprise.changementsDepuisImport(db), resumes4e: fiches4e.combien(db) };
    }),
    reprendreTableur: avecErreurs(async () => {
      if (!tableurChoisi) throw new livres.ErreurSaisie(t("Choisissez d'abord votre tableur."));
      const f = tableurChoisi;
      tableurChoisi = null;
      return reprendre(f);
    }),

    // Les protège-livres (étape 8) : la feuille, ses formats, les réglages d'impression
    protegeLire: avecErreurs(() => protege.lire(db)),
    protegeLivre: avecErreurs(id => protege.pourLeLivre(db, id)),
    protegeAjouter: avecErreurs(ids => avecDefaire(protege.ajouter(db, ids))),
    protegeRetirer: avecErreurs(id => avecDefaire(protege.retirer(db, id))),
    protegeVider: avecErreurs(() => avecDefaire(protege.vider(db))),
    protegeRetoucher: avecErreurs((id, r) => avecDefaire(protege.retoucher(db, id, r))),
    protegeImprimes: avecErreurs(ids => avecDefaire(protege.marquerImprimes(db, ids))),
    protegeChangerLivre: avecErreurs((id, c) => avecDefaire(protege.changerLivre(db, id, c))),
    // Internet (étape 9) : chercher les éditions, proposer, garder ce qu'elle a coché, effacer
    internetEtat: avecErreurs(() => ({ possible: !!env.transport, actif: protege.lireReglages(db).internet === 'oui' })),
    internetChercher: avecErreurs(id => recherches.chercher(id)),
    internetProposer: avecErreurs((id, index) => recherches.proposer(id, index === null ? null : Number(index))),
    internetGarder: avecErreurs((id, choix) => avecDefaire(recherches.garder(id, choix))),
    internetEffacer: avecErreurs(id => avecDefaire(internet.effacer(db, id))),

    // La fiche de l'auteur enrichie (étape 10) : qui il est, ce qu'il a écrit, « + Liste d'envies »
    auteurInternetLire: avecErreurs(id => auteursInternet.lire(db, id)),
    auteurInternetChercher: avecErreurs(id => rechAuteurs.chercher(id)),
    auteurInternetProposer: avecErreurs((id, index) => rechAuteurs.proposer(id, index === null ? null : Number(index))),
    auteurInternetGarder: avecErreurs((id, choix) => avecDefaire(rechAuteurs.garder(id, choix))),
    auteurInternetEffacer: avecErreurs(id => avecDefaire(auteursInternet.effacer(db, id))),
    auteurEnvie: avecErreurs((id, index) => avecDefaire(auteursInternet.ajouterEnvie(db, id, index))),

    // « Mes statistiques » (étape 13) : recalculées à chaque fois (annee : null, ou une année)
    statistiques: avecErreurs(annee => statistiques.calculer(db, annee)),
    // « Ma musique » (étape 14) : ses albums et leurs morceaux, déjà rangés
    musique: avecErreurs(() => musique.lire(db)),
    lireAlbum: avecErreurs(id => musique.lireUn(db, id)),
    // « Mes films » (étape 15) : ses films et ses films d'animation, déjà rangés ; la fiche d'un film
    films: avecErreurs(() => films.lire(db)),
    lireFilm: avecErreurs(id => {
      const f = films.lireUn(db, id);
      // Le livre dont il est tiré, s'il est dans ses livres (« Vous avez ce livre »)
      if (f && f.adapteDe) f.livre = mediaInternet.livrePour(db, f.adapteDe);
      return f;
    }),
    // La fiche d'une personne : un réalisateur ou un acteur (« cinema »), un artiste (« artiste »)
    personne: avecErreurs((sorte, nom) => (sorte === 'artiste' ? personnes.artiste(db, String(nom ?? '')) : personnes.cinema(db, String(nom ?? '')))),
    // Ajouter, modifier, supprimer, « Je l'ai acheté » un album ou un film (étape 16) ; sorte : « album » ou « film »
    ajouterMedia: avecErreurs((sorte, d, options) => avecDefaire(media.ajouter(db, sorte, d, options))),
    modifierMedia: avecErreurs((sorte, id, d) => avecDefaire(media.modifier(db, sorte, id, d))),
    supprimerMedia: avecErreurs((sorte, id) => avecDefaire(media.supprimer(db, sorte, id))),
    acheterMedia: avecErreurs((sorte, id) => avecDefaire(media.acheter(db, sorte, id))),
    // Étape 17 : les infos d'Internet d'un film ou d'un album, et ses images
    mediaInternetChercher: avecErreurs((sorte, id) => rechMedias.chercher(sorte, id)),
    mediaInternetProposer: avecErreurs((sorte, id, index) => rechMedias.proposer(sorte, id, index)),
    mediaInternetGarder: avecErreurs((sorte, id, choix) => avecDefaire(rechMedias.garder(sorte, id, choix))),
    mediaInternetEffacer: avecErreurs((sorte, id) => avecDefaire(mediaInternet.effacer(db, sorte, id))),
    mediaImage: avecErreurs((sorte, id) => mediaInternet.image(db, sorte, id)),
    mediaImageColler: avecErreurs(async (sorte, id) => {
      if (!env.lirePressePapiers) throw new livres.ErreurSaisie(t("« Coller une image » n'est pas possible ici."));
      return avecDefaire(mediaInternet.imageCollee(db, sorte, id, await env.lirePressePapiers(), env.refaireImage || undefined));
    }),
    mediaImageChoisir: avecErreurs(async (sorte, id) => {
      if (!env.choisirImage) throw new livres.ErreurSaisie(t("« Choisir une image » n'est pas possible ici."));
      const chemin = await env.choisirImage();
      if (!chemin) return { annule: true };
      return avecDefaire(mediaInternet.imageDuFichier(db, sorte, id, chemin, env.refaireImage || undefined));
    }),
    mediaImageEffacer: avecErreurs((sorte, id) => avecDefaire(mediaInternet.effacerImage(db, sorte, id))),
    // « Le saviez-vous ? » (étape 13 bis) : les petites bêtises, recalculées à chaque fois
    betises: avecErreurs(() => betises.calculer(db)),

    // Les réglages des protège-livres, et Internet (« Oui, quand je clique » ou « Jamais », pour l'étape 9)
    protegeReglage: avecErreurs((cle, v) => protege.changerReglage(db, cle, v)),
    formatAjouter: avecErreurs(d => avecDefaire(protege.ajouterFormat(db, d))),
    formatModifier: avecErreurs((id, d) => avecDefaire(protege.modifierFormat(db, id, d))),
    formatDeplacer: avecErreurs((id, sens) => avecDefaire(protege.deplacerFormat(db, id, sens))),
    formatSupprimer: avecErreurs(id => avecDefaire(protege.supprimerFormat(db, id))),
    // « Enregistrer pour retoucher dans LibreOffice » : le plan des pages, vérifié, écrit dans ses Documents
    enregistrerOdg: avecErreurs(plan => {
      if (!env.documents) throw new livres.ErreurSaisie(t("L'enregistrement n'est pas possible ici."));
      const fichiers = odg.fabriquer(plan); // un fichier par papier
      const dossier = env.documents();
      fs.mkdirSync(dossier, { recursive: true });
      const d = new Date();
      const p2 = n => String(n).padStart(2, '0');
      const date = `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()} ${p2(d.getHours())}h${p2(d.getMinutes())}`;
      dernierOdg = [];
      const noms = [];
      for (const f of fichiers) {
        const base = t('Protège-livres {date} ({papier})', { date, papier: f.papier });
        let nom = `${base}.odg`;
        for (let i = 2; fs.existsSync(path.join(dossier, nom)); i++) nom = `${base} ${i}.odg`; // jamais d'écrasement
        fs.writeFileSync(path.join(dossier, nom), f.donnees);
        dernierOdg.push(path.join(dossier, nom));
        noms.push({ nom, papier: f.papier, pages: f.pages });
      }
      return { fichiers: noms, dossier, pages: plan.length };
    }),
    ouvrirOdg: avecErreurs(async () => {
      if (!dernierOdg || !env.ouvrirFichier) throw new livres.ErreurSaisie(t('Aucun fichier à ouvrir.'));
      let erreur = '';
      for (const f of dernierOdg) erreur = erreur || await env.ouvrirFichier(f);
      if (erreur) throw new livres.ErreurSaisie(t("Le fichier n'a pas pu s'ouvrir : LibreOffice est-il installé sur cet ordinateur ? Il est dans vos Documents."));
      return { ok: true };
    }),
    montrerOdg: avecErreurs(() => {
      if (!dernierOdg || !env.montrerFichier) throw new livres.ErreurSaisie(t('Aucun fichier à montrer.'));
      env.montrerFichier(dernierOdg[0]);
      return { ok: true };
    }),
    imprimer: avecErreurs(async o => {
      if (!env.imprimer) throw new livres.ErreurSaisie(t("L'impression n'est pas possible ici."));
      return env.imprimer(page(o));
    }),
    // Le rapport de dépannage, dans ses Documents
    preparerRapport: avecErreurs(() => {
      if (!env.documents) throw new livres.ErreurSaisie(t("Le rapport n'est pas possible ici."));
      const r = depannage.preparer(db, chemin(), { documents: env.documents(), version: env.version || '?' });
      dernierRapport = r.fichier;
      return { nom: r.nom, dossier: env.documents() };
    }),
    montrerRapport: avecErreurs(() => {
      if (!dernierRapport || !env.montrerFichier) throw new livres.ErreurSaisie(t('Aucun rapport à montrer.'));
      env.montrerFichier(dernierRapport);
      return { ok: true };
    }),

    // L'export vers un tableur, dans ses Documents
    exporterTableur: avecErreurs(format => {
      if (!['ods', 'xlsx'].includes(format)) throw new livres.ErreurSaisie(t('Format inconnu.'));
      if (!env.documents) throw new livres.ErreurSaisie(t('L\'export n\'est pas possible ici.'));
      const r = exporter(db, format, env.documents());
      dernierExport = r.fichier;
      return { nom: r.nom, livres: r.livres, albums: r.albums, films: r.films, dossier: env.documents() };
    }),
    // Montrer le dernier fichier exporté dans l'Explorateur de Windows (seulement celui-là)
    montrerExport: avecErreurs(() => {
      if (!dernierExport || !env.montrerFichier) throw new livres.ErreurSaisie(t('Aucun fichier à montrer.'));
      env.montrerFichier(dernierExport);
      return { ok: true };
    }),
  };
}

module.exports = { creerApi, REGLAGES_PAR_DEFAUT };
