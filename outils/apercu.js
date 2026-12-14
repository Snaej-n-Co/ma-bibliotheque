'use strict';
// npm run apercu : ouvre la MÊME interface que le logiciel, mais dans un navigateur, pour le testeur.
// Elle travaille sur une COPIE DE TEST de la base, refaite à chaque lancement à partir de la copie
// de son tableur (docs/cadrage/donnees/) : sa vraie base n'est jamais touchée.
//
//   npm run apercu                → http://localhost:5199
//   set PORT=5200 & npm run apercu → un autre port

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { ouvrirBase } = require('../src/logique/base');
const { creerApi } = require('../src/logique/api');
const { importerOds } = require('../src/import/importer-ods');
const { creerTableurAJour } = require('./tableur-essai');

const PORT = Number(process.env.PORT) || 5199;
const RACINE = path.join(__dirname, '..', 'src', 'interface');
// Le tableur d'origine (seulement chez nous, jamais publié) ; sans lui, ou avec --exemple : la bibliothèque d'exemple
const EXEMPLE = process.argv.includes('--exemple');
const ODS = EXEMPLE ? null : require('./prive').tableurPrive();
// Un autre port (un 2e aperçu, à côté de celui d'une autre conversation) a sa propre copie de test
const DOSSIER = path.join(os.tmpdir(), PORT === 5199 ? 'ma-bibliotheque-apercu' : `ma-bibliotheque-apercu-${PORT}`);
const BASE = path.join(DOSSIER, 'bibliotheque.sqlite');
// Pour essayer les sauvegardes et l'export sans toucher à rien d'autre : tout reste dans la copie de test
const CLE_USB = path.join(DOSSIER, 'Clé USB (essai)');
const DOCUMENTS = path.join(DOSSIER, 'Documents (essai)');
const TABLEUR_A_JOUR = path.join(DOSSIER, 'Clé USB (essai)', 'bibliotheque_a_jour.ods');
// npm run apercu -- --premier-lancement : la bibliothèque est vide, comme chez elle au premier lancement
const PREMIER_LANCEMENT = process.argv.includes('--premier-lancement');
// npm run apercu -- --langue en [--monnaie USD] : l'aperçu dans une autre langue (et une autre monnaie)
const valeur = nom => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] : null; };
const LANGUE = valeur('--langue');
const MONNAIE = valeur('--monnaie');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

function preparerBase() {
  fs.rmSync(DOSSIER, { recursive: true, force: true });
  const db = ouvrirBase(BASE);
  if (PREMIER_LANCEMENT) {
    console.log("Premier lancement : la bibliothèque est vide ; son tableur de départ sera lu par l'écran.");
  } else if (ODS) {
    process.stdout.write('Préparation de la copie de test (import de son tableur)… ');
    const { rapport } = importerOds(db, ODS);
    console.log(`${rapport.livres.lus} livres.`);
  } else {
    const rapport = require('../test/exemple').remplirExemple(db);
    console.log(`Bibliothèque d'exemple : ${rapport.livres} livres, ${rapport.albums} albums, ${rapport.films} films.`);
  }
  return db;
}

function demarrer() {
  const db = preparerBase();
  fs.mkdirSync(CLE_USB, { recursive: true });
  const reglage = (cle, v) => db.prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur').run(cle, v);
  if (LANGUE && !PREMIER_LANCEMENT) reglage('langue', LANGUE);
  if (MONNAIE) reglage('monnaie', MONNAIE);
  const api = creerApi(db, {
    preferencesLangue: LANGUE ? [LANGUE] : ['fr-FR'],
    monnaieParDefaut: MONNAIE || 'EUR',
    choisirFichierLangue: async () => null,
    // « J'ai rempli le modèle » : le modèle rempli avec la bibliothèque d'exemple (et 2 lignes fautives, pour le rapport)
    choisirFichierModele: async () => require('../test/exemple').ecrireModeleExemple(path.join(CLE_USB, 'ma-bibliotheque-remplie.xlsx')),
    // Internet : de vraies réponses enregistrées (test/internet/), pour que les essais du testeur se répètent
    transport: require('../src/internet/transport').creerTransport({ mode: 'rejouer' }),
    chemin: BASE,
    choisirDossier: async () => CLE_USB, // à la place de la fenêtre de Windows « Choisir un dossier »
    // Ses 4e de couverture : les vrais fichiers s'ils sont notés dans prive/config.json (lus seulement), sinon des fiches d'essai
    choisirDossier4e: async () => (!EXEMPLE && require('./prive').dossier4ePrive()) || require('../test/fiches-4e-essai').ecrireDossierEssai(path.join(DOSSIER, '4e de couverture (essai)')),
    documents: () => DOCUMENTS,
    montrerFichier: () => {},
    ouvrirFichier: async () => '',
    // Son tableur de départ (la copie du 9 décembre 2026)
    fichierDepart: () => (ODS ? { fichier: ODS, nom: path.basename(ODS), date: fs.statSync(ODS).mtime.toISOString() } : null),
    // À la place de la fenêtre de Windows « Ouvrir » : un tableur « à jour » d'essai (un livre de plus, d'un genre nouveau)
    choisirFichier: async () => {
      if (!ODS) return null;
      if (!fs.existsSync(TABLEUR_A_JOUR)) creerTableurAJour(ODS, TABLEUR_A_JOUR);
      return TABLEUR_A_JOUR;
    },
    version: require('../package.json').version,
    bureau: () => { const b = path.join(DOSSIER, 'Bureau (essai)'); fs.mkdirSync(b, { recursive: true }); return b; },
    // Imprimer : dans l'aperçu, rien ne part à l'imprimante (comme si elle avait cliqué « Imprimer »)
    imprimer: async () => ({ ok: true, essai: true }),
  });
  const serveur = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const envoyer = (code, type, corps) => {
      res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(corps);
    };
    // Les appels de l'écran
    if (url.pathname.startsWith('/api/') && req.method === 'POST') {
      let corps = '';
      req.on('data', d => { corps += d; if (corps.length > 1e6) req.destroy(); });
      req.on('end', () => {
        const nom = decodeURIComponent(url.pathname.slice(5));
        Promise.resolve().then(() => {
          if (!Object.hasOwn(api, nom)) throw new Error(`Fonction inconnue : ${nom}`);
          const args = JSON.parse(corps || '[]');
          return api[nom](...(Array.isArray(args) ? args : []));
        }).then(resultat => {
          envoyer(200, 'application/json; charset=utf-8', JSON.stringify({ resultat: resultat ?? null }));
        }, e => {
          envoyer(400, 'application/json; charset=utf-8', JSON.stringify({ erreur: e.message }));
        });
      });
      return;
    }
    // Les fichiers de l'interface
    const nom = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const fichier = path.join(RACINE, nom);
    if (!fichier.startsWith(RACINE + path.sep) || !fs.existsSync(fichier) || !fs.statSync(fichier).isFile()) {
      envoyer(404, 'text/plain; charset=utf-8', 'Page introuvable');
      return;
    }
    let contenu = fs.readFileSync(fichier);
    if (nom === 'index.html') {
      contenu = contenu.toString('utf8')
        .replace('<script src="outils.js"></script>', '<script src="pont-apercu.js"></script>\n<script src="outils.js"></script>')
        .replace('<title>Ma bibliothèque</title>', '<title>Ma bibliothèque (aperçu, copie de test)</title>');
    }
    envoyer(200, TYPES[path.extname(fichier)] || 'application/octet-stream', contenu);
  });
  serveur.listen(PORT, '127.0.0.1', () => {
    console.log(`Aperçu prêt : http://localhost:${PORT}  (copie de test : ${BASE})`);
    console.log('Pour l\'arrêter : Ctrl+C');
  });
  const fermer = () => { serveur.close(); try { db.close(); } catch { /* déjà fermée */ } process.exit(0); };
  process.on('SIGINT', fermer);
  process.on('SIGTERM', fermer);
}

demarrer();
