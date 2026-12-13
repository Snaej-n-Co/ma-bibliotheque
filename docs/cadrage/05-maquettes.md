# 5. Maquettes

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Faites le 09/12/2026. Ce sont des écrans **statiques et cliquables** : ce ne sont pas du code de l'application, juste de quoi se mettre d'accord.
> Les ouvrir : double-cliquer sur `05-maquettes.html` (il s'ouvre dans le navigateur, sans serveur). Les 8 écrans se choisissent dans la barre du haut.
> Support : **ordinateur seulement** (décision du 09/12/2026). Les livres sont un exemple inventé, sauf pour l'écran « Import », dont les chiffres viennent de son vrai fichier.
> Le **POC 1** (`poc/index.html`) reste la référence pour l'ajout d'un livre seul, la recherche, les filtres et le récapitulatif : ils ont été testés 3 fois.
> **Changé le 10/12/2026** : la disposition des écrans et le style sont remplacés par la refonte (`10-refonte-interface.md`, `10-maquettes-refonte.html`) : le menu à gauche, « Chercher » et « Ajouter » en haut, la place du livre à côté du formulaire. Ce qui est dit ici du contenu de chaque écran reste valable.

| # | Écran | Pour qui | L'action principale | D'où ça vient |
|---|---|---|---|---|
| 1 | **Ma liste** (classement, filtres, recherche, « Aller à ») | Elle | Retrouver un livre et sa place | POC 1, plus un « Aller à » pour 9 760 livres et la ligne « Dernière sauvegarde » |
| 2 | **Pile : ce qui est commun** | Elle | Remplir une fois le type, la date et le prix | Nouveau : elle achète par lots (jusqu'à 126 livres le même jour) |
| 3 | **Pile : un livre** | Elle | « Ranger et passer au suivant » | Le formulaire du POC 1, allégé, avec la pile visible à droite |
| 4 | **Pile : fin** | Elle | Ranger ses étagères d'un seul passage (liste dans l'ordre des places, à imprimer) | Nouveau |
| 5 | **Fiche auteur** | Elle | Corriger les dates, les lieux, la nationalité ; voir tous ses livres | Sa feuille « auteurs alpha » |
| 6 | **Mon classement** | Elle (rarement) | Ajouter, renommer ou déplacer un genre, une zone, un pays, avec un aperçu de l'effet | Décision 7 de l'étape 0 |
| 7 | **Sauvegardes et historique** | Elle, ta proche, toi | Revenir en arrière (une action à la fois, ou une sauvegarde entière) | Ses personas : la peur de perdre son travail |
| 8 | **Import** | Toi, une seule fois | Contrôler que rien ne manque, et rapprocher les valeurs écrites de plusieurs façons | L'analyse de son fichier |

## Ce que les maquettes fixent

- **Le menu** : Mes livres · Par auteur · Récapitulatifs · Auteurs · Mon classement · Sauvegardes · Aide. Les deux boutons d'ajout restent toujours visibles : « + Ajouter un livre » et « + Ajouter une pile de livres ».
- **La rassurance** : la ligne « ✓ Dernière sauvegarde : … » toujours en haut, et le bouton « ↶ Défaire » toujours en bas à gauche.
- **Pas de glisser-déposer** pour changer l'ordre : des boutons « Monter » et « Descendre ».
- **Un genre qui contient des livres** ne peut pas être supprimé : seulement renommé ou fusionné avec un autre.
- **Restaurer une sauvegarde** dit en mots simples ce qui sera perdu, et fait une sauvegarde de l'état actuel avant.
- **Le dépannage** : « Préparer un rapport » crée un petit fichier qu'elle t'envoie elle-même. Rien n'est envoyé tout seul.

## Les questions qui restent pour elle

- Dans une pile, le **lieu d'achat** (brocante, librairie) l'intéresse-t-il ? Ce n'est pas dans son fichier aujourd'hui.
- La liste de la pile **imprimée** dans l'ordre des étagères lui serait-elle utile ?
- L'**« Aller à »** par genre et par pays lui suffit-il pour se repérer dans une si longue liste ?

## Les maquettes des ajouts (validées le 09/12/2026, avec tes corrections)

`09-maquettes-ajouts.html` (double-cliquer) : 9 écrans, de A à I : le titre cliquable, la fiche du livre, chercher sur Internet, ce qui sera rempli, la fiche de l'auteur enrichie, les réglages, les protège-livres (avec le sens de l'écriture au choix) et les étiquettes de tranche, et le premier lancement chez elle (la petite visite). Ce qu'elles changent au menu : un onglet « Protège-livres » et un bouton « Réglages » en haut à droite (la barre des onglets est pleine en 1366 × 768).
