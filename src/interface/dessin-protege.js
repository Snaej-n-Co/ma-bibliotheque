'use strict';
// Le dessin à l'échelle des protège-livres (étape 8), repris de la maquette qui fonctionne (poc/protege-livres.html).
// 1 unité = 1 mm. Le même code sert à l'aperçu à l'écran (réduit) et à l'impression (taille réelle).
// Il marche dans l'écran (MB.dessin) et dans Node pour les tests (module.exports) : la largeur d'un texte est
// mesurée par une fonction donnée (dans l'écran : un canvas ; dans les tests : une estimation).
//
// Un protège-livre, à plat, vu de l'extérieur : rabat | dos du livre (4e) | tranche | devant (1re) | rabat.
// Largeur = 2 rabats + 2 × (largeur du livre + 1 mm) + (épaisseur + 2 mm). Les rabats prennent toute la place qui
// reste sur la feuille ; en dessous de 20 mm, le livre ne tient pas sur cette feuille. Le haut et le bas se replient
// (ou se découpent). Un livre trop grand pour ses feuilles : une étiquette de tranche, plusieurs par feuille.

(function (racine) {
  const PAPIERS = { A4: [297, 210], A3: [420, 297] }; // [largeur, hauteur] en mm, feuille couchée
  const RABAT_MIN = 20;
  const REPLI_MIN = 8;
  const JEU_PLAT = 1;
  const JEU_DOS = 2;
  // Les langues (langue.js) : dans Node par require, dans l'écran par window.MBLangue (chargé avant). Sous les noms
  // trad, car « t » sert déjà de nom de variable plus bas.
  const { t: trad } = typeof module !== 'undefined' && module.exports ? require('./langue') : racine.MBLangue;
  // Les noms des sens sont traduits au moment où on les lit (la langue est choisie après le chargement de ce fichier)
  const SENS = {
    get 'bas-haut'() { return trad('de bas en haut'); },
    get 'haut-bas'() { return trad('de haut en bas'); },
    get horizontal() { return trad('à l\'horizontale'); },
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const r1 = n => Math.round(n * 100) / 100;
  const mm = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
  const cm = n => mm(n / 10);

  // Découper un texte en lignes qui tiennent dans largeurMax (mesurer(texte, taille, gras) → largeur en mm)
  function couper(texte, largeurMax, taille, mesurer, gras = false) {
    const lignes = [];
    let ligne = '';
    for (const m of String(texte).split(/\s+/).filter(Boolean)) {
      const essai = ligne ? `${ligne} ${m}` : m;
      if (!ligne || mesurer(essai, taille, gras) <= largeurMax) ligne = essai;
      else { lignes.push(ligne); ligne = m; }
    }
    if (ligne) lignes.push(ligne);
    return lignes;
  }

  // « CAMUS Albert » → { nom: 'CAMUS', prenom: 'Albert' } ; « Albert Camus » pour le devant ; « CAMUS — L'étranger » pour la tranche
  function nomEtPrenom(auteur) {
    const mots = String(auteur || '').split(/\s+/).filter(Boolean);
    const estNom = m => m === '&' || (m === m.toUpperCase() && /[A-ZÀ-Ý]/.test(m));
    let i = 0;
    while (i < mots.length && estNom(mots[i])) i++;
    return { nom: mots.slice(0, i).join(' ') || String(auteur || ''), prenom: mots.slice(i).join(' ') };
  }
  const capitaliser = s => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (t, a, b) => a + b.toUpperCase());
  function auteurLisible(auteur) {
    if (!auteur || auteur === '-' || /^anonyme$/i.test(auteur)) return '';
    const { nom, prenom } = nomEtPrenom(auteur);
    return [prenom, capitaliser(nom)].filter(Boolean).join(' ');
  }
  function trancheAuto(titre, auteur) {
    const nom = !auteur || auteur === '-' || /^anonyme$/i.test(auteur) ? '' : nomEtPrenom(auteur).nom;
    return nom ? `${nom} — ${titre}` : String(titre);
  }
  // Le format dont la hauteur est la plus proche (à 1,5 cm près) d'une hauteur trouvée sur Internet (en mm)
  function formatParHauteur(formats, hauteurMm) {
    let meilleur = null;
    for (const f of formats) {
      const ecart = Math.abs(f.hauteur - hauteurMm);
      if (ecart <= 15 && (!meilleur || ecart < meilleur.ecart)) meilleur = { f, ecart };
    }
    return meilleur ? meilleur.f : null;
  }
  // Le format le plus proche, même loin (pour le dire, sans le choisir : un protège-livre trop court gâche le papier)
  function formatLePlusProche(formats, hauteurMm) {
    return formats.reduce((m, f) => (!m || Math.abs(f.hauteur - hauteurMm) < Math.abs(m.hauteur - hauteurMm) ? f : m), null);
  }
  // L'épaisseur d'après le nombre de pages : pages × 0,06 mm + 1 mm (relevés : 0,05 à 0,075 mm par page)
  const epaisseurParPages = pages => Math.max(1, Math.min(90, Math.round(pages * 0.06 + 1)));

  const papiersAutorises = reglages => (reglages.papier === 'A4' ? ['A4'] : reglages.papier === 'A3' ? ['A3'] : ['A4', 'A3']);

  /**
   * Tout ce qu'il faut savoir pour dessiner un protège-livre.
   * el : un livre de la feuille ({ livreId, titre, auteur, edition, resume, formatId, devine, epaisseur, retouches })
   */
  function calcul(el, formats, reglages) {
    const r = el.retouches || {};
    const choisi = el.formatId != null ? formats.find(f => f.id === el.formatId) : null;
    // Sinon : d'après la hauteur trouvée sur Internet, puis d'après l'édition
    const parHauteur = !choisi && el.hauteurCm ? formatParHauteur(formats, el.hauteurCm * 10) : null;
    const devine = !choisi && !parHauteur && el.devine ? formats.find(f => f.id === el.devine.id) : null;
    const f = choisi || parHauteur || devine || null;
    const base = { el, f, sourceFormat: choisi ? 'choisi' : parHauteur ? 'hauteur' : devine ? 'devine' : 'aucun', motDevine: devine ? el.devine.mot : null,
      // Une hauteur trouvée sur Internet, mais aucun de ses formats n'a cette hauteur : le plus proche, pour le dire
      proche: !f && el.hauteurCm ? formatLePlusProche(formats, el.hauteurCm * 10) : null };
    if (!f) return base;
    const e = el.epaisseur != null ? el.epaisseur : el.pages ? epaisseurParPages(el.pages) : f.epaisseur;
    const sourceE = el.epaisseur != null ? trad('mesurée par vous') : el.pages ? trad('calculée d\'après ses {n} pages (trouvées sur Internet)', { n: el.pages })
      : trad('celle du format « {format} »', { format: f.nom });
    const plat = f.largeur + JEU_PLAT;
    const dos = e + JEU_DOS;
    const corps = 2 * plat + dos;
    const marge = Number(reglages.marge);
    const essais = {};
    for (const p of ['A4', 'A3']) {
      const [W, H] = PAPIERS[p];
      const rabat = (W - corps) / 2;
      let raison = '';
      if (rabat < RABAT_MIN) raison = trad('la feuille est trop étroite : il faut {besoin} cm de large, elle en a {largeur}', { besoin: cm(corps + 2 * RABAT_MIN), largeur: cm(W) });
      else if (f.hauteur > H - 2 * marge) raison = trad('la feuille est trop basse : le livre fait {hauteur} cm de haut', { hauteur: cm(f.hauteur) });
      essais[p] = { W, H, rabat, ok: !raison, raison };
    }
    const autorises = papiersAutorises(reglages);
    const possibles = autorises.filter(p => essais[p].ok);
    const papier = r.papier && possibles.includes(r.papier) ? r.papier : possibles[0] || null;
    const mode = possibles.length ? (r.mode || 'protege') : 'etiquette';
    return {
      ...base, e, sourceE, plat, dos, corps, essais, autorises, possibles, papier, mode,
      sens: r.sens || reglages.sens,
      texteTranche: r.texteTranche != null ? r.texteTranche : trancheAuto(el.titre, el.auteur),
      titre: r.titre != null ? r.titre : el.titre,
      auteur: r.auteur != null ? r.auteur : auteurLisible(el.auteur),
      avecResume: r.avecResume != null ? r.avecResume : reglages.resume === 'oui',
      // Le texte du dos : raccourci pour ce protège-livre (étape 18 ter), sinon le résumé de la fiche
      resume: r.resumeDos != null ? r.resumeDos : el.resume || '',
      delta: r.delta || 0,
    };
  }

  // Le texte d'une tranche, dans un rectangle de centre (cx, cy), de « epaisseur » de large et « longueur » de haut
  function texteDeTranche(texte, sens, cx, cy, epaisseur, longueur, delta, mesurer) {
    const T = Math.max(1, epaisseur - 2);
    const L = Math.max(1, longueur - 14);
    const facteur = Math.pow(1.12, delta || 0);
    if (!String(texte).trim()) return { svg: '', taille: 0, depasse: false };
    if (sens === 'horizontal') {
      let s = 5;
      let lignes;
      for (let n = 0; n < 60; n++) {
        lignes = couper(texte, T, s, mesurer);
        if (!lignes.some(x => mesurer(x, s) > T) && lignes.length * s * 1.2 <= L) break;
        s *= 0.93;
      }
      s *= facteur;
      lignes = couper(texte, T, s, mesurer);
      const hauteur = lignes.length * s * 1.2;
      const depasse = lignes.some(x => mesurer(x, s) > T + 0.3) || hauteur > L + 0.5;
      const y0 = cy - hauteur / 2 + s * 0.6;
      const svg = lignes.map((x, k) => `<text x="${r1(cx)}" y="${r1(y0 + k * s * 1.2)}" font-size="${r1(s)}" text-anchor="middle" dominant-baseline="central" font-family="Georgia, serif">${esc(x)}</text>`).join('');
      return { svg, taille: s, depasse, lignes };
    }
    const parUnite = mesurer(texte, 1);
    let s = Math.min(6, T / 1.2);
    if (parUnite * s > L) s = L / parUnite;
    s *= facteur;
    const depasse = parUnite * s > L + 0.5 || s * 1.15 > T + 0.5;
    const angle = sens === 'haut-bas' ? 90 : -90;
    const svg = `<text transform="translate(${r1(cx)} ${r1(cy)}) rotate(${angle})" font-size="${r1(s)}" text-anchor="middle" dominant-baseline="central" font-family="Georgia, serif">${esc(texte)}</text>`;
    return { svg, taille: s, depasse, lignes: [String(texte)] };
  }

  // Les alertes sur le texte de la tranche (dépasse, trop petit)
  function alertesTranche(t, sens) {
    if (t.depasse) return [trad('Le texte de la tranche dépasse : raccourcissez-le ou diminuez sa taille.')];
    if (t.taille && t.taille < 2.5) {
      return [sens === 'horizontal'
        ? trad('Le texte de la tranche est très petit (lettres de {taille} mm) : raccourcissez-le, ou écrivez-le dans la longueur.', { taille: mm(t.taille) })
        : trad('Le texte de la tranche est très petit (lettres de {taille} mm) : raccourcissez-le.', { taille: mm(t.taille) })];
    }
    return [];
  }

  /** Le dessin d'un protège-livre. ecran : avec les repères qui ne s'impriment pas. */
  function dessinProtege(c, reglages, ecran, mesurer) {
    const P = c.essais[c.papier];
    const { W, H, rabat } = P;
    const h = c.f.hauteur;
    const y0 = (H - h) / 2;
    const y1 = y0 + h;
    const marge = Number(reglages.marge);
    const replis = reglages.replis === 'oui' && y0 >= REPLI_MIN;
    const xs = [rabat, rabat + c.plat, rabat + c.plat + c.dos, rabat + 2 * c.plat + c.dos];
    const p = [`<rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/>`];
    const alertes = [];
    if (ecran) {
      p.push(`<rect x="0" y="${replis ? 0 : r1(y0)}" width="${W}" height="${replis ? H : h}" fill="#fbf7ee"/>`);
      if (!replis) p.push(`<rect x="0" y="0" width="${W}" height="${r1(y0)}" fill="#eee"/><rect x="0" y="${r1(y1)}" width="${W}" height="${r1(H - y1)}" fill="#eee"/>`);
    }
    // Les plis : à l'écran, toujours ; à l'impression, selon ses réglages
    const pointilles = 'stroke="#9a9a9a" stroke-width="0.3" stroke-dasharray="2 1.5"';
    if (ecran || reglages.plis === 'pointilles') {
      for (const x of xs) p.push(`<line x1="${r1(x)}" y1="0" x2="${r1(x)}" y2="${H}" ${pointilles}/>`);
      if (replis) for (const y of [y0, y1]) p.push(`<line x1="0" y1="${r1(y)}" x2="${W}" y2="${r1(y)}" ${pointilles}/>`);
    } else if (reglages.plis === 'reperes') {
      const t = 'stroke="#777" stroke-width="0.3"';
      for (const x of xs) {
        if (y0 - 2 > marge + 3) p.push(`<line x1="${r1(x)}" y1="${marge}" x2="${r1(x)}" y2="${r1(Math.min(marge + 8, y0 - 2))}" ${t}/><line x1="${r1(x)}" y1="${r1(Math.max(H - marge - 8, y1 + 2))}" x2="${r1(x)}" y2="${H - marge}" ${t}/>`);
      }
      if (replis) for (const y of [y0, y1]) p.push(`<line x1="${marge}" y1="${r1(y)}" x2="${marge + 8}" y2="${r1(y)}" ${t}/><line x1="${W - marge - 8}" y1="${r1(y)}" x2="${W - marge}" y2="${r1(y)}" ${t}/>`);
    }
    if (!replis) { // on découpe en haut et en bas : des traits de coupe aux bords
      const t = 'stroke="#333" stroke-width="0.3"';
      for (const y of [y0, y1]) p.push(`<line x1="${marge}" y1="${r1(y)}" x2="${marge + 10}" y2="${r1(y)}" ${t}/><line x1="${W - marge - 10}" y1="${r1(y)}" x2="${W - marge}" y2="${r1(y)}" ${t}/>`);
    }
    // La tranche
    const cxDos = xs[1] + c.dos / 2;
    const tr = texteDeTranche(c.texteTranche, c.sens, cxDos, y0 + h / 2, c.dos, h, c.delta, mesurer);
    p.push(tr.svg);
    alertes.push(...alertesTranche(tr, c.sens));
    // Le devant (1re de couverture) : l'auteur, puis le titre
    const cxDevant = xs[2] + c.plat / 2;
    const { sA, sT, lignesT, yAuteur } = devant(c, y0, mesurer);
    if (String(c.auteur).trim()) p.push(`<text x="${r1(cxDevant)}" y="${r1(yAuteur)}" font-size="${r1(sA)}" text-anchor="middle" font-family="Georgia, serif">${esc(c.auteur)}</text>`);
    lignesT.forEach((x, k) => p.push(`<text x="${r1(cxDevant)}" y="${r1(yAuteur + 6 + sT * 1.1 + k * sT * 1.2)}" font-size="${r1(sT)}" font-weight="bold" text-anchor="middle" font-family="Georgia, serif">${esc(x)}</text>`));
    // Le dos du livre (4e de couverture) : le résumé, s'il y en a un
    let resumeTrop = 0;
    if (c.avecResume && String(c.resume).trim()) {
      const s = 3.4;
      const pas = s * 1.38;
      const maxL = Math.max(1, Math.floor((h - 36) / pas));
      let lignes = [];
      for (const paragraphe of String(c.resume).split('\n')) lignes.push(...(paragraphe.trim() ? couper(paragraphe, c.plat - 16, s, mesurer) : ['']));
      if (lignes.length > maxL) {
        resumeTrop = lignes.length - maxL; // pour « Raccourcir le texte du dos » (protege-livres.js)
        lignes = lignes.slice(0, maxL);
        lignes[maxL - 1] += ' …';
        alertes.push(trad('Le résumé est trop long pour le dos : il est coupé.'));
      }
      lignes.forEach((x, k) => { if (x) p.push(`<text x="${r1(xs[0] + 8)}" y="${r1(y0 + 20 + k * pas)}" font-size="${s}" font-family="Georgia, serif">${esc(x)}</text>`); });
    }
    // Les repères de l'écran (non imprimés)
    if (ecran) {
      const t = Math.max(4, W / 55); // lisibles à l'écran : 5,4 mm sur l'A4, 7,6 mm sur l'A3
      const yN = Math.min(H - 2, y1 + t * 1.4);
      const noms = [[rabat / 2, trad('rabat')], [xs[0] + c.plat / 2, trad('dos du livre (4e)')], [cxDos, trad('tranche')], [cxDevant, trad('devant (1re)')], [xs[3] + rabat / 2, trad('rabat')]];
      const g = `font-size="${r1(t)}" fill="#6b6b6b" text-anchor="middle" font-family="Segoe UI, sans-serif"`;
      for (const [x, n] of noms) p.push(`<text x="${r1(x)}" y="${r1(yN)}" ${g}>${esc(n)}</text>`);
      p.push(`<text x="${W / 2}" y="${r1(y0 / 2 + t * 0.35)}" ${g}>${esc(replis ? trad('repli du haut ({taille} mm)', { taille: mm(y0) }) : trad('à découper'))}</text>`);
    }
    const taille = ecran ? '' : `width="${W}mm" height="${H}mm"`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${taille} role="img" aria-label="${esc(trad('Protège-livre de {titre}', { titre: c.titre }))}">${p.join('')}</svg>`;
    return { svg, alertes, replis, y0, tranche: tr, resumeTrop };
  }

  // Les tailles du devant : l'auteur sur une ligne, le titre sur 4 lignes au plus
  function devant(c, y0, mesurer) {
    const largeurUtile = c.plat - 16;
    let sA = 5.5;
    while (sA > 2.5 && mesurer(c.auteur, sA) > largeurUtile) sA *= 0.92;
    let sT = 9;
    let lignesT = couper(c.titre, largeurUtile, sT, mesurer, true);
    while (sT > 4 && (lignesT.length > 4 || lignesT.some(x => mesurer(x, sT, true) > largeurUtile))) {
      sT *= 0.92;
      lignesT = couper(c.titre, largeurUtile, sT, mesurer, true);
    }
    return { sA, sT, lignesT, yAuteur: y0 + c.f.hauteur * 0.24, largeurUtile };
  }

  // Le cadre de texte de la tranche, pour LibreOffice : le rectangle de la tranche (debout), et le sens
  function cadreTranche(c, x, y, epaisseur, longueur, mesurer) {
    const t = texteDeTranche(c.texteTranche, c.sens, 0, 0, epaisseur, longueur, c.delta, mesurer);
    if (!t.taille) return null;
    return { type: 'texte', x: x + 0.5, y: y + 7, l: Math.max(1, epaisseur - 1), h: Math.max(1, longueur - 14), texte: t.lignes.join('\n'),
      taille: t.taille, gras: false, rotation: c.sens === 'bas-haut' ? 90 : c.sens === 'haut-bas' ? -90 : 0, align: 'centre' };
  }

  /**
   * Le plan des pages pour « Enregistrer pour retoucher dans LibreOffice » : des lignes (les plis) et des cadres de texte
   * (la tranche, l'auteur, le titre, le résumé), en mm. Une page par protège-livre, puis les feuilles d'étiquettes.
   */
  function planOdg(feuille, formats, reglages, mesurer) {
    const pages = [];
    const etiquettes = [];
    for (const el of feuille) {
      const c = calcul(el, formats, reglages);
      if (!c.f) continue;
      if (c.mode !== 'protege' || !c.papier) { etiquettes.push(c); continue; }
      const { W, H, rabat } = c.essais[c.papier];
      const h = c.f.hauteur;
      const y0 = (H - h) / 2;
      const replis = reglages.replis === 'oui' && y0 >= REPLI_MIN;
      const xs = [rabat, rabat + c.plat, rabat + c.plat + c.dos, rabat + 2 * c.plat + c.dos];
      const formes = xs.map(x => ({ type: 'ligne', x1: x, y1: 0, x2: x, y2: H, style: 'pli' }));
      for (const y of [y0, y0 + h]) formes.push({ type: 'ligne', x1: 0, y1: y, x2: W, y2: y, style: 'pli' });
      const t = cadreTranche(c, xs[1], y0, c.dos, h, mesurer);
      if (t) formes.push(t);
      const d = devant(c, y0, mesurer);
      if (String(c.auteur).trim()) formes.push({ type: 'texte', x: xs[2] + 8, y: d.yAuteur - d.sA * 1.1, l: d.largeurUtile, h: d.sA * 1.6, texte: c.auteur, taille: d.sA, gras: false, rotation: 0, align: 'centre' });
      formes.push({ type: 'texte', x: xs[2] + 8, y: d.yAuteur + 6, l: d.largeurUtile, h: d.lignesT.length * d.sT * 1.25 + 2, texte: c.titre, taille: d.sT, gras: true, rotation: 0, align: 'centre' });
      if (c.avecResume && String(c.resume).trim()) {
        formes.push({ type: 'texte', x: xs[0] + 8, y: y0 + 16, l: c.plat - 16, h: h - 32, texte: String(c.resume), taille: 3.4, gras: false, rotation: 0, align: 'gauche' });
      }
      if (!replis) for (const y of [y0, y0 + h]) formes.push({ type: 'ligne', x1: 0, y1: y, x2: 10, y2: y, style: 'cadre' });
      pages.push({ largeur: W, hauteur: H, nom: c.titre, formes });
    }
    for (const page of pagesEtiquettes(etiquettes, reglages, mesurer)) {
      const [Hp, Wp] = PAPIERS[page.papier];
      const formes = [];
      for (const { c, x, larg, haut } of page.items) {
        const y = Number(reglages.marge) + 4;
        formes.push({ type: 'ligne', x1: x, y1: y, x2: x + larg, y2: y, style: 'cadre' }, { type: 'ligne', x1: x + larg, y1: y, x2: x + larg, y2: y + haut, style: 'cadre' },
          { type: 'ligne', x1: x + larg, y1: y + haut, x2: x, y2: y + haut, style: 'cadre' }, { type: 'ligne', x1: x, y1: y + haut, x2: x, y2: y, style: 'cadre' });
        const t = cadreTranche(c, x, y - 4, larg, haut + 8, mesurer);
        if (t) formes.push(t);
      }
      pages.push({ largeur: Wp, hauteur: Hp, nom: trad('Étiquettes de tranche'), formes });
    }
    return pages;
  }

  // Les étiquettes de tranche, plusieurs par page (feuille debout)
  function pagesEtiquettes(liste, reglages, mesurer) {
    if (!liste.length) return [];
    const marge = Number(reglages.marge);
    const papier = papiersAutorises(reglages)[0];
    const [Hp, Wp] = PAPIERS[papier]; // debout : on échange
    const pages = [];
    let courante = [];
    let x = marge + 4;
    const fin = () => { if (courante.length) pages.push(courante); courante = []; x = marge + 4; };
    for (const c of liste) {
      const larg = c.dos;
      const haut = Math.min(c.f.hauteur - 10, Hp - 2 * marge - 8);
      if (x + larg > Wp - marge - 4) fin();
      courante.push({ c, x, larg, haut });
      x += larg + 5;
    }
    fin();
    return pages.map(items => {
      const p = [`<rect x="0" y="0" width="${Wp}" height="${Hp}" fill="#fff"/>`];
      for (const { c, x: xi, larg, haut } of items) {
        const yi = marge + 4;
        p.push(`<rect x="${r1(xi)}" y="${yi}" width="${r1(larg)}" height="${r1(haut)}" fill="none" stroke="#555" stroke-width="0.3"/>`);
        p.push(texteDeTranche(c.texteTranche, c.sens, xi + larg / 2, yi + haut / 2, larg, haut + 8, c.delta, mesurer).svg);
      }
      return {
        papier, paysage: false, nb: items.length, items,
        svg: ecran => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wp} ${Hp}" ${ecran ? '' : `width="${Wp}mm" height="${Hp}mm"`} role="img" aria-label="${esc(trad('Étiquettes de tranche'))}">${p.join('')}</svg>`,
      };
    });
  }

  // Une étiquette seule, agrandie à l'écran
  function dessinEtiquette(c, reglages, mesurer) {
    const papier = papiersAutorises(reglages)[0];
    const haut = Math.min(c.f.hauteur - 10, PAPIERS[papier][0] - 2 * Number(reglages.marge) - 8);
    const t = texteDeTranche(c.texteTranche, c.sens, 10 + c.dos / 2, 10 + haut / 2, c.dos, haut + 8, c.delta, mesurer);
    const svg = `<svg class="etiquette-seule" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(c.dos + 20)} ${r1(haut + 20)}" role="img" aria-label="${esc(trad('Étiquette de tranche de {titre}', { titre: c.titre }))}"><rect x="0" y="0" width="${r1(c.dos + 20)}" height="${r1(haut + 20)}" fill="#fff"/><rect x="10" y="10" width="${r1(c.dos)}" height="${r1(haut)}" fill="#fbf7ee" stroke="#555" stroke-width="0.3"/>${t.svg}</svg>`;
    return { svg, papier, haut, alertes: alertesTranche(t, c.sens), tranche: t };
  }

  // La page d'essai : un trait de 10 cm, un carré de 5 cm, le bord blanc de l'imprimante
  function pageEssai(reglages, ecran) {
    const W = 297;
    const H = 210;
    const m = Number(reglages.marge);
    const f = 'font-family="Segoe UI, sans-serif"';
    const p = [`<rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/>`,
      `<rect x="${m}" y="${m}" width="${W - 2 * m}" height="${H - 2 * m}" fill="none" stroke="#999" stroke-width="0.3" stroke-dasharray="2 1.5"/>`,
      `<text x="${W / 2}" y="28" font-size="7" text-anchor="middle" font-weight="bold" ${f}>${esc(trad('Page d\'essai : mesurez avec une règle'))}</text>`];
    const x0 = 98.5;
    const yT = 62;
    p.push(`<line x1="${x0}" y1="${yT}" x2="${x0 + 100}" y2="${yT}" stroke="#000" stroke-width="0.6"/>`);
    for (let k = 0; k <= 10; k++) p.push(`<line x1="${x0 + k * 10}" y1="${yT - (k % 5 ? 2.5 : 4.5)}" x2="${x0 + k * 10}" y2="${yT}" stroke="#000" stroke-width="0.4"/><text x="${x0 + k * 10}" y="${yT + 6}" font-size="3.5" text-anchor="middle" ${f}>${k}</text>`);
    p.push(`<text x="${W / 2}" y="${yT + 15}" font-size="5" text-anchor="middle" ${f}>${esc(trad('Ce trait doit mesurer exactement 10 cm.'))}</text>`);
    const xV = 40;
    const yV = 70;
    p.push(`<line x1="${xV}" y1="${yV}" x2="${xV}" y2="${yV + 100}" stroke="#000" stroke-width="0.6"/>`);
    for (let k = 0; k <= 10; k++) p.push(`<line x1="${xV}" y1="${yV + k * 10}" x2="${xV + (k % 5 ? 2.5 : 4.5)}" y2="${yV + k * 10}" stroke="#000" stroke-width="0.4"/>`);
    p.push(`<text x="${xV + 7}" y="${yV + 52}" font-size="4" ${f}>${esc(trad('10 cm aussi'))}</text>`);
    p.push(`<rect x="205" y="95" width="50" height="50" fill="none" stroke="#000" stroke-width="0.5"/><text x="230" y="152" font-size="4" text-anchor="middle" ${f}>${esc(trad('un carré de 5 cm de côté'))}</text>`);
    p.push(`<text x="${W / 2}" y="${H - 22}" font-size="4.2" text-anchor="middle" ${f}>${esc(trad('S\'il ne mesure pas 10 cm : dans la fenêtre d\'impression, choisissez « Échelle : 100 % » ou « Taille réelle », jamais « Ajuster ».'))}</text>`);
    p.push(`<text x="${W / 2}" y="${H - 15}" font-size="4.2" text-anchor="middle" ${f}>${esc(trad('Le cadre en pointillés est à {marge} mm du bord : s\'il est coupé, l\'imprimante a un bord blanc plus large (à changer dans les Réglages).', { marge: m }))}</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${ecran ? '' : `width="${W}mm" height="${H}mm"`} role="img" aria-label="${esc(trad('Page d\'essai'))}">${p.join('')}</svg>`;
  }

  /**
   * Les pages à imprimer, groupées par papier et par sens de la feuille (chaque groupe : une impression) :
   * [{ papier, paysage, pages: [svg…], livreIds: […], quoi: 'protege' | 'etiquettes' }]
   */
  function impressions(feuille, formats, reglages, mesurer) {
    const groupes = new Map();
    const etiquettes = [];
    for (const el of feuille) {
      const c = calcul(el, formats, reglages);
      if (!c.f) continue;
      if (c.mode === 'protege' && c.papier) {
        const k = `${c.papier}-paysage`;
        if (!groupes.has(k)) groupes.set(k, { papier: c.papier, paysage: true, quoi: 'protege', pages: [], livreIds: [] });
        const g = groupes.get(k);
        g.pages.push(dessinProtege(c, reglages, false, mesurer).svg);
        g.livreIds.push(el.livreId);
      } else {
        etiquettes.push(c);
      }
    }
    const res = [...groupes.values()].sort((a, b) => (a.papier < b.papier ? -1 : 1));
    const pe = pagesEtiquettes(etiquettes, reglages, mesurer);
    if (pe.length) {
      res.push({ papier: pe[0].papier, paysage: false, quoi: 'etiquettes', pages: pe.map(x => x.svg(false)), livreIds: etiquettes.map(c => c.el.livreId) });
    }
    return res;
  }

  const DESSIN = {
    PAPIERS, RABAT_MIN, REPLI_MIN, SENS, calcul, formatParHauteur, formatLePlusProche, epaisseurParPages, texteDeTranche, dessinProtege, pagesEtiquettes, dessinEtiquette, pageEssai,
    impressions, planOdg, auteurLisible, trancheAuto, papiersAutorises, couper, mm, cm,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DESSIN;
  else racine.MB.dessin = DESSIN;
})(typeof window !== 'undefined' ? window : globalThis);
