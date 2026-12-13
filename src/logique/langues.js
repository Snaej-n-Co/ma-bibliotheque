'use strict';
// Les langues du logiciel :
//   - le français est dans le code (le texte français est la clé : voir src/interface/langue.js) ;
//   - les langues livrées : src/langues/<code>.json (l'anglais au départ) ;
//   - les langues ajoutées par la personne (« Réglages » → « Ajouter une langue… ») : copiées dans le dossier
//     « langues », à côté de sa base. Ce sont des données venues d'ailleurs : elles sont vérifiées, et leurs textes
//     sont toujours affichés comme du texte (jamais comme une page).
// La liste de tous les textes du logiciel est dans src/langues/textes.json (fabriquée par `node outils/langue.js liste`).

const fs = require('node:fs');
const path = require('node:path');
const { t } = require('../interface/langue');

const LIVREES = path.join(__dirname, '..', 'langues');
const TAILLE_MAX = 3 * 1024 * 1024;
const FORMES = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);
const CODE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

class ErreurLangue extends Error {}

const dossierAjoutees = cheminBase => path.join(path.dirname(cheminBase), 'langues');

let textesDuLogiciel = null;
function textes() {
  if (!textesDuLogiciel) {
    try { textesDuLogiciel = JSON.parse(fs.readFileSync(path.join(LIVREES, 'textes.json'), 'utf8')); } catch { textesDuLogiciel = []; }
  }
  return textesDuLogiciel;
}

// Le nom d'une langue, écrit dans cette langue (« English », « Português ») : celui du fichier, sinon celui de Windows
function nomDe(code, dico) {
  if (dico && typeof dico._nom === 'string' && dico._nom.trim()) return dico._nom.trim().slice(0, 40);
  try {
    const n = new Intl.DisplayNames([code], { type: 'language' }).of(code);
    return n ? n.charAt(0).toLocaleUpperCase(code) + n.slice(1) : code;
  } catch { return code; }
}

// Vérifier un fichier de langue : un objet { "texte français": "traduction" | { one, other… } }, plus des
// renseignements facultatifs dont la clé commence par « _ » (_nom, _code, _auteurs).
function verifierDictionnaire(objet, nomFichier = '') {
  if (!objet || typeof objet !== 'object' || Array.isArray(objet)) throw new ErreurLangue(t('Ce fichier ne contient pas une liste de textes traduits.'));
  const dico = {};
  for (const [cle, valeur] of Object.entries(objet)) {
    if (cle.startsWith('_')) { if (typeof valeur === 'string') dico[cle] = valeur.slice(0, 200); continue; }
    if (cle.length > 4000) continue;
    if (typeof valeur === 'string') { if (valeur.length <= 8000) dico[cle] = valeur; continue; }
    if (valeur && typeof valeur === 'object' && !Array.isArray(valeur)) {
      const formes = {};
      for (const [f, v] of Object.entries(valeur)) if (FORMES.has(f) && typeof v === 'string' && v.length <= 8000) formes[f] = v;
      if (formes.other) dico[cle] = formes;
    }
  }
  const code = (typeof objet._code === 'string' && CODE.test(objet._code.trim()) ? objet._code.trim()
    : path.basename(nomFichier, path.extname(nomFichier))).toLowerCase().replace(/_/g, '-');
  if (!CODE.test(code)) throw new ErreurLangue(t('Le nom du fichier doit être le code de la langue, par exemple « pt.json » ou « pt-BR.json ».'));
  if (code === 'fr') throw new ErreurLangue(t('Le français est déjà dans le logiciel.'));
  return { code, dico };
}

function lireFichier(fichier) {
  const nom = path.basename(fichier);
  const taille = fs.statSync(fichier).size;
  if (taille > TAILLE_MAX) throw new ErreurLangue(t('Le fichier « {nom} » est trop gros pour être un fichier de langue.', { nom }));
  let objet;
  try {
    objet = JSON.parse(fs.readFileSync(fichier, 'utf8').replace(/^﻿/, ''));
  } catch (e) {
    throw new ErreurLangue(t('Le fichier « {nom} » n\'a pas pu être lu ({raison}). Rien n\'a changé.', { nom, raison: String(e.message || e).slice(0, 160) }));
  }
  return verifierDictionnaire(objet, nom);
}

const pourcentage = dico => {
  const liste = textes();
  if (!liste.length) return 100;
  const faits = liste.filter(s => { const v = dico[s]; return typeof v === 'string' ? v !== '' : Boolean(v && v.other); }).length;
  return Math.floor((faits / liste.length) * 100);
};
const manquants = dico => textes().filter(s => { const v = dico[s]; return !(typeof v === 'string' ? v !== '' : v && v.other); });

// Toutes les langues : le français, celles livrées, puis celles ajoutées (une ajoutée remplace une livrée du même code)
function langues(cheminBase) {
  const liste = new Map();
  liste.set('fr', { code: 'fr', nom: 'Français', source: 'livree', pourcentage: 100, manquants: 0 });
  const lire = (dossier, source) => {
    if (!dossier || !fs.existsSync(dossier)) return;
    for (const f of fs.readdirSync(dossier).sort()) {
      if (!f.endsWith('.json') || f === 'textes.json') continue;
      try {
        const { code, dico } = lireFichier(path.join(dossier, f));
        liste.set(code, { code, nom: nomDe(code, dico), source, fichier: path.join(dossier, f), pourcentage: pourcentage(dico), manquants: manquants(dico).length });
      } catch { /* un fichier abîmé est ignoré ; il est signalé quand on l'ajoute */ }
    }
  };
  lire(LIVREES, 'livree');
  if (cheminBase && cheminBase !== ':memory:') lire(dossierAjoutees(cheminBase), 'ajoutee');
  return [...liste.values()];
}

// La langue à utiliser : celle choisie dans « Réglages » ; sinon, pour une bibliothèque qui a déjà des livres, le français
// (celle d'avant les langues) ; sinon la première langue de Windows qu'on a ; sinon l'anglais.
function langueActive(db, cheminBase, preferences = []) {
  const dispo = langues(cheminBase);
  const existe = code => dispo.find(l => l.code === code);
  const choisie = db.prepare("SELECT valeur FROM reglages WHERE cle = 'langue'").get()?.valeur;
  if (choisie && existe(choisie)) return choisie;
  if (db.prepare('SELECT COUNT(*) AS n FROM livres').get().n > 0) return 'fr';
  for (const p of preferences) {
    const code = String(p).toLowerCase();
    if (existe(code)) return code;
    const base = code.split('-')[0];
    if (existe(base)) return base;
  }
  // Sans langue de Windows connue (les tests, l'aperçu) : le français ; une langue de Windows que l'on n'a pas : l'anglais
  return preferences.length && existe('en') ? 'en' : 'fr';
}

// Les textes d'une langue, pour l'écran et pour la logique : la langue, et l'anglais pour ce qui manque
function charger(code, cheminBase) {
  if (code === 'fr') return { code: 'fr', nom: 'Français', dico: null, secours: null };
  const info = langues(cheminBase).find(l => l.code === code);
  if (!info) return { code: 'fr', nom: 'Français', dico: null, secours: null };
  const { dico } = lireFichier(info.fichier);
  const en = code === 'en' ? null : langues(cheminBase).find(l => l.code === 'en');
  return { code, nom: info.nom, dico, secours: en ? lireFichier(en.fichier).dico : null };
}

function choisir(db, cheminBase, code) {
  if (!langues(cheminBase).find(l => l.code === code)) throw new ErreurLangue(t('Cette langue n\'est pas installée.'));
  db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('langue', ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur").run(code);
  return code;
}

// Ajouter une langue : le fichier choisi est vérifié, puis copié (au propre) dans le dossier « langues »
function ajouter(cheminBase, fichier) {
  const { code, dico } = lireFichier(fichier);
  const dossier = dossierAjoutees(cheminBase);
  fs.mkdirSync(dossier, { recursive: true });
  const destination = path.join(dossier, `${code}.json`);
  fs.writeFileSync(destination, JSON.stringify({ _code: code, ...dico }, null, 2), 'utf8');
  return { code, nom: nomDe(code, dico), pourcentage: pourcentage(dico), manquants: manquants(dico).length };
}

function retirer(cheminBase, code) {
  const f = path.join(dossierAjoutees(cheminBase), `${code}.json`);
  if (!CODE.test(code) || !fs.existsSync(f)) throw new ErreurLangue(t('Seule une langue ajoutée peut être retirée.'));
  fs.rmSync(f);
}

function textesManquants(code, cheminBase) {
  const { dico } = charger(code, cheminBase);
  return dico ? manquants(dico) : [];
}

// La monnaie proposée d'après la région de Windows (« US » → USD) ; l'euro sinon. Elle se change dans « Réglages ».
const MONNAIES = { US: 'USD', GB: 'GBP', CH: 'CHF', LI: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY', KR: 'KRW', IN: 'INR',
  BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP', CO: 'COP', SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF',
  RO: 'RON', BG: 'BGN', RU: 'RUB', UA: 'UAH', TR: 'TRY', IL: 'ILS', ZA: 'ZAR', MA: 'MAD', DZ: 'DZD', TN: 'TND', EG: 'EGP',
  SN: 'XOF', CI: 'XOF', BF: 'XOF', ML: 'XOF', NE: 'XOF', TG: 'XOF', BJ: 'XOF', CM: 'XAF', GA: 'XAF', CG: 'XAF', TD: 'XAF', CF: 'XAF',
  CD: 'CDF', MG: 'MGA', HT: 'HTG' };
const monnaieDeLaRegion = region => MONNAIES[String(region || '').toUpperCase()] || 'EUR';

// Les dictionnaires de toutes les langues installées (pour reconnaître un modèle de tableur rempli dans une autre langue)
function tousLesDictionnaires(cheminBase) {
  const r = { dictionnaires: [], locales: ['fr'] };
  for (const l of langues(cheminBase)) {
    if (!l.fichier) continue;
    try { r.dictionnaires.push(lireFichier(l.fichier).dico); r.locales.push(l.code); } catch { /* ignoré */ }
  }
  return r;
}

module.exports = { tousLesDictionnaires, monnaieDeLaRegion, langues, langueActive, charger, choisir, ajouter, retirer, textesManquants, verifierDictionnaire, lireFichier, nomDe, dossierAjoutees, ErreurLangue, LIVREES };
