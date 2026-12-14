# Ma bibliothèque

**[English version](README.md)**

> 🤖 **Fait à 100 % par une IA** · Windows 10 et 11 · Gratuit et libre (GPL-3.0) · Sans compte, sans abonnement, sans mouchard

**Vous ajoutez un livre une seule fois : il se range tout seul à sa place dans *votre* classement, et toutes vos listes et vos comptes se mettent à jour.**

Un logiciel pour une grande bibliothèque à la maison (des milliers de livres, et aussi vos disques et vos films), gardé sur votre PC, dans votre langue. Il a été fait d'abord pour une lectrice de 70 ans et ses 9 700 livres : tout est pensé pour qu'on s'en serve sans aide.

| La liste, dans l'ordre de vos étagères | Ajouter un livre : sa place, avant de valider | Vos chiffres |
|---|---|---|
| ![La liste](docs/captures/fr-liste.png) | ![Ajouter un livre](docs/captures/fr-ajout.png) | ![Mes chiffres](docs/captures/fr-chiffres.png) |

*Les captures montrent la bibliothèque d'exemple (des œuvres anciennes, des achats inventés).*

## Ce qu'il fait

- **Votre classement à vous** : genre → zone → pays → auteur → titre, dans l'ordre que vous choisissez. Chaque livre papier a sa **place n°** sur l'étagère, recalculée toute seule.
- **Ajouter un livre** : sa place et ses voisins s'affichent **avant** de valider. Un auteur connu remplit son pays. « Vouliez-vous dire HUGO Victor ? ». Les doublons sont signalés.
- **Une pile de livres** au retour de la librairie ou de la brocante : ce qui est commun se remplit une fois.
- **Tout se défait** : le bouton « ↶ Défaire » est toujours là.
- **Ne jamais rien perdre** : des sauvegardes toutes seules (à la fermeture, chaque jour, dans le dossier de votre choix), le retour à une sauvegarde, et l'**export vers un tableur** (.ods, .xlsx) : votre porte de sortie.
- **Vos 4e de couverture écrites dans LibreOffice** : chaque texte va dans la fiche de son livre (vos fichiers ne sont pas modifiés) ; « Chercher » trouve aussi un mot dans les résumés.
- **Les fiches** : la fiche d'un livre (son résumé, vos notes), d'un auteur (ce qu'il a écrit, ce que vous avez), d'un film, d'un album, d'un réalisateur, d'un acteur.
- **Vos chiffres** : vos achats, vos genres, vos auteurs… et « Le saviez-vous ? » (la hauteur de vos livres empilés, les anniversaires de vos auteurs…).
- **Votre musique et vos films**, avec leurs jaquettes.
- **Des protège-livres** à imprimer, à la taille de vos livres.
- **Internet, seulement quand vous cliquez** : les infos d'un livre (BnF, Open Library), d'un auteur (Wikipédia, Wikidata), d'un film ou d'un album (Wikidata, MusicBrainz).
- **Pour tout le monde** : 3 tailles de texte, des boutons avec des mots, rien à « enregistrer », des couleurs au choix.

## 🤖 Fait à 100 % par une IA

**Tout le code, tous les tests et tous les documents de ce dépôt ont été écrits par une IA : [Claude Code](https://www.anthropic.com/claude-code) (Anthropic).** Un humain a eu l'idée, a pris les décisions, a essayé chaque version, et l'a installé chez la personne pour qui il a été fait.

Comment ça a été fait (tout est dans le dépôt) :
- **Le cadrage avant le code** (`docs/cadrage/`) : le problème, les personnes, les logiciels qui existent déjà, le parcours, les maquettes, la technique, le plan. Aucune ligne de code avant que le plan soit validé.
- **Les règles pour l'IA** : `CLAUDE.md`.
- **Des tests automatiques** sur une bibliothèque d'exemple (`npm test`, `npm run test:fenetre`), et **un testeur IA** (`.claude/agents/`) qui joue les utilisateurs sans lire le code, à la fin de chaque étape.

Ce que ça veut dire pour vous : le logiciel est fourni **tel quel, sans aucune garantie** (c'est aussi ce que dit la licence), et **sans assistance promise**. Le code et ses commentaires sont écrits en français.

## Installer

1. Téléchargez `Ma-bibliotheque-…-installateur.exe` dans les **[versions (Releases)](../../releases/latest)**.
2. Double-cliquez dessus. Windows affiche sans doute **« Windows a protégé votre ordinateur »** : l'installateur n'est pas signé (un certificat coûte de l'argent chaque année, et ce logiciel est gratuit). Cliquez sur **« Informations complémentaires »**, puis sur **« Exécuter quand même »**.
3. ⚠ **Si Smart App Control est activé** (Sécurité Windows → Contrôle des applications et du navigateur), Windows bloque l'installation, et il n'y a pas de solution gratuite. Ne le désactivez pas à la légère : selon votre version de Windows, il peut être impossible de le réactiver ensuite.

Il s'installe pour vous seul, **sans droits d'administrateur**. Vos données sont dans `%APPDATA%\Ma bibliothèque\`.

## Pour commencer

Au premier lancement, choisissez votre langue, puis :
- **une bibliothèque vide**, avec un classement d'exemple (à changer dans « Mon classement ») ;
- **le modèle de tableur** : un fichier Excel vide (feuilles « Livres », « Musique », « Films »), à remplir puis à importer ; le logiciel montre ce qu'il a compris, ligne par ligne, avant de tout ranger ;
- **vos livres sont dans un autre tableur ?** Le logiciel vous donne **un texte tout prêt pour une IA** (ChatGPT, Claude, Le Chat…) : collez-le avec votre fichier, et l'IA remplit le modèle à votre place. *Votre fichier est alors envoyé à cette IA : c'est vous qui choisissez ; le logiciel, lui, n'envoie rien.*

## Ajouter votre langue

Une langue = **un fichier** (`src/langues/en.json` par exemple) : le texte français à gauche, sa traduction à droite.
1. Copiez `src/langues/en.json` en `pt.json` (le code de votre langue), et traduisez les textes de droite. Un texte tout prêt pour une IA traductrice est dans [`src/langues/TRADUIRE.md`](src/langues/TRADUIRE.md).
2. Dans le logiciel : **« Réglages » → « Langue » → « Ajouter une langue… »**, et choisissez votre fichier. Rien à fabriquer : le logiciel passe dans votre langue et dit ce qui manque (affiché en anglais en attendant).
3. Pour qu'elle soit livrée avec le logiciel, proposez-la ici (une « pull request », ou un fichier joint à un signalement).

Pour vérifier un fichier : `node outils/langue.js verifier C:\chemin\pt.json`.

## Vie privée

- **Pas de compte, pas d'abonnement, aucun mouchard.** Vos données restent sur votre PC (et dans vos sauvegardes).
- **Internet seulement quand vous cliquez**, une demande par seconde au plus, sans votre nom ni votre adresse e-mail. Les sites contactés : `catalogue.bnf.fr`, `data.bnf.fr`, `openlibrary.org`, `*.wikipedia.org`, `www.wikidata.org`, `query.wikidata.org`, `musicbrainz.org`, `coverartarchive.org`, et `api.github.com` / `github.com` pour « Chercher une mise à jour ».
- Le logiciel marche **sans Internet**.

## Fabriquer depuis le code

Il faut [Node.js](https://nodejs.org) 24 ou plus récent, sur Windows.

```powershell
npm ci                  # les paquets (Electron, SheetJS, electron-builder, Playwright)
npm start               # le logiciel
npm test                # les tests de la logique
npm run test:fenetre    # les tests de la vraie fenêtre
npm run apercu          # l'interface dans un navigateur, sur une copie de test (http://localhost:5199)
npm run installateur    # l'installateur, dans dist\
```

## Participer

Les signalements et les propositions sont les bienvenus, **sans promesse de réponse**. Les traductions surtout !

## Licence et crédits

[GPL-3.0-or-later](LICENSE) : vous pouvez utiliser, étudier, modifier et redistribuer ce logiciel ; les copies modifiées doivent rester libres. Le texte de la licence le dit : **sans aucune garantie**.

Crédits : [Electron](https://www.electronjs.org) (MIT), [SheetJS](https://sheetjs.com) (Apache-2.0), [electron-builder](https://www.electron.build) (MIT), [Playwright](https://playwright.dev) (Apache-2.0). Les données d'Internet : la Bibliothèque nationale de France, Open Library, Wikipédia et Wikidata, MusicBrainz et Cover Art Archive (voir [`CREDITS.md`](CREDITS.md)).
