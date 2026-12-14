'use strict';
// La fenêtre du logiciel (Electron), avec ses règles de sécurité :
//   - l'écran est isolé (contextIsolation, sandbox, pas de nodeIntegration) ;
//   - il ne peut ni ouvrir une autre page, ni une autre fenêtre, ni demander une permission ;
//   - il parle au reste du logiciel seulement par le pont « biblio » (preload.js).
// Aucun mouchard, aucune connexion à Internet.
// Les sauvegardes se font toutes seules : avant une mise à jour, une fois par jour, et à la fermeture.
// Au premier lancement chez elle, son tableur de départ (livré avec le logiciel) est lu dans un processus à part.
// Les erreurs sont notées dans un petit journal (journal.txt, à côté de la base), pour le rapport de dépannage.

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, clipboard, ipcMain, Menu, dialog, nativeImage, session, shell, utilityProcess } = require('electron');
const { ouvrirBaseAvecSauvegarde, cheminBase } = require('../logique/base');
const { creerApi } = require('../logique/api');
const { creerTransport } = require('../internet/transport');
const sauvegardes = require('../logique/sauvegardes');
const journal = require('../logique/journal');
const { t } = require('../interface/langue');

const PAGE = path.join(__dirname, '..', 'interface', 'index.html');
const UNE_HEURE = 60 * 60 * 1000;
let fenetre = null;
let db = null;
let sauvegardeDeFermetureFaite = false;

// Les tests automatiques ont leur propre dossier de travail, à côté de leur copie de la base : ils ne touchent
// pas à celui du logiciel, et peuvent tourner même quand le logiciel est ouvert.
if (process.env.MA_BIBLIO_TEST && process.env.MA_BIBLIO_BASE) {
  app.setPath('userData', path.join(path.dirname(path.resolve(process.env.MA_BIBLIO_BASE)), 'profil-electron'));
}

// Une seule fenêtre à la fois : un deuxième lancement ramène la première au premier plan.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!fenetre) return;
    if (fenetre.isMinimized()) fenetre.restore();
    fenetre.focus();
  });
  app.whenReady().then(demarrer);
}

// Son tableur de départ : livré avec le logiciel (dans « depart », à côté du programme installé), ou, sur ton PC,
// la copie de docs/cadrage/donnees. La date vient de depart.json (la date de la copie), sinon du fichier.
function fichierDepart() {
  if (process.env.MA_BIBLIO_DEPART === 'aucun') return null; // les tests d'un nouveau venu
  let fichier = process.env.MA_BIBLIO_DEPART || null;
  if (!fichier) {
    if (app.isPackaged) {
      const dossier = path.join(process.resourcesPath, 'depart');
      const nom = fs.existsSync(dossier) ? fs.readdirSync(dossier).find(n => n.toLowerCase().endsWith('.ods')) : null;
      fichier = nom ? path.join(dossier, nom) : null;
    } else {
      try { fichier = require('../../outils/prive').tableurPrive(); } catch { fichier = null; } // sur notre PC seulement
    }
  }
  if (!fichier || !fs.existsSync(fichier)) return null;
  let date = null;
  try { date = JSON.parse(fs.readFileSync(path.join(path.dirname(fichier), 'depart.json'), 'utf8')).date; } catch { /* pas de date notée */ }
  return { fichier, nom: path.basename(fichier), date: date || fs.statSync(fichier).mtime.toISOString() };
}

// Lire un tableur dans un processus à part (la fenêtre ne se fige pas pendant ce temps)
function lancerImport(fichier, travail) {
  return new Promise((resoudre, rejeter) => {
    const p = utilityProcess.fork(path.join(__dirname, 'processus-import.js'), [], { serviceName: 'Lecture du tableur' });
    let fini = false;
    p.once('message', m => {
      fini = true;
      p.kill();
      if (m && m.ok) resoudre(m.resume); else rejeter(new Error(m && m.message ? m.message : t('Lecture impossible.')));
    });
    p.once('exit', code => { if (!fini) rejeter(new Error(t('La lecture du tableur s\'est arrêtée (code {code}).', { code }))); });
    p.postMessage({ fichier, travail, langue: apiCourante ? apiCourante.textesLangue() : null });
  });
}

let apiCourante = null; // pour donner la langue au processus d'import

async function demarrer() {
  const chemin = cheminBase();
  try {
    db = await ouvrirBaseAvecSauvegarde(chemin); // une sauvegarde d'abord, si une mise à jour change la base
  } catch (e) {
    dialog.showErrorBox(t('Ma bibliothèque ne peut pas s\'ouvrir'),
      t('Le fichier de vos livres n\'a pas pu être ouvert.\n\n{erreur}\n\nFichier : {chemin}', { erreur: e.message, chemin }));
    app.quit();
    return;
  }
  // La langue et la monnaie proposées d'après Windows (une bibliothèque qui a déjà des livres reste en français, sauf si
  // la langue a été choisie dans « Réglages ») ; les tests sont en français, sauf MA_BIBLIO_LANGUES.
  const preferencesLangue = process.env.MA_BIBLIO_LANGUES ? process.env.MA_BIBLIO_LANGUES.split(',')
    : process.env.MA_BIBLIO_TEST ? ['fr-FR']
      : (typeof app.getPreferredSystemLanguages === 'function' ? app.getPreferredSystemLanguages() : [app.getLocale()]);
  const localeSysteme = process.env.MA_BIBLIO_TEST ? 'fr-FR' : (typeof app.getSystemLocale === 'function' ? app.getSystemLocale() : app.getLocale());
  const region = (String(localeSysteme).split(/[-_]/)[1] || '').toUpperCase() || null;
  const api = creerApi(db, {
    preferencesLangue,
    region,
    monnaieParDefaut: require('../logique/langues').monnaieDeLaRegion(region),
    // Les mises à jour : l'installateur est téléchargé dans le dossier temporaire, puis lancé sans question
    // (/S : sans fenêtre ; --force-run : le logiciel se rouvre à la fin) ; le logiciel se ferme pour le laisser faire.
    dossierMiseAJour: () => path.join(app.getPath('temp'), 'Ma bibliotheque - mise a jour'),
    lancerInstallateur(fichier) {
      if (process.env.MA_BIBLIO_TEST) return;
      require('node:child_process').spawn(fichier, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
      setTimeout(() => app.quit(), 300);
    },
    // « Réglages » → « Ajouter une langue… » : la fenêtre de Windows « Ouvrir » (pour les tests : un fichier donné à l'avance)
    async choisirFichierLangue() {
      if (process.env.MA_BIBLIO_TEST) return process.env.MA_BIBLIO_FICHIER_LANGUE_TEST || null;
      const r = await dialog.showOpenDialog(fenetre, {
        title: t('Choisir un fichier de langue'),
        buttonLabel: t('Ajouter cette langue'),
        filters: [{ name: t('Fichier de langue'), extensions: ['json'] }],
        properties: ['openFile'],
      });
      return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
    },
    // Internet : le vrai ; pour les tests, de vraies réponses enregistrées (test/internet/), rien ne part
    transport: creerTransport({ mode: process.env.MA_BIBLIO_TEST ? 'rejouer' : 'vrai' }),
    chemin,
    // La fenêtre de Windows « Choisir un dossier » (pour les tests : un dossier donné à l'avance)
    async choisirDossier() {
      if (process.env.MA_BIBLIO_TEST) return process.env.MA_BIBLIO_DOSSIER_TEST || null;
      const r = await dialog.showOpenDialog(fenetre, {
        title: t('Choisir le dossier des sauvegardes (OneDrive, Google Drive ou une clé USB)'),
        buttonLabel: t('Choisir ce dossier'),
        properties: ['openDirectory', 'createDirectory'],
      });
      return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
    },
    // Ses 4e de couverture (étape 18) : la fenêtre de Windows « Choisir un dossier » (pour les tests : un dossier donné à l'avance)
    async choisirDossier4e() {
      if (process.env.MA_BIBLIO_TEST) return process.env.MA_BIBLIO_DOSSIER_4E_TEST || null;
      const r = await dialog.showOpenDialog(fenetre, {
        title: t('Choisir le dossier de vos 4e de couverture'),
        buttonLabel: t('Choisir ce dossier'),
        defaultPath: app.getPath('documents'),
        properties: ['openDirectory'],
      });
      return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
    },
    documents: () => (process.env.MA_BIBLIO_TEST && process.env.MA_BIBLIO_DOCUMENTS) || app.getPath('documents'),
    montrerFichier: fichier => { if (!process.env.MA_BIBLIO_TEST) shell.showItemInFolder(fichier); },
    // Ouvrir un fichier avec son logiciel (le .odg des protège-livres : LibreOffice Draw) ; '' si c'est fait
    ouvrirFichier: async fichier => (process.env.MA_BIBLIO_TEST ? '' : shell.openPath(fichier)),
    fichierDepart,
    // La fenêtre de Windows « Ouvrir », pour choisir son tableur (pour les tests : un fichier donné à l'avance)
    async choisirFichier() {
      if (process.env.MA_BIBLIO_TEST) return process.env.MA_BIBLIO_FICHIER_TEST || null;
      const r = await dialog.showOpenDialog(fenetre, {
        title: t('Choisir votre tableur de livres'),
        buttonLabel: t('Choisir ce tableur'),
        filters: [{ name: t('Tableur'), extensions: ['ods', 'xlsx', 'xls'] }],
        properties: ['openFile'],
      });
      return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
    },
    lancerImport,
    version: app.getVersion(),
    // Les messages « Nouveau » (une seule fois, après une mise à jour) : pas pendant les tests, sauf ceux qui les vérifient
    nouveautes: !process.env.MA_BIBLIO_TEST || !!process.env.MA_BIBLIO_NOUVEAUTES_TEST,
    // Étape 17 : une image (une jaquette, une affiche), d'où qu'elle vienne, est lue et refaite ici (src/logique/images.js
    // l'a déjà reconnue à ses premiers octets) : réduite à 400 pixels de haut au plus, réenregistrée en JPEG.
    refaireImage(octets) {
      const img = nativeImage.createFromBuffer(octets);
      if (img.isEmpty()) return null;
      const { height } = img.getSize();
      const petite = height > 400 ? img.resize({ height: 400, quality: 'good' }) : img;
      return { jpeg: petite.toJPEG(85) };
    },
    // « Coller une image » : l'image du presse-papiers, ou rien (et s'il y a du texte à la place). Depuis Electron 45, le
    // presse-papiers se lit comme dans un navigateur : des « éléments », chacun de un ou plusieurs types.
    async lirePressePapiers() {
      const elements = await clipboard.read();
      for (const e of elements) {
        const type = e.types.find(t => /^image\//.test(t));
        if (type) return { octets: Buffer.from(await (await e.getType(type)).arrayBuffer()) };
      }
      return { texte: elements.some(e => e.types.includes('text/plain')) };
    },
    // « Choisir une image sur l'ordinateur… » : la fenêtre « Ouvrir » de Windows (pour les tests : un fichier donné à l'avance)
    async choisirImage() {
      if (process.env.MA_BIBLIO_TEST) return process.env.MA_BIBLIO_IMAGE_TEST || null;
      const r = await dialog.showOpenDialog(fenetre, {
        title: t('Choisir une image'),
        buttonLabel: t('Choisir cette image'),
        filters: [{ name: t('Images'), extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'] }],
        properties: ['openFile'],
      });
      return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
    },
    // Imprimer les pages préparées par l'écran (ses protège-livres), à la taille réelle : la fenêtre d'impression de
    // Windows s'ouvre toujours (jamais d'impression silencieuse : l'imprimante pourrait choisir sa propre taille).
    // Pour les tests : rien n'est imprimé.
    imprimer: ({ papier, paysage }) => new Promise(resoudre => {
      if (process.env.MA_BIBLIO_TEST) { resoudre({ ok: true, essai: true }); return; }
      fenetre.webContents.print({ silent: false, printBackground: true, landscape: paysage, pageSize: papier,
        margins: { marginType: 'none' } }, (ok, raison) => resoudre({ ok, raison: ok ? null : raison }));
    }),
    // Le bureau de Windows (pour les tests : un dossier donné à l'avance, jamais le vrai bureau)
    bureau: () => (process.env.MA_BIBLIO_TEST ? process.env.MA_BIBLIO_BUREAU_TEST || null : app.getPath('desktop')),
  });
  apiCourante = api;

  ipcMain.handle('biblio', (evenement, nom, args) => {
    // Seule notre propre page peut appeler, et seulement les fonctions prévues.
    if (!evenement.senderFrame || !evenement.senderFrame.url.startsWith('file://')) throw new Error('Appel refusé');
    if (!Object.hasOwn(api, nom)) throw new Error(`Fonction inconnue : ${nom}`);
    return Promise.resolve()
      .then(() => api[nom](...(Array.isArray(args) ? args : [])))
      .catch(e => { journal.noter(chemin, `Erreur dans « ${nom} » : ${e && e.stack ? e.stack : e}`); throw e; });
  });

  // Aucune permission (caméra, micro, notifications…) n'est jamais accordée.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, repondre) => repondre(false));

  Menu.setApplicationMenu(null); // pas de menu en anglais (« File, Edit… »)

  fenetre = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: t('Ma bibliothèque'),
    backgroundColor: '#f4efe4',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
    },
  });
  fenetre.webContents.on('will-navigate', e => e.preventDefault());
  // Les erreurs de l'écran vont dans le journal (pour le rapport de dépannage)
  fenetre.webContents.on('console-message', (e, level, message) => {
    const niveau = e && e.level !== undefined ? e.level : level;
    if (niveau === 'error' || niveau === 3) journal.noter(chemin, `Écran : ${e && e.message !== undefined ? e.message : message}`);
  });
  fenetre.webContents.on('render-process-gone', (_e, d) => journal.noter(chemin, `L'écran s'est arrêté : ${d && d.reason}`));
  fenetre.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fenetre.once('ready-to-show', () => {
    if (!process.env.MA_BIBLIO_TEST) fenetre.maximize();
    fenetre.show();
  });
  // À la fermeture : une sauvegarde d'abord (moins d'une seconde), puis la fenêtre se ferme
  let fermetureEnCours = false;
  fenetre.on('close', e => {
    if (sauvegardeDeFermetureFaite || !db) return;
    e.preventDefault();
    if (fermetureEnCours) return;
    fermetureEnCours = true;
    sauvegardes.sauvegarderPartout(db, 'fermeture', chemin)
      .catch(err => { console.error('Sauvegarde de fermeture impossible :', err); journal.noter(chemin, `Sauvegarde de fermeture impossible : ${err.message}`); })
      .finally(() => { sauvegardeDeFermetureFaite = true; if (fenetre) fenetre.close(); });
  });
  fenetre.on('closed', () => { fenetre = null; });
  fenetre.loadFile(PAGE);

  // Une sauvegarde par jour : à l'ouverture si elle n'est pas faite, puis on regarde toutes les heures
  // (elle peut laisser le logiciel ouvert plusieurs jours).
  const duJour = () => sauvegardes.sauvegarderSiBesoin(db, chemin).catch(err => {
    console.error('Sauvegarde du jour impossible :', err);
    journal.noter(chemin, `Sauvegarde du jour impossible : ${err.message}`);
  });
  if (!process.env.MA_BIBLIO_TEST) setTimeout(duJour, 5000);
  setInterval(duJour, UNE_HEURE).unref();
}

app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => {
  if (db) { try { db.close(); } catch { /* déjà fermée */ } db = null; }
});
