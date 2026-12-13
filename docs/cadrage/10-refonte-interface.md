# La refonte de l'interface : proposition du 10/12/2026

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Statut : **validé le 10/12/2026** (option A : le lot 1 avant l'installation du 13/12). Maquettes : `10-maquettes-refonte.html` (à ouvrir en double-cliquant).
> L'étape 10 était déjà commencée dans une autre session : décidé le 10/12/2026 de la laisser finir, puis de faire la refonte par-dessus.
> Les 3 changements de décisions déjà prises sont acceptés : plus de « Modifier » sur chaque ligne, « Dernières actions » sous « ↶ Défaire », « Préparer un rapport » et « Revoir la petite visite » dans « Aide ».

## Pour qui

Pour **elle** (70 ans, la persona étalon, voir `02-personas.md`) : son écran fait 1366 × 768, elle maîtrise très bien son tableur, elle est rigoureuse, elle a peur de perdre son travail, elle veut des textes grands et des boutons avec des mots. Elle revient à chaque achat, donc plusieurs fois par mois : l'écran doit être **calme et clair dès le 10e usage**, et pas seulement le 1er jour.

## Le diagnostic : ce qui charge l'écran, et ce qui n'est pas à sa place

Mesuré le 10/12/2026 dans l'aperçu, à 1366 × 768, texte normal (A). Dans la vraie fenêtre, c'est pire : la barre de titre de la fenêtre et la barre des tâches de Windows prennent encore environ 80 px.

| Ce qu'on mesure | Aujourd'hui | Le bas de l'écran |
|---|---|---|
| Le premier livre de la liste | à 827 px | 768 px : **aucun livre visible** sans faire défiler |
| La case « Auteur » dans « Ajouter un livre » | à 725 px | tout en bas |
| « Où il va se ranger » (ce qui rassure le plus) | à 1 519 px | **2 écrans plus bas** |
| Le bouton « Ranger ce livre » | à 1 625 px | 2 écrans plus bas |

1. **La liste, le cœur du logiciel, est poussée sous l'écran.** Au-dessus d'elle : le titre, les compteurs, l'état de la sauvegarde, la taille du texte, 8 onglets, 2 gros boutons, une explication, 4 filtres, la recherche, le nombre de livres, la légende des couleurs, « Aller à ».
2. **Tout a le même poids.** Les 8 onglets mélangent ce qu'elle fait chaque semaine (ses livres, chercher), de temps en temps (les récapitulatifs, les protège-livres) et presque jamais (« Mon classement », « Sauvegardes », « Dernières actions »).
3. **Les explications sont affichées en permanence.** Utiles le premier jour, elles deviennent du bruit ensuite (l'explication en haut de la liste, la légende des couleurs, une aide de 2 lignes sous chaque case).
4. **Une alerte au mauvais endroit.** « Pas encore de sauvegarde » s'affiche en orange sous le titre, comme un problème, alors que tout va bien.
5. **« Ajouter un livre » se lit de haut en bas sur 3 écrans.** La question « acheté ou souhaité ? » prend 3 grosses lignes ; la place du livre, ce qui la rassure, n'est visible qu'en bas, une fois tout rempli.
6. **Le bouton « ↶ Défaire » flotte par-dessus la liste** et cache la colonne « Auteur ».
7. **Trop de bruit dans la liste** : un bouton « Modifier » sur chacune des 9 764 lignes, et un badge « Papier » sur 7 937 lignes, alors que c'est le cas normal.
8. **Le style** : des bordures épaisses partout, chaque bloc encadré, beaucoup de couleurs de fond (vert, beige, ambre…) : rien ne ressort, donc tout se bat pour l'attention.

## Les principes de la nouvelle interface

1. **Ses livres d'abord.** La liste commence en haut de l'écran : environ 8 livres visibles à l'ouverture (5 en A++), au lieu de 0.
2. **Un menu à gauche, en deux groupes.** L'écran est plus large que haut : la hauteur est rare, la largeur ne l'est pas. En haut du menu, ce qu'elle fait souvent ; en bas, plus discret, ce qu'elle fait rarement.
3. **Chercher et Ajouter toujours au même endroit**, en haut de chaque écran : ce sont ses deux gestes les plus fréquents (« est-ce que je l'ai déjà ? » et le retour de brocante).
4. **« ↶ Défaire » en bas à gauche, dans le menu** : toujours visible, il ne cache plus rien. Avec, en dessous, l'état de la sauvegarde (« ✓ Sauvegardé à 14 h 32 ») et la taille du texte.
5. **Voir la place avant de ranger, sans défiler** : « Ajouter un livre » sur 2 colonnes, la place n° et les voisins à droite, mis à jour pendant qu'elle tape.
6. **Les explications à la demande** : une seule ligne courte sous une case, la légende des couleurs derrière « Que veulent dire les couleurs ? », le reste dans « Aide ».
7. **Le calme** : un seul vert pour les actions, des fonds clairs, peu de cadres. Le seul élément remarquable est **l'étiquette de place** (comme l'étiquette collée au dos des livres d'une bibliothèque), qui montre le n° sur l'étagère.

## La nouvelle organisation

| Aujourd'hui | Demain |
|---|---|
| 8 onglets + 2 boutons sur une ligne | Menu à gauche : **Mes livres, Par auteur, Récapitulatifs, Fiches des auteurs, Protège-livres** ; puis, plus discret : **Mon classement, Sauvegardes, Réglages, Aide** |
| Onglet « Dernières actions » | Le lien « Mes dernières actions », sous « ↶ Défaire » |
| Taille du texte et « Réglages » en haut à droite | La taille du texte en bas du menu ; « Réglages » dans le menu |
| « Préparer un rapport » et « Revoir la petite visite » dans « Sauvegardes » | Dans **« Aide »** (ce qu'on cherche quand on est bloqué), avec la fiche « comment faire » |
| « Sauvegardes » : 5 parties à la suite | 2 blocs (« Vos livres sont en sécurité », « Mettre vos livres dans un tableur ») et, à droite, « En cas de problème » |
| « Modifier » sur chaque ligne | Un clic sur le titre ouvre sa fiche, où est « Modifier ». **« Je l'ai acheté » reste sur la ligne** des livres à acheter |
| Badge « Papier », « Numérique », « À acheter » sur chaque ligne | Seulement « Numérique » et « À acheter » : papier est le cas normal |

## Ajouté le 10/12/2026, à ta demande : choisir les couleurs (dans « Réglages »)

Une proche qui travaille dans le graphisme pourra régler les couleurs avec elle. Maquette : écran 6 de `10-maquettes-refonte.html`.

- **5 palettes prêtes**, vérifiées pour rester bien lisibles : « Reliure verte » (d'origine), « Bordeaux », « Bleu de Prusse », « Ardoise », « Contraste fort ». Un clic, et tout l'écran change aussitôt.
- **« Choisir mes propres couleurs »** : 3 couleurs (le menu et les genres, les boutons principaux, l'étiquette de place). Les nuances claires et foncées s'en déduisent toutes seules.
- **Les codes des graphistes** (ajouté le 10/12/2026, à ta demande) : pour chaque couleur, l'**hexadécimal** (#7A2436), le **RVB** (122, 36, 54) et le **TSL** (347°, 54 %, 31 %), qui se mettent à jour ensemble quand on tape dans l'un d'eux, et « Choisir sur un nuancier… ».
- **Pas de CMJN ni de Pantone** : ce sont des normes pour l'imprimerie. Un écran n'affiche que du RVB, et sans le profil de l'imprimeur la conversion serait fausse. Le nuancier Pantone est payant et protégé ; Pantone donne lui-même l'équivalent hexadécimal de chaque couleur, à taper ici.
- **Le contraste, mesuré comme le font les graphistes** (WCAG) : « ✓ Bien lisible : contraste de 9,8 pour 1 avec le texte blanc ». En dessous de 4,5 pour 1, la couleur est refusée, avec la raison (« Trop claire : le texte blanc ne se lirait pas bien »).
- **Ce qui ne change jamais** : le code couleur de ses auteurs (comme dans son tableur), le vert de « ✓ c'est fait » et le rouge des actions dangereuses, car ils ont un sens.
- Le choix est gardé dans la base (comme la taille du texte) : il revient avec une sauvegarde et survit aux mises à jour. « Revenir aux couleurs d'origine » est toujours là.
- Technique : les couleurs sont déjà des variables CSS ; une palette en change 4 à 7, les autres en découlent (`color-mix`). Aucun paquet ajouté.

## Ce qui ne change pas (les règles du cadrage)

- 19 px de base et 3 tailles de texte (A, A+, A++) ; rien ne déborde sur le côté.
- Des boutons avec des mots, en français simple ; pas de glisser-déposer.
- Son code couleur des auteurs (rouge pour une femme, gras italique pour un numérique, gris ou rose pour un livre à acheter).
- Les messages sous la ligne concernée, jamais une fenêtre qui cache la liste.
- Les actions dangereuses en bas, avec une question, et défaisables.
- Rien à « enregistrer » : tout est écrit dès « Ranger ».
- Aucune police à télécharger : celles de Windows (Segoe UI pour l'interface, Sitka pour les titres des livres).
- Aucun paquet ajouté, 0 €.

## Les couleurs et les lettres

| Nom | Couleur | Rôle |
|---|---|---|
| Reliure | `#1F3A32` | Le menu de gauche et les bandeaux des genres (la toile verte d'une reliure) |
| Papier | `#F5F6F2` | Le fond des écrans |
| Feuille | `#FFFFFF` | La liste et les formulaires |
| Encre | `#1B201D` | Le texte |
| Vert | `#1E5A45` | Les actions principales (« Ranger ce livre », « + Ajouter un livre ») |
| Laiton | `#9A6B22` sur `#F4E9CF` | L'étiquette de place et le livre qui vient d'être rangé, rien d'autre |

- **Segoe UI** (la police de Windows, qu'elle voit partout) pour l'interface ; **Sitka** (police de Windows dessinée pour la lecture) pour les titres des livres et des écrans.
- Rien en dessous de 16 px. Le texte et les fonds ont un contraste d'au moins 7 pour 1 (le niveau le plus exigeant).

## Comment la faire : 2 lots

- **Lot 1, la charpente** (environ une journée) : le menu à gauche, la barre « Chercher / Ajouter », la liste qui commence en haut, « Défaire » dans le menu, « Ajouter un livre » sur 2 colonnes, les nouvelles couleurs et lettres, la liste allégée, « Sauvegardes » rangé, l'écran « Aide », le choix des couleurs dans « Réglages ». Les identifiants des éléments sont gardés, pour que les tests restent valables. Puis : les tests, le testeur, la fiche papier « comment faire » refaite avec les nouveaux écrans.
- **Lot 2, les finitions** (mise à jour 1.1) : la fiche du livre retravaillée, les récapitulatifs et les protège-livres au même style, et peut-être réunir « Par auteur » et « Fiches des auteurs » en un seul « Mes auteurs ».

## Le lot 1, fait le 10/12/2026 : ce qui a été décidé en le construisant

- **Mesuré à 1366 × 689** (son écran, fenêtre agrandie) : le premier livre commence à **285 px** au lieu de 827 ; dans « Ajouter un livre », sa place est **toujours visible à droite** (elle était 2 écrans plus bas).
- **On fait toujours défiler toute la fenêtre**, comme avant : le menu de gauche et la barre « Chercher / Ajouter » restent en place (`position: sticky`). Le code de « Aller à », des messages et du retour à la liste n'a pas changé ; il tient compte de la hauteur de la barre du haut (`--barre-haut`).
- **Le menu garde 19 px en A+ et A++** : sinon, il ne tient plus en entier dans la hauteur de son écran avec « ↶ Défaire ». C'est la liste et les formulaires qui grossissent.
- **Les compteurs** (9 764 livres : 7 937 papier…) sont lus par les lecteurs d'écran ; à l'écran, le nombre est à côté du titre « Mes livres », et le détail dans « Récapitulatifs ».
- **La ligne de sauvegarde est courte** : « ✓ Sauvegardé à 14 h 32 » ; la phrase entière est dans la bulle et dans « Sauvegardes ». En ambre seulement s'il y a quelque chose à faire.
- **« Défaire » sur 2 lignes** : ce qu'il défait, puis le titre.
- **La question « Vous l'avez acheté, ou vous souhaitez l'acheter ? »** garde ses mots (ta demande du 09/12) ; ses 3 réponses sont sur une ligne : « Je l'ai acheté, en papier », « Je l'ai acheté, en numérique », « Je souhaite l'acheter ».
- **Les filtres** : « Papier », « Papier et numériques », « Tout », « Liste d'envies », avec leur pastille (plus claire qu'une simple coche).
- **Les genres restent en MAJUSCULES** dans la liste, comme dans ses feuilles.
- **« Ranger ce livre »** peut demander de faire défiler quand l'auteur est connu et qu'un doublon est signalé ; la touche Entrée range aussi. La place, elle, reste visible.
- **Les tests** : « Modifier » passe maintenant par la fiche du livre ; le badge « Papier » n'existe plus ; la ligne de sauvegarde a changé ; « Préparer un rapport » et « Revoir la petite visite » sont dans « Aide ».

## La question du calendrier

L'installation chez elle est le **13/12/2026** ; l'étape 10 (la fiche de l'auteur enrichie) n'est pas commencée.

- **Option A (recommandée)** : faire le lot 1 **avant le 13/12, à la place de l'étape 10**, qui passe dans la mise à jour 1.1. Elle apprend tout de suite la bonne interface. Le 12/12 reste le jour du testeur et de ton essai.
- **Option B** : installer l'interface actuelle le 13/12 et faire la refonte en 1.1. Moins de risque pour le 13/12, mais **elle apprendra deux fois**, ce qui coûte cher à 70 ans.
- **Option C** : la refonte et l'étape 10 avant le 13/12. Trop serré : c'est ce qui risque de faire partir un logiciel pas fini.
