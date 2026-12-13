'use strict';
// Les pays du monde, rangés par zone (codes ISO 3166). Leur nom s'écrit dans la langue choisie avec Intl.DisplayNames
// (« DE » → « Allemagne », « Germany », « Deutschland ») : rien à traduire à la main.
// Sert au classement d'exemple d'une bibliothèque neuve, et à reconnaître un pays écrit dans un tableur.

const { t } = require('../interface/langue');

const ZONES = [
  { nom: 'Europe', codes: 'FR BE CH LU MC GB IE DE AT NL IT ES PT AD SM VA MT GR CY SE NO DK FI IS EE LV LT PL CZ SK HU SI HR BA RS ME MK AL XK BG RO MD UA BY RU LI GI FO AX GG JE IM SJ' },
  { nom: 'Amériques', codes: 'US CA MX GT BZ SV HN NI CR PA CU DO HT JM PR BS BB TT GD LC VC DM AG KN AW CW SX BQ AI BM VG VI KY TC MS GP MQ BL MF PM GL CO VE GY SR GF EC PE BO BR PY UY AR CL FK' },
  { nom: 'Afrique', codes: 'DZ MA TN LY EG SD SS EH MR ML NE TD SN GM GW GN SL LR CI BF GH TG BJ NG CM CF GQ GA CG CD AO ZM MW MZ ZW BW NA ZA LS SZ MG MU RE YT KM SC CV ST ET ER DJ SO KE UG RW BI TZ SH' },
  { nom: 'Asie', codes: 'JP CN KR KP TW HK MO MN IN PK BD LK NP BT MV AF IR IQ SY LB IL PS JO SA YE OM AE QA BH KW TR GE AM AZ KZ UZ TM KG TJ TH VN LA KH MM MY SG ID PH BN TL' },
  { nom: 'Océanie', codes: 'AU NZ PG FJ SB VU NC PF WS TO TV KI NR MH FM PW GU MP AS CK NU TK WF NF PN' },
];
for (const z of ZONES) z.codes = z.codes.split(' ');

// Le classement d'exemple : quelques pays par zone (on en ajoute d'autres dans « Mon classement »)
const EXEMPLE = {
  Europe: 'FR BE CH GB IE DE AT IT ES PT NL SE NO DK FI PL CZ HU GR RU',
  Amériques: 'US CA MX BR AR CL CO',
  Afrique: 'DZ MA TN SN CI CM NG ZA EG',
  Asie: 'JP CN KR IN IL TR IR LB',
  Océanie: 'AU NZ',
};

const zoneDuCode = code => ZONES.find(z => z.codes.includes(code)) || null;

function nomsDesPays(locale) {
  let noms;
  try { noms = new Intl.DisplayNames([locale], { type: 'region' }); } catch { noms = new Intl.DisplayNames(['fr'], { type: 'region' }); }
  return code => { try { return noms.of(code) || code; } catch { return code; } };
}

// Retrouver le code d'un pays écrit dans n'importe laquelle des langues données (« Allemagne », « Germany », « de »)
function reconnaisseur(locales) {
  const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const carte = new Map();
  for (const locale of new Set([...locales, 'fr', 'en'])) {
    const nom = nomsDesPays(locale);
    for (const z of ZONES) for (const code of z.codes) { carte.set(norm(nom(code)), code); carte.set(norm(code), code); }
  }
  return texte => carte.get(norm(texte)) || null;
}

/**
 * Le classement d'exemple d'une bibliothèque neuve, dans la langue choisie. Le pays de la personne (d'après Windows)
 * et sa zone viennent en premier.
 */
function classementExemple(locale, region = null) {
  const nom = nomsDesPays(locale);
  const zoneDAbord = region && zoneDuCode(region.toUpperCase());
  // Écrits ici en toutes lettres pour que l'outil des langues les trouve
  const NOMS = { Europe: t('Europe'), Amériques: t('Amériques'), Afrique: t('Afrique'), Asie: t('Asie'), Océanie: t('Océanie') };
  const zones = ZONES.map(z => {
    const codes = EXEMPLE[z.nom].split(' ');
    const premier = region && codes.includes(region.toUpperCase()) ? [region.toUpperCase()] : [];
    return { nom: NOMS[z.nom], source: z.nom, pays: [...premier, ...codes.filter(c => !premier.includes(c))].map(nom) };
  });
  if (zoneDAbord) zones.sort((a, b) => (a.source === zoneDAbord.nom ? -1 : b.source === zoneDAbord.nom ? 1 : 0));
  const genres = [t('Romans'), t('Policiers'), t('Science-fiction et fantasy'), t('Poésie'), t('Théâtre'), t('Jeunesse'),
    t('Bandes dessinées'), t('Biographies'), t('Histoire'), t('Essais'), t('Beaux livres')];
  return { genres, zones: zones.map(({ nom: n, pays }) => ({ nom: n, pays })) };
}

module.exports = { ZONES, zoneDuCode, nomsDesPays, reconnaisseur, classementExemple };
