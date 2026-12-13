'use strict';
// Les textes à traduire, et les fichiers de langue.
//
//   node outils/langue.js textes                 la liste des textes du logiciel (en français)
//   node outils/langue.js liste                  l'écrire dans src/langues/textes.json (livré avec le logiciel)
//   node outils/langue.js verifier en            ce qui manque dans src/langues/en.json (ou un fichier : verifier C:\…\pt.json),
//                                                ce qui est en trop, et les {variables} oubliées
//   node outils/langue.js oublis [fichiers…]     les textes en français qui ne passent pas encore par t() (pour le développeur)
//
// Le texte français écrit dans le code EST la clé (voir src/interface/langue.js). Les textes sont pris :
//   - dans le JavaScript : t('…'), th('…'), tn(n, '…', '…'), tnh(n, '…', '…'), MB.t(…), trad('…'), tradn(n, '…', '…') ;
//   - dans src/interface/index.html : le texte entre les balises, et les attributs title, aria-label, placeholder, alt.

const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, '..');
const SRC = path.join(RACINE, 'src');
const LANGUES = path.join(SRC, 'langues');

function fichiersJs(dossier = SRC) {
  const r = [];
  for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) r.push(...fichiersJs(p));
    else if (e.name.endsWith('.js') && e.name !== 'langue.js') r.push(p);
  }
  return r.sort();
}

// Une chaîne JavaScript écrite entre ' " ou ` (sans ${…}), relue comme JavaScript la lirait
const CHAINE = String.raw`('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|` + '`(?:\\\\.|[^`\\\\$])*`)';
const ECHAPPEMENTS = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
const lire = lit => lit.slice(1, -1).replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (m, c) => {
  if (c.length > 1 && c[0] === 'u') return String.fromCodePoint(parseInt(c.replace(/[u{}]/g, ''), 16));
  if (c.length > 1 && c[0] === 'x') return String.fromCharCode(parseInt(c.slice(1), 16));
  return ECHAPPEMENTS[c] ?? c;
});

const UN = new RegExp(String.raw`(?:\bMB\.|[^.\w$]|^)(?:t|th|trad)\(\s*` + CHAINE, 'g');
const DEUX = new RegExp(String.raw`(?:\bMB\.|[^.\w$]|^)(?:tn|tnh|tradn)\([^,()]*(?:\([^()]*\))?[^,()]*,\s*` + CHAINE + String.raw`\s*,\s*` + CHAINE, 'g');

function textesDuJs(texte) {
  const r = [];
  for (const m of texte.matchAll(UN)) r.push(lire(m[1]));
  for (const m of texte.matchAll(DEUX)) r.push(`${lire(m[1])}|${lire(m[2])}`);
  return r;
}

const entites = s => s.replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)));
const unir = s => s.replace(/\s+/g, ' ').trim();

function textesDuHtml(html) {
  const r = [];
  const sans = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  for (const m of sans.matchAll(/>([^<>]+)</g)) {
    const t = unir(entites(m[1]));
    if (/\p{L}/u.test(t)) r.push(t);
  }
  for (const m of sans.matchAll(/\s(?:title|aria-label|placeholder|alt)="([^"]*)"/g)) {
    const t = unir(entites(m[1]));
    if (/\p{L}/u.test(t)) r.push(t);
  }
  return r;
}

function textes() {
  const tous = new Map(); // texte → fichiers
  const noter = (t, f) => { if (!tous.has(t)) tous.set(t, new Set()); tous.get(t).add(path.relative(RACINE, f).replace(/\\/g, '/')); };
  for (const f of fichiersJs()) for (const t of textesDuJs(fs.readFileSync(f, 'utf8'))) noter(t, f);
  const index = path.join(SRC, 'interface', 'index.html');
  for (const t of textesDuHtml(fs.readFileSync(index, 'utf8'))) noter(t, index);
  return tous;
}

const variables = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

function verifier(dictionnaire, reference = textes()) {
  const manquants = [];
  const enTrop = [];
  const variablesFausses = [];
  for (const source of reference.keys()) {
    const v = dictionnaire[source];
    if (v === undefined || v === '' || (typeof v === 'object' && !v.other)) { manquants.push(source); continue; }
    const attendues = [...new Set(variables(source.includes('|') ? source.replace('|', ' ') : source))].sort().join(',');
    const formes = typeof v === 'object' ? Object.values(v) : [v];
    for (const f of formes) {
      const trouvees = [...new Set(variables(f))].sort().join(',');
      const attenduesForme = source.includes('|') ? attendues : attendues;
      if (trouvees !== attenduesForme && !(source.includes('|') && trouvees === attenduesForme.replace(/(^|,)n(,|$)/, '$1').replace(/^,|,$/g, ''))) {
        variablesFausses.push({ source, traduction: f, attendues: attenduesForme, trouvees });
      }
    }
  }
  for (const k of Object.keys(dictionnaire)) if (!k.startsWith('_') && !reference.has(k)) enTrop.push(k);
  return { total: reference.size, manquants, enTrop, variablesFausses };
}

// Pour le développeur : les chaînes qui ressemblent à du français et ne passent pas par t().
// Un petit lecteur de JavaScript : les chaînes '…' "…" et les morceaux de texte des `…${…}…` (sans les commentaires).
function morceaux(code) {
  const r = [];
  let i = 0;
  let ligne = 1;
  const pile = []; // les ${ ouverts dans un `…` : la profondeur d'accolades à retrouver
  let accolades = 0;
  const lireTexte = (q) => {
    const debut = i;
    const ligneDebut = ligne;
    let texte = '';
    i++;
    while (i < code.length) {
      const c = code[i];
      if (c === '\\') { texte += code.slice(i, i + 2); i += 2; continue; }
      if (c === '\n') ligne++;
      if (c === q) { i++; break; }
      if (q === '`' && c === '$' && code[i + 1] === '{') {
        r.push({ texte, ligne: ligneDebut, avant: code.slice(Math.max(0, debut - 80), debut), gabarit: true });
        pile.push(accolades); accolades = 0; i += 2;
        return 'ouvert';
      }
      texte += c; i++;
    }
    r.push({ texte, ligne: ligneDebut, avant: code.slice(Math.max(0, debut - 80), debut), gabarit: q === '`' });
    return 'ferme';
  };
  while (i < code.length) {
    const c = code[i];
    if (c === '\n') { ligne++; i++; continue; }
    if (c === '/' && code[i + 1] === '/') { while (i < code.length && code[i] !== '\n') i++; continue; }
    if (c === '/' && code[i + 1] === '*') { const f = code.indexOf('*/', i + 2); const bloc = code.slice(i, f < 0 ? code.length : f + 2); ligne += (bloc.match(/\n/g) || []).length; i += bloc.length; continue; }
    if (c === "'" || c === '"' || c === '`') { lireTexte(c); continue; }
    if (c === '{') { accolades++; i++; continue; }
    if (c === '}') {
      if (pile.length && accolades === 0) { accolades = pile.pop(); lireTexte('`'); continue; }
      accolades--; i++; continue;
    }
    i++;
  }
  return r;
}

const APPEL = /(?:\b(?:MB\.)?(?:t|th|trad)\(\s*|\b(?:MB\.)?(?:tn|tnh|tradn)\([^;]*?,\s*)$/;
function oublis(fichiers) {
  const r = [];
  const francais = /\p{L}{2,}[\s\u00a0\u202f]+\p{L}|[àâçéèêëîïôûùüÿœÉÀÈÊÇ]|^\p{Lu}\p{Ll}{3,}/u;
  for (const f of fichiers) {
    for (const m of morceaux(fs.readFileSync(f, 'utf8'))) {
      if (m.texte.length > 1500) continue; // une expression régulière lue comme une chaîne : on passe
      const brut = lire(`'${m.texte}'`);
      const visible = brut.replace(/<[^>]*>/g, ' ').replace(/<[^>]*$/, ' ').replace(/^[^<]*?"?\s*>/, ' ').replace(/&[a-z#0-9]+;/gi, ' ').trim();
      if (!visible || !francais.test(visible)) continue;
      if (!m.gabarit && APPEL.test(m.avant)) continue;
      if (/^[.#[]|^[\w-]+:|^[\w\s-]+$/.test(visible) && !/[àâçéèêîôûœ\s]/i.test(visible)) continue;
      r.push({ fichier: path.relative(RACINE, f), ligne: m.ligne, texte: visible.replace(/\s+/g, ' ').slice(0, 90) });
    }
  }
  return r;
}

function lireDictionnaire(nom) {
  const f = fs.existsSync(nom) ? nom : path.join(LANGUES, `${nom}.json`);
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

if (require.main === module) {
  const [quoi, ...reste] = process.argv.slice(2);
  if (quoi === 'textes') {
    for (const [t, f] of textes()) console.log(`${JSON.stringify(t)}  ← ${[...f].join(', ')}`);
    console.log(`\n${textes().size} textes.`);
  } else if (quoi === 'liste') {
    // La liste de tous les textes, livrée avec le logiciel (pour le pourcentage traduit de chaque langue)
    const liste = [...textes().keys()].sort((x, y) => x.localeCompare(y, 'fr'));
    fs.mkdirSync(LANGUES, { recursive: true });
    fs.writeFileSync(path.join(LANGUES, 'textes.json'), `${JSON.stringify(liste, null, 1)}\n`, 'utf8');
    console.log(`${liste.length} textes écrits dans src/langues/textes.json.`);
  } else if (quoi === 'verifier') {
    const r = verifier(lireDictionnaire(reste[0] || 'en'));
    const fait = r.total - r.manquants.length;
    console.log(`${fait} textes traduits sur ${r.total} (${Math.floor((fait / r.total) * 100)} %).`);
    if (r.manquants.length) console.log(`\nIl manque ${r.manquants.length} textes :\n${r.manquants.map(m => `  ${JSON.stringify(m)}`).join('\n')}`);
    if (r.variablesFausses.length) console.log(`\nVariables à vérifier :\n${r.variablesFausses.map(v => `  ${JSON.stringify(v.source)} → ${JSON.stringify(v.traduction)} (attendu : {${v.attendues}})`).join('\n')}`);
    if (r.enTrop.length) console.log(`\nEn trop (plus utilisés) : ${r.enTrop.length}\n${r.enTrop.map(m => `  ${JSON.stringify(m)}`).join('\n')}`);
    process.exitCode = r.manquants.length || r.variablesFausses.length ? 1 : 0;
  } else if (quoi === 'oublis') {
    const liste = oublis(reste.length ? reste.map(f => path.resolve(f)) : fichiersJs());
    for (const o of liste) console.log(`${o.fichier}:${o.ligne}  ${JSON.stringify(o.texte)}`);
    console.log(`\n${liste.length} textes à vérifier.`);
  } else {
    console.log('node outils/langue.js textes | verifier <langue> | oublis [fichiers…]');
  }
}

module.exports = { textes, verifier, oublis, textesDuJs, textesDuHtml, lireDictionnaire, LANGUES };
