'use strict';
// « Chercher » trouve aussi un mot dans les résumés (version 1.2) : « nautilus » trouve le livre dont la 4e de
// couverture en parle, même si le mot n'est ni dans le titre ni dans le nom de l'auteur. Les mots sont comparés comme
// dans la liste (outils.js) : sans accents ni majuscules ; tous les mots doivent y être, au DÉBUT d'un mot du résumé
// (« mer » trouve « mer » et « mers », pas « américains » ni « aimer » : dans un long texte, c'était trop).
//
// Les résumés (des milliers, des millions de caractères) sont préparés une fois (moins d'une demi-seconde), puis gardés
// en mémoire tant que ses livres ne changent pas : une recherche prend alors quelques millisecondes. Un résumé change toujours avec une ligne
// de l'historique (ou un « Défaire ») ; un import change le nombre de livres.

// La même façon de comparer que la liste (src/interface/outils.js, normCar)
const normCar = c => {
  if (c === 'œ' || c === 'Œ') return 'oe';
  if (c === 'æ' || c === 'Æ') return 'ae';
  if ('’\'`´'.includes(c)) return ' ';
  if (c === '–' || c === '—') return '-';
  return c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
};
// Le même résultat que normCar caractère par caractère, mais sur tout le texte d'un coup (environ 10 fois plus rapide)
const norm = s => String(s ?? '').replace(/[œŒ]/g, 'oe').replace(/[æÆ]/g, 'ae').replace(/[’'`´]/g, ' ').replace(/[–—]/g, '-')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

const MAX = 300; // l'écran en montre une trentaine ; les autres servent à compter

let cache = null; // { db, signe, livres: [{ id, n }] }
const signature = db => {
  const l = db.prepare('SELECT COUNT(*) AS n, TOTAL(LENGTH(resume)) AS t, MAX(modifie_le) AS m FROM livres').get();
  const h = db.prepare('SELECT MAX(id) AS id, TOTAL(defait) AS d FROM historique').get();
  return `${l.n}|${l.t}|${l.m}|${h.id}|${h.d}`;
};
function resumesPrepares(db) {
  const signe = signature(db);
  if (cache && cache.db === db && cache.signe === signe) return cache.livres;
  const livres = [];
  for (const l of db.prepare("SELECT id, resume FROM livres WHERE resume IS NOT NULL AND resume <> ''").iterate()) livres.push({ id: l.id, n: norm(l.resume) });
  cache = { db, signe, livres };
  return livres;
}

// « mot » au début d'un mot (pas au milieu)
const echapper = m => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const debutDeMot = m => new RegExp(`(?:^|[^\\p{L}\\p{N}])${echapper(m)}`, 'u');

/** Un bout du résumé autour du mot trouvé (le texte d'origine, avec ses accents), coupé entre deux mots. */
function extrait(texte, mot, avant = 70, apres = 130) {
  const t = String(texte ?? '');
  let normalise = '';
  const origine = [];
  let pos = 0;
  for (const c of t) {
    for (const x of normCar(c)) { normalise += x; origine.push(pos); }
    pos += c.length;
  }
  // Les mots qui se suivent (« mer morte ») ; sinon (un retour à la ligne entre eux), le premier mot
  let m = debutDeMot(mot).exec(normalise);
  let cherche = mot;
  if (!m && mot.includes(' ')) { cherche = mot.split(' ')[0]; m = debutDeMot(cherche).exec(normalise); }
  const i = m ? m.index + (m[0].length - cherche.length) : -1;
  const debut = i < 0 ? 0 : origine[i];
  let a = Math.max(0, debut - avant);
  let b = Math.min(t.length, debut + apres);
  if (a > 0) { const sp = t.indexOf(' ', a); if (sp > 0 && sp < debut) a = sp + 1; }
  if (b < t.length) { const sp = t.lastIndexOf(' ', b); if (sp > debut) b = sp; }
  return `${a > 0 ? '… ' : ''}${t.slice(a, b).replace(/\s+/g, ' ').trim()}${b < t.length ? ' …' : ''}`;
}

/**
 * Les livres dont le résumé contient tous ces mots (au moins 3 lettres en tout ; les mots d'une lettre ne comptent pas).
 * Renvoie { livres: [{ id, titre, auteur, type, extrait }] (300 au plus, par auteur puis titre), total }.
 */
function chercher(db, q) {
  const mots = norm(q).trim().split(' ').filter(m => m.length >= 2);
  if (!mots.length || mots.join('').length < 3) return { livres: [], total: 0 };
  const ids = [];
  const exacts = new Set(); // les mots tapés se suivent dans le résumé (« mer morte ») : en tête
  const motifs = mots.map(debutDeMot);
  const phrase = mots.length > 1 ? debutDeMot(mots.join(' ')) : null;
  for (const l of resumesPrepares(db)) {
    if (!mots.every((m, k) => l.n.includes(m) && motifs[k].test(l.n))) continue;
    ids.push(l.id);
    if (phrase && phrase.test(l.n)) exacts.add(l.id);
  }
  const lire = db.prepare('SELECT l.id, l.titre, l.type, l.resume, a.nom AS auteur FROM livres l JOIN auteurs a ON a.id = l.auteur_id WHERE l.id = ?');
  const livres = ids.map(id => lire.get(id)).filter(Boolean)
    .sort((x, y) => (exacts.has(y.id) - exacts.has(x.id)) || x.auteur.localeCompare(y.auteur, 'fr') || x.titre.localeCompare(y.titre, 'fr'))
    .slice(0, MAX)
    .map(l => ({ id: l.id, titre: l.titre, auteur: l.auteur, type: l.type, exact: exacts.has(l.id), extrait: extrait(l.resume, phrase && exacts.has(l.id) ? mots.join(' ') : mots[0]) }));
  return { livres, total: ids.length, plusieursMots: mots.length > 1 };
}

module.exports = { chercher, extrait, norm };
