# Ma bibliothèque

Réponds en **français**, simplement : le porteur du projet est débutant / intermédiaire. Réponses courtes et directes.

> Ce fichier est public (il montre comment une IA a construit ce logiciel). Le contexte privé du porteur du projet — l'utilisatrice d'origine, son installation, ses données — est dans un fichier à part, jamais publié, importé ici s'il existe :
> @prive/CLAUDE-prive.md

## Le projet en bref

- **La promesse** : « Vous ajoutez un livre une seule fois : il se range tout seul à sa place dans votre classement, et toutes vos listes et vos comptes se mettent à jour. »
- **D'abord pour une personne** : une lectrice de 70 ans, sur son PC Windows, avec environ 9 760 livres dans un tableur. **Elle reste l'étalon** : tout est réglé pour elle (gros texte, mots simples, tout se défait, rien à « enregistrer »).
- **Puis pour tout le monde** (version publique, `docs/cadrage/13-version-publique.md`) : gratuit (GPL-3.0), sans compte, **dans plusieurs langues** ; une bibliothèque neuve commence vide (classement d'exemple) ou par **le modèle de tableur** (avec un texte tout prêt pour une IA) ; les mises à jour se font par un bouton, **signées**.
- **Fait à 100 % par une IA** (Claude Code) : l'IA écrit le code, les tests et les documents ; le porteur du projet décide, essaie et valide.

## Les règles de travail

- **Une étape à la fois**, dans l'ordre de `docs/cadrage/08-plan.md`. Une grosse nouveauté repasse d'abord par un cadrage court (`docs/cadrage/`, comme 09 à 13) : rien n'est codé avant sa validation.
- **« Fini »** = les tests passent (`npm run test:tout`), le testeur (`.claude/agents/testeur-ma-bibliotheque.md`, au plus 3 passes) ne trouve aucun BLOQUANT ni IMPORTANT, les textes sont relus ; le porteur du projet fait un essai à la fin d'un lot.
- **Git** : un enregistrement par étape finie, message clair en français, sans lignes d'attribution.
- **Toujours demander avant** : d'installer quoi que ce soit (paquets npm, logiciels), de dépenser, de créer un compte ou une clé, de supprimer un fichier qu'on n'a pas créé, **d'envoyer quoi que ce soit en ligne** (GitHub compris). Budget : 0 €.
- **Jamais de secret dans les fichiers.** La clé privée qui signe les mises à jour reste hors du projet.
- **Rien de privé dans ce qui est publié** : les données réelles, les notes de test sur ses livres, le contexte privé vont dans `prive/` (exclu de Git, avec son propre historique local). `outils/verifier-public.js` (lancé par `npm test`) refuse un tableur, une base, une adresse e-mail ou un mot de `prive/mots-interdits.txt`.
- **Si une décision du cadrage change** : mettre à jour le document concerné et la date dans `docs/cadrage/README.md`.

## Les décisions techniques (détails dans `docs/cadrage/06-technique.md` et `13-version-publique.md`)

- **Electron**, interface HTML/CSS/JS **sans framework** ; **SQLite** par `node:sqlite` ; **SheetJS** pour les tableurs ; **electron-builder** (NSIS, pour une seule personne, sans droits d'administrateur) ; tests `node --test` et **Playwright**. Aucun autre paquet.
- **Sécurité Electron** : `contextIsolation`, `sandbox`, pas de `nodeIntegration`, une liste fermée de fonctions (`src/logique/api.js`) ; tout ce qui vient d'Internet (ou d'un fichier de langue) est affiché comme du texte ; aucun mouchard ; Internet seulement quand on clique, une demande par seconde au plus.
- **Les données** : la base dans `%APPDATA%\Ma bibliothèque\bibliotheque.sqlite` ; des **migrations numérotées** qu'on ne modifie jamais ; la place n° n'est jamais enregistrée (toujours recalculée) ; un historique pour « ↶ Défaire » ; des sauvegardes par la fonction de SQLite (à la fermeture, chaque jour, avant chaque import, restauration ou mise à jour).
- **Les langues** : **le texte français écrit dans le code est la clé**. Tout texte visible passe par `MB.t / MB.th / MB.tn / MB.tnh` (écran) ou `t / tn` (logique, `require('…/interface/langue')`), avec un texte **littéral** et des `{variables}`. `th` pour du HTML (le texte est échappé ; seuls `<b> <i> <strong> <em> <br>` restent). Les dates et les nombres : `src/interface/dates.js`, `MBLangue.nombre`, `MBLangue.prix` (la monnaie). Un fichier par langue : `src/langues/<code>.json` ; `node outils/langue.js liste | verifier en | oublis`. Après avoir ajouté des textes : `node outils/langue.js liste`, puis traduire ce qui manque dans `en.json` (`verifier en`).
- **Les mises à jour** : « Aide » → « Chercher une mise à jour » ; l'annonce `mise-a-jour.json` est signée (Ed25519, `node:crypto`) ; `node outils/mise-a-jour.js cle | preparer | verifier` ; `versions.json` dit ce qui change.

## Où trouver quoi

- `docs/cadrage/` : tout le cadrage (version publiée, anonymisée). `13-version-publique.md` : la version publique.
- `src/main/` : la fenêtre Electron (`main.js`), le pont (`preload.js`), l'import dans un processus à part (`processus-import.js`).
- `src/logique/` : la base et ses migrations, le classement et la place n°, les livres, les sauvegardes, l'export, les auteurs, « Mon classement », les statistiques, « Le saviez-vous ? », la musique, les films, les personnes, Internet, les images, les protège-livres, les langues (`langues.js`), les zones et les pays (`zones.js`), les mises à jour (`mise-a-jour.js`, `cle-publique.js`), ce que l'écran peut demander (`api.js`).
- `src/import/` : l'import du tableur d'origine (sa mise en page à elle), **le modèle de tableur** (`modele.js`), remplir une bibliothèque (`remplir.js`).
- `src/internet/` : le seul passage vers Internet (`transport.js`), la BnF, Open Library, Wikipédia, Wikidata, MusicBrainz, le téléchargement d'une mise à jour (`telecharger.js`).
- `src/interface/` : l'écran ; `langue.js` (le moteur des langues), `dates.js`, `outils.js`, `app.js` (la liste, les onglets, « Défaire »), les écrans (`formulaire.js`, `pile.js`, `fiche-livre.js`, `musique.js`, `films.js`, `reglages.js`, `langues.js`, `modele.js` (le premier lancement d'un nouveau venu), `mise-a-jour.js`…).
- `src/langues/` : `en.json`, `textes.json` (la liste de tous les textes), `TRADUIRE.md`.
- `test/` : `exemple/` (la bibliothèque d'exemple), `logique/` et `fenetre/` (les tests publics), `internet/` (des réponses d'Internet enregistrées sur l'exemple). Les tests sur le tableur d'origine sont dans `prive/test/` (lancés aussi quand ce dossier est là).
- `outils/` : `apercu.js`, `tests.js`, `langue.js`, `verifier-public.js`, `mise-a-jour.js`, `captures.js`, `internet.js`, `importer.js`, `prive.js`, `icone.js`.

## Les commandes (dans PowerShell : `npm.cmd` au lieu de `npm`)

- `npm start` : le logiciel. `npm run apercu` : l'interface dans le navigateur, sur une copie de test (`-- --exemple`, `-- --langue en`, `-- --premier-lancement`).
- `npm test` (logique), `npm run test:fenetre` (la vraie fenêtre), `npm run test:tout`, `npm run test:internet` (les vraies sources répondent-elles ?).
- `npm run installateur` : l'installateur public (`dist\`). `npm run installateur:elle` : celui de l'utilisatrice d'origine (configuration privée).
- `node outils/captures.js fr|en` : les captures du README. `node outils/verifier-public.js --tout` : rien de privé, avant une publication.
