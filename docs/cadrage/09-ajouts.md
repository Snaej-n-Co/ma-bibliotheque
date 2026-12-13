# 9. Les ajouts d'avant l'installation : les fiches, Internet, les protège-livres

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> **Cadrage court** (skill `demarrer-projet`, version courte : personas, parcours, maquettes, technique, plan), rédigé le 09/12/2026.
> **État : validé le 09/12/2026, avec tes corrections** (voir « Tes réponses du 09/12/2026 ») : l'installation chez elle passe au **13/12/2026**, faite par une proche, et l'installateur se fait d'abord.
> Les maquettes : `09-maquettes-ajouts.html` (double-cliquer ; 9 écrans, de A à I : I est le premier lancement chez elle).
> **Une maquette qui fonctionne pour les protège-livres** (POC 2, jetable) : `../../poc/protege-livres.html` (double-cliquer). On y choisit ses livres, le format, l'épaisseur, le sens de l'écriture, A4 ou A3, et on **imprime pour de vrai** (avec la page d'essai). C'est la référence pour l'étape 8.
> **(hypothèse)** = à confirmer avec elle. Les essais sur Internet ont été faits le 09/12/2026 (sources en bas de page).

## Ce que tu as demandé

Tes mots (orthographe corrigée) : « si on clique sur un livre, on peut voir la fiche du livre, si possible avec la 4e de couverture, et une fiche auteur où l'on peut voir ce que l'auteur a écrit et ce que l'on a. Commencer à voir pour les API. Elle aimerait imprimer des protections pour ses livres, avec le nom sur la tranche : un onglet Réglages où elle donne les dimensions typiques d'un format de livre, et tu lui proposes une feuille prête à imprimer qu'elle peut retoucher. »

| Sujet | Ce qu'on propose, en une phrase |
|---|---|
| 1. **La fiche du livre** | Un clic sur un titre ouvre sa fiche : tout ce qu'on sait du livre, sa place avec ses voisins, **le résumé (la 4e de couverture)** et ses notes. |
| 2. **La 4e de couverture et les infos d'Internet** | Un bouton « Chercher les infos sur Internet » : la BnF propose ses éditions, **elle choisit la sienne**, et le logiciel ajoute l'éditeur, les pages, la hauteur et, quand il existe, le résumé. Elle peut toujours recopier la 4e elle-même. |
| 3. **La fiche de l'auteur enrichie** | « Qui est-il ? » et « **Ce qu'il a écrit** », avec, pour chaque œuvre, ce qu'elle a (papier avec la place, numérique, liste d'envies) et « + Liste d'envies » pour le reste. |
| 4. **Les protège-livres** | Dans « Réglages », **ses formats de livres** (hauteur, largeur, épaisseur). Le logiciel devine le format d'après l'édition, prépare **une feuille à la taille réelle**, qu'elle retouche dans le logiciel ou dans LibreOffice, puis l'imprime. |

**Ce qui ne change pas** : tout marche sans Internet ; Internet ne sert **que quand elle clique** ; rien n'est rempli sans son accord ; tout se défait ; aucun paquet à installer ; 0 €.

## Les personas (rien de nouveau, mais ce que ces ajouts leur font)

- **Elle (l'étalon)** :
  - elle **gagne** : retrouver de quoi parle un livre, savoir ce qui lui manque chez un auteur (pour sa liste d'envies et la brocante), et des protège-livres à sa mesure ;
  - **ses risques** : un écran de plus où se perdre ; des infos d'Internet fausses ou en anglais ; une impression à la mauvaise taille (papier gâché) ; un mot technique (« API », « ISBN » seul, « PDF »).
- **Toi (le dépanneur)** :
  - un service en ligne peut changer sa façon de répondre ou fermer. D'où : des sources gratuites et publiques (la BnF d'abord), **les infos gardées sur son PC** une fois trouvées, et une commande qui vérifie que les sources répondent encore (`npm run test:internet`) ;
  - l'impression dépend de **son** imprimante : une page d'essai règle la question à l'installation.
- **La proche (le relais)** : **c'est elle qui installe le logiciel chez l'utilisatrice, le 13/12/2026**, sans toi (ta réponse du 09/12/2026). Il lui faut une fiche d'installation pas à pas, une consigne claire si Smart App Control bloque, et « Préparer un rapport » pour t'envoyer un souci. « ↶ Défaire » marche aussi pour ces ajouts.

## Les principes de ces ajouts (en plus de ceux de `04-parcours.md`)

1. **Une fiche est un écran**, avec « ← Revenir à ma liste » qui ramène **au même endroit** de la liste (9 764 livres : se perdre coûterait cher).
2. **Internet seulement quand elle clique.** Rien ne part tout seul. Ce qui est envoyé : le titre et l'auteur (ou l'ISBN), jamais rien d'autre. Une demande par seconde au plus, par site.
3. **Rien n'est rempli sans son accord** : un écran « avant / après », et ses cases à elle (titre, auteur, édition, genre, pays) **ne sont jamais écrasées**.
4. **Toujours la source et la date** sous ce qui vient d'Internet (« Source : BnF, consulté le … »). C'est aussi une condition des licences.
5. **Ce qui est trouvé est gardé sur l'ordinateur** : la fiche s'affiche ensuite sans Internet, passe dans les sauvegardes et dans l'export vers un tableur.
6. **Voir avant d'imprimer** : un aperçu à l'échelle, les plis en pointillés, et une page d'essai avec un trait de 10 cm à mesurer.
7. **Les mots** : « résumé (la 4e de couverture) », « protège-livre », « tranche », « rabat », « format ». Jamais « API », « métadonnées », « PDF » ou « ODG » seuls.

## Les parcours

### Elle : « De quoi parle ce livre ? » (la fiche du livre)

1. Dans « Mes livres », elle clique sur le titre « Les Misérables » (ou Entrée au clavier). **Sa fiche s'ouvre** (maquette B) : sa place sur l'étagère avec ses voisins, ses cases (édition, achat, 1re édition, période), le format deviné, et deux cases : **« Résumé (la 4e de couverture) »** et **« Mes notes »** **(hypothèse)**.
2. La case « Résumé » est vide. Elle a le livre à côté d'elle : elle **recopie la 4e** (ou la colle). C'est gardé dès qu'elle quitte la case, et « ↶ Défaire » est là.
3. « ← Revenir à ma liste » : la liste est au même endroit, la ligne du livre surlignée.

### Elle : « Trouve-moi le résumé » (Internet)

1. Dans la fiche, elle clique **« Chercher les infos sur Internet »** (maquette C).
2. La BnF répond en 1 à 2 secondes avec les éditions de ce livre. **Celle qui ressemble à sa case « Édition »** (« Folio - 2 - 1971 » : même collection, même numéro, même année) est en tête, en vert : « C'est sûrement la vôtre ».
3. Elle clique « **C'est la mienne** ». Un écran « avant / après » (maquette D) montre ce qui sera **ajouté** : l'éditeur, les pages, la hauteur, l'ISBN, et un résumé s'il en existe un, avec sa source. Elle peut décocher le résumé.
4. « **Garder ces infos** » : c'est écrit, et défaisable.
5. **Aucune édition ne correspond** (un vieux poche que la BnF ne détaille pas) : « Aucune n'est la mienne : garder seulement le résumé du livre ».
6. **Sans Internet** : le bouton est grisé, avec « Pas d'Internet pour le moment. Tout le reste marche. »

### Elle : « Qu'est-ce que Verne a écrit que je n'ai pas ? » (la fiche de l'auteur)

1. Dans la fiche d'un livre, elle clique sur le nom de l'auteur (ou elle passe par « Fiches des auteurs »).
2. **La première fois** : « Chercher qui est cet auteur sur Internet ». S'il y a plusieurs personnes du même nom, le logiciel montre leurs dates et leur métier (« Jules Verne, 1828-1905, romancier, dramaturge… ») ; elle choisit **une seule fois**.
3. La fiche montre (maquette E) :
   - **« Qui est-il ? »** : une ligne de la BnF et deux ou trois phrases de Wikipédia, avec leurs sources ;
   - **« Ce qu'il a écrit »**, de la plus ancienne à la plus récente, avec pour chaque œuvre : « papier · n° 430 », « numérique », « liste d'envies » ou « pas chez vous » ;
   - le bouton « **Seulement celles que je n'ai pas** », et « **+ Liste d'envies** » sur chacune (le livre est ajouté à sa liste d'envies, rangé à sa place, défaisable).
4. Si sa fiche n'a pas de dates ou de lieux, le logiciel **propose** ceux de la BnF ; elle accepte case par case. Il ne change jamais une date qu'elle a déjà écrite.
5. Les infos sont gardées : la prochaine fois, la fiche s'affiche tout de suite, même sans Internet, avec « Mettre à jour ».

### Elle : « J'imprime des protège-livres pour ma pile de brocante »

1. À la fin d'une pile, elle clique « **Faire les protège-livres de cette pile** » (ou, dans la fiche d'un livre, « Ajouter à ma feuille de protège-livres », ou dans l'onglet « Protège-livres », « + Ajouter un livre »).
2. L'onglet **« Protège-livres »** (maquette G) montre « Ma feuille » : chaque livre avec son **format deviné d'après l'édition** (« Folio » → poche) et l'**épaisseur du dos** (celle du format, ou calculée d'après le nombre de pages si la BnF l'a donné).
3. Pour chaque livre, l'aperçu montre le protège-livre **à l'échelle** : rabat, dos du livre (4e), tranche, devant (1re), rabat, avec les plis en pointillés. Elle peut retoucher :
   - le **format** (« changer ») et l'**épaisseur** (− / +, au millimètre, après l'avoir mesurée avec une règle) ;
   - le **texte de la tranche** (« VERNE — Le Tour du monde en quatre-vingts jours ») et la **taille du texte** (auto, − / +) ;
   - **le sens de l'écriture sur la tranche**, pour ce protège-livre : **de bas en haut**, **de haut en bas**, ou **à l'horizontale** (des lignes courtes, pour un dos épais) **(ta demande du 09/12/2026)**. Le réglage donne seulement le sens proposé au départ.
4. Un livre **trop grand pour sa feuille** (un grand format sur de l'A4) : le logiciel le dit et propose une **étiquette de tranche** (maquette H), à coller sur une protection en papier kraft ou en plastique, ou la feuille A3 si son imprimante le permet.
5. « **Imprimer les 3** » : la fenêtre d'impression de Windows s'ouvre. Ou « **Enregistrer pour retoucher dans LibreOffice** » : un fichier s'ouvre dans LibreOffice Draw, où chaque texte et chaque cadre se déplace et se change.
6. Une fois imprimés, les livres quittent la feuille, et leur fiche dit « Protège-livre imprimé le … » **(hypothèse)**.

### Elle, ou la proche le 13/12 : les réglages (maquette F)

1. Le bouton « **Réglages** », en haut à droite à côté de la taille du texte (pas un onglet de plus : la barre des onglets est déjà pleine en 1366 × 768).
2. **Ses formats de livres** : 3 formats proposés (poche, grand format, bande dessinée), à **vérifier avec une règle** sur ses livres. Chaque format a les mots qui le reconnaissent dans l'édition (« Folio, Livre de poche, 10/18… »). Elle peut en ajouter, les renommer, les monter ou descendre (le premier qui reconnaît l'édition gagne).
3. **Son imprimante** : A4 ou A3 (elle a les deux, d'après ta réponse), le bord blanc qu'elle n'imprime pas, et la **page d'essai** : un cadre et un trait de 10 cm. Si le trait ne fait pas 10 cm, on corrige le réglage de Windows (« taille réelle »), pas le logiciel.
4. **Ses protège-livres** : le sens de l'écriture **par défaut** (de bas en haut, de haut en bas, ou à l'horizontale), et ce qui va au dos du protège-livre (le résumé, ou rien). Le sens se change ensuite pour chaque protège-livre, dans l'éditeur.
5. **Internet** : « Oui, quand je clique » ou « Jamais ».

## Les fonctionnalités

| Dans ces ajouts (avant l'installation) | Pour qui | Juste après | Plus tard, si elle le demande |
|---|---|---|---|
| La fiche du livre (clic sur le titre), avec sa place et ses voisins | Elle | Imprimer la liste d'une pile et la liste d'envies (l'ancienne étape 7) | **L'image de la couverture** dans la fiche, et sur le devant du protège-livre : le Service Couvertures de la BnF la donne en grand pour les livres récents (presque jamais pour ses vieux poches) |
| Le résumé (4e de couverture) et « Mes notes », tapés ou collés | Elle | Chercher les infos **pendant l'ajout** d'un livre (dans le formulaire) | Chercher les infos de **tous** ses livres d'un coup (9 764 demandes : environ 3 h, et le choix de l'édition reste à faire) |
| « Chercher les infos sur Internet » : BnF puis Open Library, elle choisit l'édition, avant / après | Elle | Une couleur par genre sur les protège-livres | Le scan des codes-barres (ISBN) |
| Le résumé trouvé sur Internet : BnF (son édition ou une autre édition du même livre), Open Library, ou Wikipédia | Elle | | Les prêts |
| La fiche de l'auteur : « Qui est-il ? », « Ce qu'il a écrit », ce qu'elle a, « + Liste d'envies » | Elle | | |
| Réglages : ses formats, son imprimante (page d'essai), le sens de la tranche, Internet oui / non | Elle, toi | | |
| Le format deviné d'après l'édition ; l'épaisseur d'après les pages | Elle | | |
| L'onglet « Protège-livres » : sa feuille, l'aperçu à l'échelle, les retouches, l'impression | Elle | | |
| Les étiquettes de tranche, quand le protège-livre ne tient pas sur la feuille | Elle | | |
| « Enregistrer pour retoucher dans LibreOffice » | Elle | | |
| Le résumé, les notes et les infos d'Internet dans l'export vers un tableur (porte de sortie) | Toi, elle | | |

## Les situations de la vraie vie

| Situation | Ce que fait le logiciel |
|---|---|
| Pas d'Internet, ou la box redémarre | Le bouton est grisé ou le message dit « Pas de réponse d'Internet. Réessayez plus tard. » Rien n'est cassé, rien n'est à moitié rempli. |
| La BnF ou Open Library ne répond plus, ou a changé | Message simple ; on essaie la source suivante. Pour toi : `npm run test:internet` le montre, et la correction se fait dans une mise à jour. |
| Une info d'Internet est fausse (mauvaise édition) | « ↶ Défaire » ; ou « Effacer les infos d'Internet » dans la fiche. |
| Le résumé trouvé est en anglais | Il est montré **avant** d'être gardé : elle le décoche. On essaie d'abord les sources en français. |
| Un texte d'Internet contient du code (`<script>`) | Il est affiché comme du texte, jamais exécuté (règle de sécurité du projet). |
| Deux auteurs du même nom | Elle choisit une fois, d'après les dates et le métier. Le lien est gardé. |
| Un pseudonyme (Stendhal pour Henri Beyle) | Si la BnF les relie, les œuvres sont regroupées ; sinon, elles sont sous le nom de la BnF. Limite connue. |
| L'imprimante agrandit ou réduit la page | La page d'essai (trait de 10 cm) le montre ; on règle « taille réelle » dans Windows. |
| Le livre est plus grand que la feuille | Le logiciel le dit avant d'imprimer, et propose l'étiquette de tranche ou l'A3. |
| Elle se trompe d'épaisseur | Elle la corrige (− / +) et réimprime ; la feuille garde ses retouches tant qu'elle n'est pas imprimée. |
| Elle n'a pas LibreOffice un jour | L'impression directe marche sans lui. |

## Le choix technique

### Les sources d'Internet : ce qu'elles donnent vraiment (essais du 09/12/2026)

| Source | Gratuite, sans compte ? | Ce qu'elle donne pour ses livres | Le résumé (4e) | Conditions |
|---|---|---|---|---|
| **Catalogue de la BnF** (SRU) | Oui, sans clé | Pour chaque édition : éditeur, année, collection et n°, **nombre de pages, hauteur en cm**, ISBN. Exemples : *Les Misérables*, Folio n° 2, 1971, 191 p., 18 cm ; *La Cousine Bette*, Livre de poche n° 14193, 1997, 155 p., 18 cm. Réponse en 0,5 à 1,5 s | **Surtout pour les éditions récentes** : sur 8 livres essayés, 5 ont un résumé dans au moins une notice, mais pour une édition récente (*Les Trois Mousquetaires*, Folio 2022) ou pour une adaptation (la BD des *Misérables*, 2012 ; le livre audio de *Germinal*) ; **aucun** pour *Nana* (18 notices), *Le Rouge et le Noir* (14) ou *Le Comte de Monte-Cristo* (11). Sur des livres Gallimard : 0 sur 100 en 1990, 16 sur 100 en 2005, 27 sur 100 en 2024 [S1] | Licence Ouverte : citer « BnF » et la date. Pas de quota publié, mais blocage possible « sans préavis » : rester à 1 demande par seconde [S2] |
| **data.bnf.fr** (SPARQL) | Oui, sans clé | **Les œuvres d'un auteur, propres et datées** : Verne → 18 œuvres de 1863 à 1919 ; Dumas père → 225 ; Zola → 10 seulement. Une ligne de biographie (« Romancier, poète, dramaturge… »), les dates. Réponse en moins de 0,1 s | Non | Licence Ouverte, citer la source [S3] |
| **Wikidata** | Oui, sans clé | Les œuvres avec leur **titre français** : Zola → 46 œuvres (data.bnf.fr n'en a que 10). Le lien avec la BnF (identifiant BnF de l'auteur) | Non | CC0 : libre, sans condition [S4] |
| **Wikipédia** (en français) | Oui, sans clé | Le début de l'article d'un auteur ou d'une œuvre connue (*Les Misérables*, *Jules Verne*) | **Le résumé d'une œuvre connue** (pas une 4e, mais « de quoi ça parle ») | CC BY-SA : citer Wikipédia, la licence et le lien vers l'article. 10 demandes par minute sans se présenter : assez pour nous [S5] |
| **Open Library** | Oui, sans clé | Une description pour les livres connus, **parfois en anglais** (*Nana*) ; ne trouve pas *La Cousine Bette*. La liste des œuvres d'un auteur est **inutilisable** (Hugo : 263 « œuvres », surtout des traductions) | Parfois (*Le Comte de Monte-Cristo* : un vrai texte de 4e) | 1 demande par seconde ; pas de collecte en masse ; licence des descriptions : non vérifiée [S6] |
| **Service Couvertures de la BnF** (en essai depuis février 2026) | Oui, sans clé | **L'image de la 1re de couverture**, en grande taille (*Les Trois Mousquetaires*, Folio 2022 : 1 276 × 2 102 points). Pour ses vieux livres : presque jamais (*Les Misérables* 1971 : rien ; 0 sur 100 livres de 1990) | La 4e en image : prévue par le service, **aucune obtenue** dans nos essais | Licence Ouverte, citer la provenance et la date [S1] |
| Google Books | **Non** : sans clé, il répond « quota : 0 » (essai du 09/12/2026) | Une description d'éditeur | | Non retenu (comme décidé le 09/12/2026) : il faut une clé, le logo « powered by Google », et pas de copie gardée [S7] |
| Babelio, Decitre | Pas d'API ; Babelio interdit les robots | Les 4es, sur leurs sites | | **Exclus** [S8] |
| Electre, Dilicom | Non : abonnement professionnel payant | Toutes les 4es et les couvertures | | **Exclus** [S8] |

**Ce qu'on retient** :
- **Les infos d'une édition** : la BnF d'abord (titre + auteur), puis Open Library si la BnF ne trouve rien.
- **Reconnaître son édition** : sa case « Édition » contient souvent la collection, le n° et l'année (« 10/18 - 1114 - septembre 1990 ») ; on les compare avec chaque notice de la BnF pour mettre la sienne en tête. C'est elle qui choisit.
- **Le résumé**, dans cet ordre, toujours montré avant d'être gardé :
  1. le résumé de la BnF de **son** édition ;
  2. sinon, celui d'**une autre édition du même livre** (la plus récente), en le disant (« 4e de couverture de l'édition Folio 2022 ») : le texte d'une 4e parle du livre, rarement de l'édition. On écarte les adaptations (BD, livre audio, autre auteur) ;
  3. sinon, la description d'Open Library, **si elle est en français** ;
  4. sinon, le début de l'article Wikipédia de l'œuvre (« de quoi ça parle », pas une 4e) ;
  5. et toujours : elle peut le recopier elle-même.
- **La vérité sur la 4e de couverture** : **une seule source gratuite, légale et sans compte en donne le texte : la BnF**, et surtout pour les livres récents. Pour ses vieux livres d'occasion (prix médian 3 €), il faudra souvent le résumé de Wikipédia ou sa propre recopie. Les bases qui ont toutes les 4es (Electre, Dilicom) sont payantes et réservées aux professionnels.
- **Les œuvres d'un auteur** : data.bnf.fr d'abord (propre, en français), complété par Wikidata (les auteurs étrangers). On relie les deux par l'identifiant BnF de l'auteur, que Wikidata connaît. On fusionne les titres en double.
- **« Ce qu'elle a »** : on compare les titres de l'œuvre avec ses titres chez cet auteur, avec la même règle que les doublons de l'étape 2 (accents et majuscules ignorés ; un titre qui contient tous les mots de l'autre). Ce qui n'est pas sûr est marqué « peut-être ».

### Les droits : ce qu'on a le droit de faire de ces données

*(Ce n'est pas un avis d'avocat : c'est la lecture des pages officielles, le 09/12/2026.)*

- **Les données de la BnF** (notices, résumés, images de couverture) sont sous **Licence Ouverte** : on peut les garder et les afficher, à condition de **citer la source et la date** [S1, S2]. C'est ce que fait chaque fiche.
- **Wikidata** est sous **CC0** : aucune condition [S4].
- **Wikipédia** est sous **CC BY-SA** : on cite « Wikipédia », la licence, et on garde **le lien vers l'article** ; on dit « extrait » quand on raccourcit [S5].
- **Le texte d'une 4e de couverture** est sans doute protégé par le droit d'auteur (celui de l'éditeur). Mais **le garder et le lire sur son PC, pour elle**, et le montrer à ses proches, c'est l'**usage privé** et le **cercle de famille** permis par la loi (article L122-5 du code de la propriété intellectuelle, 1° et 2°) [S9]. **Le recopier elle-même depuis son livre** l'est aussi. Le seul risque serait de **diffuser** ces textes (publier son export, par exemple) : ce n'est pas l'usage prévu.
- **Ce qui n'est pas permis**, et que le logiciel ne fera pas : aller chercher sur des sites qui l'interdisent (Babelio, les librairies en ligne), télécharger en masse (Open Library), garder des données de Google Books.
- **Se présenter aux sites** : Wikipédia demande que chaque logiciel se nomme **avec un moyen de contact** (une adresse e-mail ou une page web), sinon il peut le bloquer sans prévenir. On envoie « Ma bibliothèque (logiciel privé) », **sans adresse e-mail ni nom de personne** (règle du projet) ; cela nous limite à 10 demandes par minute chez Wikipédia et à 1 par seconde chez Open Library, ce qui suffit largement (une fiche = 1 à 3 demandes) [S5, S6]. **Le risque** : un blocage par Wikipédia. Alors la fiche de l'auteur marche sans la biographie de Wikipédia (la BnF reste). Si tu préfères, tu peux créer une adresse e-mail réservée au projet : c'est ta décision (créer un compte).

### Comment c'est construit (Internet)

- **Les demandes partent du cœur du logiciel** (le processus principal d'Electron, en Node), **jamais de la page** : la page n'a toujours aucun accès à Internet ni au système (`contextIsolation`, `sandbox`, pas de `nodeIntegration`). Un nouveau module `src/internet/` : `bnf.js` (lire les notices UNIMARC), `data-bnf.js`, `wikidata.js`, `wikipedia.js`, `open-library.js`, et `file-attente.js` (une demande par seconde au plus par site, 10 s d'attente au maximum, aucun réessai en boucle).
- **Le logiciel se présente** comme « Ma bibliothèque » (logiciel privé), comme le demandent les sites, **sans** nom ni adresse de personne.
- **Ce qui revient est du texte**, nettoyé, affiché comme du texte (jamais comme du HTML).
- **Ce qui est gardé** : sur le livre (éditeur, année, collection, pages, hauteur, ISBN, identifiant BnF, résumé avec sa source et sa date) et sur l'auteur (identifiant BnF, biographie courte avec sa source, la liste de ses œuvres avec la date de la recherche). Le tout dans la base, donc dans les sauvegardes, et dans l'export vers un tableur (nouvelles colonnes à la fin, pour ne rien déranger dans ses colonnes).
- **Les tests ne vont pas sur Internet** : ils rejouent de **vraies réponses enregistrées** le jour de l'étape (BnF, data.bnf.fr, Wikidata, Wikipédia, Open Library). Une commande à part, `npm run test:internet`, interroge les vraies sources (une demande par seconde) pour voir si elles ont changé. L'aperçu du testeur (`npm run apercu`) utilise aussi les réponses enregistrées, pour que ses essais se répètent à l'identique.

### Les protège-livres : les mesures

**Les formats proposés au départ** (à vérifier avec une règle sur ses livres : aucun éditeur ne publie ses mesures ; ce sont des relevés de libraires [P1–P9]) :

| Format | Hauteur × largeur | Épaisseur habituelle | Reconnu dans l'édition par (exemples) |
|---|---|---|---|
| **Poche** | 178 × 110 mm (Folio, Pocket, Points, J'ai lu : 175–180 × 107–114) | 15 mm | Folio, Livre de poche, Pocket, J'ai lu, 10/18, Points, Babel, Librio, Garnier-Flammarion, Fleuve noir, Le Masque, Série noire, Que sais-je… |
| **Grand format** | 205 × 140 mm (la « Blanche » de Gallimard : 201–207 × 140–142, non vérifié auprès de Gallimard) | 25 mm | Gallimard nrf, Seuil, Grasset, Actes Sud, Albin Michel, Stock, Denoël… |
| **Bande dessinée** | 300 × 225 mm (de 290 × 220 à 320 × 240 selon les albums) | 10 mm | Dargaud, Casterman, Dupuis, Glénat, Soleil, Delcourt… |

Avec ces 3 formats et des règles simples, le format de **81 % de ses livres papier** est deviné d'après sa case « Édition » (mesuré sur son fichier le 09/12/2026 : 4 969 poches, 1 078 grands formats, 388 bandes dessinées). Les autres : elle choisit, une fois par livre.

**L'épaisseur du dos** : celle du format, ou, si la BnF a donné le nombre de pages, **pages × 0,06 mm + 1 mm** (les relevés donnent de 0,05 à 0,075 mm par page [P10]). Le mieux reste de la **mesurer** : − / + au millimètre.

**Le calcul d'un protège-livre** (de gauche à droite, vu de l'extérieur, à plat) :
- largeur = **rabat + (largeur du livre + 1 mm) + (épaisseur + 2 mm) + (largeur du livre + 1 mm) + rabat** ; les quelques millimètres de jeu aux plis sont une estimation, **à régler sur un vrai livre** à ton essai ;
- hauteur = **hauteur du livre** ; ce qui reste de la feuille en haut et en bas peut servir de **replis** pour mieux tenir **(hypothèse, à lui demander)** ;
- les rabats prennent **toute la place qui reste** sur la feuille, partagée en deux. Les bords non imprimés de l'imprimante (3 à 5 mm [P13]) ne gênent pas : ce sont les bouts des rabats, qui restent blancs.

**Ce qui tient sur une feuille** [P11, P12] :

| Livre | Largeur sans les rabats | Feuille A4 couchée (297 × 210) | Feuille A3 couchée (420 × 297) |
|---|---|---|---|
| Poche 110 × 178, dos de 15 mm | 239 mm | ✓ rabats de 29 mm (24 mm pour un dos de 25 mm) | ✓ rabats de 90 mm |
| Grand format 140 × 205, dos de 25 mm | 309 mm | ✗ trop large | ✓ rabats de 55 mm |
| Bande dessinée 225 × 300 | ≈ 465 mm | ✗ | ✗ (trop large, et presque trop haute) |

→ **Sur l'A4, seuls les poches tiennent** (63 % de ses livres papier). **Sur l'A3**, les grands formats tiennent aussi (rabats de 55 mm), et les poches ont de vrais rabats (90 mm). **Tu as répondu « A4 et A3 »** : les deux sont prévus, le réglage choisit, et le logiciel propose l'A3 quand un livre ne tient pas sur l'A4. Pour les BD (trop grandes même pour l'A3) : **l'étiquette de tranche** (plusieurs par feuille, à coller sur un papier kraft ou une protection en plastique).

**Le sens de l'écriture sur la tranche** : en France, la tradition est **de bas en haut** ; quelques éditeurs passent au sens anglais, de haut en bas (Grasset), que recommande une norme ISO [P14–P16]. Par défaut : **de bas en haut**. **Il se choisit pour chaque protège-livre, dans l'éditeur** (ta demande du 09/12/2026) : de bas en haut, de haut en bas, ou à l'horizontale (des lignes courtes, quand le dos est épais). Les étiquettes de tranche aussi.

**Imprimer à la bonne taille** :
- l'aperçu et l'impression utilisent la même page, dessinée **en millimètres** (à l'impression, les millimètres de CSS sont de vrais millimètres [P22]), avec `@page { size: A4 landscape; margin: 0 }` ;
- « Imprimer » ouvre la fenêtre d'impression de Windows (`webContents.print` d'Electron, format nommé A4 ou A3, couché, sans marge [P18]) : **jamais d'impression silencieuse**, car l'imprimante pourrait choisir sa propre taille (bugs connus d'Electron [P19, P20]) ;
- le piège : l'imprimante ou Windows peut « ajuster à la page ». D'où **la page d'essai avec un trait de 10 cm**, et une aide qui dit de choisir « Taille réelle » ;
- les tests vérifient la taille en fabriquant un PDF (`printToPDF`, avec la taille de la page imposée [P18]) et en mesurant la page et le protège-livre.

### Le fichier à retoucher : LibreOffice Draw

- « **Enregistrer pour retoucher dans LibreOffice** » écrit un fichier **`.odg`** (LibreOffice Draw) dans ses Documents, sans jamais en écraser un : **une page par protège-livre**, à la taille réelle, avec des cadres de texte qu'elle peut déplacer, agrandir et réécrire, et les plis en pointillés. Elle a LibreOffice (son tableur) ; Draw en fait partie.
- **Comment** : un `.odg` est un zip avec quelques fichiers XML (`mimetype` en premier et sans compression, `content.xml`, `styles.xml`, `META-INF/manifest.xml`) [P24]. Node 24 sait calculer ce qu'il faut pour écrire un zip (`zlib.crc32`) [P25] : environ 100 lignes de code, **aucun paquet**.
- **Pour être sûr du résultat**, on part d'un modèle : un protège-livre fait une fois à la main dans LibreOffice Draw, dont on recopie le XML (en particulier le texte tourné de la tranche, que la norme décrit mal [P28]). **Il faut LibreOffice pour fabriquer ce modèle** : il n'est pas sur ton PC. **Décidé le 09/12/2026** : on le télécharge (site officiel, gratuit) à l'étape 8, avec ton accord pour le fichier précis, on l'essaie, puis on le désinstalle.
- **Pourquoi pas un autre format** : un PDF s'imprime fidèlement mais se retouche mal (le texte arrive en morceaux) ; un SVG s'ouvre dans Draw mais son texte se déplace [P29]. On garde donc **l'impression directe** (fidèle) **et** le `.odg` (pour retoucher).
- **Ce que l'étalon fera vraiment** (hypothèse) : les retouches simples dans le logiciel (texte de la tranche, taille, épaisseur, format) ; LibreOffice pour ce qui sort de l'ordinaire. C'est aussi une porte de sortie : la feuille vit sans le logiciel.

### La base de données

Une **migration n° 2** (la première depuis la V1 ; la sauvegarde « avant une mise à jour qui change la structure de la base » servira donc pour la première fois) :
- sur les **livres** : `resume`, `resume_source`, `notes`, `format_id`, `epaisseur_mm`, `isbn`, `pages`, `hauteur_cm`, `editeur`, `annee_edition`, `collection`, `ark_bnf`, `infos_internet_le`, `protege_imprime_le` ;
- sur les **auteurs** : `ark_bnf`, `wikidata`, `bio_courte`, `bio_source`, `oeuvres` (la liste trouvée, en JSON), `oeuvres_le` ;
- une table **`formats`** (nom, hauteur, largeur, épaisseur, mots reconnus, ordre) et une table **`feuille_protege`** (les livres de sa feuille, avec leurs retouches) ;
- les réglages d'impression et d'Internet dans la table `reglages` qui existe déjà.

Chaque changement passe par l'historique : « ↶ Défaire » marche pour le résumé, les notes, les infos d'Internet, les formats et la feuille.

### Les paquets et les coûts

- **Aucun paquet à installer.** Internet : `fetch`, intégré à Node. Les notices de la BnF : du texte XML, lu par le code. Le fichier LibreOffice : un zip écrit par le code, avec `zlib` (intégré à Node). L'impression : celle d'Electron.
- **0 €**. Pas de compte, pas de clé, pas d'abonnement.

## Le plan

**Changé le 09/12/2026 avec tes réponses** : l'installation chez elle se fait **le dimanche 13/12/2026, par une proche**, sans toi. On commence donc par **l'installateur** (pour que le 13/12 ne dépende pas des ajouts), puis les 4 ajouts dans l'ordre validé : d'abord ce qui marche sans Internet, puis ce qui en dépend. **Ce qui n'est pas fini et testé le samedi 12/12 ne part pas chez elle** : il viendra dans la mise à jour 1.1.

| # | À la fin, on peut… | Contenu | Date visée **(hypothèse)** |
|---|---|---|---|
| 6 | ✅ **Installer le logiciel sur un PC et le démarrer seul** (finie le 09/12/2026) | Le `Setup.exe` (NSIS, installé pour elle seule, sans droits d'administrateur **(hypothèse)**). Au premier lancement : **sa bibliothèque de départ** (son fichier du 09/12/2026, sur la clé, déjà contrôlé : 9 764 livres et les mêmes totaux), le choix du dossier de sauvegarde, puis **la petite visite**. « **Reprendre mon tableur à jour** ». Le rapport de dépannage. **La fiche d'installation pour la proche** et la fiche papier « comment faire » pour elle. Essayé sur ton PC : installer, lancer, désinstaller (ses données restent) | 10/12/2026 |
| 7 | ✅ **Ouvrir la fiche d'un livre** (finie le 10/12/2026) | Le titre cliquable (souris et Entrée) ; la fiche (place, voisins, toutes ses cases) ; « ← Revenir à ma liste » au même endroit ; le résumé et « Mes notes », tapés ou collés, gardés tout de suite et défaisables ; la migration n° 2 ; l'export avec les nouvelles colonnes | 10/12/2026 |
| 8 | **Imprimer des protège-livres** | Le bouton « Réglages » : ses formats (proposés, modifiables, Monter / Descendre), son imprimante (A4 et A3) et la page d'essai, le sens de l'écriture par défaut, Internet oui / non. Le format deviné d'après l'édition. L'onglet « Protège-livres » : la feuille (ajout depuis l'onglet, la fiche et la fin d'une pile), l'aperçu à l'échelle, les retouches (dont **le sens de l'écriture, pour chaque protège-livre**), les étiquettes de tranche, « Imprimer », « Enregistrer pour retoucher dans LibreOffice » | 11/12/2026 |
| 9 | **Chercher les infos d'un livre sur Internet** | « Chercher les infos sur Internet » dans la fiche : les éditions de la BnF (puis Open Library), la sienne en tête, l'écran avant / après, le résumé (BnF, autre édition, Open Library en français, Wikipédia) avec sa source ; sans Internet, le bouton grisé ; les pages et la hauteur affinent le protège-livre ; `npm run test:internet` | 11/12/2026 |
| 10 | **Voir ce qu'un auteur a écrit et ce qu'elle en a** | Relier l'auteur à la BnF (elle choisit en cas d'homonymes) ; « Qui est-il ? » ; « Ce qu'il a écrit » (data.bnf.fr + Wikidata), avec ce qu'elle a, « Seulement celles que je n'ai pas », « + Liste d'envies » ; les dates et lieux proposés si sa fiche est vide ; gardé sur le PC, « Mettre à jour » | 12/12/2026 |
| 11 | **L'installer chez elle** | **Le 12/12** : le testeur avant l'installation ; **ton essai** (les ajouts finis et l'installateur, sur ton PC) ; le dernier `Setup.exe`, avec seulement ce qui est fini ; la clé USB (FAT32 : le `Setup.exe`, son fichier du 09/12/2026, la fiche d'installation) ; tu donnes la clé et la fiche à la proche. **Le 13/12** : la proche installe, en suivant la fiche | 13/12/2026 |
| 12 | *Juste après :* **la mise à jour 1.1** | Ce qui n'était pas prêt le 12/12 ; imprimer la liste d'une pile et la liste d'envies (l'ancienne étape 7) ; l'écran Aide. Essayée d'abord sur ton PC, par-dessus la version installée chez elle | après le 13/12 |

L'ancienne étape 8 (« chercher les infos sur Internet ») devient l'étape 9, en plus complète.

### L'étape 6 en détail : l'installation sans toi

- **La bibliothèque de départ** : son fichier du 09/12/2026 (celui que tu as importé et essayé : 9 764 livres, les mêmes totaux que ses « récap »), copié sur la clé. Au premier lancement, le logiciel l'importe **tout seul**, sans aucune question. Son tableur n'est jamais modifié : l'import le lit seulement.
- **La petite visite** (5 écrans courts, avec « Suivant » et « Passer la visite », qu'on peut revoir) **(hypothèse)** :
  1. « Voici vos livres, dans l'ordre de vos étagères » ;
  2. « Chercher un livre » ;
  3. « Ajouter un livre, ou une pile » ;
  4. « ↶ Défaire, et vos sauvegardes » ;
  5. « **Votre tableur a changé depuis le 9 décembre ? Reprenez-le** », avec le bouton « Reprendre mon tableur à jour ».
- **« Reprendre mon tableur à jour »** (aussi dans l'onglet « Sauvegardes ») :
  - elle choisit son fichier `.ods` le plus récent ; une sauvegarde est faite avant ;
  - le logiciel remplace ses livres par ceux du tableur, puis montre en mots simples **combien de livres** il a lus et si **les totaux** sont les mêmes que dans ses feuilles « récap » ;
  - une valeur qu'il ne connaît pas (un nouveau genre, un nouveau pays) **n'est jamais perdue** : le livre va dans « À classer », et le message le dit **(hypothèse, à régler à l'étape 6)** ;
  - **si elle a déjà ajouté des livres dans le logiciel**, il prévient avant : « Vous avez ajouté 12 livres ici depuis : ils seraient remplacés par votre tableur. » La petite visite lui conseille donc de le faire **une seule fois, au début**. Ensuite, c'est le logiciel qui tient sa bibliothèque.
- **La fiche d'installation pour la proche** (une page, avec des captures d'écran) :
  1. **D'abord, Smart App Control** : Sécurité Windows › Contrôle des applications et du navigateur › Smart App Control. **S'il est « Activé » : on s'arrête là**, on ne change rien, et elle t'appelle (le logiciel serait bloqué ; le désactiver est une décision à prendre avec l'utilisatrice et toi). S'il est « Désactivé » ou « Évaluation » : on continue.
  2. Brancher la clé, double-cliquer sur « Installer Ma bibliothèque ».
  3. Au premier lancement : laisser l'import se faire. Les sauvegardes vont toutes seules dans un dossier sur le bureau (changé le 10/12/2026). On peut choisir plutôt OneDrive ou une clé USB qui reste à côté du PC.
  4. Faire la petite visite **avec l'utilisatrice**, puis « Reprendre mon tableur à jour » si elle a changé son tableur depuis le 9 décembre.
  5. **En cas de souci** : ne rien supprimer ; dans « Sauvegardes », « Préparer un rapport » ; te l'envoyer ; t'appeler.
  6. Poser à l'utilisatrice les questions de `notes/essai-final-v1.md` (dont celles des protège-livres).
- **Si possible avant le 13/12** : la proche regarde déjà Smart App Control (par téléphone avec l'utilisatrice, ou à une visite). Un « Activé » découvert le 13/12 bloquerait l'installation.

### Les tests de chaque étape

| # | Tests automatiques (logique : `node --test`) | Tests de la vraie fenêtre (Playwright) | Ce que le testeur regarde en priorité |
|---|---|---|---|
| 6 | Le premier lancement sur une base vide : l'import tout seul (9 764 livres, les mêmes totaux) ; « Reprendre mon tableur à jour » avec une copie modifiée de son fichier (un livre en plus, un genre inconnu → « À classer »), la sauvegarde avant, l'avertissement s'il y a eu des ajouts | Le premier lancement avec un dossier de travail vide : l'import, le choix des sauvegardes, la petite visite ; le `Setup.exe` fabriqué, installé et lancé sur ton PC | **La proche** suit la fiche d'installation ; **elle** fait la petite visite et comprend « Reprendre mon tableur à jour » |
| 7 | La migration n° 2 sur une copie de sa base (9 764 livres intacts, les totaux identiques) ; garder et défaire un résumé ; les nouvelles colonnes de l'export | Clic et Entrée sur un titre → la fiche ; « Revenir » ramène au même livre (au milieu de la liste) ; en A++ et 1366 × 768, rien ne déborde | Elle trouve-t-elle la fiche seule ? Comprend-elle « Résumé (la 4e de couverture) » ? Revient-elle à sa liste sans se perdre ? |
| 8 | Les mesures (largeur = 2 rabats + 2 plats + tranche ; ce qui tient sur A4 et A3) ; le format deviné **sur ses 7 937 livres papier** (au moins 80 % reconnus : mesuré à 81 % le 09/12/2026 avec des règles simples) ; l'épaisseur d'après les pages ; les 3 sens d'écriture ; le fichier LibreOffice (un zip valide, des pages à la bonne taille, du XML correct) | L'onglet et les réglages ; un livre ajouté depuis la fiche et depuis la fin d'une pile ; le sens d'écriture changé sur un protège-livre ; **l'impression en PDF vérifiée** : page de 297 × 210 mm (A4) et 420 × 297 mm (A3), protège-livre aux bonnes mesures | Le parcours de la pile au protège-livre ; les retouches ; les mots (« rabat », « tranche ») ; le message « trop grand pour la feuille » |
| 9 | La lecture des vraies notices enregistrées (BnF, Open Library, Wikipédia) ; **sa** édition mise en tête (Folio 2, 1971 ; Livre de poche 14193) ; le choix du résumé ; une demande par seconde au plus ; sans Internet ; un texte avec `<script>` reste du texte | La recherche avec un faux Internet (réponses enregistrées) ; avant / après ; « Garder », puis « ↶ Défaire » | Choisit-elle la bonne édition ? Comprend-elle d'où vient le résumé ? Le message sans Internet |
| 10 | La lecture des œuvres (Verne 18, Dumas 225, Zola 46 avec Wikidata) ; la fusion des doublons ; **ce qu'elle a**, comparé à ses vrais titres chez ces auteurs ; les homonymes | La fiche de l'auteur, le filtre, « + Liste d'envies » puis « ↶ Défaire » | Une liste de 225 œuvres reste-t-elle lisible ? « Pas chez vous » / « peut-être » sont-ils clairs ? |

### La définition de « fini » (inchangée)

Les **4 conditions** de `08-plan.md` : les tests automatiques passent, **ton essai**, le testeur sans BLOQUANT ni IMPORTANT, les textes relus.
- **Ton essai** : **un seul, le samedi 12/12**, sur ton PC, avant l'installation. Ce qui n'a pas été essayé ne part pas chez elle. Il ajoute à `notes/essai-final-v1.md` ce que la simulation ne voit pas :
  - **le `Setup.exe`** : installer, lancer (le premier lancement, la petite visite), « Reprendre mon tableur à jour » avec son fichier, puis désinstaller ;
  - **une vraie impression** : la page d'essai (le trait mesure-t-il 10 cm ?), puis un protège-livre plié sur un vrai Folio, en A4 et en A3 si ton imprimante le permet ;
  - le fichier ouvert dans **LibreOffice Draw** : tu as accepté (le 09/12/2026) de le **télécharger, l'essayer, puis le désinstaller**. Je te demanderai ton accord pour le fichier précis (source officielle, taille) au moment de l'étape 8 ;
  - les vraies recherches sur Internet, avec ses vrais livres et ses vrais auteurs ;
  - la vitesse de la fiche et de la feuille sur ton PC.
- **Le testeur** : à la fin de chaque étape (au plus 3 passes), avec l'aperçu et un faux Internet, et une dernière fois le 12/12, avant l'installation.
- **Git** : un enregistrement à chaque étape finie.

## Tes réponses du 09/12/2026

1. **L'ordre** des ajouts (sans Internet d'abord) : oui.
2. **L'installation** : le 13/12/2026, **sans toi**, **par une proche** ; **l'installateur d'abord**.
3. **Ses données** : on part de **son fichier du 09/12/2026**, et une **petite visite** au premier lancement lui explique comment reprendre son tableur à jour.
4. **LibreOffice** : on le télécharge, on l'essaie, et on le désinstalle après.
5. **Le papier** : **A4 et A3**. Les deux sont prévus ; le réglage choisit, et l'A3 sert aux grands formats.
6. **Le sens de l'écriture** : il se choisit **dans l'éditeur de protège-livres**, pour chaque protège-livre (pas seulement dans les réglages).

## Les questions pour elle (la proche les pose le 13/12)

1. Son imprimante est-elle **en couleur** ?
2. **Comment elle protège ses livres aujourd'hui** : papier, papier kraft, plastique ? Avec des rabats ? Que veut-elle sur le protège-livre (titre et auteur ; le résumé au dos ; le genre) ?
3. **Le sens de l'écriture** qu'elle préfère sur la tranche (le réglage par défaut).
4. Une case **« Mes notes »** lui servirait-elle (lu, offert par, prêté à) ?
5. Aimerait-elle **l'image de la couverture** dans la fiche ?
6. Les **3 formats** proposés lui suffisent-ils (poche, grand format, bande dessinée) ? Les mesurer avec elle, avec une règle.
7. *(Ajoutée le 10/12/2026, pour « Mes statistiques », `11-statistiques.md`)* **Sa « date d'achat »** : est-ce le jour où elle a acheté le livre, ou le jour où elle l'a noté dans son tableur ? (Si elle les note par paquets, le panier moyen « par jour d'achat » ne veut rien dire.)

## Les risques

| Risque | Ce qu'on fait |
|---|---|
| **3 jours pour l'installateur et 4 ajouts** | L'installateur d'abord ; chaque ajout fini part, les autres attendent la mise à jour 1.1. Si on prend du retard, la fiche de l'auteur (10), puis Internet (9), passent en 1.1 |
| **Smart App Control activé chez elle** | La fiche dit de le vérifier **en premier**, et de s'arrêter s'il est activé (rien à signer en 3 jours : un certificat coûte de 69 à 139 € et demande plusieurs jours). Mieux : le vérifier avant le 13/12 |
| **Toi absent le 13/12** | La fiche d'installation pas à pas ; la petite visite dans le logiciel ; « Préparer un rapport » ; ton téléphone. Rien n'est supprimé ni écrasé chez elle (son tableur reste intact) |
| Elle reprend son tableur après avoir ajouté des livres dans le logiciel | Le logiciel prévient avant ; une sauvegarde est faite avant ; « Revenir à une sauvegarde » existe |
| Une valeur nouvelle dans son tableur à jour (un genre ajouté depuis novembre) | « À classer », jamais perdue, et dite dans le message ; à ranger ensuite dans « Mon classement » |
| La 4e de couverture manque pour la plupart de ses vieux livres | On le dit clairement (ici et dans le logiciel) ; Wikipédia et sa recopie prennent le relais |
| Une source change ou ferme (Open Library a déjà changé ses limites) | Plusieurs sources ; tout ce qui est trouvé est gardé sur son PC ; `npm run test:internet` |
| L'impression n'est pas à la bonne taille | Page d'essai avec un trait de 10 cm ; jamais d'impression silencieuse (la fenêtre de Windows, « Taille réelle ») ; un test qui mesure le PDF ; ton essai sur une vraie imprimante |
| Sur l'A4, les rabats d'un poche sont courts (24 à 33 mm, contre 1/3 de la largeur d'habitude) | À essayer sur un vrai Folio à ton essai ; si ça glisse : l'A3 (rabats de 90 mm), ou les replis en haut et en bas |
| Les BD ne tiennent ni sur l'A4 ni sur l'A3 | Les étiquettes de tranche |
| Le fichier LibreOffice est mal fait (texte tourné, taille) | On part d'un modèle fait dans LibreOffice Draw, installé pour l'occasion sur ton PC puis désinstallé |
| La BnF change son format de notices (annoncé depuis juin 2026) | Le code qui lit la BnF est isolé dans un seul fichier ; `npm run test:internet` le voit |
| Plus d'écrans pour elle | Un seul nouvel onglet (« Protège-livres ») et un bouton « Réglages » ; les fiches s'ouvrent d'un clic là où elle est déjà |

## Sources (consultées le 09/12/2026)

- Essais faits par Claude le 09/12/2026 : le catalogue de la BnF (`https://catalogue.bnf.fr/api/SRU`, notices UNIMARC), `https://data.bnf.fr/sparql`, `https://query.wikidata.org/sparql`, `https://fr.wikipedia.org/api/rest_v1/page/summary/…`, `https://openlibrary.org/search.json` et `/works/….json`.
- Son tableur (09/12/2026) : 7 390 livres papier sur 7 937 ont une case « Édition » ; avec des règles simples, le format est deviné pour **6 435** (81 %) : 4 969 poches, 1 078 grands formats, 388 bandes dessinées ; 955 éditions ne sont pas reconnues (une longue liste de petits éditeurs) et 547 livres n'ont pas d'édition.
- Recherches web de deux sous-agents, le 09/12/2026 (« extrait » = vu dans les résultats d'une recherche, page non ouverte) :
  - [S1] https://api.bnf.fr/fr/api-sru-catalogue-general et https://api.bnf.fr/index.php/fr/api-service-couvertures-du-catalogue-general (Service Couvertures, en essai) ; comptages faits sur 100 notices Gallimard par année
  - [S2] https://catalogue.bnf.fr/conditions.do (conditions de réutilisation, 09/06/2021) et https://www.bnf.fr/fr/centre-d-aide/recuperation-de-donnees
  - [S3] https://data.bnf.fr/fr/licence
  - [S4] https://www.wikidata.org/wiki/Wikidata:Licensing et https://www.mediawiki.org/wiki/Wikidata_Query_Service/User_Manual
  - [S5] https://fr.wikipedia.org/wiki/Wikip%C3%A9dia:R%C3%A9utilisation_du_contenu_de_Wikip%C3%A9dia, https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits (08/11/2026) et https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy
  - [S6] https://openlibrary.org/developers/api, https://openlibrary.org/dev/docs/api/covers et https://openlibrary.org/developers/licensing
  - [S7] https://developers.google.com/books/docs/v1/using, https://developers.google.com/terms et https://developers.google.com/books/branding
  - [S8] le `robots.txt` de babelio.com ; https://couperin.org/files/21756-2025_Electre_Licence.pdf
  - [S9] article L122-5 du code de la propriété intellectuelle (lu sur doctrine.fr) ; CJUE, Infopaq, 2009
  - [P1–P9] mesures de livres relevées chez des libraires (schweitzer-online.de, librairiecharlemagne.com, export.side.fr, cede.ch), https://www.livreshebdo.fr/article/que-sais-je-lencyclopedie-en-tranches, https://pixartprinting.co.uk/blog/create-franco-belgian-style-comics
  - [P10] https://bookcoverslab.com/fr/kdp-cover-size-calculator/quick-reference (extrait)
  - [P11, P12] https://mixam.com/support/dustjackets et https://printninja.com/dust-jacket-file-setup-guide/ (extraits) ; le guide de couverture de BoD (extrait)
  - [P13] pages d'aide Brother, Epson et HP (extraits)
  - [P14–P16] https://www.guichetdusavoir.org/question/voir/5717 ; https://cognitionandculture.net/blogs/dan-sperber/tilting-tilted-titling/index.html ; https://www.iso.org/standard/12665.html (ISO 6357)
  - [P18–P20] https://www.electronjs.org/docs/latest/api/web-contents ; https://www.electronjs.org/docs/latest/api/structures/print-to-pdf-options ; tickets Electron 31705, 33097, 39590 et 41811
  - [P22] https://www.w3.org/TR/css-values-4/#absolute-lengths ; https://developer.mozilla.org/fr/docs/Web/CSS/@page/size
  - [P24] https://docs.oasis-open.org/office/OpenDocument/v1.3/os/part2-packages/OpenDocument-v1.3-os-part2-packages.html
  - [P25] https://nodejs.org/docs/latest-v24.x/api/zlib.html (`zlib.crc32`, depuis Node 22.2)
  - [P28, P29] liste de discussion LibreOffice (2012), bugs LibreOffice 113494 et 88277, https://ask.libreoffice.org/t/import-svg-not-editable/61052 (extraits)
