# 8. Plan de construction et de test

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Rédigé le 09/12/2026. Objectif d'origine : **fin janvier 2027**, la version installée chez elle (voir `01-brief.md`). **Avancé au 13/12/2026 par ta décision du 09/12/2026.** Les dates sont des **hypothèses** : on les revoit à la fin de chaque étape.
> Règle : **chaque étape finit par quelque chose d'utilisable**, que tu peux essayer toi-même, sur ses vraies données.
> **Changé le 09/12/2026, avec tes réponses** (détails dans `09-ajouts.md`) :
> - **l'installation chez elle se fait le dimanche 13/12/2026, par une proche**, sans toi ;
> - elle démarre avec **son fichier du 09/12/2026** ; une **petite visite** au premier lancement lui explique comment reprendre son tableur à jour ;
> - **l'installateur d'abord** (étape 6, le 10/12), puis 4 ajouts : la fiche du livre (7), les protège-livres (8), Internet (9), la fiche de l'auteur (10) ;
> - **ce qui n'est pas fini et testé le samedi 12/12 ne part pas** : il viendra dans une mise à jour (étape 12) ;
> - l'ancienne étape 7 (imprimer ses listes) devient la 12 ; l'ancienne étape 8 (Internet) est reprise dans la nouvelle étape 9.

## Avant de commencer

1. **Tu valides ce plan**, puis tu crées toi-même le fichier de validation (voir en bas de page).
2. **On déménage le projet** (`/demenager-projet`) dans `le dossier du projet`. On y prépare Git, le `CLAUDE.md` du projet et l'agent testeur. Le vrai code se fait dans une **nouvelle session ouverte dans ce dossier**.
3. **Ton accord pour installer les paquets du projet** : `electron`, `electron-builder`, SheetJS et `playwright` (pour les tests). Rien d'autre sans te demander.
4. **À vérifier chez elle**, avant l'installation (étape 11, le 13/12 ; ta proche le vérifie en premier, et si possible avant) : l'état de **Smart App Control** (voir `06-technique.md`). Pendant cette visite, tu peux aussi lui poser les questions ouvertes :
   - la colonne X / N / O ;
   - est-ce que le n° correspond à la place sur l'étagère ;
   - le lieu d'achat dans une pile ;
   - les prêts ;
   - son prénom pour la fiche persona.
5. **Ses vraies données ne vont jamais dans Git** : le dossier `docs/cadrage/donnees/` est exclu. Les tests utilisent **une copie** de son fichier.

## Les étapes

| # | À la fin, on peut… | Contenu | Date visée **(hypothèse)** |
|---|---|---|---|
| 1 | **Ouvrir le logiciel sur ton PC et voir ses 9 764 vrais livres, dans l'ordre de son classement** | La fenêtre Electron, la base SQLite avec ses migrations. L'import de son `.ods` (livres et auteurs), avec un fichier de correspondances que tu valides (« policier » + « espionnage » → « policier espionnage »…). La liste par classement avec la place n°, les 3 filtres, la recherche, la liste par auteur, la taille du texte | 18/12/2026 |
| 2 | **Ajouter, modifier, supprimer un livre, et tout défaire** | Le formulaire du POC 1 : aperçu de la place, auteur connu qui remplit le pays, doublons, « Vouliez-vous dire ». Aussi « Je l'ai acheté », l'historique, le bouton « ↶ Défaire » sur plusieurs actions. Tout est enregistré dès « Ranger » | 23/12/2026 |
| 3 | **Entrer une pile de livres au retour de brocante** | Les 3 écrans de la pile (ce qui est commun, un livre, la fin dans l'ordre des étagères), et « Défaire toute la pile » | 08/01/2027 |
| 4 | **Ne jamais rien perdre** | Les sauvegardes automatiques (à la fermeture et chaque jour, vers le dossier choisi et en local) et leur restauration. L'export vers un tableur (`.ods` et `.xlsx`). Le brouillon repris après une coupure. Une seule fenêtre ouverte à la fois | 15/01/2027 |
| 5 | **Gérer ses auteurs, son classement et ses comptes** | La fiche auteur. « Mon classement » : genres, zones et pays, avec « Monter » / « Descendre » et l'aperçu de l'effet. Les récapitulatifs genre × pays pour ses 3 listes | 22/01/2027 |
| 6 | ✅ **Installer le logiciel sur un PC et le démarrer seul** (finie le 09/12/2026) (l'ancienne étape 6, préparée avant les ajouts) | L'installateur `Setup.exe` (NSIS). Le premier lancement : **sa bibliothèque de départ** (son fichier du 09/12/2026, déjà contrôlé : 9 764 livres et les mêmes totaux), le choix du dossier de sauvegarde, et **la petite visite** (chercher, ajouter, défaire, les sauvegardes, et « Reprendre mon tableur à jour »). « **Reprendre mon tableur à jour** » : l'import de son fichier le plus récent depuis le logiciel, avec une sauvegarde avant et le contrôle des totaux en mots simples. Le rapport de dépannage. **La fiche d'installation pour une proche** (Smart App Control d'abord) et la fiche papier « comment faire » pour elle. Essayé sur ton PC | 10/12/2026 |
| 7 | ✅ **Ouvrir la fiche d'un livre** (finie le 10/12/2026) *(ajout)* | Un clic sur le titre ; la place et les voisins ; le résumé (la 4e de couverture) et « Mes notes », tapés ou collés ; « Revenir à ma liste » au même endroit ; la migration n° 2 | 10/12/2026 |
| 8 | ✅ **Imprimer des protège-livres** (finie le 10/12/2026 ; le fichier pour LibreOffice vérifié dans un vrai LibreOffice) *(ajout)* | « Réglages » (ses formats, son imprimante A4 ou A3 et la page d'essai, le sens de l'écriture par défaut) ; le format deviné d'après l'édition ; l'onglet « Protège-livres » : la feuille, l'aperçu à l'échelle, les retouches (dont **le sens de l'écriture, pour chaque protège-livre**), les étiquettes de tranche, l'impression, le fichier pour LibreOffice | 11/12/2026 |
| 9 | ✅ **Chercher les infos d'un livre sur Internet** (finie le 10/12/2026) *(ajout ; c'était l'étape 8 « juste après »)* | La BnF puis Open Library ; elle choisit son édition ; l'écran avant / après ; le résumé avec sa source ; sans Internet, le bouton grisé | 11/12/2026 |
| 10 | ✅ **Voir ce qu'un auteur a écrit et ce qu'elle en a** (finie le 10/12/2026) *(ajout)* | « Qui est-il ? » ; « Ce qu'il a écrit » (data.bnf.fr + Wikidata) avec ce qu'elle a ; « + Liste d'envies » ; gardé sur son PC | 12/12/2026 |
| 10 bis | ✅ **Une interface plus claire** (lot 1 de la refonte, fini le 10/12/2026) *(ajout validé le 10/12/2026, `10-refonte-interface.md`)* | Le menu à gauche (souvent en haut, rarement en bas) ; « Chercher » et « + Ajouter » toujours en haut ; la liste qui commence en haut de l'écran ; « ↶ Défaire » dans le menu ; « Ajouter un livre » avec sa place toujours visible à côté ; « Sauvegardes » rangé ; l'écran « Aide » ; **les couleurs de l'écran** dans « Réglages » (5 palettes, ses propres couleurs en hexadécimal, RVB ou TSL, avec un garde-fou de lisibilité) | 10/12/2026 |
| 11 | **L'installer chez elle** | **Le 12/12** : le testeur avant l'installation, ton essai complet (les ajouts et l'installateur), un dernier `Setup.exe` avec ce qui est fini, la clé USB (FAT32) et la fiche pour une proche. **Le 13/12** : ta proche installe chez elle, en suivant la fiche | 13/12/2026 |
| 12 | *Juste après :* **la mise à jour 1.1** | Ce qui n'était pas prêt le 12/12 ; imprimer la liste d'une pile et la liste d'envies (l'ancienne étape 7, avec l'impression de l'étape 8) ; le lot 2 de la refonte (la fiche du livre, les récapitulatifs et les protège-livres au même style ; peut-être « Mes auteurs ») ; l'écran Aide est déjà fait (refonte). La mise à jour est d'abord essayée sur ton PC par-dessus la version installée chez elle | décembre 2026 – janvier 2027 |
| 13 | ✅ **Voir les statistiques de sa bibliothèque** (finie le 10/12/2026) *(ajout validé le 10/12/2026, `11-statistiques.md`)* | Le menu « Mes statistiques » ; 4 cases (sa collection, ce qu'il reste à acheter, ce qu'elle a dépensé, son panier moyen) ; ses achats par année, et mois par mois pour une année ; ses genres, ses zones, ses auteurs ; auteures et auteurs ; quelques curiosités | 10/12/2026 (juste après le lot 1 de la refonte) |
| 13 bis | ✅ **Le saviez-vous ?** (finie le 10/12/2026) *(ajout validé le 10/12/2026, `11-statistiques.md` : d'abord prévu pour la 1.1, avancé à ta demande)* | En haut de « Mes statistiques », une petite bêtise calculée sur ses livres (la tour de ses livres, les arbres, les anniversaires de ses auteurs…), une nouvelle à chaque ouverture, qu'on peut faire défiler ; les duels mis en scène comme un match (chats contre chiens…) | 10/12/2026 |
| 14 | ✅ **Voir et retrouver sa musique** (finie le 10/12/2026 ; le menu réorganisé : « Mes chiffres ») *(ajout validé le 10/12/2026, `12-films-musique.md`)* | La migration n° 6 ; l'import de sa feuille « musique » (254 albums) ; « Ma musique » : genre → artiste → album, ses morceaux ; « Chercher » (artiste, album, morceau) ; l'export | avant le 13/12 si possible |
| 15 | ✅ **Voir et retrouver ses films** (finie le 10/12/2026) | L'import de ses 2 feuilles de films (442 + 126) ; « Mes films » : par réalisateur, ses 3 groupes d'animation ; la fiche d'un film ; « Chercher » (titre, réalisateur, acteur) ; l'export | avant le 13/12 si possible |
| 16 | ✅ **Ajouter, modifier, supprimer, défaire** un album ou un film (finie le 10/12/2026) | Les formulaires ; les doublons ; « Je l'ai acheté » ; « ↶ Défaire » | avant le 13/12 si possible |
| 16 bis | ✅ **La fiche d'une personne** (ajoutée et finie le 10/12/2026, ta demande) | Un clic sur un réalisateur, un acteur ou un artiste : son œuvre dans ce qu'elle a ; « ← Revenir » pas à pas | avant le 13/12 si possible |
| 17 | ✅ **Chercher les infos et la jaquette sur Internet** (finie le 10/12/2026) | Wikidata + Wikipédia (un film, son résumé, son affiche) ; MusicBrainz + Cover Art Archive (un album, ses morceaux, sa jaquette) ; l'avant / après ; la source et la date ; les jaquettes vérifiées et gardées sur son PC | avant le 13/12 si possible ; sinon dans la 1.1 |

| P1 | ✅ **Le nettoyage, sans rien changer à l'écran** (fini le 11/12/2026) *(version publique, validée le 11/12/2026, `13-version-publique.md`)* | Le faux tableur d'exemple ; l'aperçu et les tests dessus (son vrai fichier seulement s'il est là) ; les réponses d'Internet ré-enregistrées, sans images protégées ; la vérification « rien de privé » ; le dossier `prive/` | après le 13/12 (ça ne presse pas) |
| P2 | ✅ **Tous les textes dans un fichier de langue** (fini le 11/12/2026 : 1 895 textes, 311 tests verts sans rien changer en français) (le français) | Environ 2 000 textes sortis du code ; rien ne change à l'écran | après P1 |
| P3 | ✅ **Le logiciel en anglais, et le choix de la langue** (fini le 11/12/2026) | `en.json` ; les dates, les nombres, la monnaie ; Internet dans la langue ; « Ajouter une langue… », la vérification, le texte pour une IA traductrice | après P2 |
| P4 | ✅ **Le premier lancement d'un nouveau venu** (fini le 11/12/2026) | Vide avec un classement d'exemple ; le modèle de tableur et son import avec le rapport ; le texte pour une IA | après P3 |
| P5 | ✅ **Les mises à jour par le bouton** (fini le 11/12/2026, sans la clé : elle est fabriquée à l'étape P7) | « Aide » → « Chercher une mise à jour » ; ta signature ; la sauvegarde avant ; essayé sur ton PC par-dessus la version précédente | après P4 |
| P6 | ✅ **Le README et la méthode** (fini le 11/12/2026) | Le README (anglais et français), la licence GPL-3.0, les crédits, le cadrage anonymisé, le `CLAUDE.md` public | après P5 |
| P7 | **La publication** (avec ton accord, à ce moment-là) | Ton essai ; tu crées le dépôt ; l'historique neuf ; la version 1.1 signée ; un essai sur un Windows vierge ; puis **sa 1.1 par la clé USB** | quand c'est prêt |

**Ensuite** : un mois d'usage réel, puis un bilan avec elle (les 4 chiffres du brief). Les couvertures de protection, prévues en V2, sont avancées à l'étape 8 (décidé le 09/12/2026).

## La définition de « fini », pour chaque étape

Une étape est finie quand **les 4 conditions** sont remplies :

1. **Les tests automatiques passent** :
   - la logique (le tri, la place n°, l'import, les migrations, la sauvegarde et la restauration) avec le testeur intégré à Node ;
   - les parcours dans la vraie fenêtre avec Playwright.

   Pour l'import : **9 764 livres**, et les **mêmes totaux que ses feuilles « récap »** (ou chaque écart expliqué).
2. **Testé pour de vrai par toi**, sur ton PC, avec une copie de ses données : écran de 1366 × 768, texte en A++, souris **et** clavier.
   - *Changé le 09/12/2026, après l'étape 2 :* tu fais **un seul essai complet à la fin de la V1**, avant l'installation chez elle (fait le 09/12/2026). Pour les étapes 6 à 10 : **un seul essai, le 12/12/2026**, avant l'installation du 13/12. Les étapes 3, 4 et 5 sont finies sans ton essai, avec les 3 autres conditions.
3. **Le testeur du projet est passé** (voir plus bas) : aucun BLOQUANT ni IMPORTANT.
4. **Les textes sont relus** : français simple, aucun mot technique, aucun message en anglais.

## Le test « de l'extérieur »

- **Un agent testeur du projet** : `.claude/agents/testeur-ma-bibliotheque.md`, créé au déménagement.
  - Il joue les 3 personas (elle en priorité, puisqu'elle est l'étalon), **sans lire le code**.
  - Il rend un rapport BLOQUANT / IMPORTANT / MINEUR / RÉUSSI.
  - Il teste plusieurs tailles d'écran (1366 × 768 et 1920 × 1080) et les 3 tailles de texte.
- **Comment il voit le logiciel** :
  - une commande `npm run apercu` ouvre la même interface dans le navigateur intégré, avec une copie de test de la base ;
  - la vraie fenêtre Electron est couverte par les tests Playwright et par ton propre essai.
- **Quand** : à la fin de chaque étape, et **avant chaque installation chez elle**.
- **Au plus 3 passes** par étape. Au-delà, on s'arrête et on en parle.

## Le code, les sauvegardes, la livraison

- **Le code** : dans `le dossier du projet`, sauvegardé avec **Git** (un enregistrement par étape finie). Une copie en ligne (dépôt privé) se décidera au déménagement. **Décidé le 11/12/2026** : un **dépôt public** sur GitHub (e-mail masqué), avec un **historique neuf** ; l'ancien reste chez toi (`13-version-publique.md`, étapes P1 à P7).
- **Il n'y a pas de « mise en ligne »** (jusqu'à l'étape P7 : ensuite, les mises à jour sont déposées sur GitHub, signées, et elle les installe avec le bouton « Chercher une mise à jour »). Une **livraison**, c'est un `Setup.exe` copié sur une clé USB (format FAT32 : voir `06-technique.md`), installé chez elle par toi.
- **La règle : rien ne va sur son PC sans être fini et testé.**
  - Les 4 conditions de « fini » sont remplies.
  - Une sauvegarde est faite juste avant l'installation.
  - La mise à jour a d'abord été essayée sur ton PC, **par-dessus la version précédente**.
- **Chaque version** porte un numéro (1.0, 1.1…) et une ligne « Nouveautés » affichée au lancement.

## ⏸ Point d'arrêt 3 : après ta validation

1. **Tu crées toi-même le fichier de validation**, dans PowerShell :

   ```powershell
   Set-Content -Path 'le dossier du projet\.cadrage-ok' -Value 'plan validé le 09/12/2026'
   ```

2. On lance **`/demenager-projet`** : le `CLAUDE.md` du projet, l'agent testeur, le déplacement dans le dossier du projet, Git, et la mise à jour de la liste des projets.
3. Tu ouvres **une nouvelle session dans le dossier du projet** pour l'étape 1.
