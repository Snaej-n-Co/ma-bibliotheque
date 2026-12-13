'use strict';
// Le seul passage vers Internet (étape 9). Les demandes partent du cœur du logiciel, jamais de la page.
//   - une demande par seconde au plus par site (Wikipédia : une toutes les 6 secondes, car on ne donne pas d'adresse
//     e-mail) ; 10 secondes d'attente au plus ; aucun réessai en boucle : 2 au plus, quand le site dit « occupé, réessayez
//     dans un instant » (MusicBrainz le fait souvent, Wikimédia aussi ; étape 17) ;
//   - une image (une jaquette, étape 17) arrive en octets, jamais comme du texte : seul le cœur du logiciel la lit,
//     puis src/logique/images.js la vérifie et la refait ;
//   - on se présente sans nom de personne ni adresse e-mail : « Ma-bibliotheque/1.0 (logiciel prive) » ;
//   - trois façons de faire :
//       « vrai »        : Internet (le logiciel) ;
//       « rejouer »     : de vraies réponses enregistrées (les tests, l'aperçu du testeur) : rien ne part ;
//       « enregistrer » : Internet, et chaque réponse est gardée pour « rejouer » (outils/internet.js).

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { t: trad } = require('../interface/langue');

const AGENT = 'Ma-bibliotheque/1.0 (logiciel prive)';
const ATTENTE_MAX = 10000;
const ATTENTES = { 'query.wikidata.org': 20000 }; // Wikidata est parfois lent pour un auteur qui a beaucoup écrit (Dumas)
// Wikimédia : 10 demandes par minute au plus sans adresse e-mail (règles de 2026) : une toutes les 6 secondes
const INTERVALLES = { 'fr.wikipedia.org': 6000, 'en.wikipedia.org': 6000, 'www.wikidata.org': 6000 }; // les autres : 1 s
// Les réponses enregistrées : celles des tests publics (la bibliothèque d'exemple), puis, s'il existe,
// le dossier privé (les tests sur ses vrais livres, jamais publiés).
const REPONSES = path.join(__dirname, '..', '..', 'test', 'internet');
const REPONSES_PRIVEES = path.join(__dirname, '..', '..', 'prive', 'test', 'internet');

class ErreurInternet extends Error {
  constructor(message, raison) {
    super(message);
    this.raison = raison; // 'hors-ligne', 'delai', 'refus', 'introuvable'
  }
}

// Le nom du fichier d'une réponse enregistrée : le site et une empreinte de l'adresse
function nomReponse(url) {
  const u = new URL(url);
  return `${u.hostname.replace(/[^a-z0-9.-]/gi, '_')}-${crypto.createHash('sha1').update(url).digest('hex').slice(0, 16)}.json.gz`;
}

function creerTransport({ mode = 'vrai', dossier = [REPONSES, REPONSES_PRIVEES], attendre = ms => new Promise(r => setTimeout(r, ms)), maintenant = () => Date.now(), journal = null } = {}) {
  const dernieres = new Map(); // site → moment de la dernière demande
  const files = new Map();     // site → la demande précédente (elles passent l'une après l'autre)
  const envoyees = [];         // pour les tests : ce qui est parti (ou serait parti)

  async function patienter(site) {
    const intervalle = INTERVALLES[site] || (site.endsWith('.wikipedia.org') ? 6000 : 1000); // toutes les Wikipédia : 6 s
    const avant = dernieres.get(site);
    if (avant != null) {
      const reste = avant + intervalle - maintenant();
      if (reste > 0) await attendre(reste);
    }
    dernieres.set(site, maintenant());
  }

  async function vraiment(url, binaire) {
    const controle = new AbortController();
    const minuterie = setTimeout(() => controle.abort(), ATTENTES[new URL(url).hostname] || ATTENTE_MAX);
    try {
      let r = await fetch(url, { headers: { 'User-Agent': AGENT, Accept: '*/*' }, signal: controle.signal, redirect: 'follow' });
      // « Occupé » (503) ou « trop de demandes » (429), « réessayez dans un instant » : on réessaie, si l'attente
      // demandée est courte (5 secondes sans indication, comme le demande Wikimédia)
      const indique = r.headers && typeof r.headers.get === 'function' ? r.headers.get('retry-after') : null;
      const apres = indique == null || indique === '' ? 5 : Number(indique);
      // (MusicBrainz est souvent « occupé » le soir : 2 réessais au plus, de plus en plus espacés)
      for (let essai = 1; (r.status === 503 || r.status === 429) && apres >= 0 && apres <= 6 && essai <= 2; essai++) {
        await r.arrayBuffer().catch(() => null);
        await attendre(Math.max(1000, apres * 1000) * essai);
        r = await fetch(url, { headers: { 'User-Agent': AGENT, Accept: '*/*' }, signal: controle.signal, redirect: 'follow' });
      }
      if (binaire) {
        const octets = Buffer.from(await r.arrayBuffer());
        return { statut: r.status, corps: octets, type: String(r.headers.get('content-type') || '') };
      }
      const corps = await r.text();
      return { statut: r.status, corps };
    } catch (e) {
      if (e.name === 'AbortError') throw new ErreurInternet(trad('Pas de réponse d\'Internet. Réessayez plus tard.'), 'delai');
      throw new ErreurInternet(trad('Pas de réponse d\'Internet. Réessayez plus tard.'), 'hors-ligne');
    } finally {
      clearTimeout(minuterie);
    }
  }

  async function demander(url, binaire = false) {
    const site = new URL(url).hostname;
    envoyees.push(url);
    if (mode === 'rejouer') {
      const f = [].concat(dossier).map(d => path.join(d, nomReponse(url))).find(c => fs.existsSync(c));
      if (!f) throw new ErreurInternet(trad('Pas de réponse d\'Internet. Réessayez plus tard.'), 'hors-ligne');
      const r = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
      return r.binaire ? { statut: r.statut, corps: Buffer.from(r.corps, 'base64'), type: r.type || '' } : { statut: r.statut, corps: r.corps };
    }
    await patienter(site);
    const r = await vraiment(url, binaire);
    if (journal) journal(`${r.statut} ${url}`);
    // « Occupé », « trop de demandes » : pas gardés (une bonne réponse déjà gardée n'est pas écrasée)
    if (mode === 'enregistrer' && r.statut !== 429 && r.statut < 500) {
      const ici = [].concat(dossier)[0];
      fs.mkdirSync(ici, { recursive: true });
      const garde = binaire ? { url, statut: r.statut, binaire: true, type: r.type, corps: r.corps.toString('base64') } : { url, statut: r.statut, corps: r.corps };
      fs.writeFileSync(path.join(ici, nomReponse(url)), zlib.gzipSync(JSON.stringify({ ...garde, le: new Date().toISOString().slice(0, 10) })));
    }
    return r;
  }

  /** Le texte d'une adresse (une demande à la fois par site) ; binaire : ses octets (une image). */
  function obtenir(url, binaire = false) {
    const site = new URL(url).hostname;
    const suite = (files.get(site) || Promise.resolve()).catch(() => {}).then(() => demander(url, binaire));
    files.set(site, suite);
    return suite.then(r => {
      if (r.statut === 404) throw new ErreurInternet(trad('Rien trouvé.'), 'introuvable');
      if (r.statut === 429 || r.statut === 403) throw new ErreurInternet(trad('Le site refuse de répondre pour le moment. Réessayez plus tard.'), 'refus');
      if (r.statut >= 400) throw new ErreurInternet(trad('Le site ne répond pas correctement pour le moment. Réessayez plus tard.'), 'refus');
      return r.corps;
    });
  }

  async function obtenirJson(url) {
    const t = await obtenir(url);
    try {
      return JSON.parse(t);
    } catch {
      throw new ErreurInternet(trad('Le site a répondu quelque chose d\'illisible. Réessayez plus tard.'), 'refus');
    }
  }

  /** Les octets d'une image (une jaquette), au plus 5 Mo ; null sinon. src/logique/images.js la vérifie et la refait. */
  async function obtenirImage(url) {
    const octets = await obtenir(url, true);
    if (!Buffer.isBuffer(octets) || !octets.length || octets.length > 5 * 1024 * 1024) return null;
    return octets;
  }

  return { obtenir, obtenirJson, obtenirImage, envoyees, mode };
}

module.exports = { creerTransport, ErreurInternet, nomReponse, AGENT, REPONSES, REPONSES_PRIVEES };
