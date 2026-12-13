# 6. Choix technique

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Rédigé le 09/12/2026, à partir d'une recherche web faite par un sous-agent (sources consultées le 09/12/2026, en bas de page) et des tests faits le même jour sur les API des livres.
> Les règles de l'utilisateur s'appliquent (elles sont recopiées dans le `CLAUDE.md` du projet) : Claude écrit le code, l'utilisateur teste ; pas d'abonnement ; pas de dépendance à un service qui peut fermer ; une maintenance légère.

## La proposition, en une phrase

**Une application de bureau Electron**, qui reprend l'interface HTML/CSS/JavaScript du POC 1. Ses livres sont dans **un fichier SQLite** sur son PC. Un **installateur `Setup.exe`** s'installe en un double-clic et sert aussi pour les mises à jour.

## Les options comparées

| | **Electron** (proposé) | Tauri 2 (plan B) | Python + pywebview | Petit serveur local + navigateur |
|---|---|---|---|---|
| Version actuelle | 45.6.2 (8 déc. 2026), avec Node 24 et Chromium 156 [T1] | 2.13.0 (28 nov. 2026) [T5] | pywebview 6.2.1 (avril 2026) [T9] | Node 26 ou Python 3.12 |
| Taille de l'installateur | environ 85 à 110 Mo (indicatif [T13]) | environ 3 à 12 Mo (indicatif [T13]) | non vérifié | quelques Ko, mais il faut Node ou Python chez elle |
| Ce qu'il faut installer chez toi | rien de plus que Node (déjà là) + les paquets du projet | **Rust + les outils de compilation C++ de Microsoft** (environ 6 à 7 Go selon des témoignages [T14]) | Python (déjà là) + pywebview + PyInstaller | rien |
| Base de données | **`node:sqlite`**, intégré à Node : sans module à compiler, avec une fonction de sauvegarde (`backup()`) [T4] | une extension officielle `sql` [T8] | `sqlite3`, intégré à Python | `node:sqlite` ou `sqlite3` |
| Difficulté pour toi et Claude | **faible** : tout en JavaScript, comme le POC | moyenne à élevée : erreurs Rust, compilation longue | faible pour le code, **moyenne pour l'installateur** (les antivirus prennent souvent les exécutables PyInstaller pour des virus [T10]) | très faible |
| Sur 5 ans | l'application installée embarque son propre moteur : elle **tourne seule pendant des années**. Les versions d'Electron changent vite (une nouvelle tous les 2 mois [T2]), mais pour un logiciel **hors ligne** qui n'affiche aucune page d'Internet, on peut la mettre à jour une fois par an | le moteur (WebView2) est mis à jour par Windows ; recompiler dans 5 ans demande de réinstaller Rust | risque antivirus à chaque nouvelle version | ce n'est pas une vraie application : un onglet fermé par erreur, un serveur oublié… trop fragile pour elle |

**Pourquoi Electron pour ce projet :**
- **rien de lourd à installer** chez toi : pas de Rust, pas de compilateur C++ ;
- **un seul langage**, celui du POC 1, qu'on reprend presque tel quel ;
- **SQLite sans module à compiler** (`node:sqlite`) ;
- une application **autonome**, qui ne dépend d'aucune mise à jour de Windows.

Ses défauts pèsent peu pour une seule personne sur un PC hors ligne : l'installateur fait environ 100 Mo, et Electron change vite de version.

**Si `node:sqlite` posait un problème** (il est encore marqué « release candidate » [T4]), la solution de rechange est **sql.js** : SQLite écrit en JavaScript, sans rien à compiler.

## Les outils proposés

| Rôle | Outil | Pourquoi |
|---|---|---|
| Fenêtre de bureau | **Electron** | voir plus haut |
| Interface | HTML, CSS et JavaScript **sans framework** (comme le POC 1) | Aucun framework à mettre à jour ; Claude le maintient facilement ; c'est déjà testé |
| Base de données | **SQLite** par `node:sqlite` | Un seul fichier, solide, facile à sauvegarder ; 10 000 livres, c'est très peu pour lui |
| Lire son `.ods`, exporter en `.ods` ou `.xlsx` | **SheetJS** (édition communautaire, licence Apache 2.0) [T15] | Il lit et écrit l'ODS et l'XLSX. À télécharger depuis le site officiel de SheetJS : la version publiée sur npm est ancienne (non vérifié en détail) |
| Installateur et mises à jour | **electron-builder** (installateur NSIS) [T3] | Un `Setup.exe` : on le relance pour mettre à jour, et les données ne bougent pas |
| Tests automatiques | le testeur intégré à Node (`node --test`) pour la logique ; **Playwright** pour piloter la vraie fenêtre | Pas d'outil de plus pour la logique ; Playwright sait piloter Electron |
| Sauvegarde du code | **Git** (dans le dossier du projet, après le déménagement) | Ton habitude |

**Les paquets à installer** (avec ton accord, au début de la construction, une fois le projet déménagé) : `electron`, `electron-builder`, SheetJS, et Playwright pour les tests. Rien d'autre.

## Où vivent ses données

- **La base** : un fichier `bibliotheque.sqlite` dans le dossier caché des applications de Windows (`%APPDATA%\Ma bibliothèque\`). Il est caché pour qu'on ne le déplace pas ou ne le supprime pas par erreur.
- **Les sauvegardes** : faites avec la fonction de sauvegarde de SQLite, et non en copiant le fichier pendant qu'il est ouvert, ce qui pourrait l'abîmer.
  - À la fermeture du logiciel et une fois par jour.
  - Vers le dossier choisi (OneDrive ou Google Drive, ou une clé USB), et **toujours aussi** dans un dossier local.
  - On garde les 30 dernières sauvegardes **(hypothèse)**.
- **Avant chaque import, chaque mise à jour ou chaque restauration** : une sauvegarde automatique.
- **L'export vers un tableur** : à la demande, dans `Documents`.

## Comment on modélise son classement (ce qui sera cher à changer plus tard)

- **Des tables simples** :
  - les genres, les zones et les pays, **chacun avec un numéro d'ordre** qu'elle peut changer ;
  - les auteurs (nom, pays, sexe, dates et lieux) ;
  - les livres (titre, auteur, genre, **pays de rangement**, type papier / numérique / à acheter, édition, date et prix d'achat, première édition, période) ;
  - l'historique des actions, pour « Défaire ».
- **Le pays est enregistré sur le livre**, comme dans son fichier, et il est proposé d'après l'auteur. Son fichier contient des livres à plusieurs auteurs (« Belgique – France ») : le livre doit pouvoir avoir son propre pays de rangement.
- **La place n° n'est jamais enregistrée** : elle est recalculée à chaque fois à partir de l'ordre. Elle est donc toujours juste.
- **Des « migrations » dès le premier jour** : chaque changement de la structure de la base est un petit script numéroté, joué tout seul à la mise à jour. Une mise à jour ne casse ainsi jamais ses données.
- **Précisé le 09/12/2026, à l'étape 1, en comparant avec ses listes numérotées** :
  - **La place n° repart de 1 à chaque pays d'un genre**, comme dans ses feuilles « livres … par genre et pays ». Les maquettes montraient un numéro unique de 1 à 9 764 : ce n'est pas ce qu'elle fait.
  - **Le n° affiché est la place sur l'étagère** : celui de sa liste « livres papier ». Seuls les livres papier en ont un, et il ne change pas avec le filtre (les numériques et les livres à acheter affichent « — »). Le logiciel sait aussi calculer les n° de ses deux autres listes ; on les remontrera si elle y tient (à lui demander). Décidé après la passe 1 du testeur : avec un n° qui changeait selon le filtre, elle risquait de ranger un livre à un faux n°.
  - **Son classement de départ suit ses feuilles « récap »** : 25 genres (« sciences » avant « géographie » ; « guides / dico / manuels » forment un seul genre), et les pays dans l'ordre de ses colonnes. Les noms de son tableur sont reliés à ce classement par `src/import/correspondances.txt`, que tu valides.
  - **Un livre écrit à plusieurs pays (« Belgique – France ») va dans le premier pays nommé** ; « Ecosse » va dans « Grande-Bretagne » et « Rome » dans « Italie », comme dans ses listes.
  - **Chez un même auteur, les titres suivent SON ordre**, qui n'est pas toujours alphabétique (Balzac dans l'ordre de La Comédie humaine, les séries par tome). Cet ordre est repris de sa liste complète numérotée à l'import et gardé sur le livre (`ordre_titre`). Un nouveau livre se glissera à sa place alphabétique (étape 2). Résultat : 99 % de ses livres sont dans le même ordre que dans ses listes.
- **Précisé le 09/12/2026, à l'étape 2 (ajouter, modifier, supprimer, défaire)** :
  - **Un nouveau titre se place parmi les titres du même auteur rangés au même endroit** (même genre, même pays) : juste avant le premier qui vient après lui dans l'alphabet, sans bousculer son ordre à elle. Pourquoi « au même endroit » : chez HUGO Victor, ses romans, ses poèmes et ses pièces ont chacun leur suite alphabétique ; comparer avec tous ses titres rangeait mal un nouveau poème. **À confirmer avec elle.**
  - Quand on **modifie** un livre sans changer son auteur, son genre ni son pays, il **garde sa place** parmi ses titres, même si son titre est corrigé. Sinon, il prend sa place alphabétique au nouvel endroit.
  - **Un auteur est reconnu même écrit autrement** (« hugo victor » → HUGO Victor). Un auteur tapé dans le désordre (« Victor Hugo ») n'est pas reconnu tout seul : le logiciel demande « Vouliez-vous dire HUGO Victor ? ». Un nouvel auteur est créé avec le pays du livre (proposé ensuite pour ses autres livres).
  - **Un livre qu'elle a déjà** (même auteur, même titre) : le logiciel le dit pendant la saisie, puis **demande avant de ranger** un autre exemplaire. S'il est sur la liste d'envies, il propose « Oui, je viens de l'acheter » : le livre passe sur l'étagère, avec l'édition, la date et le prix déjà tapés. Pas de doublon par erreur.
  - **Un titre retapé de mémoire** (« Germinal » pour « Germinal – 03/1885 ») : chez le même auteur, un titre qui contient tous les mots tapés, ou l'inverse, est signalé (« Vous l'avez peut-être déjà »). S'il est sur la liste d'envies, le logiciel demande avant de ranger. Ajouté après la passe 1 du testeur.
  - **« Défaire »** : chaque action (ajout, modification, suppression, « Je l'ai acheté ») est écrite dans la base en une seule fois, avec une ligne d'historique qui garde le livre **avant** et **après**. « Défaire » remet l'état d'avant, **toujours en partant de la plus récente**, et autant de fois qu'on veut, jusqu'à l'import. Un livre supprimé revient avec son numéro de fiche ; un auteur créé par un ajout défait est retiré. Les actions d'une même pile (étape 3) se défont ensemble. On ne peut pas « refaire » ce qui a été défait (il suffit de recommencer l'action).
  - **Tout est écrit dès « Ranger »**, même en cas de coupure de courant juste après (SQLite en mode `synchronous = FULL`).
  - Les tests automatiques de la fenêtre ont leur propre dossier de travail Electron : ils tournent même quand le logiciel est ouvert sur le PC.
  - **Changé le 09/12/2026, à ta demande** : le formulaire commence par « Vous l'avez acheté, ou vous souhaitez l'acheter ? » (« Je l'ai acheté : un livre papier », « … numérique », « Je souhaite l'acheter »). Avant, c'était la case 5, après les cases obligatoires, avec « papier » déjà coché. Un livre remis « à acheter » dans « Modifier » perd sa date et son prix d'achat (ils ne sont jamais gardés pour un livre à acheter).
- **Précisé le 09/12/2026, à l'étape 3 (une pile de livres)** :
  - **Chaque livre d'une pile est écrit dès « Ranger »**, comme un ajout seul, avec le même `groupe` (« pile- » et un nombre) dans l'historique. Si l'ordinateur s'éteint au milieu, les livres déjà rangés sont là.
  - **Pendant qu'elle tape la pile, « Défaire » enlève seulement le dernier livre** (et elle reste sur la pile). **Une fois la pile terminée, « Défaire » défait toute la pile d'un coup, après une question** (depuis la fin de la pile, le bouton en bas à gauche ou « Dernières actions »). « Défaire » ne saute jamais par-dessus une autre action : si elle a fait autre chose entre deux livres d'une pile, on défait d'abord cette autre chose.
  - Ce qui est commun (papier, numérique ou à acheter ; la date ; le prix, le même pour tous ou tapé pour chacun ; un genre facultatif) est rempli une seule fois et rappelé en haut de chaque livre, avec « Changer ». Un livre de la liste d'envies retrouvé dans la pile (« Oui, je viens de l'acheter ») prend la date et le prix de la pile.
  - Une pile commencée est gardée de côté si elle va ailleurs (un onglet, Échap) ; « + Ajouter une pile de livres » la reprend. Elle est gardée seulement tant que le logiciel est ouvert : la reprise après une coupure est à l'étape 4.
  - **Pas encore fait** : le lieu d'achat (« brocante… », la maquette le marquait « à lui demander ») et l'impression de la liste de fin (étape 7).
- **Précisé le 09/12/2026, à l'étape 4 (ne jamais rien perdre)** :
  - **Les sauvegardes** sont faites par SQLite, puis rendues autonomes (un seul fichier, sans journal à côté). Elles se font :
    - à la fermeture du logiciel ;
    - une fois par jour (à l'ouverture si elle n'est pas faite, puis on vérifie toutes les heures) ;
    - avant un import, avant un retour en arrière et **avant une mise à jour qui change la structure de la base** ;
    - et quand elle le demande.
  - **Où vont les sauvegardes** : toujours dans `%APPDATA%\Ma bibliothèque\Sauvegardes`, et aussi dans le dossier qu'elle choisit (OneDrive, Google Drive, une clé USB), dans un sous-dossier « Ma bibliothèque (sauvegardes) ». On garde les 30 dernières de chaque dossier **(hypothèse)**. Si le dossier choisi n'est pas disponible (clé débranchée), la sauvegarde est faite sur l'ordinateur et le logiciel le dit.
  - La ligne « ✓ Dernière sauvegarde : … » est toujours visible en haut. Elle devient orange si la sauvegarde a plus de 2 jours, si elle n'a pas pu aller dans le dossier choisi, ou s'il n'y a pas de dossier choisi.
  - **Revenir à une sauvegarde** remplace ses livres, ses auteurs, son classement et l'historique par ceux de la sauvegarde, en une seule fois. Avant, une sauvegarde de l'état actuel est faite. Une question dit ce qui sera perdu. Ses réglages (taille du texte, dossier choisi) restent ; les brouillons sont oubliés ; « Défaire » ne passe pas par-dessus ce retour en arrière.
  - **L'export vers un tableur** (`.ods` pour LibreOffice, `.xlsx` pour Excel) va dans ses Documents, sans jamais écraser un fichier. Il contient la feuille « biblio idéale alpha » avec les colonnes de son fichier (son genre précis, son « origine », le type X / N / O, la date, le prix) et ses 3 listes numérotées par genre et pays. Leurs noms sont raccourcis, car un nom de feuille a 31 caractères au plus.
  - **Un ajout commencé et une pile en cours sont gardés dans la base** pendant qu'elle tape (un instant après la dernière touche). Au lancement suivant, un message propose « Le reprendre » ou « La continuer ».
  - Une seule fenêtre à la fois (depuis l'étape 1) : un deuxième lancement ramène la première fenêtre. C'est vérifié par un test.
- **Précisé le 09/12/2026, à l'étape 5 (auteurs, classement, comptes)** :
  - **« Mon classement »** : genres, zones et pays, avec « Monter » / « Descendre » (pas de glisser-déposer), « Renommer », « + Ajouter » (à la place choisie) et « Supprimer » **seulement pour ce qui est vide**, après une question (« Supprimer » est sur chaque ligne ; sinon, un message explique pourquoi on ne peut pas). Un pays peut changer de zone. Chaque changement est écrit tout de suite et se défait. **Pas d'« aperçu avant de valider »** comme dans la maquette : comme la place n° repart de 1 à chaque pays, monter un genre ou un pays ne change aucun n° sur l'étagère ; seul l'ordre de la liste change, et le message le dit. Un nom changé reste reconnu sous son ancien nom (pour un futur import).
  - **La fusion de deux genres ou de deux auteurs n'est pas faite** en V1. Un genre qui contient des livres se renomme, mais ne se supprime pas.
  - **La fiche d'un auteur** : son nom (comme dans ses listes, unique), son nom complet ou ses pseudonymes, ses dates et lieux de naissance et de décès, sa nationalité, son pays de rangement et « L'auteur est ». Si son pays de rangement change, elle choisit : le nouveau pays sert seulement pour ses prochains livres, ou ses livres rangés dans l'ancien pays le suivent (ceux qu'elle avait rangés ailleurs ne bougent pas).
  - **Les récapitulatifs** sont comptés à partir de la liste déjà lue : les pays en lignes, groupés par zone avec un sous-total, et les genres en colonnes, pour chacune de ses 3 listes. Le tableau défile dans son cadre, avec la colonne « Pays » et la ligne des genres toujours visibles.
  - « Défaire » marche aussi pour « Mon classement » et pour la fiche d'un auteur : on garde dans l'historique les lignes telles qu'elles étaient avant le changement, et on les remet.
- **Précisé le 09/12/2026, à l'étape 6 (préparer l'installation chez elle, faite par une proche le 13/12/2026)** :
  - **Le tableur de départ est dans l'installateur** : la copie de son fichier du 09/12/2026 est livrée avec le logiciel (`resources\depart\`, avec `depart.json` qui donne sa date). Au premier lancement (bibliothèque vide), il est importé **tout seul, sans aucune question**. ⚠ L'installateur contient donc ses vraies données : il reste sur ton PC et sur la clé USB, jamais en ligne (`dist/` est exclu de Git).
  - **Le tableur est lu dans un processus à part** (`utilityProcess` d'Electron, `src/main/processus-import.js`) : la fenêtre ne se fige pas pendant la lecture (5 s sur ton PC, peut-être 30 s chez elle). Il est importé dans une **base de travail**, puis ses livres, son classement et l'historique sont remplacés **en une seule fois**, avec le même code que « Revenir à une sauvegarde » (`remplacerPar`). Une sauvegarde « avant un import » est faite avant, sauf si la bibliothèque est vide.
  - **« Reprendre mon tableur à jour »** (onglet « Sauvegardes », et la dernière étape de la petite visite) : le fichier est choisi dans la fenêtre « Ouvrir » de Windows, jamais donné par l'écran. Une question dit ce qui serait remplacé (« Vous avez déjà fait 12 changements dans le logiciel, dont 5 livres ajoutés »). Un genre ou un pays nouveau va « à classer », jamais perdu. « Défaire » ne remonte pas plus loin que la reprise.
  - **Les comptes de ses feuilles « récap » ne sont pas montrés à elle** : son fichier d'origine a déjà 12 cases différentes de ses « récap » (dont 11 confirmées par ses listes numérotées : ses « récap » n'étaient pas à jour). Le détail est dans le rapport d'import (« Rapports d'import », à côté de la base), pour toi.
  - **Les sauvegardes, au premier lancement** : sans rien lui demander, elles vont aussi dans un dossier « Ma bibliothèque (sauvegardes) » **sur le bureau** (ta demande du 10/12/2026), avec une première sauvegarde tout de suite. Elle peut choisir un autre dossier (OneDrive, clé USB), c'est plus sûr si l'ordinateur tombe en panne : le bureau est sur le même disque, sauf s'il est synchronisé avec OneDrive. Si le bureau est introuvable, on lui demande un dossier, comme avant.
  - **La petite visite** : 5 étapes dans un bandeau en haut de l'écran, qui ne cache rien ; la partie dont on parle est entourée. Elle démarre après le premier lancement, et se revoit depuis « Sauvegardes ».
  - **Le rapport de dépannage** (« Préparer un rapport ») : un fichier texte dans ses Documents, jamais écrasé. Il contient la version, Windows, la base, les comptes, les sauvegardes, les 25 dernières actions et le **journal des erreurs** (`journal.txt`, à côté de la base : les erreurs des fonctions appelées par l'écran, celles de l'écran, et les sauvegardes impossibles ; il garde les 200 derniers Ko). Rien n'est envoyé tout seul.
  - **L'installateur** : `Installer Ma bibliothèque 1.0.0.exe` (environ 121 Mo), fabriqué par `npm run installateur` (electron-builder, NSIS). Il installe **pour elle seule, sans droits d'administrateur**, en un double-clic, en français. Il crée l'icône du bureau (dessinée par `npm run icone`) et lance le logiciel. Le relancer avec une version plus récente sert de mise à jour. La désinstallation ne touche pas à ses données. La première fabrication a téléchargé les outils d'electron-builder (environ 31 Mo, gardés dans `%LOCALAPPDATA%\electron-builder\Cache`).
- **Précisé le 10/12/2026, à l'étape 7 (la fiche du livre)** :
  - **La migration n° 2** (la première depuis la V1) ajoute 3 colonnes aux livres : `resume` (sa 4e de couverture), `resume_source` ('' : écrit par elle ; plus tard, la source d'Internet) et `notes`. Chez elle comme chez toi, la mise à jour fait d'abord une sauvegarde « avant une mise à jour », puis ajoute ces colonnes : les livres ne bougent pas.
  - **Le titre de chaque livre est un lien** (un bouton, donc aussi au clavier) dans « Mes livres », « Par auteur » et la fiche d'un auteur. Il est discret (souligné en gris) pour ne pas charger les 9 764 lignes.
  - **Le résumé et ses notes sont gardés tout seuls** : un instant (0,8 s) après la dernière touche, et en quittant la case. Les retours à la ligne sont gardés. Il n'y a rien à « enregistrer ». Les retouches d'une même case, à la suite et en moins de 10 minutes, font **une seule** ligne dans l'historique : « Défaire » les reprend en une fois. Avant « Défaire », ce qui vient d'être tapé est d'abord gardé.
  - **« Défaire » sur la fiche reste sur la fiche** (pour son texte, une modification ou un achat de ce livre). Les actions plus anciennes de la V1, qui n'ont pas ces colonnes dans l'historique, se défont toujours sans effacer le résumé.
  - **« ← Revenir à ma liste »** (et Échap) ramène la liste au même endroit ; la ligne du livre est surlignée un instant, et le focus est sur son titre. Depuis la fiche d'un auteur : « Revenir à la fiche de l'auteur ».
  - **L'export vers un tableur** ajoute « RÉSUMÉ (4e de couverture) » et « MES NOTES » à la fin de la feuille « biblio idéale alpha », pour ne rien déranger dans ses colonnes.
  - **Corrigé en passant** : si elle cliquait un titre juste après avoir tapé dans « Chercher », la liste revenait par-dessus la fiche. Maintenant, la recherche attend son retour.
  - **Changé le 10/12/2026 (testeur)** : pendant une recherche aussi, un très long titre tient sur 3 lignes (avant, il était montré en entier, et un seul recueil pouvait remplir l'écran). Si le mot trouvé est plus loin, les 3 lignes commencent un peu avant lui, avec « … », et le mot reste surligné ; « Voir tout le titre » montre tout.
- **Précisé le 10/12/2026, à l'étape 8 (les protège-livres)** :
  - **La migration n° 3** ajoute la table `formats` (ses formats de livres : nom, hauteur, largeur, épaisseur habituelle, les mots qui les reconnaissent dans l'édition, l'ordre), la table `feuille_protege` (les livres à protéger et les retouches de chacun) et 3 colonnes aux livres : `format_id` (le format qu'elle a choisi ; vide : deviné), `epaisseur_mm` (mesurée par elle ; vide : celle du format) et `protege_imprime_le`. Les 3 formats de départ sont ceux de `09-ajouts.md` (poche 178 × 110, grand format 205 × 140, bande dessinée 300 × 225).
  - **Le format deviné** : le premier format de la liste dont un mot est dans l'édition gagne (« gallimard - folio » → poche, car « Poche » est avant « Grand format »). Mesuré sur ses 7 937 livres papier : 81 % devinés (4 970 poches, 1 068 grands formats, 393 bandes dessinées). Les autres : elle choisit, une fois par livre.
  - **Tout se défait avec « ↶ Défaire »** : ses formats (ajouter, modifier, monter, descendre, supprimer), le format ou l'épaisseur d'un livre, et la feuille (ajouter, retirer, vider, chaque retouche, « imprimés »). Plusieurs clics ou retouches à la suite sur le même livre, en moins de 10 minutes, font une seule ligne de l'historique. **Changé le 10/12/2026 (testeur)** : d'abord, la feuille ne passait pas par l'historique ; mais « Défaire » reprenait alors un changement plus ancien que la retouche qu'elle venait de faire.
  - **Le sens de l'écriture** : celui des Réglages est seulement celui du départ ; chaque protège-livre peut avoir le sien.
  - **L'impression** : un bouton par papier (A4, A3, les étiquettes de tranche sur une feuille debout), car l'imprimante doit avoir le bon papier. Les pages sont dessinées en millimètres et préparées dans la page, cachées à l'écran ; `webContents.print` ouvre la fenêtre d'impression de Windows (jamais d'impression silencieuse). Les tests vérifient la taille avec `printToPDF` : 297 × 210 mm (A4) et 420 × 297 mm (A3). Après l'impression, une question : « sont-ils bien sortis ? » ; oui : ils quittent la feuille, et leur fiche dit « Imprimé le … ».
  - **« Enregistrer pour retoucher dans LibreOffice »** : **un fichier `.odg` par papier** dans ses Documents (« … (A4).odg », « … (A3).odg », « … (étiquettes A4).odg » ; jamais d'écrasement : « … (A4) 2.odg »…), une page par protège-livre, à la taille réelle, avec les plis en pointillés et des cadres de texte (la tranche tournée selon son sens, l'auteur, le titre, le résumé). L'écran prépare le plan des pages (avec les vraies largeurs de texte) ; le logiciel le vérifie nombre par nombre et écrit le zip lui-même (`src/logique/odg.js`, `zlib` de Node), sans paquet. « Ouvrir dans LibreOffice » l'ouvre avec le logiciel de Windows prévu pour les `.odg`.
  - **Vérifié le 10/12/2026 dans un vrai LibreOffice** (26.8.3, le fichier officiel de 359 Mo, empreinte SHA-256 vérifiée, déballé sans l'installer, puis tout supprimé, avec ton accord) : les fichiers s'ouvrent sans erreur ; les pages font 297 × 210 mm, 420 × 297 mm et 210 × 297 mm ; les plis tombent où il faut ; la tranche est écrite dans les 3 sens, au milieu de sa bande. **Appris** : dans LibreOffice Draw, toutes les pages d'un fichier ont la même taille, d'où un fichier par papier (le 1er essai mettait les pages A3 sur une page A4, coupées).
  - **Ce qui reste à décider** : le jeu de quelques millimètres aux plis (1 mm par plat, 2 mm pour la tranche), à régler sur un vrai livre à ton essai du 12/12.
  - **« Revenir à une sauvegarde »** ramène aussi ses formats et sa feuille ; **« Reprendre mon tableur à jour »** garde ses formats (ils ne viennent pas de son tableur).
  - **Le réglage Internet** (« Oui, quand je clique » / « Jamais ») est prêt dans la base ; il s'affichera dans « Réglages » avec l'étape 9.
- **Précisé le 10/12/2026, à l'étape 9 (chercher les infos d'un livre sur Internet)** :
  - **Le module `src/internet/`** : `transport.js` (le seul passage vers Internet, dans le cœur du logiciel, jamais dans la page ; une demande par seconde au plus par site, une toutes les 6 s chez Wikipédia ; 10 s d'attente au plus ; aucun réessai ; on se présente « Ma-bibliotheque/1.0 (logiciel prive) », sans nom ni adresse e-mail), `bnf.js` (les notices UNIMARC du catalogue), `open-library.js`, `wikipedia.js`, `chercher.js` (l'ordre des sources), `texte.js`.
  - **Ce qui est envoyé** : le titre (sans ses ajouts « – 10/1948 », « – 13 ») et le nom de l'auteur (le premier, s'il y en a deux). Rien d'autre.
  - **La demande à la BnF** : titre et auteur, textes en français, jusqu'à 200 éditions en une seule demande. On garde les éditions de **ce** livre : même titre, son auteur comme auteur (pas une adaptation, une BD tirée du livre, une traduction). **Sa** édition est mise en tête d'après sa case « Édition » : la même collection (« folio », « 10/18 »), le même numéro, la même année. « C'est sûrement la vôtre » quand elle se détache nettement. Une demande avec l'année ne marche pas : la BnF note souvent l'année de la 1re impression, pas celle de sa réimpression.
  - **Le résumé**, dans l'ordre : son édition (BnF) ; une autre édition du même livre (en le disant) ; Open Library, seulement en français ; le début de l'article Wikipédia (6 phrases au plus, « ce n'est pas la 4e de couverture »). **Changé le 10/12/2026 (ton essai)** : Wikipédia ne propose que l'article d'un livre ; sa première phrase doit le dire (« … est un roman », « … un recueil »…) avant tout autre mot (« … est un film ») : « Les Misérables » donnait le film tiré du roman. Essais du 10/12/2026 sur 6 de ses livres : un résumé chaque fois, sauf pour un titre inventé.
  - **La migration n° 4** ajoute aux livres : `editeur`, `annee_edition`, `collection` (« Folio n° 2 »), `isbn`, `pages`, `hauteur_cm`, `ark_bnf`, `infos_source` (« BnF, catalogue général, https://catalogue.bnf.fr/ark:/…, consulté le 10/12/2026 »). Le résumé garde sa source dans `resume_source` ; si elle retape le résumé, la source disparaît.
  - **Rien n'est rempli sans son accord** : l'écran « avant / après » a deux cases à cocher (les infos de l'édition, le résumé). **Ses cases à elle ne changent jamais** (titre, auteur, édition, genre, pays), et **son résumé n'est jamais remplacé** (proposé seulement s'il est vide). La page ne renvoie que des choix (un numéro d'édition, deux cases) : le texte gardé est celui que le logiciel a lui-même reçu.
  - **Tout se défait** (« internet » dans l'historique) ; « Effacer les infos d'Internet » aussi.
  - **Les protège-livres en profitent** : le format d'après la hauteur trouvée (à 1,5 cm près), avant celui deviné d'après l'édition ; l'épaisseur d'après les pages (pages × 0,06 + 1 mm), tant qu'elle ne l'a pas mesurée.
  - **L'export** ajoute 8 colonnes à la fin : la source du résumé, l'éditeur, l'année, la collection, les pages, la hauteur, l'ISBN, la source des infos.
  - **Sans Internet** : le bouton est grisé (« Pas d'Internet pour le moment. Tout le reste marche. ») ; « Internet : jamais » dans les Réglages le grise aussi.
  - **Les tests ne vont jamais sur Internet** : ils rejouent de vraies réponses enregistrées le 10/12/2026 (`test/internet/`, 91 Ko). `npm run test:internet` interroge les vraies sources et dit si elles ont changé ; `node outils/internet.js --enregistrer` refait les réponses enregistrées. L'aperçu du testeur rejoue les mêmes réponses.
- **Précisé le 10/12/2026, à l'étape 10 (la fiche de l'auteur enrichie)** :
  - **Qui est-ce ?** On cherche dans les notices d'autorité « personne » du catalogue de la BnF (SRU, `aut.accesspoint`), qui ignorent les accents : « BALZAC Honore » trouve « Balzac, Honoré ». data.bnf.fr cherche les noms exacts, d'où ce choix. Chez elle, « DUMAS Alexandre père » et « … fils » : « père » et « fils » ne partent pas dans la demande, mais mettent le bon Dumas en tête. Plusieurs personnes du même nom : le même prénom d'abord, puis les écrivains (d'après leur métier), puis les plus anciens ; **elle choisit « C'est lui » une seule fois**.
  - **Ce qu'on garde de la notice** : ses dates complètes (« 10/03/1920 »), sa nationalité, ses lieux de naissance et de décès, son métier (« Romancier, dramaturge »).
  - **Ce qu'il a écrit** : data.bnf.fr (les « œuvres » de la BnF, par l'identifiant de sa notice) et Wikidata (plus complet, par l'identifiant BnF que Wikidata connaît) ; les titres en double sont fusionnés, de la plus ancienne à la plus récente, 300 au plus (Simenon). Wikidata est parfois lent : 20 s d'attente au plus (10 s pour les autres sites).
  - **Ce qu'elle a** : chaque œuvre est comparée à ses livres de cet auteur, y compris aux textes de ses recueils (« Contes du lundi – … – La Dernière Classe »). « + Liste d'envies » ajoute le livre à sa liste d'envies, avec son genre habituel et son pays de rangement (défaisable).
  - **Qui est-il, en quelques phrases** : les 3 premières phrases de l'article Wikipédia que Wikidata indique, avec la source.
  - **Ses cases ne changent jamais** : ses dates et lieux ne sont proposés que pour les cases vides, une par une.
  - **La migration n° 5** ajoute aux auteurs : `ark_bnf`, `wikidata`, `bio_bnf`, `bio_wiki`, `bio_wiki_source`, `oeuvres` (la liste, en JSON), `infos_le`. Tout est gardé sur son PC : la fiche s'affiche ensuite sans Internet, avec « Mettre à jour » (sans choisir de nouveau) et « Effacer les infos d'Internet ». Tout se défait (« auteur » dans l'historique).
  - **Les réponses enregistrées** couvrent 6 de ses auteurs (Hugo, Dumas père et fils, Balzac, Verne, Zola) et un nom inventé (« PERSONNE Jean » existe vraiment à la BnF : un romancier !).
- **Précisé le 10/12/2026, à l'étape 13 (« Mes statistiques », `11-statistiques.md`)** :
  - **Rien n'est enregistré, aucune migration** : `src/logique/statistiques.js` fait quelques requêtes SQL (`COUNT`, `SUM`, `GROUP BY`) à chaque ouverture de la page (environ 50 ms sur ses 9 764 livres). Après un ajout ou un « Défaire », les chiffres sont justes.
  - **Ce qui est compté** : sa collection = papier + numériques ; « il reste à acheter » = la liste d'envies (**le nombre seul**, sans euros : aucun livre à acheter n'a de prix) ; **les euros = les livres papier dont le prix est noté** (ses numériques sont presque tous à 0 €) ; **le panier = les livres papier achetés le même jour**, avec leur prix (une pile de l'étape 3 a une seule date : c'est un panier) ; le prix médian, plus juste que la moyenne quand elle achète surtout à 1 ou 2 €.
  - **Pour une année** : les livres dont la date d'achat tombe cette année-là (on ne peut choisir que les années où elle a noté des achats) ; « il reste à acheter » reste le chiffre d'aujourd'hui. L'année en cours est marquée « (en cours) ».
  - **Les ouvrages collectifs** (l'auteur « - », et les livres de plusieurs auteurs : `sexe = 'O'`) ne sont pas dans « Mes auteurs les plus présents » ; à égalité, de A à Z.
  - **Les barres** : un tableau HTML (le nombre est toujours écrit au bout), la longueur donnée par le script (les règles de sécurité de la page refusent les `style="…"` écrits dans le HTML). La couleur suit celle des boutons de sa palette, un peu éclaircie ; « les autres » en gris.
  - **Le menu** a une entrée de plus : ses espacements sont un peu resserrés pour qu'il tienne toujours en entier dans 1366 × 689, « ↶ Défaire » compris (la taille du texte ne change pas).
  - **« Voir la liste »** (sous « Il me reste à acheter ») ouvre « Mes livres » sur « Liste d'envies », depuis le début.
- **Précisé le 10/12/2026, à l'étape 13 bis (« Le saviez-vous ? », `11-statistiques.md`)** :
  - **`src/logique/betises.js`** calcule une quarantaine de bêtises à chaque ouverture de « Mes statistiques » (environ 0,25 s) : rien n'est enregistré, aucune migration, aucun paquet. **Toutes les suppositions sont au même endroit** (`SUPPOSE` : pages et poids par format, 1,5 minute par page, 17 arbres par tonne, 4,2 kWh par kg, 57 kWh par jour de chauffe, baignoire de 200 L, baguette à 1,10 €, 1,6 m d'une main à l'autre) ; chaque bêtise a son « Comment c'est calculé ? ».
  - **Ses livres « en vrai »** suivent ses formats de « Réglages » (épaisseur, hauteur, largeur) : le format choisi, sinon deviné d'après l'édition (`devineurDeFormat`, dans `protege.js` : les mots de ses formats préparés une seule fois), sinon « Poche ». Le duel des formats ne compte que les formats connus ou devinés.
  - **Les mots des titres** sont des mots entiers (« chat » ou « chats », pas « château »), chaque titre compté une fois. **Les dates de naissance** ne servent que si elles sont complètes (jj/mm/aaaa) ; « av. J.-C. » pour l'auteur le plus ancien.
  - **L'écran** (`src/interface/saviez.js`) : une bêtise à la fois, mélangées une fois par lancement ; une nouvelle à chaque ouverture de la page (pas après un « Défaire » fait sur la page), « ← La précédente » / « La suivante → ». Seulement pour toute sa bibliothèque (pas pour une année). **Rien ne bouge tout seul**, sauf la corde d'un duel, une fois (rien si Windows montre moins d'animations). Les couleurs des duels sont fixes (bleu `#1F7FA8`, orange `#C0612B`), vérifiées lisibles aussi par les daltoniens ; noms et scores toujours écrits. Les dessins : les émojis de Windows.
- **Précisé le 10/12/2026, à l'étape 14 (« Ma musique », `12-films-musique.md`)** :
  - **La migration n° 6** crée d'un coup ce qu'il faut pour les étapes 14 à 17 : `genres_musique` (ses genres, dans l'ordre de sa feuille), `albums` (artiste, titre, support tel qu'elle l'a noté, ses morceaux en JSON `[{ titre, duree }]`, et la place pour ce qui viendra d'Internet et pour la jaquette) et `films`.
  - **L'import** (`src/import/importer-musique.js`, dans la même transaction que ses livres) : 254 albums, 3 223 morceaux ; « - » = sans titre (135 albums) ; « CD 3 » = le 3e disque d'un coffret ; ses MAJUSCULES restent. « VINYLE34 » et « VINYLE35 » (2 albums, sûrement des 33 tours recopiés par le tableur) s'affichent « Vinyle 33 tours ». L'historique dit « 9764 livres, 254 albums ».
  - **Les sauvegardes, « Revenir à une sauvegarde » et « Reprendre mon tableur à jour »** comprennent `albums`, `genres_musique` et `films` (la liste `TABLES` de `sauvegardes.js`). **L'export** a une feuille « musique », comme la sienne.
  - **« Chercher »** cherche dans l'écran où elle est : sur « Ma musique », un artiste, un album ou un morceau (`MB.musique.chercher`) ; en quittant cet écran, la case reprend la recherche de ses livres.
  - **Le menu réorganisé** (ta décision du 10/12/2026, pour que le menu tienne sur son écran avec « Ma musique » et bientôt « Mes films ») : **« Récapitulatifs » et « Mes statistiques » ne font plus qu'une entrée, « Mes chiffres »**, avec 2 onglets en haut de ses 2 pages (`[data-chiffres]`) ; elle rouvre la dernière vue. **L'alerte de sauvegarde** tient sur 1 ligne (« ⚠ Pas encore de sauvegarde ») ; le détail est dans la bulle et dans « Sauvegardes ». Il reste 41 px dans le pire cas (« ↶ Défaire » sur 2 lignes, en A++) : juste la place de « Mes films ».
- **Précisé le 10/12/2026, à l'étape 15 (« Mes films » et les fiches détaillées)** :
  - **L'import** (`src/import/importer-films.js`) : ses feuilles « films » (442) et « films animation » (126, avec ses 3 lignes de groupe), lues par le nom de leurs colonnes. Les réalisateurs : prénom et nom dans 2 colonnes, un par ligne s'ils sont plusieurs ; le prénom est mis en « Prénom » (« CHARLIE » → « Charlie »), le nom reste comme elle l'a écrit. Les acteurs : le nom, puis le rôle à la ligne. **« O » = je l'ai, « N » = liste d'envies : hypothèse** (328 et 240), à confirmer avec elle le 13/12.
  - **L'affichage « Prénom NOM »** (`src/logique/films.js`) : « Charlie CHAPLIN » ; les films rangés au NOM du 1er réalisateur, puis par année ; un acteur « JACKIE COOGAN » → « Jackie COOGAN » (le dernier mot est le nom) ; une case de 3 mots ou plus sans rôle à part (« MAX SCHRECK ORLOK ») reste comme elle l'a tapée.
  - **Les fiches détaillées** (`src/interface/fiche-media.js`) : un écran pour un film ou un album ; « ← Revenir à ma liste » ramène à la même place ; « Chercher » depuis une fiche cherche dans sa liste.
  - **Le menu** : le titre « Ma bibliothèque » un peu resserré ; avec « Ma musique » et « Mes films », il reste environ 7 px dans le pire cas (A++, « ↶ Défaire » sur 2 lignes, pas encore de sauvegarde). **Une entrée de plus ne tiendrait pas** : il faudrait d'abord réorganiser.
  - **L'export** a 2 feuilles de plus, « films » et « films animation », comme les siennes (O / N, ses lignes de groupe).
- **Précisé le 10/12/2026, à l'étape 16 (ajouter, modifier, supprimer un album ou un film)** :
  - **`src/logique/media.js`** : ajouter, modifier, supprimer, « Je l'ai acheté » ; chaque action est écrite tout de suite, avec une ligne d'historique **« media »** qui garde la ligne entière d'avant et d'après (**sa jaquette comprise**, en base64). « Défaire » (dans `livres.js`) remet celle d'avant ; un genre de musique créé pour un album est retiré s'il ne sert plus.
  - **Les doublons** : un album de même artiste et même titre, un film de même titre (et de même année, si elle est connue) : « Vous l'avez déjà », avec « Voir sa fiche » ou « L'ajouter quand même ».
  - **Ce qu'elle tape** : le réalisateur en 2 cases (Prénom / Nom ; le nom est mis en MAJUSCULES, le prénom en « Prénom ») ; les acteurs, un par ligne, le rôle entre parenthèses ; les morceaux, un par ligne (la durée trouvée sur Internet reste pour un morceau dont le titre ne change pas) ; un nouveau film d'animation va à la fin de son groupe.
  - **L'écran** (`src/interface/form-media.js`, les boutons de `fiche-media.js`) : « + Ajouter un album / un film » en haut de « Ma musique » et « Mes films » (« + Ajouter une pile » y est caché) ; après « Ranger », le message sous sa ligne ; « Supprimer… » en bas de la fiche, après une question ; « Défaire » depuis une fiche y reste si l'album ou le film existe encore.
  - **Après la 1re passe du testeur** : un artiste (ou un réalisateur) qu'elle a déjà garde son écriture à elle (« antonio vivaldi » → « ANTONIO VIVALDI ») ; le genre d'un album n'est pas choisi d'avance, un artiste connu le remplit, et **une phrase dit où l'album sera rangé** (comme la place d'un livre) ; un nouveau genre doit avoir un nom ; l'erreur s'affiche sous la case à corriger ; modifier depuis la fiche y revient.
  - **Le brouillon « media »** (dans `reglages`, comme « ajout » et « pile ») : ce qu'elle tape est gardé une demi-seconde après la dernière touche ; au lancement, « Vous aviez commencé à ajouter un album… Le reprendre ». Échap ou un autre écran le gardent ; « Annuler » et « Ranger » l'oublient.
- **Précisé le 10/12/2026, à l'étape 16 bis (la fiche d'une personne)** :
  - **`src/logique/personnes.js`** : `cinema(db, nom)` (les films qu'une personne a réalisés et ceux où elle joue, avec son rôle, par année ; chaque film compté une fois) et `artiste(db, nom)` (ses albums dans l'ordre de « Ma musique »). Le nom est reconnu par sa clé (sans accents, majuscules ni ponctuation) ; tout est recalculé à l'ouverture (une vingtaine de millisecondes) ; aucune migration.
  - **L'écran** : `src/interface/fiche-personne.js` (l'écran `fiche-personne`) ; tout bouton `[data-personne]` (« cinema » ou « artiste ») y mène, où qu'il soit.
  - **« ← Revenir » pas à pas** (`src/interface/retours.js`) : un chemin retient d'où elle vient (sa liste, au même endroit, puis chaque fiche) ; ouvrir une fiche depuis une liste le recommence ; rouvrir la même fiche (un message, « Défaire », le formulaire) ne l'allonge pas. Le bouton dit où il ramène.
- **Précisé le 10/12/2026, à l'étape 17 (Internet pour ses films et sa musique, ses images)** :
  - **Les sources** (`src/internet/medias.js`) : un film, **une seule demande** au service de requêtes de Wikidata pour le trouver (2 recherches par titre, sur le nom et dans le texte, ne restent que les films) ; puis ses détails (Wikidata : durée en minutes, genres, scénaristes, compositeurs, récompenses, le livre dont il est tiré), le début de l'article Wikipédia en français (le résumé, licence CC BY-SA citée) et l'affiche de l'article Wikipédia en anglais. Un album : MusicBrainz (les albums de ce titre et de cet artiste ; une édition officielle avec autant de morceaux que les siens, ou le bon disque d'un coffret ; le label), la jaquette chez Cover Art Archive.
  - **Wikidata range de plus en plus de noms dans la langue « mul »** (le nom commun à toutes les langues) : le Nosferatu de 1922 n'a plus de nom « fr ». Les requêtes lisent « fr », puis « mul », puis « en ».
  - **Les limites de Wikimédia (2026)** : sans adresse e-mail dans le nom du logiciel (notre règle : aucune donnée personnelle), **10 demandes par minute**. Un film en coûte 2 (le résumé, l'affiche) : assez pour elle, qui clique un film à la fois. Le passage vers Internet (`transport.js`) espace les demandes à Wikipédia et Wikidata de 6 secondes, et **réessaie 2 fois au plus** quand un site dit « occupé » ou « trop de demandes » avec une attente courte (MusicBrainz est souvent « occupé » le soir). L'outil d'enregistrement ne garde jamais une réponse « occupé ».
  - **Les images** (`src/logique/images.js`) : reconnues à leurs premiers octets (JPEG, PNG, GIF, WebP, BMP ; 20 Mo au plus), puis lues et refaites par le cœur d'Electron (`nativeImage`, dans `main.js`) : 400 pixels de haut au plus, en JPEG. Une image illisible est refusée avec un conseil (« clic droit, Copier l'image, puis Coller une image »). Elles sont gardées dans la base (colonnes `image`, `image_source` de la migration n° 6), affichées en `data:` (la seule forme d'image que la page accepte), jamais exportées.
  - **⚠ Electron 45 a changé le presse-papiers** : plus de `readImage` ; il se lit comme dans un navigateur (`clipboard.read()` → des éléments typés, `getType('image/png')`). Les tests de la vraie fenêtre remettent le texte du presse-papiers comme avant.
  - **La logique** (`src/logique/media-internet.js`) : chercher, proposer (l'avant / après, avec l'image refaite), garder ce qui est coché, effacer ; ses images (coller, choisir, effacer). Tout passe par `media.changer` : une ligne d'historique « media » garde la ligne entière (image comprise), donc **tout se défait**. Ses cases ne changent jamais ; son résumé n'est jamais remplacé ; ses morceaux restent (seule leur durée s'ajoute, par le titre, ou dans l'ordre s'il y en a autant ; ceux d'Internet seulement si elle n'en a noté aucun).
  - **« Adapté de »** : le livre dont un film est tiré est cherché dans ses livres (même titre, même nom de famille) : « 📖 Vous avez ce livre », un lien vers sa fiche.
- Ce qui coûterait cher à changer plus tard : le choix d'Electron, la structure de la base (d'où les migrations), et la façon de faire « Défaire » (l'historique). C'est pour ça qu'on les fixe ici.

## Chercher les infos d'un livre sur Internet (« juste après », en option)

> **Mis à jour le 09/12/2026** : de nouveaux essais (BnF, data.bnf.fr, Wikidata, Wikipédia, Open Library, Service Couvertures de la BnF), les droits de chaque source, et ce qu'elles donnent pour la 4e de couverture sont dans **`09-ajouts.md`** (validé le 09/12/2026 ; c'est l'étape 9 du plan). Ce qui suit reste vrai ; Google Books est confirmé inutilisable sans clé.

| API | Gratuite, sans compte ? | Pour ses livres | Conditions |
|---|---|---|---|
| **Catalogue de la BnF** (SRU) [T20] | Oui, sans clé | **La meilleure** : le dépôt légal français. Le test a trouvé *L'Étranger*, Folio n° 2 de 1971, avec son éditeur, son année et sa collection. Recherche par titre et auteur possible, mais il faut filtrer les résultats. Piège : avec un ISBN à 13 chiffres, il faut la recherche « fuzzyISBN » | Licence Ouverte : **citer la source** (BnF) et la date. Rester à environ 1 recherche par seconde [T21] |
| **Open Library** [T23] | Oui, sans clé | Correcte : Folio et Livre de Poche trouvés lors des tests | 1 recherche par seconde, et télécharger en masse est interdit |
| SUDOC (universités) [T22] | Oui, sans clé | En secours | 1 recherche par seconde |
| Google Books [T24] | **Non** : il faut un compte Google Cloud et une clé | Pas testé | Non retenu (cela demanderait de créer un compte) |

**Ce qu'on fera** : la BnF d'abord, puis Open Library. Elle tape un ISBN ou un titre et un auteur, le logiciel lui propose **une liste d'éditions** et **elle choisit**. Rien n'est rempli sans son accord. Sans Internet, le bouton est grisé, avec une explication. Seuls le titre, l'auteur ou l'ISBN sont envoyés, rien d'autre.

## L'installation chez elle : le point à vérifier avant de coder

> **Changé le 09/12/2026** : l'installation chez elle est l'**étape 11** du plan, le **13/12/2026**, faite **par une proche** ; l'installateur est préparé d'abord (étape 6). Voir `09-ajouts.md`. Smart App Control est vérifié en premier, et l'installation s'arrête s'il est activé.

- **Sans signature de code**, Windows affiche « Windows a protégé votre ordinateur » sur un fichier **téléchargé** : il faut cliquer « Informations complémentaires » puis « Exécuter quand même ». Microsoft précise que même un certificat payant ne supprime plus cette alerte pour un nouveau logiciel [T16]. Il ne sert donc à rien d'en acheter un pour une seule utilisatrice.
- **Comment l'éviter** : la première installation se fait **par toi, avec une clé USB**. Un fichier copié sur une clé au format **FAT32** perd l'étiquette « téléchargé d'Internet » [T17]. Les mises à jour suivent le même chemin, ou tu les fais lors de tes visites.
- **⚠ Le point qui peut bloquer : « Smart App Control »** (Windows 11). S'il est **activé**, il bloque **tout** logiciel non signé [T18]. Il faut **vérifier chez elle** : Sécurité Windows › Contrôle des applications et du navigateur › Smart App Control.
  - S'il est **désactivé** ou en mode **évaluation**, il n'y a aucun problème.
  - S'il est **activé**, il faudrait le désactiver avec son accord, ou signer le logiciel (certificat Certum : environ 69 € pour un projet open source, ou 139 € [T19]). C'est une **dépense, donc ta décision**.

## Les coûts

| Poste | Coût |
|---|---|
| Electron, SQLite, SheetJS, electron-builder, Playwright | 0 € (gratuits et libres) |
| Hébergement | 0 € (rien en ligne) |
| API des livres (BnF, Open Library) | 0 € |
| Signature de code | 0 €, sauf si Smart App Control est activé chez elle (de 69 € à 139 €, à décider) |
| **Total prévu** | **0 € par mois** |

## La sécurité minimale

- **Pas de compte, pas de mot de passe, pas de données envoyées.** Usage privé : pas de démarche RGPD. Ses données ne quittent son PC que vers ses propres sauvegardes.
- **Les règles de sécurité d'Electron** [T1] : isolation de la page, `sandbox`, pas d'accès direct de la page au système. Les données venues d'Internet sont affichées comme du texte, jamais comme du code.
- **Aucun mouchard**, aucune statistique d'usage envoyée. Le rapport de dépannage est un fichier qu'**elle** choisit de t'envoyer.

## Sources (consultées le 09/12/2026)

- [T1] https://releases.electronjs.org/ et https://www.electronjs.org/docs/latest/tutorial/security
- [T2] https://www.electronjs.org/docs/latest/tutorial/electron-timelines
- [T3] electron-builder (NSIS), version 26.18.0 selon le sous-agent
- [T4] https://nodejs.org/docs/latest-v24.x/api/sqlite.html et https://github.com/electron/electron/pull/47706
- [T5] https://v2.tauri.app/release/
- [T6] https://v2.tauri.app/start/prerequisites/
- [T7] https://v2.tauri.app/distribute/windows-installer/
- [T8] https://v2.tauri.app/plugin/sql/
- [T9] https://pypi.org/project/pywebview/
- [T10] https://discuss.python.org/t/pyinstaller-false-positive/43171
- [T13] https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4 et https://tech-insider.org/tauri-vs-electron-2026/ (chiffres indicatifs)
- [T14] https://users.rust-lang.org/t/installing-microsoft-c-build-tools/133170
- [T15] https://docs.sheetjs.com/docs/miscellany/formats
- [T16] https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation (mis à jour le 17/08/2026)
- [T17] https://textslashplain.com/2016/04/04/downloads-and-the-mark-of-the-web/
- [T18] https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003
- [T19] https://shop.certum.eu/open-source-code-signing.html et https://shop.certum.eu/code-signing.html
- [T20] https://api.bnf.fr/fr/api-sru-catalogue-general
- [T21] https://www.bnf.fr/fr/conditions-de-reutilisations-des-donnees-de-la-bnf
- [T22] https://www.data.gouv.fr/dataservices/api-systeme-universitaire-de-documentation-sudoc
- [T23] https://openlibrary.org/developers/api
- [T24] https://developers.google.com/books/docs/v1/using
