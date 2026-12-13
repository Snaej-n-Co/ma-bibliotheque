# 3. Concurrents

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Recherche web du 09/12/2026, faite par un sous-agent puis relue. Tous les prix ont été relevés le 09/12/2026. Les numéros [S…] renvoient aux sources en bas de page. « Non vérifié » = aucune source trouvée.
> Familles : **A** = logiciel PC pour particuliers · **B** = application ou site en ligne · **C** = logiciel de bibliothèque professionnelle · **D** = fait maison.

| Nom | Fam. | Support | Prix (source) | Sans Internet ? | Points forts | Faiblesses pour elle | Ce qu'on peut reprendre (une mécanique, jamais une interface) |
|---|---|---|---|---|---|---|---|
| **Calibre** | A | Windows, Mac, Linux | Gratuit et libre ; version 9.20 du 04/12/2026, très actif [S1] | Oui | En français. Tri sur plusieurs colonnes, colonnes personnalisées, arbre hiérarchique avec compteurs, export CSV [S2] | Fait pour les livres numériques, écran chargé. Les valeurs se trient par ordre alphabétique : pour imposer l'ordre de ses genres, il faut les préfixer « 01 », « 02 »… [S3]. Import CSV seulement par une extension [S4]. Pas de place numérotée | Un arbre repliable Genre › Zone › Pays avec le nombre de livres à chaque niveau |
| **Tellico** | A | Linux, avec une version Windows | Gratuit (GPL) ; 4.3.1 du 14/11/2026 [S5] | Oui | Champs personnalisés, vue « regrouper par » avec les comptes, import CSV avec aperçu des colonnes, export CSV [S6] | Selon le projet lui-même, la version Windows est « rarement testée » [S7]. Interface technique. Pas d'ordre de genres personnalisé | Un import avec aperçu « colonne du fichier → champ » avant de valider |
| **Data Crow** | A | Windows, Mac, Linux, plus une appli Android et iOS | Gratuit, open source [S8] ; 5.3.1 de décembre 2026 [S9] | Oui [S8] | Modules et champs personnalisables, sauvegarde, une appli téléphone qui marche hors ligne [S8] | Gros (installateur d'environ 307 Mo [S10]), réglages complexes. Import CSV et français : non vérifiés | Consulter sa liste sur le téléphone, hors ligne (pour notre « plus tard ») |
| **Mes Livres** (Soft Creation, France) | A | Windows 7 à 11 | Essai limité à 40 fiches ; 19,90 € (+5 € pour le CD) ; version 4.05 du 01/12/2026 [S11] | Oui | En français, tri par auteur, genre ou collection, export Excel/OpenOffice, prêts [S11] | Pas de champs personnalisés ni d'emplacement mentionnés. Pas d'import CSV mentionné : reprendre 9 760 livres est incertain. Pas d'ordre de genres personnalisé | L'export vers un tableur en un clic, pour rassurer |
| **Book Collector / CLZ** | A → B | Web (l'ancienne version PC n'est plus vendue) | 39,95 $/an ou 3,95 $/mois [S12] (lu dans un extrait du moteur de recherche) | Web : non | Tri sur plusieurs champs [S13], champs personnalisés, scan de l'ISBN | La version PC n'est plus développée depuis 2023 [S14]. Abonnement. Français : non vérifié | Des « dossiers » automatiques par valeur d'un champ (genre, pays) |
| **LibraryThing** | B | Web, appli | Gratuit, illimité pour un particulier depuis 2020 [S15] | Non | Import CSV même sans ISBN, export CSV et Excel [S16], champ de cote libre | En ligne, compte obligatoire, interface chargée, en partie en anglais | Un champ « cote » qui sert d'adresse du livre sur l'étagère |
| **Libib** | B | Web, iOS, Android | Gratuit jusqu'à 5 000 articles ; Pro 9 $/mois ou 99 $/an [S17] | Non mentionné | Simple, scan, import et export CSV [S17] | 9 760 livres dépassent la limite gratuite, donc abonnement. Champs personnalisés en Pro seulement | Des rapports exportables |
| **Babelio** | B | Web, appli | Gratuit [S18] | Non | En français, statut « pense-bête » pour les livres non possédés, import par ISBN [S18] | Réseau social de lecteurs, pas un outil de rangement. L'import **exige l'ISBN** (ses vieux livres n'en ont pas). Pas d'export trouvé | La liste d'envies est un simple **statut** du livre (pense-bête → possédé) |
| **Goodreads** | B | Web, mobile | Gratuit (non vérifié) | Non | Étagères, import et export CSV [S19] | En anglais [S20], fait pour les lectures et les avis | Un export daté qu'on télécharge sans rien supprimer |
| **BookBuddy** | B | iPhone, iPad, Mac seulement | Gratuit jusqu'à 50 livres ; Pro 9,99 $ en achat unique (App Store US) [S21] | Oui | Achat unique, import CSV [S21] | Pas de version Windows | Gratuit, puis un seul achat, sans abonnement |
| **PMB** | C | Serveur web (local ou hébergé) | Libre et gratuit ; installation et formation sur devis [S22] | Si installé en local | En français, cotes, fichier d'autorité des auteurs [S22] | Outil de médiathèque : il faut un serveur et une formation. Disproportionné pour une personne | Le **fichier d'autorité** : un auteur saisi une seule fois, puis relié à tous ses livres |
| **BiblioMaker** (Suisse) | C | Windows, Mac, cloud | Prix non publié (démo gratuite) [S23] : non vérifié | Oui (version installée) | En français, depuis 1987, une version Light pour moins de 10 000 documents, alerte doublon, fichiers d'autorité [S23][S24] | Prix inconnu. Pensé pour une vraie bibliothèque (prêts, acquisitions) | Une alerte « doublon » dès la saisie |
| **Koha** | C | Serveur Linux | Gratuit (GPL) ; 26.11 du 26/11/2026 [S25] | Non | Très complet, en français | Il faut un serveur Linux ; installation « difficile pour un novice » [S26] | Un catalogue en lecture seule pour les proches |
| **LibreOffice Calc / Base** (ce qu'elle utilise) | D | Windows, Mac, Linux | Gratuit | Oui | Elle le connaît. Tri sur plusieurs clés [S27], listes de tri personnalisées [S28], fichiers ODS | **Une seule liste de tri personnalisée pour toutes les clés** [S29]. Places et récapitulatifs tenus par des formules fragiles sur 18 feuilles. Base : tout est à construire | L'ordre de ses genres, défini par elle |
| **Notion** | D | Web, Windows, Mac, mobile | Gratuit (stockage limité) ; Plus 9,50 €/mois [S30] | En partie [S30] | Le tri d'une liste de choix suit l'ordre défini par l'utilisateur [S31] : son classement serait possible | Compte en ligne, limite floue pour 10 000 fiches, pas de place numérotée, interface peu évidente à 70 ans | Les genres se réordonnent, et le tri suit |
| **Airtable** | D | Web, mobile | Gratuit limité à **1 000 fiches** par base ; Team 20 $/mois par personne [S32] | Non mentionné | Plusieurs vues d'une même table | 1 000 fiches : exclu en gratuit. En ligne | Un formulaire de saisie séparé du grand tableau |

**À écarter (abandonnés)** :
- **Readerware** : dernière version vers 2022 [S33], et le site officiel redirige ailleurs (constaté le 09/12/2026).
- **Delicious Library** : retiré en novembre 2024 [S34].
- **GCstar** : dernière version en juin 2023 [S35].
- **Book Collector version PC** : plus de nouvelles fonctions depuis 2023.

## Les réponses aux questions clés

- **Un tri à plusieurs niveaux, avec un ordre de genres et de pays choisi par elle** : **aucune** solution ne le fait complètement.
  - Notion s'en approche, mais il faut un compte en ligne.
  - LibreOffice le fait, mais avec une seule liste de tri pour toutes les clés.
  - Calibre demande de préfixer les genres par des numéros.
- **Une place numérotée qui se met à jour toute seule** : **aucune** solution. Au mieux, une cote saisie à la main.
- **Importer son fichier ODS tel quel** : seulement LibreOffice. Les autres importent du CSV, souvent avec l'ISBN obligatoire.

## Où on peut gagner

1. **Son classement au cœur du logiciel.** Elle choisit l'ordre de ses genres, de ses zones et de ses pays (avec des boutons « Monter » et « Descendre », plus sûrs que le glisser-déposer à 70 ans). La **place n° se recalcule toute seule**, avec « à ranger entre X et Y ». Personne ne le fait.
2. **Des récapitulatifs genre × pays toujours justes, sans formule.** C'est la fin des 18 feuilles à tenir à jour.
3. **Reprendre son fichier tel quel.** Import ODS direct, **sans ISBN obligatoire** (ses vieux livres d'occasion n'en ont pas), avec rapprochement des valeurs et contrôle des totaux.
4. **Une fiche auteur unique** (le « fichier d'autorité » des bibliothèques, rendu simple). Le pays et la zone du livre s'en déduisent tout seuls.
5. **Pensé pour ses achats d'occasion.** Saisie par pile, alerte « je l'ai déjà », liste d'envies qui devient « possédé » en un clic. Le tout gratuit, sans Internet, en français, en gros caractères.

**Le nom** : « Ma bibliothèque » est un nom générique, gardé pour un usage privé. On évite « Mes Livres », qui est le nom d'un logiciel existant. S'il était un jour diffusé, il faudrait vérifier le nom à l'INPI.

## Sources

- [S1] https://calibre-ebook.com/whats-new
- [S2] https://manual.calibre-ebook.com/gui.html
- [S3] https://www.mobileread.com/forums/showthread.php?p=2630197 (forum, 2013-2019)
- [S4] https://linux.softpedia.com/blog/Calibre-Plugin-of-the-Week-Import-List-295646.shtml
- [S5] https://tellico-project.org/download/ et https://apps.kde.org/fr/tellico/
- [S6] https://docs.kde.org/trunk_kf6/en/tellico/tellico/importing.html et https://docs.kde.org/trunk_kf6/en/tellico/tellico/exporting.html
- [S7] https://tellico-project.org/ufaqs/does-tellico-run-on-windows
- [S8] https://datacrow.org/
- [S9] https://sourceforge.net/p/datacrow/news
- [S10] https://sourceforge.net/projects/datacrow/files
- [S11] https://www.clubic.com/telecharger-fiche375916-mes-livres.html
- [S12] https://app.clz.com/books/manual/1/en/topic/trade-in-offer-for-book-collector-users
- [S13] https://clz.com/books/web/whatsnew/2015/07/28/new-multi-field-sorting
- [S14] https://club.clz.com/t/continued-support-for-book-collecter/9536/2
- [S15] https://blog.librarything.com/?p=9731
- [S16] https://www.librarything.com/more/import
- [S17] https://libib.com/pricing
- [S18] https://www.babelio.com/aide.php
- [S19] https://pickupreader.com/blog/how-to-export-goodreads-library-2026
- [S20] https://www.ecml.at/fr/Resources/ICT-tools/InventoryID/348
- [S21] https://apps.apple.com/us/app/bookbuddy-book-tracker/id395150347
- [S22] https://www.sigb.net/
- [S23] https://www.bibliomaker.ch/
- [S24] https://om-bm.knowledgebase.co/article-1640.html
- [S25] https://en.wikipedia.org/wiki/Koha_(software)
- [S26] https://www.oreilly.com/library/view/koha-3-library/9781849510820/ch01.html
- [S27] https://help.libreoffice.org/latest/fr/text/scalc/01/12030100.html
- [S28] https://help.libreoffice.org/latest/fr/text/scalc/01/12030200.html
- [S29] https://www.libreoffice.org/bugzilla/show_bug.cgi?id=145242
- [S30] https://www.notion.com/pricing
- [S31] https://sparxno.com/blog/notion-select et https://noteforms.com/notion-glossary/database-sort (sources tierces)
- [S32] https://support.airtable.com/docs/airtable-plans
- [S33] https://www.softpedia.com/progChangelog/Readerware-Changelog-6759.html
- [S34] https://en.wikipedia.org/wiki/Delicious_Library et https://daringfireball.net/linked/2024/11/26/delicious-library-eol
- [S35] https://code.launchpad.net/~gcstar/+recipe/gcstar-release
