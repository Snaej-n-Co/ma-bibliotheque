'use strict';
// Le rapport d'import, en texte lisible (Markdown), pour toi.

const { NOMS_LISTES } = require('./controle');
const { t: trad } = require('../interface/langue');

const nb = n => Number(n).toLocaleString('fr-FR');
const pct = (a, b) => (b ? (Math.round((a / b) * 1000) / 10).toLocaleString('fr-FR') : '0') + ' %';
const lignesMap = (m, max = 200) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, max);

function ecrireRapport({ rapport: r, recaps, listes, totalBase }) {
  const t = [];
  const p = (...l) => t.push(...l);
  p(`# ${trad('Rapport d\'import : {fichier}', { fichier: r.fichier })}`, '');
  p(trad('Fait le {date}, en {duree} s.', { date: new Date(r.date).toLocaleString('fr-FR'), duree: (r.duree / 1000).toLocaleString('fr-FR') }), '');

  p(`## ${trad('Les livres')}`, '');
  p(`- ${trad('**{n} livres importés** ({papier} papier, {numerique} numériques, {envie} sur la liste d\'envies).', { n: nb(r.livres.lus), papier: nb(r.livres.parType.papier), numerique: nb(r.livres.parType.numerique), envie: nb(r.livres.parType.envie) })}`);
  p(`- ${trad('Dans la base après l\'import : {n} livres.', { n: nb(totalBase) })}`);
  if (r.livres.lignesVides) p(`- ${trad('{n} ligne(s) vide(s) ignorée(s).', { n: nb(r.livres.lignesVides) })}`);
  if (r.types.inconnus.size) p(`- ${trad('⚠ Types non reconnus (rangés en « papier ») : {liste}.', { liste: lignesMap(r.types.inconnus).map(([k, n]) => `« ${k} » × ${n}`).join(', ') })}`);
  p(`- ${trad('Dates d\'achat : {connues} connues, {inconnues} « _ » (inconnues), {vides} vides.', { connues: nb(r.dates.connues), inconnues: nb(r.dates.inconnues), vides: nb(r.dates.vides) })}`);
  if (r.dates.autres.size) p(`- ${trad('⚠ Dates non comprises (laissées vides) : {liste}.', { liste: lignesMap(r.dates.autres, 20).map(([k, n]) => `« ${k} » × ${n}`).join(', ') })}`);
  p(`- ${trad('Prix : {connus} connus, {vides} vides.', { connus: nb(r.prix.connus), vides: nb(r.prix.vides) })}`);
  p(`- ${trad('Ordre des titres chez un même auteur : elle ne range pas toujours par ordre alphabétique (Balzac suit La Comédie humaine, les séries suivent leurs tomes). Son ordre est repris de sa liste complète numérotée pour {complete} livres, de ses autres listes pour {autres} ; {alphabetique} livres absents de ses listes sont placés par ordre alphabétique.', { complete: nb(r.ordreTitres.listeComplete), autres: nb(r.ordreTitres.autresListes), alphabetique: nb(r.ordreTitres.alphabetique) })}`, '');

  p(`## ${trad('Les auteurs')}`, '');
  p(`- ${trad('Feuille « {feuille} » : {n} fiches.', { feuille: 'auteurs alpha', n: nb(r.auteurs.feuille) })}`);
  p(`- ${trad('Auteurs de ses livres : {n}, dont **{relies} reliés à leur fiche** et {crees} sans fiche (créés avec leur nom seulement).', { n: nb(r.auteurs.relies + r.auteurs.crees), relies: nb(r.auteurs.relies), crees: nb(r.auteurs.crees) })}`);
  p(`- ${trad('Fiches gardées sans livre au même nom : {n} (souvent un pseudonyme écrit autrement ; à rapprocher dans la fiche auteur, étape 5).', { n: nb(r.auteurs.sansLivre) })}`);
  if (r.auteurs.doublonsFeuille.length) p(`- ${trad('Fiches en double dans sa feuille (gardées une fois) : {liste}.', { liste: r.auteurs.doublonsFeuille.map(n => `« ${n} »`).join(', ') })}`);
  p('');

  p(`## ${trad('Les genres')}`, '', `| ${trad('Dans son tableur')} | ${trad('Rangé dans')} | ${trad('Livres')} |`, '|---|---|---|');
  for (const [k, n] of lignesMap(r.genres.correspondances)) { const [a, b] = k.split('\u0000'); p(`| ${a} | ${b} | ${nb(n)} |`); }
  if (r.genres.inconnus.size) p('', trad('⚠ Genres non reconnus (rangés dans « à classer ») : {liste}.', { liste: lignesMap(r.genres.inconnus).map(([k, n]) => `« ${k} » × ${n}`).join(', ') }));
  p('');

  p(`## ${trad('Les pays')}`, '');
  p(trad('Seuls les noms qui changent sont listés.'), '', `| ${trad('Dans son tableur')} | ${trad('Rangé dans')} | ${trad('Livres')} |`, '|---|---|---|');
  for (const [k, n] of lignesMap(r.pays.correspondances)) { const [a, b] = k.split('\u0000'); p(`| ${a} | ${b} | ${nb(n)} |`); }
  if (r.pays.inconnus.size) p('', trad('⚠ Pays non reconnus (créés dans la zone « À classer ») : {liste}.', { liste: lignesMap(r.pays.inconnus).map(([k, n]) => `« ${k} » × ${n}`).join(', ') }));
  if (r.pays.continentDifferent.size) {
    p('', trad('Livres dont la colonne {colonne} ne correspond pas à la zone de leur pays (le pays l\'emporte) :', { colonne: 'CONTINENT' }), '');
    for (const [k, n] of lignesMap(r.pays.continentDifferent, 30)) { const [a, b] = k.split('\u0000'); p(`- ${trad('{pays} → zone « {zone} » : {n}', { pays: a, zone: b, n: nb(n) })}`); }
  }
  p('');

  p(`## ${trad('Contrôle 1 : les totaux de ses feuilles « récap »')}`, '');
  for (const [filtre, c] of Object.entries(recaps)) {
    if (c.absente) { p(`- ${trad('{liste} : feuille « {feuille} » absente.', { liste: NOMS_LISTES[filtre], feuille: c.absente })}`); continue; }
    const ok = c.ecarts.length === 0 && c.totalElle === c.totalNous;
    p(`### ${ok ? '✅' : '⚠'} ${trad('{liste} (feuille « {feuille} »)', { liste: NOMS_LISTES[filtre], feuille: c.feuille })}`, '');
    p(trad('Total : **{elle}** dans sa feuille, **{nous}** ici (écart : {ecart}).', { elle: nb(c.totalElle), nous: nb(c.totalNous), ecart: `${c.totalNous - c.totalElle >= 0 ? '+' : ''}${c.totalNous - c.totalElle}` }), '');
    if (c.ecarts.length) {
      p(trad('{n} case(s) genre × pays différente(s). Pour départager, la dernière colonne donne le compte de sa liste numérotée de la même liste : **{confirmes} sur {n}** donnent le même chiffre qu\'ici (sa feuille « récap » n\'était donc pas à jour pour ces cases).', { n: c.ecarts.length, confirmes: c.confirmesParListe }), '',
        `| ${trad('Genre')} | ${trad('Pays')} | ${trad('Sa feuille récap')} | ${trad('Ici')} | ${trad('Sa liste numérotée')} |`, '|---|---|---|---|---|');
      for (const e of c.ecarts.slice(0, 60)) p(`| ${e.genre} | ${e.pays} | ${e.elle} | ${e.nous} | ${e.liste ?? '—'}${e.liste === e.nous ? ' ✓' : ''} |`);
      if (c.ecarts.length > 60) p(`| … | ${trad('{n} autres', { n: c.ecarts.length - 60 })} | | | |`);
      p('');
    }
    if (c.nonReconnus.length) p(trad('⚠ Cases de sa feuille non reconnues : {liste}.', { liste: c.nonReconnus.join(', ') }), '');
  }

  p(`## ${trad('Contrôle 2 : l\'ordre et la place n° de ses listes numérotées')}`, '');
  p(trad('Pour chaque livre de ses listes « … par genre et pays », on cherche le même livre ici et on compare sa place n°.'), '');
  for (const [filtre, c] of Object.entries(listes)) {
    if (c.absente) { p(`- ${trad('{liste} : feuille « {feuille} » absente.', { liste: NOMS_LISTES[filtre], feuille: c.absente })}`); continue; }
    p(`### ${trad('{liste} (feuille « {feuille} »)', { liste: NOMS_LISTES[filtre], feuille: c.feuille })}`, '');
    p(`- ${trad('Livres numérotés dans sa feuille : {siens} ; ici : {nos}.', { siens: nb(c.siens), nos: nb(c.nos) })}`);
    p(`- ${trad('Retrouvés ici : {n} ({introuvables} introuvables : titre ou auteur écrit autrement).', { n: nb(c.retrouves), introuvables: nb(c.introuvables) })}`);
    p(`- ${trad('**Dans le même ordre que chez elle : {n} sur {total} ({pourcent}).**', { n: nb(c.dansLOrdre), total: nb(c.retrouves), pourcent: pct(c.dansLOrdre, c.retrouves) })}`);
    p(`- ${trad('Avec exactement le même n° : {n} ({pourcent}). Un livre en plus ou en moins au début d\'une section décale tous les n° qui suivent : le chiffre utile est le suivant.', { n: nb(c.memeNumero), pourcent: pct(c.memeNumero, c.retrouves) })}`);
    p(`- ${trad('**Sections genre × pays aux n° identiques : {n} sur {total}.**', { n: nb(c.sectionsIdentiques), total: nb(c.sections) })}`);
    if (c.sectionsDifferentes.length) {
      p('', trad('Les sections différentes (les plus grandes d\'abord), avec le premier livre qui diffère :'), '',
        `| ${trad('Section')} | ${trad('Livres ici')} | ${trad('Dans sa liste')} | ${trad('N° différents')} | ${trad('Premier écart (ligne de sa feuille)')} |`, '|---|---|---|---|---|');
      for (const s of c.sectionsDifferentes.slice(0, 40)) {
        const d = s.premier;
        p(`| ${s.nom} | ${s.nos} | ${s.siens} | ${s.differents} | ${d ? trad('ligne {ligne} : {auteur}, « {titre} », n° {n} chez elle, {notre} ici', { ligne: d.ligne, auteur: d.auteur, titre: d.titre.slice(0, 50), n: d.n, notre: d.notre }) : trad('nombre de livres différent')} |`);
      }
      if (c.sectionsDifferentes.length > 40) p(`| … ${trad('{n} autres', { n: c.sectionsDifferentes.length - 40 })} | | | | |`);
    }
    p('');
  }
  return t.join('\n');
}

module.exports = { ecrireRapport };
