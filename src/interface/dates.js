// Les dates et les heures, écrites à la façon de la langue choisie (chargé après langue.js ; aussi require('../interface/dates')).
// En français, exactement comme avant les langues : « 14 mars 2019 », « 14 h 05 », « lundi 7 décembre 2026 ».
// Dans les autres langues : ce que Windows sait écrire (Intl.DateTimeFormat).
(function (racine) {
  'use strict';
  const L = typeof module === 'object' && module.exports ? require('./langue') : racine.MBLangue;
  const { t } = L;
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURS = [['dimanche', 'dimanches'], ['lundi', 'lundis'], ['mardi', 'mardis'], ['mercredi', 'mercredis'], ['jeudi', 'jeudis'],
    ['vendredi', 'vendredis'], ['samedi', 'samedis']];
  const fr = () => L.langue() === 'fr';
  const p2 = n => String(n).padStart(2, '0');
  const isoDuJour = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const format = (options, quand) => {
    try { return new Intl.DateTimeFormat(L.locale(), options).format(quand); } catch { return new Intl.DateTimeFormat('en', options).format(quand); }
  };

  // Le nom d'un mois (1 à 12) ; d'un jour de la semaine (0 = dimanche), au pluriel si besoin (« 12 mardis »)
  function nomMois(m) {
    if (fr()) return MOIS[m - 1];
    return format({ month: 'long', timeZone: 'UTC' }, Date.UTC(2000, m - 1, 15));
  }
  function nomJour(j, pluriel = false) {
    if (fr()) return JOURS[j][pluriel ? 1 : 0];
    const nom = format({ weekday: 'long', timeZone: 'UTC' }, Date.UTC(2000, 0, 2 + j));
    return pluriel && /^en\b/.test(L.langue()) ? `${nom}s` : nom;
  }

  // « 2019-03-14 » → « 14 mars 2019 » ; premier : « 1er mars 2019 »
  function dateLongue(iso, { premier = false } = {}) {
    if (!iso) return '';
    const [a, m, j] = String(iso).slice(0, 10).split('-').map(Number);
    if (!a || !m || !j) return '';
    if (fr()) return `${premier && j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`;
    return format({ day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }, Date.UTC(a, m - 1, j));
  }
  // « 11 décembre », « 1er avril » (sans l'année)
  function jourEtMois(j, m, { premier = true } = {}) {
    if (fr()) return `${premier && j === 1 ? '1er' : j} ${MOIS[m - 1]}`;
    return format({ day: 'numeric', month: 'long', timeZone: 'UTC' }, Date.UTC(2000, m - 1, j));
  }
  // « 14 h 05 »
  const heure = d => (fr() ? `${d.getHours()} h ${p2(d.getMinutes())}` : format({ hour: 'numeric', minute: '2-digit' }, d));
  // « lundi 7 décembre 2026 »
  const jourComplet = d => (fr() ? `${JOURS[d.getDay()][0]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`
    : format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, d));

  /**
   * Quand une chose a été faite, dans une phrase :
   *   'phrase'    « Aujourd'hui, 14 h 05 », « Hier, 18 h 41 », « lundi 7 décembre 2026, 17 h 15 »
   *   'du'        « d'aujourd'hui, 14 h 05 », « d'hier, 18 h 41 », « du lundi 7 décembre 2026, 17 h 15 »
   *   'minuscule' « aujourd'hui à 14 h 05 », « hier à 18 h 41 », « lundi 7 décembre 2026 à 17 h 15 »
   *   'court'     « à 14 h 05 », « hier à 18 h 41 », « le 7 décembre 2026 »
   */
  function quand(iso, forme = 'phrase') {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const h = heure(d);
    const hier = new Date();
    hier.setDate(hier.getDate() - 1);
    const jour = isoDuJour(d) === isoDuJour(new Date()) ? 'aujourdhui' : isoDuJour(d) === isoDuJour(hier) ? 'hier' : 'autre';
    const date = jourComplet(d);
    if (forme === 'du') {
      if (jour === 'aujourdhui') return t('d\'aujourd\'hui, {heure}', { heure: h });
      if (jour === 'hier') return t('d\'hier, {heure}', { heure: h });
      return t('du {date}, {heure}', { date, heure: h });
    }
    if (forme === 'minuscule') {
      if (jour === 'aujourdhui') return t('aujourd\'hui à {heure}', { heure: h });
      if (jour === 'hier') return t('hier à {heure}', { heure: h });
      return t('{date} à {heure}', { date, heure: h });
    }
    if (forme === 'court') {
      if (jour === 'aujourdhui') return t('à {heure}', { heure: h });
      if (jour === 'hier') return t('hier à {heure}', { heure: h });
      return t('le {date}', { date: dateLongue(isoDuJour(d)) });
    }
    if (jour === 'aujourdhui') return t('Aujourd\'hui, {heure}', { heure: h });
    if (jour === 'hier') return t('Hier, {heure}', { heure: h });
    return t('{date}, {heure}', { date, heure: h });
  }

  // « 7 décembre 2026 à 17 h 15 »
  const dateHeure = d => t('{date} à {heure}', { date: dateLongue(isoDuJour(d)), heure: heure(d) });

  // Un rang : « 20e » (siècle), « 20th », « 20. »
  function ordinal(n) {
    if (fr()) return `${n}e`;
    if (/^en\b/.test(L.langue())) {
      const s = { one: 'st', two: 'nd', few: 'rd' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)] || 'th';
      return `${n}${s}`;
    }
    return t('{n}e', { n });
  }

  const api = { nomMois, nomJour, dateLongue, jourEtMois, heure, jourComplet, quand, dateHeure, ordinal, isoDuJour };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else racine.MBDates = api;
})(typeof window !== 'undefined' ? window : globalThis);
