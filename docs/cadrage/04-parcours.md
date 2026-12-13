# 4. Parcours et fonctionnalités

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Rédigé le 09/12/2026. Il repart du POC 1 (`poc/index.html`) et de ses 3 passes de test (`notes/2026-12-09_tests-poc*.md`). **(hypothèse)** = à confirmer avec elle.

## Les principes d'interface

1. **Tout est réglé pour elle (l'étalon).**
   - Des textes grands : 19 px de base, avec 3 tailles (A, A+, A++).
   - Du français simple.
   - Des boutons avec des mots, jamais une icône seule.
   - Une forte différence de couleur entre le texte et le fond.
2. **Ses habitudes d'abord.**
   - NOM en majuscules puis prénom, ses noms de genres et ses abréviations.
   - Des dates comme « 5 mars 2021 ».
   - Son ordre de classement.
   - Le logiciel s'adapte à son fichier, pas l'inverse.
3. **Voir avant de valider.** Avant d'enregistrer, on montre toujours où le livre va se ranger : place n°, voisins avant et après. Le POC 1 a montré que c'est ce qui rassure.
4. **Toujours pouvoir revenir en arrière.**
   - Un bouton « ↶ Défaire » toujours visible, sur plusieurs actions.
   - Un historique des dernières actions.
   - Aucune action n'est définitive sans une sauvegarde faite juste avant.
5. **Rien à enregistrer.** Chaque livre est écrit dans la base dès qu'on clique « Ranger ». Il n'y a pas de bouton « Enregistrer le fichier », et rien ne se perd en fermant la fenêtre.
6. **Remplir tout seul ce qu'on peut deviner** : le pays et le sexe de l'auteur connu, la zone, la période d'après l'année, la date du jour. Tout reste modifiable.
7. **Une action principale par écran.**
   - Les actions dangereuses (supprimer, restaurer une sauvegarde) sont en bas, avec une question de confirmation, et on peut les défaire.
   - Les messages s'affichent à côté de ce qu'ils concernent, sans cacher la liste. Pas de fenêtre surgissante du système. C'est une leçon du POC 1.
8. **Aucun jargon** : « livre », « liste d'envies », « sauvegarde », « place sur l'étagère ». Jamais « base de données », « enregistrement » ou « erreur 500 ».

## Le parcours cible

### Elle (persona principal et étalon) : « Je rentre de brocante avec 8 livres »

1. Elle double-clique sur l'icône « Ma bibliothèque » du bureau. La liste s'ouvre comme elle l'avait laissée. Une petite ligne la rassure : « Dernière sauvegarde : ce matin à 9 h 02 ✓ ».
2. Elle clique sur **« + Ajouter une pile de livres »**. Elle remplit une fois ce qui est commun à toute la pile : livres papier, achetés aujourd'hui, et le prix si c'est un prix unique (« 1 € pièce »).
3. Pour chaque livre :
   - elle tape l'auteur ; s'il est connu, le pays se remplit tout seul ;
   - elle tape le titre et choisit le genre ;
   - un encadré lui montre la place (« n° 4 213, entre … et … ») ;
   - elle clique **« Ranger et passer au suivant »**.
4. Si le livre était sur sa **liste d'envies**, le logiciel le dit et propose « Oui, je viens de l'acheter » : pas de doublon.
5. Si elle a déjà ce livre, le logiciel le dit sans bloquer, car c'est peut-être un autre exemplaire.
6. À la fin, un résumé : « 8 livres rangés », avec leur place, **dans l'ordre des étagères**, et un bouton pour imprimer cette liste afin de les ranger physiquement.
7. Elle ferme la fenêtre. Une sauvegarde se fait toute seule.

### Elle : « Est-ce que je l'ai déjà ? »

1. Elle tape quelques mots dans **« Chercher »**, toujours visible en haut. Les accents et les majuscules ne comptent pas, et elle peut taper le prénom avant le nom.
2. Elle voit tout de suite si le livre est en papier (avec sa place), en numérique, ou sur sa liste d'envies.
3. Si elle ne l'a pas : « Vous ne l'avez pas, ni sur la liste d'envies », avec les boutons « + L'ajouter » et « + Le mettre sur ma liste d'envies ».

### Elle : « Je veux un nouveau genre » (son classement évolue)

1. Elle ouvre **« Mon classement »**, puis l'onglet Genres. Elle clique « + Ajouter un genre » et choisit sa place (« juste après : policier espionnage »).
2. Pour changer l'ordre, elle utilise des boutons « Monter » et « Descendre », pas un glisser-déposer, trop précis pour la souris.
3. C'est pareil pour les zones et les pays. Avant de valider, un aperçu annonce : « 37 livres vont changer de numéro ».

### Toi : l'installation et l'import (une seule fois, chez elle)

1. Tu double-cliques sur l'installateur. Une icône apparaît sur le bureau.
2. Au premier lancement, un assistant propose **« Importer votre fichier tableur »**. Tu choisis son fichier `.ods`.
3. Le **rapport d'import** affiche :
   - le nombre de livres lus (9 764 attendus) et d'auteurs lus (environ 4 100) ;
   - les **valeurs à rapprocher**, avec une proposition pour chacune (« EUROPE CONTINENTALE » → « Europe occidentale ? », « policier » et « espionnage » → « policier espionnage ? »).

   Tu valides ou tu corriges ces propositions.
4. **Contrôle** : le logiciel compare ses comptes (genre × pays) avec les feuilles « récap » de son fichier, et montre les écarts.
5. Tu choisis où vont les **sauvegardes** (dossier OneDrive ou Google Drive si elle en a un, sinon une clé USB). Une première sauvegarde est faite.
6. Tu lui montres les 3 gestes en 15 minutes : chercher, ajouter, défaire. Tu lui laisses la fiche papier.

### Toi : une mise à jour

1. Tu lui envoies, ou tu apportes, un fichier « Mise à jour Ma bibliothèque ». Elle (ou toi) double-clique dessus.
2. La mise à jour **fait d'abord une sauvegarde**, puis s'installe. Ses données ne bougent pas.
3. Au lancement, une ligne dit « Nouveautés de cette version : … ».

### Ta proche (le relais) : « L'utilisatrice a fait une bêtise »

1. Le bouton **« ↶ Défaire »** est toujours visible. L'**historique** liste les dernières actions (« 14 h 02 : livre supprimé, Germinal ») et permet de revenir en arrière une par une.
2. En dernier recours, l'écran **« Sauvegardes »** propose : « Revenir à la sauvegarde d'hier à 18 h ». Un avertissement en mots simples explique ce qui sera perdu, et une sauvegarde de l'état actuel est faite avant.

## Les fonctionnalités

| Indispensable (fin janvier 2027) | Pour qui | Juste après | Pour qui | Plus tard | Pour qui |
|---|---|---|---|---|---|
| Import de son fichier `.ods` (livres et auteurs), avec rapport, rapprochement des valeurs et contrôle des totaux | Toi | Imprimer la liste d'une pile dans l'ordre des étagères | Elle | Les couvertures de protection (V2) | Elle |
| La liste dans l'ordre de son classement, avec la place n° et les titres de genre et de pays | Elle | Imprimer sa liste d'envies, à emporter en brocante | Elle | La musique et les films | Elle |
| 3 filtres : papier / papier et numériques / tout, avec la liste d'envies (ses 3 feuilles) | Elle | Chercher les infos d'un livre sur Internet (ISBN ou titre), en option | Elle | Une consultation sur téléphone (lecture seule) | Elle |
| La liste par auteur (A à Z), avec la place n° | Elle | Un écran Aide et une fiche papier imprimable | Elle, ta proche | Le scan des codes-barres (douchette USB) | Elle |
| Une recherche sans accents, dans le désordre | Elle | La liste « par texte » (les recueils) | Elle | La gestion des prêts (si elle le demande) | Elle |
| Ajouter un livre : aperçu de la place, auteur connu qui remplit le pays, doublons, « Vouliez-vous dire » | Elle | Un « Aller à » rapide (un genre, un pays, une lettre) dans la longue liste | Elle | | |
| **Ajouter une pile** : saisie enchaînée, avec ce qui est commun rempli une seule fois | Elle | Des statistiques simples (achats par année, dépenses) **(hypothèse)** | Elle | | |
| Modifier, supprimer, « Je l'ai acheté » | Elle | | | | |
| « ↶ Défaire » sur plusieurs actions, avec un historique | Elle, ta proche | | | | |
| La fiche auteur (dates, lieux, nationalité, sexe), créée pendant l'ajout d'un livre si l'auteur est nouveau | Elle | | | | |
| Les récapitulatifs genre × pays, pour ses 3 listes | Elle | | | | |
| « Mon classement » : genres, zones et pays modifiables, et leur ordre | Elle | | | | |
| Une sauvegarde automatique (à la fermeture et chaque jour) vers le dossier choisi, et sa restauration | Toi, elle | | | | |
| L'export vers un tableur, avec ses colonnes | Toi, elle | | | | |
| La taille du texte A / A+ / A++ | Elle | | | | |
| Un installateur Windows et une mise à jour par un fichier à double-cliquer | Toi | | | | |
| Un journal des erreurs lisible, à t'envoyer en un clic | Toi | | | | |

## Les situations de la vraie vie, prévues dès le départ

| Situation | Ce que fait le logiciel |
|---|---|
| Coupure de courant ou PC éteint pendant une saisie | Chaque livre est enregistré dès « Ranger ». La saisie en cours est gardée comme brouillon et proposée au lancement suivant. |
| Elle ferme la fenêtre au milieu d'un ajout | Le brouillon est gardé : « Vous aviez commencé un livre, on le reprend ? » |
| Le PC se met en veille | Rien de spécial : le logiciel n'utilise pas Internet. |
| Elle ouvre le logiciel deux fois | Une seule fenêtre : le deuxième double-clic ramène la première. |
| Une erreur de saisie | « Défaire », ou « Modifier ». Les champs facultatifs ne bloquent jamais. |
| Une suppression par erreur | « Défaire », ou l'historique. |
| OneDrive pas connecté ou clé USB absente | Une sauvegarde est quand même faite sur le PC. Au bout de 7 jours sans sauvegarde extérieure, un message simple l'explique. |
| Le disque est plein | Un message clair, et rien n'est perdu (on n'écrit pas à moitié). |
| Une mise à jour ratée | Une sauvegarde a été faite juste avant : on peut revenir en arrière. |
| Elle change de PC | On installe le logiciel sur le nouveau PC et on restaure la dernière sauvegarde. |
| Son fichier contient des incohérences | Elles sont rapprochées à l'import (voir le parcours « Toi »), jamais corrigées en silence. |
| Elle et une proche sur le même PC | Une seule utilisatrice, pas de compte. L'historique montre qui a fait quoi, et quand. |
| La date du PC est fausse | La date d'achat proposée est modifiable. |
| Pas d'Internet | Tout marche. Seule la recherche en ligne est grisée, avec une explication. |
| Une liste de 9 760 livres | Le défilement reste fluide, avec un « Aller à » rapide (juste après) et une recherche instantanée. |

## Les ajouts d'avant l'installation (validés le 09/12/2026, avec tes corrections)

Les parcours et les fonctionnalités de la fiche du livre, de la recherche sur Internet, de la fiche de l'auteur enrichie et des protège-livres sont dans **`09-ajouts.md`**. Ils déplacent deux lignes du tableau ci-dessus :
- « Chercher les infos d'un livre sur Internet » passe de « juste après » à « avant l'installation » ;
- « Les couvertures de protection (V2) » passent de « plus tard » à « avant l'installation », sous le nom de **protège-livres**.
