# 11. La page « Mes statistiques » : cadrage court

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Statut : **validé le 10/12/2026**, avec tes réponses (en bas). Maquettes : `11-maquettes-statistiques.html` (à ouvrir en double-cliquant), 2 écrans.
> À faire **après** tout ce qui est déjà prévu : les étapes 6 à 10 (finies) et le lot 1 de la refonte de l'interface (`10-refonte-interface.md`, en cours).
> Version courte du skill `demarrer-projet` : personas, parcours, maquettes, technique, plan. Les hypothèses sont marquées **(hypothèse)** : corrige ce qui ne va pas.

## Ce que tu as demandé

> « une page stat (le nombre de livres dans la collection, combien reste à acheter, mon panier moyen, bref quelques infos et stats sur la bibliothèque) »

## Ce que ses données permettent vraiment

Mesuré le 10/12/2026 sur une **copie** de son fichier du 09/12/2026 (9 764 livres). Ce sont les chiffres de la maquette, et ceux que les tests vérifieront.

| Ce qu'on peut compter | Le chiffre | Ce qu'il faut savoir |
|---|---|---|
| Sa collection | **8 726 livres** : 7 937 papier, 789 numériques | Sûr : c'est déjà dans les compteurs en haut |
| Il reste à acheter | **1 038 livres** (sa liste d'envies) | **Aucun n'a de prix** : on ne sait pas combien ils coûteront |
| Ce qu'elle a dépensé | **au moins 24 000 € environ** | Seulement pour les **6 294** livres papier dont le prix est noté. **1 643** n'ont pas de prix, et ses numériques ont tous un prix de 0 € |
| Le prix d'un livre | **3,80 €** en moyenne ; la moitié coûtent **moins de 2,98 €** | Elle chine : 433 livres notés à 0 € |
| Son panier moyen | **39,47 €** pour **10,8 livres** par jour d'achat | Calculé sur les 561 jours où elle a noté des livres papier avec un prix (voir la question 1) |
| Ses achats par année | 2026 : 232 livres, 977 € ; 2025 : 447 livres, 992 € ; 2022 : 607 livres, 2 141 €… | Dates notées du 04/01/2000 au 08/11/2026. 1 636 livres papier n'ont pas de date |
| Ses genres | littérature générale 4 158 ; policier – espionnage 1 344 ; fantastique – S-F 881 ; théâtre 604 ; bande dessinée 581 | 25 genres |
| Ses zones | France 3 954 ; Europe occidentale 2 004 ; Amérique du Nord 1 037 ; Europe de l'Est 422 ; Asie 281 | 11 zones |
| Ses auteurs les plus présents | BALZAC 100 ; DUMAS 96 ; ZOLA 89 ; HUGO 77 ; VERNE 46 | 115 livres sans auteur nommé (collectifs) : mis à part |
| Auteures et auteurs | **1 616 livres écrits par des femmes** (19 %), 6 981 par des hommes, 129 collectifs | D'après sa légende (auteur / auteure), déjà dans la base |
| Quelques records | Le plus cher : *Les Misérables* (HUGO, édition illustrée), 35 € ; le premier achat noté : 4 janvier 2000 | |

**Ce qu'on ne peut pas compter** : le prix de sa liste d'envies, ce qu'elle a lu (ce n'est pas noté), la place sur les étagères en mètres (l'épaisseur n'est connue que pour quelques livres).

## Pour qui

- **Elle** (l'étalon) : elle tient ses récapitulatifs à la main depuis des années, elle aime ses chiffres. Elle veut voir **d'un coup d'œil** combien elle a, combien il lui en manque, combien elle dépense. Elle n'a jamais vu de graphique dans son tableur : **les chiffres sont toujours écrits en clair**, la barre ne fait qu'aider à comparer.
- **Toi** : rien à faire. C'est calculé, sans réglage et sans Internet.
- **Le relais (une proche)** : peut le lui montrer comme une « récompense » du travail fait dans le logiciel.

## Les principes (en plus de ceux de `04-parcours.md` et de la refonte)

1. **Le chiffre d'abord, en grand, avec une phrase** : « 1 038 livres à acheter », et non un graphique seul.
2. **Toujours dire sur quoi c'est calculé** quand il manque des données : « pour les 6 294 livres dont le prix est noté ».
3. **Rien n'est enregistré** : tout est recalculé à l'ouverture de la page, comme la place n°. Après un ajout ou un « Défaire », les chiffres sont justes.
4. **Rien à régler**. Un seul choix : la période (« Toute ma bibliothèque », ou une année).
5. **Pas de camembert ni de graphique compliqué** : des barres horizontales, avec le nombre écrit au bout. Une seule couleur.
6. **Un chiffre mène à ses livres** quand c'est utile : « Voir la liste » sous « 1 038 à acheter ».

## Les parcours

### Elle : « Combien il m'en reste à acheter ? »
Menu « Mes statistiques » → la 2e case en haut : « **1 038 livres** à acheter » → « Voir la liste » ouvre « Mes livres » sur « Seulement la liste d'envies ».

### Elle : « Combien j'ai dépensé cette année ? »
Menu « Mes statistiques » → « Pour : 2026 » → les cases deviennent « 232 livres achetés », « 977 € », « panier moyen » de l'année, et les achats mois par mois.

### Elle : « Qu'est-ce que je lis le plus ? »
Les barres « Mes genres » et « D'où viennent mes auteurs », puis « Mes auteurs les plus présents ».

## Les fonctionnalités

| Indispensable (cette étape) | Juste après | Plus tard |
|---|---|---|
| 4 cases en haut : ma collection, il reste à acheter (+ « Voir la liste »), ce que j'ai dépensé, mon panier moyen | Un clic sur un genre ou une zone ouvre « Mes livres » sur ce genre ou cette zone | Imprimer la page |
| « Mes achats, année par année » (nombre de livres en barre, euros écrits) | « Les livres sans prix ou sans date » : la liste, pour les compléter | Le prix prévu d'un livre de la liste d'envies, pour estimer ce qu'il reste à dépenser |
| « Pour : toute ma bibliothèque / une année » ; pour une année : mois par mois | | Comparer deux années côte à côte |
| Mes genres, mes zones (les 5 premiers + « les autres ») | | |
| Mes auteurs les plus présents (5) ; auteures et auteurs | | |
| Quelques records (le plus cher, le premier achat noté, le prix médian) | | |
| Une phrase sous chaque chiffre incomplet | | |

## Les situations de la vraie vie

- **Des prix ou des dates manquent** : le chiffre est calculé sur ce qui est noté, et la phrase le dit.
- **Une année sans aucun achat noté** : « Aucun achat noté en 2018. » plutôt qu'un tableau vide.
- **Elle vient d'ajouter un livre** : la page est recalculée à chaque ouverture : il est compté.
- **Elle a fait « Défaire »** : idem, le chiffre revient.
- **A++ sur l'écran de 1366 × 768** : les 4 cases passent sur 2 lignes, rien ne déborde sur le côté.
- **Les numériques ont 0 €** : ils comptent dans la collection, pas dans le prix moyen ni dans le panier moyen.
- **Les ouvrages collectifs** (sans auteur nommé) : à part dans « Mes auteurs les plus présents ».

## Le choix technique

- **Aucune migration, aucun paquet, 0 €, sans Internet.** Tout se calcule par quelques requêtes SQL (`COUNT`, `SUM`, `GROUP BY`) sur sa base : un nouveau fichier `src/logique/statistiques.js`, une fonction de lecture seule dans `api.js`, et l'écran `src/interface/statistiques.js`.
- **Rapide** : 9 764 livres, quelques requêtes : bien moins d'une seconde **(hypothèse, mesurée par un test)**.
- **Les barres** en HTML et CSS (pas de bibliothèque de graphiques). Le nombre est écrit au bout de chaque barre, donc la couleur ne porte aucune information à elle seule.
- **La couleur des barres** suit sa palette (« Réglages », refonte) : une nuance moyenne de sa couleur principale, vérifiée pour bien se voir sur le fond blanc (avec la palette d'origine : `#2E8B62`, vérifiée le 10/12/2026).
- **Le panier moyen** : les livres papier achetés **le même jour** forment un panier. Le panier moyen = la moyenne, sur ces jours, de ce qu'elle a payé (seulement les livres dont le prix est noté). Une pile de l'étape 3 a une seule date : c'est un panier.
- **Le prix médian** (« la moitié de vos livres ont coûté moins de … ») : plus juste que la moyenne quand elle achète surtout à 1 ou 2 €.

## Le plan

| # | À la fin, on peut… | Contenu | Quand **(hypothèse)** |
|---|---|---|---|
| 13 | **Voir les statistiques de sa bibliothèque** | Le menu « Mes statistiques » ; les 4 cases ; ses achats par année et, pour une année, par mois ; ses genres, ses zones, ses auteurs ; auteures et auteurs ; quelques records ; « Voir la liste » | **Juste après le lot 1 de la refonte, avant le 13/12 si possible** (ta réponse). Elle part le 13/12 seulement si elle est finie et testée le 12/12 (la règle) ; sinon, dans la mise à jour 1.1 |

**Les tests de cette étape :**
- `node --test`, sur la copie de son fichier : 8 726 livres (7 937 + 789), 1 038 à acheter, environ 24 000 € sur 6 294 livres, 3,80 € et 2,98 €, 39,47 € et 10,8 livres par panier, 2022 : 607 livres et 2 141 €, les 5 premiers genres et auteurs ci-dessus ;
- après l'ajout d'un livre papier acheté aujourd'hui à 2 € : +1 livre et +2 € ; après « Défaire » : les chiffres d'avant ;
- une année sans achat : la phrase « Aucun achat noté » ;
- Playwright : la page en 1366 × 768, en A et en A++, sans rien qui déborde ; « Voir la liste » ouvre bien la liste d'envies ;
- puis le testeur (au plus 3 passes), comme pour chaque étape. « Fini » garde ses 4 conditions.

## Tes réponses du 10/12/2026

1. **Le panier moyen : les deux**, dans la même case : **par jour d'achat** (39,47 € pour 10,8 livres) et le **prix moyen d'un livre** (3,80 €). ⚠ En 2025, elle n'a que 14 jours d'achat notés pour 277 livres papier : **elle note peut-être ses livres par paquets, à une autre date que l'achat**. Question pour elle (le relais, une proche, la pose le 13/12, ajoutée dans `09-ajouts.md`) ; si c'est le cas, on garde seulement le prix moyen d'un livre (mise à jour 1.1).
2. **Ce qu'il reste à acheter : le nombre seul** (1 038 livres). On n'invente pas de total en euros.
3. **La place dans le menu** : « Mes statistiques » juste sous « Récapitulatifs », dans le groupe du haut (pas de remarque de ta part : gardé).
4. **Quand : avant le 13/12 si possible**, juste après le lot 1 de la refonte (qui touche les mêmes fichiers de l'écran : on attend qu'il soit fini). Elle part le 13/12 seulement si elle est finie et testée le 12/12 ; sinon, dans la mise à jour 1.1.

## Proposé le 10/12/2026, à ta demande : « Le saviez-vous ? » (les petites bêtises)

> Statut : **validé le 10/12/2026** (tes réponses en bas de cette partie). **À faire tout de suite**, avant l'installation du 13/12 (changé le 10/12/2026, à ta demande : c'était la 1.1). Ta demande : « des petites bêtises comme le nombre d'arbres dans la bibliothèque, combien de jours elle pourrait rester au chaud en brûlant ces livres (pas sûr pour celle-là), la distance de toutes les pages empilées… et que ça tourne de temps en temps ».

**Comment ça s'affiche** : une carte « Le saviez-vous ? » en haut de « Mes statistiques », avec **une seule bêtise à la fois**. Elle **change à chaque ouverture de la page** (sans en répéter une avant d'avoir vu toutes les autres), et **elle peut les faire défiler** avec « ← La précédente » et « La suivante → » (ta réponse). **Rien ne bouge tout seul pendant qu'elle lit** : un texte qui change sous les yeux fatigue et inquiète. Un lien « Comment c'est calculé ? » dit d'où vient le chiffre. Le mot « environ » est toujours écrit.

**Ce qu'on sait de ses livres papier** (copie du 09/12/2026) : 4 970 poches, 1 068 grands formats, 393 bandes dessinées, et 1 506 dont le format n'est pas deviné (comptés comme des poches). Les épaisseurs et les tailles sont **celles de ses formats dans « Réglages »** : si elle les corrige, les bêtises suivent. **Ce qu'on suppose** (marqué « non vérifié ») : 250 pages et 180 g pour un poche, 300 pages et 400 g pour un grand format, 48 pages et 450 g pour une BD.

| La bêtise | Son chiffre | D'où il vient |
|---|---|---|
| Empilés, ses livres papier | une tour d'**environ 128 m**, presque la pyramide de Khéops (138 m) | ses formats (épaisseurs) |
| Toutes ses pages mises bout à bout | **environ 360 km**, à peu près Paris – Nantes | ses formats (hauteurs) × pages supposées |
| Toutes ses pages posées à plat | **environ 6 terrains de football** | idem |
| Le nombre de pages | **près de 2 millions** | pages supposées |
| Le poids de sa bibliothèque | **environ 1,8 tonne**, autant qu'un hippopotame | poids supposés |
| Les arbres | **une trentaine d'arbres** | 17 arbres par tonne de papier ([notre-planete.info](https://www.notre-planete.info/actualites/910-papier_recycle)) ; 24 pour le papier de bureau ([Livingston](https://www.livingstonintl.com/livingston-content/uploads/2015/01/paperless-infographic-digital-FR.pdf)) : 30 à 40 |
| Tout lire sans s'arrêter | **plus de 5 ans** jour et nuit ; **67 ans** à 2 heures par jour | 1,5 minute par page (non vérifié) |
| *(à ton choix)* Au chaud en les brûlant | **environ 130 jours**, un hiver entier | papier ≈ bois sec, 4,2 kWh par kg ([Selectra](https://selectra.info/energie/guides/comprendre/pouvoir-calorifique)) ; une maison de 100 m² au gaz ≈ 12 000 kWh par an ([Selectra, d'après l'ADEME](https://selectra.info/energie/guides/conso/chauffage)), soit environ 57 kWh par jour de chauffe. Version plus douce : « Le papier s'enflamme à 451 °F (233 °C), disait Ray Bradbury. Ici, vos livres ne risquent rien. » |
| Ses livres viennent de… | **120 pays** | ses données (sûr) |
| Le titre le plus court, le plus long | « **V** » et « **Z** » ; un recueil de **682 lettres** | ses données (sûr) |
| Ses siècles | **5 002 livres du 20e siècle**, et **55 de l'Antiquité** | ses données (sûr) |
| Sa liste d'envies | au rythme de ses achats de l'an dernier (447 livres), **finie en un peu plus de 2 ans** | ses données (sûr) |

**Technique** : rien de nouveau dans la base. Les chiffres sont calculés avec les autres statistiques ; les suppositions (pages, poids, arbres…) sont écrites à un seul endroit, dans `src/logique/statistiques.js`. Pas d'Internet, pas de paquet.

**Quand : tout de suite** (changé le 10/12/2026, à ta demande ; c'était la mise à jour 1.1). Comme le reste : elles partent le 13/12 seulement si elles sont finies et testées le 12/12.

### D'autres bêtises, en croisant ses données (proposées le 10/12/2026, à ta demande)

Toutes viennent de **ses** données (copie du 09/12/2026) : rien à supposer.

| La bêtise | Son chiffre |
|---|---|
| Son jour record | **le 29 août 2010 : 126 livres rapportés d'un coup** |
| Son mois préféré pour acheter | **septembre** (800 livres papier) |
| Son jour de la semaine préféré | **le mercredi** (141 mercredis d'achat) |
| Ses bonnes affaires | **1 388 livres à 1 € ou moins** ; le moins cher : **0,20 €** |
| Les mots de ses titres | **« vie » 163 fois, « homme » 125, « amour » 109, « mort » 106, « nuit » 103** : la vie gagne contre la mort |
| Les titres partagés | **6 auteurs différents** ont écrit un livre appelé « Poésies » (et 6 « Poèmes ») |
| Sa collection préférée | **Le Livre de poche : environ 1 400 livres**, devant Gallimard et Folio |
| Son auteur le plus ancien | **Homère, vers 800 av. J.-C.** (17 de ses auteurs sont nés avant J.-C.) |
| Les auteurs d'un seul livre | **2 274 auteurs** n'ont qu'un seul livre chez elle |
| Ses numériques | **789 livres** qui pèseraient environ 140 kg en papier, dans une liseuse de 200 g (non vérifié) |

À savoir : certaines de ses dates sont peut-être le jour où elle a **noté** le livre, pas celui de l'achat (la question est posée le 13/12). Le « jour record » et le « jour préféré » en dépendent.

### Encore d'autres, plus drôles (proposées le 10/12/2026 : « moins fun fun, tu aurais d'autres idées ? »)

| La bêtise | Son chiffre | D'où |
|---|---|---|
| **Joyeux anniversaire !** (change chaque jour) | « Aujourd'hui, 10 décembre, X de vos auteurs fêteraient leur anniversaire : … » | les dates de naissance de ses auteurs (2 839 connues) |
| Nés un jour pas comme les autres | **11 auteurs nés un 25 décembre** ; **13 nés un 1er avril**, et ce n'est pas une blague | idem |
| Chats contre chiens | **les chats gagnent 98 à 39** dans ses titres | ses titres |
| La guerre des couleurs | **le noir l'emporte d'un cheveu sur le rouge (73 à 72)** ; le blanc 53, le bleu 33 | ses titres |
| La nuit et le jour | **la nuit (116) bat le jour (67)** ; la mort (137) devance l'amour (123) | ses titres |
| Le dîner des prénoms | **vous pourriez inviter 73 Pierre et 64 Jean** à dîner (et 44 Michel) | les prénoms de ses auteurs |
| L'horoscope de ses auteurs | **la plupart sont Cancer (259)**, devant Sagittaire et Bélier | les dates de naissance |
| Toutes leurs vies bout à bout | **116 000 ans** pour 1 642 auteurs : à l'époque, Néandertal vivait encore en Europe | les dates de naissance et de décès |
| Le doyen | **un de ses auteurs a vécu 104 ans** | idem |
| Main dans la main | **ses 3 750 auteurs, main dans la main : environ 6 km** | 1,6 m par personne (non vérifié) |
| Des baignoires de livres | **environ 15 baignoires** pleines de ses livres papier | ses formats (environ 3 m³) ; une baignoire ≈ 200 litres (non vérifié) |
| En baguettes | **ses 24 000 € environ = environ 21 700 baguettes**, une par jour pendant 59 ans | une baguette ≈ 1,10 € (non vérifié) |
| Un livre par jour | **en lisant un livre par jour, elle aurait tout fini en 2050** | ses données |
| Sa liste d'envies, le dimanche | **un livre de sa liste chaque dimanche : fini en 2046** | ses données |
| Le tour du monde | **120 pays et régions** : encore 73 pour faire les 193 pays de l'ONU | ses données ; ONU : 193 États membres |

### Les duels mis en scène (proposés le 10/12/2026 : « les VS, il faudra les mettre en scène »)

Maquettes : écrans 3 et 4 de `11-maquettes-statistiques.html`.

- **Les duels** : chats contre chiens (98 – 39), le noir contre le rouge (73 – 72), la nuit contre le jour (116 – 67), l'amour contre la mort (123 – 137, « … mais la vie (163) les bat tous les deux ! »), Pierre contre Jean (73 – 64, « le grand dîner de vos auteurs »), les poches contre les grands formats (4 970 – 1 068).
- **Comme un match** : en haut « Le grand match de vos titres », puis le nom du duel ; **chaque camp a son dessin, son nom et son score en grand** ; 🏆 à côté du gagnant ; **une corde** (une barre bleue et orange) qui part du milieu et **glisse vers le gagnant**, une seule fois, quand la carte apparaît ; en dessous, **le verdict** en une phrase drôle (« Les chats gagnent haut la patte », « La nuit tombe sur le jour »).
- **Les scores serrés** (moins de 2 % d'écart) ont un badge « 📸 Photo-finish ! » : « Le noir l'emporte d'un cheveu, par un seul titre ! ».
- **Pour elle** : tout est écrit (noms et scores) ; les couleurs ne font que décorer (bleu `#1F7FA8` et orange `#C0612B`, vérifiées lisibles aussi par les daltoniens) ; **pas d'animation si Windows est réglé pour en montrer moins** ; la corde ne bouge qu'une fois.
- **Les dessins** : les émojis de Windows (🐱 🐶 🌙 ☀️…), aucun fichier à ajouter. À changer pour de vrais dessins si une proche qui travaille dans le graphisme en a envie.
- **Technique** : les scores sont comptés dans ses titres (« chat » ou « chats », mot entier) et dans les prénoms de ses auteurs ; la longueur de la corde est donnée par le script (la sécurité de la page refuse les `style="…"`). Les verdicts sont écrits à l'avance, un par duel, avec une version pour « le gagnant change » (si elle ajoute 60 livres de chiens).

### Tes réponses du 10/12/2026

1. **Les bêtises** : celles du premier tableau, **avec « au chaud en les brûlant : environ 130 jours »** ; et tu as demandé d'autres idées en croisant ses données (le tableau ci-dessus, à valider).
2. **La rotation** : une nouvelle à chaque ouverture, et **pouvoir les faire défiler**.
3. **Quand** : d'abord la mise à jour 1.1, puis **tout de suite** (« on rajoute au cahier des charges les bêtises et on l'implémente maintenant »).
4. **Les idées plus drôles** : « j'aime beaucoup » : **toutes gardées** ; **les duels mis en scène** comme dans les écrans 3 et 4 des maquettes (validé : « c'est bien »).

Sources consultées le 10/12/2026.
