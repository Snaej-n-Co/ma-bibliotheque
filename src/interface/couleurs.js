'use strict';
// Les couleurs de l'écran (refonte du 10/12/2026), dans « Réglages » :
//   - 5 palettes prêtes, vérifiées pour rester bien lisibles ;
//   - « Choisir mes propres couleurs » : le menu, les boutons principaux et l'étiquette de place, en hexadécimal,
//     en RVB ou en TSL (les codes des graphistes), ou sur un nuancier ;
//   - un garde-fou : une couleur qui rendrait le texte difficile à lire est refusée, avec la raison (contraste WCAG).
// Seules 4 variables CSS changent (--reliure, --vert, --laiton-trait, --papier) : les autres nuances en découlent
// (style.css, color-mix). Ce qui ne change jamais : le code couleur des auteurs, le vert « c'est fait », le rouge
// des actions dangereuses. Le choix est gardé dans la base, comme la taille du texte.

(function () {
  const { esc, appeler } = MB;

  // Les noms sont traduits au moment où on les lit (la langue est choisie après le chargement de ce fichier)
  const PALETTES = {
    verte: { get nom() { return MB.t('Reliure verte'); }, menu: '#1F3A32', action: '#1E5A45', etiquette: '#D2B57A', papier: '#F5F6F2' },
    bordeaux: { get nom() { return MB.t('Bordeaux'); }, menu: '#44202A', action: '#7A2436', etiquette: '#D4B06A', papier: '#F7F4F2' },
    prusse: { get nom() { return MB.t('Bleu de Prusse'); }, menu: '#1E3048', action: '#24497A', etiquette: '#D9A36A', papier: '#F4F6F8' },
    ardoise: { get nom() { return MB.t('Ardoise'); }, menu: '#2E3338', action: '#3D5A6C', etiquette: '#C9B98F', papier: '#F4F4F3' },
    contraste: { get nom() { return MB.t('Contraste fort'); }, menu: '#000000', action: '#0B4F3A', etiquette: '#B58900', papier: '#FFFFFF' },
  };
  const ROLES = {
    get menu() { return MB.t('Le menu et les genres'); },
    get action() { return MB.t('Les boutons principaux'); },
    get etiquette() { return MB.t('L\'étiquette de place'); },
  };
  const MIN = 4.5; // le contraste minimum pour du texte (WCAG AA) ; 7 est l'idéal (AAA)

  // ---------------------------------------------------------------- les conversions
  const hexEnRvb = h => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(h ?? '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rvbEnHex = rvb => `#${rvb.map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  function rvbEnTsl([r, v, b]) {
    const [x, y, z] = [r / 255, v / 255, b / 255];
    const max = Math.max(x, y, z);
    const min = Math.min(x, y, z);
    const l = (max + min) / 2;
    const d = max - min;
    if (!d) return [0, 0, Math.round(l * 100)];
    const s = d / (1 - Math.abs(2 * l - 1));
    let t;
    if (max === x) t = ((y - z) / d) % 6;
    else if (max === y) t = (z - x) / d + 2;
    else t = (x - y) / d + 4;
    t = Math.round(t * 60);
    if (t < 0) t += 360;
    return [t % 360, Math.round(s * 100), Math.round(l * 100)];
  }
  function tslEnRvb([t, s, l]) {
    const S = s / 100;
    const L = l / 100;
    const c = (1 - Math.abs(2 * L - 1)) * S;
    const x = c * (1 - Math.abs(((t / 60) % 2) - 1));
    const m = L - c / 2;
    const [a, b, d] = t < 60 ? [c, x, 0] : t < 120 ? [x, c, 0] : t < 180 ? [0, c, x] : t < 240 ? [0, x, c] : t < 300 ? [x, 0, c] : [c, 0, x];
    return [a, b, d].map(v => Math.round((v + m) * 255));
  }
  // La luminance et le contraste, comme les mesure la norme d'accessibilité (WCAG 2)
  const luminance = rvb => {
    const [r, v, b] = rvb.map(x => { const c = x / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * v + 0.0722 * b;
  };
  const contraste = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  // Comme color-mix(in srgb, a part, b) dans style.css
  const melange = (a, part, b) => a.map((x, i) => Math.round(x * part + b[i] * (1 - part)));
  const BLANC = [255, 255, 255];
  const NOIR = [0, 0, 0];
  const virgule = n => (Math.floor(n * 10) / 10).toLocaleString(window.MBLangue.locale(), { maximumFractionDigits: 1 });

  /**
   * Une couleur convient-elle à ce rôle ? Les mêmes mélanges que style.css.
   * → { ok, valeur (le contraste qui compte), texte (la phrase à montrer) }
   */
  function verifier(role, rvb) {
    if (role === 'etiquette') {
      const fond = melange(rvb, 0.3, BLANC);
      const texte = melange(rvb, 0.35, NOIR);
      const c = contraste(texte, fond);
      if (contraste(rvb, BLANC) < 1.3) return { ok: false, valeur: c, texte: MB.t('Trop pâle : l\'étiquette ne se verrait plus sur le fond blanc. Choisissez une couleur plus soutenue.') };
      return { ok: c >= MIN, valeur: c, texte: MB.t('contraste de {c} pour 1 entre le n° et son fond', { c: virgule(c) }) };
    }
    const c = contraste(rvb, BLANC);
    if (c < MIN) {
      return { ok: false, valeur: c, texte: MB.t('Trop claire : le texte blanc ne se lirait pas bien (contraste de {c} pour 1, il faut au moins 4,5). Choisissez une couleur plus foncée.', { c: virgule(c) }) };
    }
    // Dans le menu, les noms plus discrets (en bas) sont d'un blanc teinté : ils doivent rester lisibles aussi
    if (role === 'menu' && contraste(rvb, melange(rvb, 0.2, BLANC)) < MIN) {
      return { ok: false, valeur: c, texte: MB.t('Trop claire : les noms discrets du menu ne se liraient pas bien. Choisissez une couleur un peu plus foncée.') };
    }
    return { ok: true, valeur: c, texte: MB.t('contraste de {c} pour 1 avec le texte blanc (il faut au moins 4,5 ; 7 est l\'idéal)', { c: virgule(c) }) };
  }

  // ---------------------------------------------------------------- appliquer
  let reglages = { palette: 'verte' };

  // Les 3 couleurs en cours (celles de la palette, ou les siennes)
  function couleursDe(r) {
    const p = PALETTES[r.palette];
    if (p) return { menu: p.menu, action: p.action, etiquette: p.etiquette, papier: p.papier };
    const v = PALETTES.verte;
    const c = k => (hexEnRvb(r[`couleur-${k}`]) ? rvbEnHex(hexEnRvb(r[`couleur-${k}`])) : v[k]);
    return { menu: c('menu'), action: c('action'), etiquette: c('etiquette'), papier: null };
  }

  function appliquer(r) {
    reglages = { ...reglages, ...(r || {}) };
    const c = couleursDe(reglages);
    const s = document.documentElement.style;
    s.setProperty('--reliure', c.menu);
    s.setProperty('--vert', c.action);
    s.setProperty('--laiton-trait', c.etiquette);
    // Ses couleurs : un fond à peine teinté de la couleur du menu
    s.setProperty('--papier', c.papier || `color-mix(in srgb, ${c.menu} 4%, #F8F8F6)`);
  }

  // ---------------------------------------------------------------- l'écran (dans « Réglages »)
  let boite = null;
  let role = 'menu';
  let minuterie = null;

  function rendre(conteneur) {
    if (conteneur) boite = conteneur;
    if (!boite) return;
    const c = couleursDe(reglages);
    const mini = p => `<span class="mini" aria-hidden="true"><i class="fond-menu"></i><span class="fond-papier"><b class="fond-action"></b><em class="fond-etiquette"></em></span></span>`;
    const palettes = Object.entries(PALETTES).map(([k, p]) => `<button type="button" class="palette" data-couleur-action="palette" data-palette="${k}"
        aria-pressed="${reglages.palette === k}">${mini(p)}<span class="nom">${reglages.palette === k ? '✓ ' : ''}${esc(p.nom)}${k === 'verte' ? ` <small>${MB.th('(d\'origine)')}</small>` : ''}</span></button>`).join('');
    const roles = Object.entries(ROLES).map(([k, nom]) => `<button type="button" class="choix-couleur" data-couleur-action="role" data-role="${k}"
        aria-pressed="${role === k}"><span class="pastille" data-pastille="${k}"></span><span>${esc(nom)}<small>${esc(c[k])}</small></span></button>`).join('');
    boite.innerHTML = `<div class="carte reglage-couleurs">
      <h3 id="couleurs-titre">${MB.th('Les couleurs de l\'écran')}</h3>
      <p class="aide">${MB.th('Elles changent tout de suite. Les couleurs de vos auteurs (rouge, gris, rose) et le rouge des actions dangereuses ne changent jamais.')}</p>
      <div class="palettes" role="group" aria-labelledby="couleurs-titre">${palettes}</div>
      <h4 id="perso-titre">${MB.th('Choisir mes propres couleurs')}${reglages.palette === 'perso' ? ` <span class="choisi">${MB.th('✓ choisies')}</span>` : ''}</h4>
      <div class="perso">
        <div class="choix-roles" role="group" aria-labelledby="perso-titre">${roles}</div>
        <div class="editeur-couleur" role="group" aria-label="${esc(ROLES[role])}">
          <div class="codes">
            <label for="cc-hex">${MB.th('Hexadécimal')}</label>
            <span class="cases"><input id="cc-hex" type="text" maxlength="7" spellcheck="false" autocomplete="off" class="large" aria-describedby="cc-contraste"></span>
            <span id="lbl-rvb">${MB.th('RVB')}</span>
            <span class="cases" role="group" aria-labelledby="lbl-rvb">
              <label class="case-code">${MB.th('R')} <input id="cc-r" type="number" min="0" max="255" step="1" aria-label="${MB.th('Rouge, de 0 à 255')}"></label>
              <label class="case-code">${MB.th('V')} <input id="cc-v" type="number" min="0" max="255" step="1" aria-label="${MB.th('Vert, de 0 à 255')}"></label>
              <label class="case-code">${MB.th('B')} <input id="cc-b" type="number" min="0" max="255" step="1" aria-label="${MB.th('Bleu, de 0 à 255')}"></label>
            </span>
            <span id="lbl-tsl">${MB.th('TSL')}</span>
            <span class="cases" role="group" aria-labelledby="lbl-tsl">
              <label class="case-code">${MB.th('T')} <input id="cc-t" type="number" min="0" max="359" step="1" aria-label="${MB.th('Teinte, de 0 à 359 degrés')}"> °</label>
              <label class="case-code">${MB.th('S')} <input id="cc-s" type="number" min="0" max="100" step="1" aria-label="${MB.th('Saturation, de 0 à 100 %')}"> %</label>
              <label class="case-code">${MB.th('L')} <input id="cc-l" type="number" min="0" max="100" step="1" aria-label="${MB.th('Luminosité, de 0 à 100 %')}"> %</label>
              <label class="nuancier">${MB.th('Choisir sur un nuancier…')}<input id="cc-nuancier" type="color" class="sr"></label>
            </span>
          </div>
          <p class="contraste" id="cc-contraste" aria-live="polite"></p>
        </div>
      </div>
      <div class="actions-form"><button type="button" data-couleur-action="origine"${reglages.palette === 'verte' ? ' disabled' : ''}>${MB.th('Revenir aux couleurs d\'origine')}</button></div>
    </div>`;
    // Les aperçus des palettes et les pastilles : leurs couleurs (pas de style écrit dans la page : la sécurité l'interdit)
    boite.querySelectorAll('.palette').forEach(b => {
      const p = PALETTES[b.dataset.palette];
      const s = b.querySelector('.mini').style;
      s.setProperty('--m-menu', p.menu); s.setProperty('--m-action', p.action);
      s.setProperty('--m-etiquette', p.etiquette); s.setProperty('--m-papier', p.papier);
    });
    boite.querySelectorAll('[data-pastille]').forEach(x => x.style.setProperty('--pastille', c[x.dataset.pastille]));
    remplir(hexEnRvb(c[role]));
  }

  // Remplir les cases d'après une couleur (sauf celle où elle tape)
  function remplir(rvb, sauf = null) {
    if (!rvb || !boite) return;
    const [t, s, l] = rvbEnTsl(rvb);
    const valeurs = { 'cc-hex': rvbEnHex(rvb), 'cc-r': rvb[0], 'cc-v': rvb[1], 'cc-b': rvb[2], 'cc-t': t, 'cc-s': s, 'cc-l': l, 'cc-nuancier': rvbEnHex(rvb).toLowerCase() };
    for (const [id, v] of Object.entries(valeurs)) {
      const champ = document.getElementById(id);
      if (champ && id !== sauf) champ.value = String(v);
    }
    montrerContraste(verifier(role, rvb));
  }

  function montrerContraste(v) {
    const p = document.getElementById('cc-contraste');
    if (!p) return;
    p.classList.toggle('refuse', !v.ok);
    p.innerHTML = v.ok ? MB.th('<strong>✓ Bien lisible</strong> : {texte}.', { texte: esc(v.texte) })
      : MB.th('<strong>✗ Refusée : la couleur de l\'écran n\'a pas changé.</strong> {texte}', { texte: esc(v.texte) });
  }

  // Lire la couleur tapée dans une des cases
  function lire(id) {
    const n = x => { const v = document.getElementById(x).value.trim(); return v === '' ? NaN : Number(v); };
    if (id === 'cc-hex') return hexEnRvb(document.getElementById('cc-hex').value);
    if (id === 'cc-nuancier') return hexEnRvb(document.getElementById('cc-nuancier').value);
    if (['cc-r', 'cc-v', 'cc-b'].includes(id)) {
      const rvb = ['cc-r', 'cc-v', 'cc-b'].map(n);
      return rvb.every(x => Number.isInteger(x) && x >= 0 && x <= 255) ? rvb : null;
    }
    const tsl = ['cc-t', 'cc-s', 'cc-l'].map(n);
    const [t, s, l] = tsl;
    if (![t, s, l].every(Number.isFinite) || t < 0 || t > 360 || s < 0 || s > 100 || l < 0 || l > 100) return null;
    return tslEnRvb([t % 360, s, l]);
  }

  // Une couleur tapée : vérifiée, appliquée tout de suite, puis gardée dans la base (un instant après)
  function changer(id) {
    const rvb = lire(id);
    const p = document.getElementById('cc-contraste');
    if (!rvb) {
      if (p) { p.classList.add('refuse'); p.textContent = MB.t('Couleur incomplète : terminez de la taper.'); }
      return;
    }
    remplir(rvb, id);
    const v = verifier(role, rvb);
    if (!v.ok) return;
    const actuelles = couleursDe(reglages);
    const perso = { menu: actuelles.menu, action: actuelles.action, etiquette: actuelles.etiquette, [role]: rvbEnHex(rvb) };
    reglages = { ...reglages, palette: 'perso', 'couleur-menu': perso.menu, 'couleur-action': perso.action, 'couleur-etiquette': perso.etiquette };
    appliquer();
    // Les pastilles et les codes sous chaque rôle suivent
    const b = boite.querySelector(`[data-pastille="${role}"]`);
    if (b) { b.style.setProperty('--pastille', perso[role]); b.nextElementSibling.querySelector('small').textContent = perso[role]; }
    boite.querySelectorAll('.palette').forEach(x => { x.setAttribute('aria-pressed', 'false'); x.querySelector('.nom').firstChild.textContent = x.querySelector('.nom').firstChild.textContent.replace(/^✓ /, ''); });
    clearTimeout(minuterie);
    minuterie = setTimeout(() => garder(['palette', 'couleur-menu', 'couleur-action', 'couleur-etiquette']), 400);
  }

  async function garder(cles) {
    for (const k of cles) {
      const r = await appeler('changerReglage', k, reglages[k]);
      if (r && r.erreur) { console.error(r.erreur); return; }
    }
  }

  async function choisirPalette(k) {
    clearTimeout(minuterie);
    reglages = { ...reglages, palette: k };
    appliquer();
    const y = window.scrollY;
    rendre();
    window.scrollTo({ top: y });
    const b = boite.querySelector(`.palette[data-palette="${k}"]`) || boite.querySelector('.palette');
    if (b) b.focus({ preventScroll: true });
    await garder(['palette']);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('#reglages-couleurs button[data-couleur-action]');
    if (!b || b.disabled) return;
    if (b.dataset.couleurAction === 'palette') choisirPalette(b.dataset.palette);
    else if (b.dataset.couleurAction === 'origine') choisirPalette('verte');
    else if (b.dataset.couleurAction === 'role') {
      role = b.dataset.role;
      boite.querySelectorAll('.choix-couleur').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      boite.querySelector('.editeur-couleur').setAttribute('aria-label', ROLES[role]);
      remplir(hexEnRvb(couleursDe(reglages)[role]));
    }
  });
  document.addEventListener('input', e => {
    if (e.target.closest('#reglages-couleurs .editeur-couleur')) changer(e.target.id);
  });

  MB.couleurs = { appliquer, rendre, PALETTES, verifier, hexEnRvb, rvbEnHex, rvbEnTsl, tslEnRvb, contraste };
})();
