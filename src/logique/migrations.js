'use strict';
// Les changements de la structure de la base, numérotés. Chacun est joué une seule fois, dans l'ordre,
// à l'ouverture de la base. On n'en modifie JAMAIS un qui a déjà été livré : on en ajoute un nouveau.
// Le numéro de la dernière migration jouée est gardé dans la base (PRAGMA user_version).

module.exports = [
  {
    numero: 1,
    description: 'Départ : son classement (genres, zones, pays), les auteurs, les livres, l\'historique, les réglages',
    sql: `
      CREATE TABLE genres (
        id          INTEGER PRIMARY KEY,
        nom         TEXT    NOT NULL UNIQUE,
        ordre       INTEGER NOT NULL,
        autres_noms TEXT    NOT NULL DEFAULT ''   -- autres façons de l'écrire, séparées par « | »
      );

      CREATE TABLE zones (
        id          INTEGER PRIMARY KEY,
        nom         TEXT    NOT NULL UNIQUE,
        ordre       INTEGER NOT NULL,
        autres_noms TEXT    NOT NULL DEFAULT ''
      );

      -- Le pays de rangement : une case de son étagère, dans une zone.
      CREATE TABLE pays (
        id          INTEGER PRIMARY KEY,
        nom         TEXT    NOT NULL UNIQUE,
        zone_id     INTEGER NOT NULL REFERENCES zones(id),
        ordre       INTEGER NOT NULL,               -- l'ordre dans sa zone
        autres_noms TEXT    NOT NULL DEFAULT ''
      );

      CREATE TABLE auteurs (
        id             INTEGER PRIMARY KEY,
        nom            TEXT NOT NULL UNIQUE,        -- comme dans ses livres : « ZWEIG Stefan »
        nom_complet    TEXT NOT NULL DEFAULT '',    -- comme dans sa feuille « auteurs alpha » (pseudonymes…)
        pays_id        INTEGER REFERENCES pays(id), -- proposé pour ses nouveaux livres
        sexe           TEXT NOT NULL DEFAULT '',    -- H, F, ou O (anonyme, collectif)
        naissance      TEXT NOT NULL DEFAULT '',
        lieu_naissance TEXT NOT NULL DEFAULT '',
        deces          TEXT NOT NULL DEFAULT '',
        lieu_deces     TEXT NOT NULL DEFAULT '',
        nationalite    TEXT NOT NULL DEFAULT ''
      );

      -- La place n° n'est PAS gardée ici : elle est toujours recalculée à partir du classement.
      CREATE TABLE livres (
        id               INTEGER PRIMARY KEY,
        auteur_id        INTEGER NOT NULL REFERENCES auteurs(id),
        titre            TEXT    NOT NULL,
        edition          TEXT    NOT NULL DEFAULT '',  -- sa colonne « REF. » : éditeur, collection, n°, date
        genre_id         INTEGER NOT NULL REFERENCES genres(id),
        genre_detail     TEXT    NOT NULL DEFAULT '',  -- son genre précis (« espionnage », « manuel anglais »)
        pays_id          INTEGER NOT NULL REFERENCES pays(id),
        origine          TEXT    NOT NULL DEFAULT '',  -- sa colonne « ORIGINE AUTEUR » telle quelle
        type             TEXT    NOT NULL CHECK (type IN ('papier', 'numerique', 'envie')),
        date_achat       TEXT,                         -- AAAA-MM-JJ, ou vide si inconnue
        prix_centimes    INTEGER,
        premiere_edition TEXT    NOT NULL DEFAULT '',
        periode          TEXT    NOT NULL DEFAULT '',
        -- L'ordre de ses titres chez un même auteur : souvent pas alphabétique (Balzac dans l'ordre
        -- de La Comédie humaine, les séries par tome). Repris de ses listes à l'import.
        ordre_titre      REAL,
        cree_le          TEXT    NOT NULL,
        modifie_le       TEXT    NOT NULL
      );
      CREATE INDEX livres_auteur ON livres(auteur_id);
      CREATE INDEX livres_rangement ON livres(genre_id, pays_id);

      -- Ce qui a été fait, pour pouvoir le défaire.
      CREATE TABLE historique (
        id      INTEGER PRIMARY KEY,
        quand   TEXT    NOT NULL,
        action  TEXT    NOT NULL,           -- ajout, modification, suppression, import…
        resume  TEXT    NOT NULL,           -- en français, pour elle
        groupe  TEXT,                       -- plusieurs actions défaites ensemble (une pile)
        avant   TEXT,                       -- l'état avant (JSON)
        apres   TEXT,                       -- l'état après (JSON)
        defait  INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE reglages (
        cle    TEXT PRIMARY KEY,
        valeur TEXT
      );
    `,
  },
  {
    numero: 2,
    description: 'La fiche du livre (étape 7) : le résumé (sa 4e de couverture) et ses notes',
    sql: `
      ALTER TABLE livres ADD COLUMN resume TEXT NOT NULL DEFAULT '';         -- sa 4e de couverture, tapée ou collée
      ALTER TABLE livres ADD COLUMN resume_source TEXT NOT NULL DEFAULT '';  -- '' : écrit par elle ; sinon d'où il vient (étape 9)
      ALTER TABLE livres ADD COLUMN notes TEXT NOT NULL DEFAULT '';          -- « Mes notes » : lu, offert par, prêté à…
    `,
  },
  {
    numero: 3,
    description: "Les protège-livres (étape 8) : ses formats de livres, la feuille à imprimer, le format et l'épaisseur de chaque livre",
    sql: `
      -- Ses formats de livres (les mesures d'un livre fermé, en mm) ; « mots » : ce qui le reconnaît dans l'édition
      CREATE TABLE formats (
        id        INTEGER PRIMARY KEY,
        nom       TEXT    NOT NULL,
        hauteur   INTEGER NOT NULL,
        largeur   INTEGER NOT NULL,
        epaisseur INTEGER NOT NULL,
        mots      TEXT    NOT NULL DEFAULT '',
        ordre     INTEGER NOT NULL
      );
      INSERT INTO formats (nom, hauteur, largeur, epaisseur, mots, ordre) VALUES
        ('Poche', 178, 110, 15, 'folio, livre de poche, live de poche, poche, pocket, presses pocket, j''ai lu, 10/18, points, babel, librio, garnier-flammarion, garnier flammarion, gf, fleuve noir, le masque, club des masques, rivages poche, rivages noir, picquier poche, série noire, carré noir, que sais-je, marabout, harlequin, bibliothèque verte, bibliothèque rose', 10),
        ('Grand format', 205, 140, 25, 'gallimard, nrf, seuil, actes sud, albin michel, grasset, laffont, stock, plon, fayard, denoël, flammarion, julliard, presses de la cité, métailié, rivages, serpent à plumes, france loisirs, atlas, hachette, minuit, p.o.l, mercure de france, calmann, belfond, lattès, l''olivier, zulma, liana levi, bourgois, phébus, sabine wespieser, verdier, l''aube, losfeld, quai voltaire', 20),
        ('Bande dessinée', 300, 225, 10, 'dargaud, casterman, dupuis, glénat, soleil, humanoïdes, lombard, delcourt, fluide glacial, albert et rené, albert-rené, futuropolis, bamboo, vents d''ouest', 30);

      -- Sur le livre : le format qu'elle a choisi (NULL : deviné d'après l'édition), l'épaisseur qu'elle a mesurée
      -- (NULL : celle du format), et la date de son dernier protège-livre imprimé
      ALTER TABLE livres ADD COLUMN format_id INTEGER;
      ALTER TABLE livres ADD COLUMN epaisseur_mm INTEGER;
      ALTER TABLE livres ADD COLUMN protege_imprime_le TEXT;

      -- La feuille : les livres à protéger, dans son ordre, avec les retouches de chacun (texte de la tranche, sens…)
      CREATE TABLE feuille_protege (
        id        INTEGER PRIMARY KEY,
        livre_id  INTEGER NOT NULL UNIQUE REFERENCES livres(id) ON DELETE CASCADE,
        ordre     INTEGER NOT NULL,
        retouches TEXT    NOT NULL DEFAULT '{}'
      );
    `,
  },
  {
    numero: 4,
    description: "Les infos d'Internet (étape 9) : l'édition qu'elle a choisie (BnF ou Open Library), gardée sur le livre",
    sql: `
      ALTER TABLE livres ADD COLUMN editeur TEXT NOT NULL DEFAULT '';
      ALTER TABLE livres ADD COLUMN annee_edition INTEGER;
      ALTER TABLE livres ADD COLUMN collection TEXT NOT NULL DEFAULT '';    -- « Folio n° 2 »
      ALTER TABLE livres ADD COLUMN isbn TEXT NOT NULL DEFAULT '';
      ALTER TABLE livres ADD COLUMN pages INTEGER;
      ALTER TABLE livres ADD COLUMN hauteur_cm INTEGER;
      ALTER TABLE livres ADD COLUMN ark_bnf TEXT NOT NULL DEFAULT '';       -- l'identifiant de la notice à la BnF
      ALTER TABLE livres ADD COLUMN infos_source TEXT NOT NULL DEFAULT '';  -- « BnF, …, consulté le 10/12/2026 »
    `,
  },
  {
    numero: 5,
    description: "La fiche de l'auteur enrichie (étape 10) : qui il est et ce qu'il a écrit, trouvés sur Internet",
    sql: `
      ALTER TABLE auteurs ADD COLUMN ark_bnf TEXT NOT NULL DEFAULT '';        -- sa notice à la BnF (elle a choisi : c'est lui)
      ALTER TABLE auteurs ADD COLUMN wikidata TEXT NOT NULL DEFAULT '';       -- « Q7833 »
      ALTER TABLE auteurs ADD COLUMN bio_bnf TEXT NOT NULL DEFAULT '';        -- « Romancier, poète, dramaturge… »
      ALTER TABLE auteurs ADD COLUMN bio_wiki TEXT NOT NULL DEFAULT '';       -- le début de son article Wikipédia
      ALTER TABLE auteurs ADD COLUMN bio_wiki_source TEXT NOT NULL DEFAULT '';
      ALTER TABLE auteurs ADD COLUMN oeuvres TEXT NOT NULL DEFAULT '';        -- ce qu'il a écrit (JSON : titre, année)
      ALTER TABLE auteurs ADD COLUMN infos_le TEXT NOT NULL DEFAULT '';       -- la date de la recherche (« 2026-12-10 »)
    `,
  },
  {
    numero: 6,
    description: 'Sa musique et ses films (étapes 14 à 17, docs/cadrage/12-films-musique.md) : ses albums, ses films, leurs jaquettes',
    sql: `
      -- Ses genres de musique, dans l'ordre de sa feuille « musique » (« HARD », « ROCK », « FRANCE »…)
      CREATE TABLE genres_musique (
        id    INTEGER PRIMARY KEY,
        nom   TEXT    NOT NULL UNIQUE,
        ordre INTEGER NOT NULL
      );

      -- Ses albums, comme dans sa feuille « musique » : genre, artiste, support, album, ses morceaux.
      CREATE TABLE albums (
        id            INTEGER PRIMARY KEY,
        genre_id      INTEGER REFERENCES genres_musique(id),
        artiste       TEXT    NOT NULL DEFAULT '',             -- tel qu'elle l'a écrit (« AC/DC », « GEORGES BRASSENS »)
        titre         TEXT    NOT NULL DEFAULT '',             -- vide : un album sans titre (« - » dans son tableur)
        support       TEXT    NOT NULL DEFAULT '',             -- tel qu'elle l'a noté : « CD », « K7 », « VINYLE33 », « CD 3 » (un coffret)
        morceaux      TEXT    NOT NULL DEFAULT '[]',           -- JSON : [{ "titre": "…", "duree": secondes ou null }]
        type          TEXT    NOT NULL DEFAULT 'possede' CHECK (type IN ('possede', 'envie')),
        date_achat    TEXT,
        prix_centimes INTEGER,
        notes         TEXT    NOT NULL DEFAULT '',
        ordre         REAL,                                    -- son ordre chez un même artiste (sa ligne dans son tableur)
        -- Ce qui vient d'Internet (étape 17), avec sa source
        annee         INTEGER,                                 -- l'année de 1re sortie
        sorte         TEXT    NOT NULL DEFAULT '',             -- « album », « live », « compilation »
        label         TEXT    NOT NULL DEFAULT '',
        musicbrainz   TEXT    NOT NULL DEFAULT '',             -- l'identifiant de l'édition qu'elle a choisie
        infos_source  TEXT    NOT NULL DEFAULT '',
        image         BLOB,                                    -- la jaquette (JPEG, réduite et vérifiée)
        image_source  TEXT    NOT NULL DEFAULT '',             -- « Cover Art Archive, le … », « Votre image, ajoutée le … »
        cree_le       TEXT    NOT NULL,
        modifie_le    TEXT    NOT NULL
      );
      CREATE INDEX albums_artiste ON albums(genre_id, artiste);

      -- Ses films, comme dans ses feuilles « films » et « films animation »
      CREATE TABLE films (
        id                  INTEGER PRIMARY KEY,
        sorte               TEXT    NOT NULL DEFAULT 'film' CHECK (sorte IN ('film', 'animation')),
        groupe              TEXT    NOT NULL DEFAULT '',       -- « CLASSIQUES DISNEY »… (films d'animation)
        realisateurs        TEXT    NOT NULL DEFAULT '[]',     -- JSON : [{ "prenom": "Woody", "nom": "ALLEN" }]
        titre               TEXT    NOT NULL,
        titre_original      TEXT    NOT NULL DEFAULT '',
        annee               INTEGER,
        origine_realisateur TEXT    NOT NULL DEFAULT '',
        origine_film        TEXT    NOT NULL DEFAULT '',
        acteurs             TEXT    NOT NULL DEFAULT '[]',     -- JSON : [{ "nom": "MIA FARROW", "role": "CECILIA" }]
        support             TEXT    NOT NULL DEFAULT '',
        type                TEXT    NOT NULL DEFAULT 'possede' CHECK (type IN ('possede', 'envie')),
        date_achat          TEXT,
        notes               TEXT    NOT NULL DEFAULT '',
        ordre               REAL,                              -- sa ligne dans son tableur
        -- Ce qui vient d'Internet (étape 17), avec sa source
        duree               INTEGER,                           -- en minutes
        genres              TEXT    NOT NULL DEFAULT '',
        scenaristes         TEXT    NOT NULL DEFAULT '',
        compositeurs        TEXT    NOT NULL DEFAULT '',
        recompenses         TEXT    NOT NULL DEFAULT '[]',     -- JSON : [« César du meilleur film étranger », …]
        resume              TEXT    NOT NULL DEFAULT '',
        resume_source       TEXT    NOT NULL DEFAULT '',
        adapte_de           TEXT    NOT NULL DEFAULT '',       -- JSON : { "titre": "…", "auteur": "…" } (pour retrouver le livre)
        wikidata            TEXT    NOT NULL DEFAULT '',
        infos_source        TEXT    NOT NULL DEFAULT '',
        image               BLOB,                              -- l'affiche (JPEG, réduite et vérifiée)
        image_source        TEXT    NOT NULL DEFAULT '',
        cree_le             TEXT    NOT NULL,
        modifie_le          TEXT    NOT NULL
      );
      CREATE INDEX films_ordre ON films(sorte, groupe);
    `,
  },
];
