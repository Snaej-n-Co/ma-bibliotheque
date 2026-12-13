# 13. La version publique sur GitHub : cadrage court

> *Version publiée : ce document parle de l'utilisatrice d'origine sans la nommer.*
> Statut : **validé le 11/12/2026** (« Oui, validé »), avec la recherche sur les logiciels proches ajoutée le même jour. **On commence après le 13/12** : rien ne change pour sa version d'ici là. Maquettes : `13-maquettes-version-publique.html` (à ouvrir en double-cliquant), 7 écrans.
> Version courte du skill `demarrer-projet` : personas, parcours, maquettes, technique, plan. Les hypothèses sont marquées **(hypothèse)** : corrige ce qui ne va pas.
> C'est un changement de direction : jusqu'ici, « un logiciel privé, fait pour une seule personne » (`01-brief.md`). **Rien ne change pour elle** : sa version devient la version publique, en français, avec ses données et son classement.

## Ce que tu as demandé, et tes réponses du 11/12/2026

> « pour les mises à jour on peut faire un système avec GitHub ? »
> puis : « j'aimerais déposer tout le code pour que d'autres personnes puissent l'utiliser, en spécifiant bien que c'est un projet full IA, et qui explique comment l'installer »

1. **Pour qui : pas forcément des francophones.** Chacun doit pouvoir **ajouter facilement sa langue**.
2. **Quand : ça ne presse pas.** Après le 13/12, sans toucher à sa version d'ici là.
3. **Comment on commence : une bibliothèque vide, et un tableur vide (le « modèle »)** pour remplir le logiciel. **Et un texte tout prêt pour une IA**, qui transforme le fichier de la personne au format du modèle.
4. **Ce qu'on publie** : le code, les tests (sur un faux tableur), le README, la méthode IA (les règles pour Claude, l'agent testeur, le cadrage **anonymisé**). **Jamais** : ses données, ta famille, les notes sur ses livres, les affiches et les jaquettes.
5. **La licence : GPL-3.0** (« c'est un logiciel gratuit » : les copies modifiées doivent rester libres).
6. **Ton identité : ton compte GitHub « Snaej-n-Co »**, avec l'e-mail masqué de GitHub. Ni ton nom réel, ni ton e-mail.
7. **Le suivi : « fourni tel quel »**, sans assistance promise. Les gens peuvent signaler un problème ; tu réponds si tu veux.
8. **Les mises à jour : du même dépôt**, avec un bouton « Chercher une mise à jour » et ta signature. Sa version du 13/12 reste sans bouton ; **la 1.1 s'installe une fois par la clé USB** (par la proche qui l'avait installée), ensuite tout passe par le bouton.

## Ce que le dépôt contient aujourd'hui (constaté le 11/12/2026)

**On ne peut pas le publier tel quel.** On fait un **nouveau dépôt propre**, avec un historique neuf.

| Ce qui pose problème | Où | Ce qu'on fait |
|---|---|---|
| **Une adresse e-mail personnelle** dans chaque enregistrement | l'historique Git (263 fichiers suivis) | Un historique neuf, avec l'e-mail masqué de GitHub. L'ancien est gardé chez toi, dans un seul fichier, hors du dépôt |
| **Elle, ta famille, son installation** | `CLAUDE.md`, `README.md`, `02-personas.md`, les fiches d'installation | Un `CLAUDE.md` public (le projet et ses règles) et un fichier privé à côté, exclu de Git. Le cadrage public est anonymisé |
| **Ses livres** (titres, auteurs, comptes) | les notes du testeur, l'analyse de son fichier, le POC, certains tests | Ces notes restent privées. Les tests passent sur un **faux tableur d'exemple** |
| **Son vrai tableur**, lu par les tests et l'aperçu | `test/aide.js`, `reprise.test.js`, `outils/apercu.js`, `outils/importer.js` | Les tests sur son fichier ne tournent que s'il est là (chez toi) ; sinon, l'exemple |
| **Des affiches et des jaquettes** (droit d'auteur) et des textes de Wikipédia | 89 réponses d'Internet enregistrées (`test/internet/`) | Ré-enregistrées sur des œuvres anciennes, libres de droits ; les images remplacées par de petites images faites par nous ; les sources et licences notées |
| **Son tableur dans l'installateur** | `package.json` (`extraResources`) | L'installateur public ne contient aucun tableur. Celui pour elle reste chez toi |
| « Logiciel privé, fait pour une seule personne » ; « (logiciel prive) » | `package.json`, le transport Internet | La licence, l'adresse du dépôt |
| **L'import ne comprend que la mise en page de son tableur** (18 feuilles, X / N / O) | `src/import/` | Il reste, pour elle. On ajoute **l'import du modèle**, pour tout le monde |
| **Tous les textes sont écrits en français dans le code** | environ **2 000 textes** (estimation : 199 dans la page, les autres dans le JavaScript) | Ils vont dans des **fichiers de langue** |

## Pour qui (les personas de la version publique)

- **Karim, 41 ans, le proche débrouillard (persona principal).** Il cherche un logiciel pour la grande bibliothèque de sa mère (ou la sienne), trouve le dépôt par un forum ou un ami, télécharge et installe sur un PC portable Windows 11. Il **convertit le tableur de sa mère avec une IA**. Ses freins : l'avertissement de Windows à l'installation, retaper 3 000 lignes, un logiciel abandonné. Ce qui le fait revenir : ça marche sans compte, les sauvegardes, l'export (la porte de sortie).
- **Elle, 70 ans (l'étalon, inchangée).** La lectrice pour qui tout a été fait. **Rien ne doit changer pour elle** : sa langue, ses données, son classement, ses gestes. Elle reçoit les mises à jour publiques.
- **Ingrid, 68 ans, Allemande (l'étalon dans une autre langue).** Comme elle, mais en allemand, avec des euros et un papier A4. Elle commence avec une bibliothèque vide et ajoute ses livres un par un. Tout doit être dans sa langue, **sans un mot de français**.
- **Ana, 29 ans, traductrice bénévole.** Elle veut le logiciel en portugais. Elle n'est pas développeuse. Elle a besoin d'un fichier à traduire, d'une façon de **l'essayer sans rien fabriquer**, et de savoir ce qui manque.
- **Léo, 34 ans, développeur, curieux de l'IA.** Il lit le dépôt pour voir comment un projet « 100 % IA » est fait : le cadrage, les règles pour Claude, les tests, l'agent testeur. Il proposera peut-être une correction. Son frein : **le code est écrit en français** (les noms et les commentaires) ; le README le dit.

## La promesse (publique)

« Vous ajoutez un livre une seule fois : il se range tout seul à sa place dans **votre** classement, et toutes vos listes et vos comptes se mettent à jour. **Gratuit, sans compte, sans Internet obligatoire, dans votre langue.** »

Ce qu'aucun autre ne fait (`03-concurrents.md`, relevé le 09/12/2026) : **un classement à plusieurs niveaux dans l'ordre choisi par la personne, avec une place n° sur l'étagère qui se recalcule toute seule.**

## Les logiciels proches, vus pour la version publique (relevé le 11/12/2026)

Complète `03-concurrents.md`, sous l'angle des langues et de l'import. « nv » = non vérifié.

| Solution | Ce qui compte ici |
|---|---|
| **Tellico** (GPL, Windows et Linux, 4.3.1 du 14/11/2026) | Importe du CSV en associant chaque colonne à un champ, et les fichiers de GCstar, Data Crow, Goodreads, LibraryThing… Pas d'Excel ni d'ODS en direct [T1] |
| **Data Crow** (GPLv3, 5.3.2 du 10/12/2026) | 9 langues dont le français ; un installateur Windows de **542 Mo** [T2] |
| **BiblioteQ** (BSD-3, Windows, 2026.11.20) | 14 langues ; import CSV ; fait pour des établissements (prêts) [T3] |
| **Calibre** (GPL-3, 9.20 du 04/12/2026) | Une vingtaine de langues, **traduites par des bénévoles sur Transifex** ; livres numériques seulement [T4] |
| **Book Collector (CLZ)** | Import CSV avec association des colonnes ; **abonnement** (prix lus par un moteur de recherche, à confirmer) [T5] |
| **LibraryThing** (web, gratuit depuis 2020) | **Un fichier CSV modèle** pour l'import ; export Excel ; un compte obligatoire [T6] |
| **Libib** (web, gratuit jusqu'à 5 000 articles, Pro 9 $/mois) | **L'import exige un ISBN** : les lignes sans identifiant sont ignorées [T7] |
| **Inventaire.io** (AGPL-3, très actif) | **Traduit par des bénévoles sur Weblate** ; en ligne, avec un compte, sans classement personnel [T8] |
| Disparus ou en doute | Delicious Library (fermé fin novembre 2024) ; Readerware (site redirigé, nv) ; GCstar (site officiel en erreur, version Windows seulement chez des tiers, nv) |

**Ce qu'on reprend** (des mécaniques seulement) : un **modèle à télécharger depuis l'écran d'import** (LibraryThing) ; plus tard, **associer une colonne inconnue à une case** en voyant les premières lignes (Tellico, CLZ) et **lire les exports de Goodreads, LibraryThing ou Babelio** (Tellico, Inventaire).

**Où ce logiciel se distingue** : le classement personnel et la place n° ; **les livres sans ISBN s'importent** (ses vieux livres, et ceux des autres) ; local, sans compte, sans abonnement, sans limite ; pensé pour une personne âgée (gros texte, mots simples, tout se défait) ; un installateur de 126 Mo (Data Crow : 542 Mo).

Sources : [T1] tellico-project.org et docs.kde.org (import) ; [T2] sourceforge.net/projects/datacrow ; [T3] github.com/textbrowser/biblioteq ; [T4] calibre-ebook.com/whats-new ; [T5] collectorz.com (manuel Windows v15, Book Connect) ; [T6] blog.librarything.com (2020, 2016) et librarything.com/more/import ; [T7] libib.com/pricing et support.libib.com ; [T8] codeberg.org/inventaire/inventaire.

## Les principes

1. **Rien ne change pour elle.** Sa version est la version publique. Ses données ne quittent jamais son PC.
2. **Jamais une donnée privée en ligne.** Un dépôt neuf, et une **vérification automatique** avant chaque publication (dans `npm test`).
3. **Une langue = un fichier.** Ajouter la sienne sans programmer, et l'essayer sans rien fabriquer.
4. **Commencer sans tout retaper** : le modèle de tableur, et le texte pour une IA.
5. **Les règles de toujours** : gratuit, sans compte, aucun mouchard ; Internet seulement quand on clique (les mises à jour aussi) ; tout se défait ; les sauvegardes et l'export.
6. **Un README honnête** : fait à 100 % par une IA, sans garantie, et les avertissements de Windows expliqués.

## Les parcours

### Karim installe le logiciel pour sa mère (le principal)
1. Le README → « Télécharger » → la dernière version (« Releases ») → `Installer Ma bibliothèque 1.1.exe`.
2. Windows affiche « Windows a protégé votre ordinateur » (l'installateur n'est pas signé) : le README montre, avec une image, « Informations complémentaires » → « Exécuter quand même ». **Si Smart App Control est activé, l'installation est bloquée, sans solution gratuite** : le README le dit dès le début.
3. Premier lancement : **la langue de Windows est proposée** (« Deutsch ? English ? Français ? »), puis **« Comment voulez-vous commencer ? »** (écran 1 des maquettes) :
   - « Avec une bibliothèque vide » (un classement d'exemple, à changer dans « Mon classement ») ;
   - « J'ai rempli le modèle de tableur » → l'import ;
   - « Mes livres sont dans un autre tableur » → préparer le modèle (écran 2).
4. Puis, comme pour elle : où garder les sauvegardes, puis la petite visite.

### Karim convertit le tableur de sa mère avec une IA
1. « Mes livres sont dans un autre tableur » → **« Enregistrer le modèle vide… »** et **« Copier le texte pour une IA »** (écran 2).
2. Il ouvre l'IA de son choix (ChatGPT, Claude, Le Chat…), colle le texte et joint son fichier. **Un avertissement le dit avant** : « Votre fichier sera envoyé à cette IA. Le logiciel, lui, n'envoie rien. »
3. L'IA rend un fichier au format du modèle, avec une feuille « À vérifier » pour les lignes douteuses.
4. « Importer mon tableur » → **le rapport** (écran 3) : combien de lignes dans son fichier, combien rangées, lesquelles sont refusées et pourquoi, les totaux par genre à comparer. Une sauvegarde est faite avant ; **« Défaire l'import »**.

### Ingrid commence vide, en allemand
Premier lancement en allemand → « Mit einer leeren Bibliothek » → un classement d'exemple (Romane, Krimis…, des pays nommés en allemand) → elle ajoute ses livres un par un, comme elle. Les dates, les nombres et les euros s'écrivent à l'allemande.

### Ana ajoute le portugais
1. Dans le dépôt, le dossier des langues : `en.json` (ou `fr.json`), et **un texte pour une IA traductrice** (`TRADUIRE.md`) : elle traduit avec ou sans IA.
2. Dans le logiciel installé : **« Réglages » → « Langue » → « Ajouter une langue… »** → elle choisit son `pt.json` (écran 4).
3. Le logiciel passe en portugais et dit : « Português : 97 % traduit. 41 textes manquent : ils s'affichent en anglais. » avec la liste.
4. Elle l'envoie au dépôt (une « pull request », ou un fichier joint à un signalement). Tu l'ajoutes si tu veux.

### Elle reçoit la 1.1, puis les suivantes par le bouton
- **La 1.1** : la proche qui l'avait installée la met par la clé USB, par-dessus la 1.0 (ses données restent, une sauvegarde est faite avant).
- **Ensuite** : tu lui dis par téléphone : « Aide » → **« Chercher une mise à jour »** (écran 5) → « La version 1.2 est prête : voici ce qui change » → **« Installer »** → sauvegarde, téléchargement, vérification de ta signature, le logiciel se ferme, s'installe et se rouvre → « C'est fait : version 1.2 ».

### Léo lit comment c'est fait
Le README → « Fait à 100 % par une IA » → le cadrage anonymisé, les règles pour Claude (`CLAUDE.md`), l'agent testeur, les tests (écran 6).

## Les fonctionnalités

| Indispensable pour publier | Juste après | Plus tard |
|---|---|---|
| **Les textes dans des fichiers de langue** : tous les écrans, l'aide, les messages, l'export, le modèle, « Le saviez-vous ? » (tous) | **Le papier « Letter » et « Tabloid »** pour les protège-livres (Amérique du Nord) (Karim) | **Mac et Linux** (Electron le permet ; à tester) (Léo) |
| **Le français et l'anglais** au départ, le choix de la langue au premier lancement et dans « Réglages » ; les dates, les nombres et la monnaie selon la langue (Ingrid) | **D'autres langues**, apportées par des bénévoles (Ana) | **Les langues de droite à gauche** (arabe, hébreu) |
| **Ajouter une langue par un fichier**, sans rien fabriquer ; ce qui manque s'affiche en anglais, et la liste en est donnée ; le texte pour une IA traductrice (Ana) | **Les tests sur GitHub** à chaque envoi (gratuit pour un dépôt public) (Léo) | **Une bibliothèque nationale par pays** (comme la BnF pour la France) (Ingrid) |
| **Le premier lancement d'un nouveau venu** : vide avec un classement d'exemple, le modèle de tableur, son import avec le rapport, le texte pour une IA (Karim) | **Une page de présentation** (GitHub Pages, gratuit) (Karim) | **Le code en anglais** (les noms et les commentaires) (Léo) |
| **Internet dans sa langue** : Wikipédia et Wikidata dans la langue choisie ; la BnF pour le français ; Open Library, MusicBrainz et Cover Art Archive pour tous (Ingrid) | Le lot 2 de la refonte et les MINEURS laissés pour elle (elle) | **Lire les exports de Goodreads, LibraryThing, Babelio** (Karim) |
| **Les mises à jour par le bouton**, signées par toi (elle, Karim) | | |
| **Le nettoyage** : le faux tableur d'exemple, les tests sans ses données, la vérification « rien de privé » (toi) | **Associer une colonne inconnue à une case** à l'import, en voyant les premières lignes (Karim) | **Une plateforme de traduction** (Hosted Weblate, offre « Libre ») si des bénévoles arrivent (Ana) |
| **Le README** (anglais et français), la licence GPL-3.0, les crédits, des captures sur l'exemple (Karim, Léo) | | |

## Les situations de la vraie vie

- **Windows bloque l'installateur** : SmartScreen → le README explique, avec une image. Smart App Control activé → bloqué ; le README le dit **avant** le téléchargement.
- **Un tableur mal rempli** : le rapport liste chaque ligne refusée, avec sa raison (« ligne 214 : pas d'auteur »). Rien n'est rangé si aucune ligne n'est bonne. Une sauvegarde est faite avant ; l'import se défait.
- **L'IA perd ou invente des lignes** : le texte lui demande de tout garder, de ne rien inventer, de mettre le douteux dans « À vérifier » et de donner ses totaux. **Le rapport compare** : « Votre fichier : 3 214 lignes ; rangées : 3 198 ; refusées : 16. »
- **Un fichier de langue incomplet** : les textes manquants s'affichent en anglais (puis en français). **Un fichier cassé** est refusé avec un message clair ; le logiciel ne plante jamais.
- **Un fichier de langue piégé** : ses textes sont toujours affichés **comme du texte**, jamais comme une page (la règle de ce qui vient d'Internet).
- **Une mise à jour coupée** (plus d'Internet, PC éteint) : rien n'est installé, l'ancienne version marche, la sauvegarde est faite.
- **Une fausse mise à jour** (compte GitHub piraté) : sans ta signature, elle est refusée. **Une version plus ancienne** est refusée aussi.
- **GitHub change ou ferme** : le logiciel marche toujours ; les mises à jour passent par un fichier (clé USB, ou téléchargé).
- **Quelqu'un demande de l'aide, en anglais** : le README dit « sans assistance promise ». Tu réponds si tu veux.
- **Une proposition de code** : tu l'acceptes si tu veux (avec Claude, qui la relit et la teste). Rien n'est promis.

## Le choix technique

### Les langues
- **Un fichier par langue** : `src/langues/en.json`… **Changé en le faisant (11/12/2026)** : il n'y a pas de `fr.json` ni de clés inventées : **le texte français écrit dans le code est la clé** (comme gettext). `MB.t('Mes livres')` donne « Mes livres » en français et « My books » si `en.json` dit `"Mes livres": "My books"`. Avantages : le français ne peut pas changer par erreur (prouvé par les 311 tests), et un traducteur voit la phrase d'origine. Les variables (`{titre}`, `{n}`) et les pluriels (`"{n} livre|{n} livres": { "one": …, "other": … }`, par `Intl.PluralRules`). La liste de tous les textes : `src/langues/textes.json` (2 017 textes).
- **Dans la page** : `MB.t('Le texte', { n })` dans le JavaScript (`MB.th` pour du HTML) ; le texte écrit dans `index.html` est traduit au lancement (les morceaux entre balises, et les attributs `title`, `aria-label`, `placeholder`, `alt`). **Dans la logique** (les messages d'erreur, l'export, le rapport) : le même module (`src/interface/langue.js`). Les dates : `src/interface/dates.js`.
- **Les langues ajoutées** : copiées dans `%APPDATA%\Ma bibliothèque\langues\` par « Ajouter une langue… ». Un texte qui manque → l'anglais, puis le français. Les textes sont toujours insérés **comme du texte**.
- **Pour les traducteurs** : `npm run langue -- verifier pt` (les textes qui manquent, ceux en trop, les variables cassées) ; un test vérifie que `fr.json` et `en.json` ont les mêmes clés ; `TRADUIRE.md`, le texte pour une IA traductrice. **Aussi un tableur à 3 colonnes** (clé, anglais, traduction), que le logiciel sait lire et écrire avec SheetJS : plus simple qu'un JSON pour quelqu'un qui n'est pas développeur **(hypothèse)**.
- **Pas de plateforme de traduction au départ.** Plus tard, si des bénévoles arrivent : **Hosted Weblate, offre « Libre »**, gratuite pour un projet public sous licence libre (la GPL-3.0 convient ; offres payantes à partir de 47 € HT par mois, relevé le 11/12/2026). Les fichiers restent dans le dépôt : c'est la porte de sortie. Crowdin demande un projet actif depuis au moins 3 mois.
- **La langue proposée au premier lancement** : `app.getPreferredSystemLanguages()` (les langues de Windows, dans l'ordre), conseillée par la documentation d'Electron.
- **`Intl.DisplayNames` marche dans l'Electron du projet** (45.6.2, essayé le 11/12/2026) : en français, DE → « Allemagne » ; en allemand, FR → « Frankreich ».
- **Les dates, les nombres, la monnaie** : `Intl.DateTimeFormat` et `Intl.NumberFormat` dans la langue choisie. **La monnaie** : un réglage (proposée d'après la région de Windows ; la sienne : €).
- **Le classement d'exemple** : les genres et les zones dans le fichier de langue ; **les pays nommés par `Intl.DisplayNames`** (codes ISO rangés par zone dans `zones.js`). Ils sont enregistrés comme du texte, comme les siens : **aucune migration de sa base**.
- **Ce qui dépend des mots** : les duels de « Le saviez-vous ? » (chats / chiens, amour / mort…) cherchent des mots **donnés par le fichier de langue** ; un duel sans mots dans une langue ne s'affiche pas. Le format deviné d'après l'édition (« Folio », « Livre de poche ») ne marche que pour les éditeurs français ; ailleurs, on demande.

### Le premier lancement d'un nouveau venu
- **Sans tableur de départ** dans l'installateur : la langue, puis « Comment voulez-vous commencer ? » (3 choix), puis les sauvegardes et la petite visite (traduite).
- **Avec son tableur de départ** (son installateur à elle) : **rien ne change**.

### Le modèle de tableur et son import
- **Le modèle** est fabriqué par le logiciel, **dans la langue choisie** (SheetJS) : un `.xlsx` (Excel, et LibreOffice l'ouvre aussi), avec 4 feuilles : « Livres », « Musique », « Films », « Comment remplir » (une ligne d'exemple par feuille). Il est aussi dans le dépôt (`modele/`).
  - **Livres** : Titre*, Auteur* (NOM Prénom), Genre*, Pays*, Zone, Sorte* (papier / numérique / à acheter), Date d'achat, Prix, Édition, Collection, Année, ISBN, Résumé, Mes notes.
  - **Musique** : Genre*, Artiste*, Album*, Support, Année, Morceaux (un par ligne dans la case).
  - **Films** : Titre*, Réalisateur (Prénom NOM), Année, Titre original, Pays, Groupe, Acteurs (« Prénom NOM (rôle) », un par ligne), Sorte (je l'ai / à acheter), Date d'achat, Prix.
  - (* = obligatoire.) **Le modèle porte un numéro de version**, pour que les vieux fichiers restent lisibles.
- **Les titres de colonnes sont reconnus dans toutes les langues installées** : un modèle rempli en anglais s'importe dans le logiciel en français.
- **L'import** : dans une base de travail, puis le rapport, puis **il remplace tout en une fois, après une sauvegarde** (le même code que « Reprendre mon tableur à jour » : `remplacerPar`). Avertissement si la bibliothèque n'est pas vide **(hypothèse)**.
- **L'ordre du classement** : les genres et les pays dans l'ordre où ils apparaissent dans le fichier **(hypothèse)** ; on le change ensuite dans « Mon classement ». Les titres d'un auteur : de A à Z.

### Le texte pour une IA (la conversion)
- Dans le logiciel (« Copier le texte pour une IA ») et dans le dépôt (`modele/`), **dans la langue choisie**.
- Il décrit les colonnes du modèle et les règles : l'auteur en « NOM Prénom », les valeurs permises pour « Sorte », les dates, **garder toutes les lignes, ne rien inventer**, mettre le douteux dans « À vérifier », donner les totaux à la fin.
- **Le logiciel ne contacte aucune IA** : pas de clé, pas de compte, 0 €. C'est la personne qui choisit d'envoyer son fichier, et l'écran le lui dit avant.

### Internet selon la langue
- **Wikipédia** dans la langue choisie (sinon l'anglais) ; **Wikidata** : la langue choisie, puis « mul », puis l'anglais ; **la BnF** pour le français seulement **(hypothèse)** ; **Open Library, MusicBrainz, Cover Art Archive** pour tous.
- **Le nom du logiciel envoyé aux sites** devient `Ma-bibliotheque/1.1 (+https://github.com/Snaej-n-Co/ma-bibliotheque)` : Wikimédia et MusicBrainz demandent un moyen de contact, et l'adresse du dépôt en est un. **Toujours sans nom de personne ni e-mail.**
- Une demande par seconde au plus, comme aujourd'hui.

### Les mises à jour
- **« Aide » → « Chercher une mise à jour »** (Internet seulement quand on clique) → l'API de GitHub (`api.github.com/repos/Snaej-n-Co/ma-bibliotheque/releases/latest`) → le fichier `mise-a-jour.json` de la dernière version : le numéro, **ce qui change** (dans chaque langue), l'empreinte de l'installateur et **ta signature**.
- Le logiciel **vérifie ta signature** (Ed25519, avec `node:crypto`, **sans paquet**), télécharge l'installateur, **vérifie son empreinte**, fait une sauvegarde, puis lance l'installateur sans question et se rouvre (l'option de relance d'electron-builder : **à vérifier**).
- **Ta clé de signature** : sur ton PC, **hors du projet**, plus une copie sur une clé USB. **Jamais dans Git.** Si tu la perds : la mise à jour suivante s'installe à la main, avec une nouvelle clé.
- `npm run preparer-mise-a-jour` signe et prépare les fichiers ; **tu les déposes toi-même sur GitHub** (sur le site ; ou avec l'outil `gh`, si tu acceptes de l'installer).
- Une version plus ancienne ou égale est refusée.

### Le dépôt public et le nettoyage
- **Le dossier reste le même** (les réglages de Claude, l'aperçu, tes habitudes). L'ancien historique est gardé dans **un seul fichier** (`git bundle`) dans `prive/` ; puis un historique neuf, au nom de « Snaej-n-Co », avec l'e-mail masqué de GitHub (`…@users.noreply.github.com`). **Je te demanderai avant de remplacer l'historique.**
- **`prive/`** (exclu de Git) : le cadrage d'origine, les notes du testeur, l'analyse de son fichier, le fichier privé pour Claude (elle, ta famille, son installation), la configuration de son installateur à elle.
- **`docs/cadrage/`** public : anonymisé (« l'utilisatrice d'origine, 70 ans », sans liens de famille ni données).
- **Le faux tableur d'exemple** : environ 200 livres anciens, libres de droits (Hugo, Verne, Austen, Tolstoï…), quelques albums et films, fabriqué par un script (`outils/exemple.js`). L'aperçu et les tests s'en servent ; **les tests sur son vrai fichier ne tournent que s'il est là** (c'est déjà le cas de `test/aide.js`).
- **`outils/verifier-public.js`** (lancé par `npm test`) : refuse tout fichier suivi par Git qui contient son nom de fichier, une adresse e-mail personnelle ou un mot d'une liste privée (gardée dans `prive/` ; sans elle, la vérification est sautée).
- **`package.json`** : la licence `GPL-3.0-or-later`, l'adresse du dépôt ; l'installateur public **sans** `extraResources`.
- **`LICENSE`** (le texte de la GPL-3.0) et **`CREDITS.md`** : Electron (MIT), SheetJS (Apache-2.0), electron-builder (MIT), Playwright (Apache-2.0), et les sources d'Internet.

### Le README
- **En anglais (`README.md`) et en français (`README.fr.md`)** **(hypothèse)** : la page d'accueil d'un dépôt est lue par tout le monde.
- **Ce qu'il contient** :
  - ce que fait le logiciel, avec 3 captures sur l'exemple ;
  - **« Fait à 100 % par une IA »** : Claude Code (Anthropic) a écrit tout le code, les tests et les documents ; toi : l'idée, les décisions, les essais ; la méthode (cadrage, tests, agent testeur) ; les limites, honnêtement ;
  - **l'installation** : Windows 10 ou 11, sans droits d'administrateur, l'avertissement de Windows avec une image, Smart App Control ;
  - **pour commencer** : vide, le modèle, le texte pour une IA ;
  - **ajouter sa langue** ;
  - **la vie privée** : pas de compte, aucun mouchard, Internet seulement quand on clique, la liste des sites contactés ;
  - **les sauvegardes et l'export** (la porte de sortie) ;
  - **fabriquer depuis le code** : Node.js, `npm ci`, `npm start`, `npm test` ;
  - **participer** (sans promesse), **la licence**, **les crédits**.

### Les droits
- **GPL-3.0-or-later.** Compatible avec Electron (MIT) et SheetJS (Apache-2.0). Le texte de la licence dit : « sans aucune garantie ».
- **Le code écrit par une IA** : en France comme aux États-Unis, une œuvre doit avoir un auteur humain pour être protégée. **La licence reste utile** : elle dit clairement ce qui est permis. (À savoir ; **non vérifié par un juriste**.)
- **Le nom « Ma bibliothèque »** : un nom courant ; le nom du dépôt est à vérifier sur GitHub (`ma-bibliotheque`).

### Ce que ça coûte : 0 €
GitHub est gratuit pour un dépôt public, et les « Releases » aussi (l'installateur fait environ 126 Mo). **Pas de certificat de signature** (il est payant chaque année) : d'où l'avertissement de Windows.

### Ce qui coûtera cher à changer plus tard
- **Les clés des fichiers de langue** : les traductions des bénévoles en dépendent.
- **Les colonnes du modèle** : les fichiers des gens en dépendent (d'où son numéro de version).
- **Ta clé de signature** : perdue, il faut une installation à la main.
- **L'adresse du dépôt** : elle est dans le logiciel, pour les mises à jour.

## Le plan

Chaque étape finit par quelque chose d'utilisable. « Fini » = les tests passent (avec et sans son vrai fichier), le testeur ne trouve aucun BLOQUANT ni IMPORTANT, les textes sont relus. **Ton essai : une seule fois, avant la publication** (comme pour la V1). Le testeur joue aussi Karim, Ingrid et Ana.

| Étape | Ce qu'on peut faire à la fin |
|---|---|
| **P1. Le nettoyage, sans rien changer à l'écran** | L'aperçu et les tests marchent sur le faux tableur d'exemple ; la vérification « rien de privé » passe ; `prive/` existe |
| **P2. Les textes dans un fichier de langue (le français)** — la plus grosse : environ 2 000 textes | Rien ne change à l'écran (les mêmes tests, les mêmes captures) ; tout le texte est dans `fr.json` |
| **P3. L'anglais et le choix de la langue** | Tout le logiciel en anglais ; les dates, les nombres et la monnaie ; Internet dans la langue ; « Ajouter une langue… », la vérification et `TRADUIRE.md` |
| **P4. Le premier lancement d'un nouveau venu** | Commencer vide, avec un classement d'exemple ; le modèle ; son import avec le rapport ; le texte pour une IA |
| **P5. Les mises à jour** | Sur ton PC : de la 1.1 à la 1.2 par le bouton, **par-dessus la version précédente** (la règle) ; une fausse mise à jour est refusée |
| **P6. Le README et la méthode** | Le README (anglais et français), la licence, les crédits, le cadrage anonymisé, le `CLAUDE.md` public ; tout est relu |
| **P7. La publication** (avec ton accord, à ce moment-là) | Tu crées le dépôt ; l'historique neuf ; l'envoi ; la version 1.1 signée ; un essai d'installation sur un Windows vierge (le « Bac à sable Windows », si tu acceptes de l'activer) ; puis **sa 1.1 par la clé USB** |

**Pour elle** : sa prochaine installation par la clé USB sera **cette 1.1 publique** (avec le bouton), sauf urgence. Les MINEURS laissés pour elle peuvent y entrer.

## À valider

1. Les personas (Karim, elle, Ingrid, Ana, Léo) et la promesse.
2. Le README **en anglais et en français**.
3. **Le français et l'anglais** au départ ; les autres langues par des bénévoles.
4. L'import du modèle **remplace tout** (après une sauvegarde et un avertissement), et le classement suit l'ordre du fichier.
5. La BnF pour le français seulement.
6. Le dossier reste le même, avec un historique neuf (l'ancien gardé dans `prive/`).
7. Le plan P1 à P7, avec ton essai une seule fois, avant la publication.
