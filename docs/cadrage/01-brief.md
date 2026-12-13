# 1. Brief : Ma bibliothèque

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Rédigé le 09/12/2026 à partir des réponses de l'étape 0, de l'analyse de son fichier et du POC 1. **(hypothèse)** = à confirmer.

## Le problème

Elle a environ **9 760 titres** : 7 937 livres papier, 789 livres numériques et 1 038 livres qu'elle veut encore acheter. Elle les tient à jour avec un grand soin dans un tableur LibreOffice de 18 feuilles, rangés selon **son propre classement** : genre, puis zone géographique, puis pays, puis auteur, puis titre.

Chaque fois qu'elle ajoute un livre, elle doit le **recopier à la main dans environ 6 feuilles**, au bon endroit, renuméroter, puis remettre à jour les tableaux récapitulatifs. C'est long, il est facile d'en oublier un, et une erreur casse son classement sans qu'elle s'en rende compte. Le fichier contient déjà des petites incohérences (le même genre ou le même continent écrit de plusieurs façons).

## Pour qui

- **Elle**, 70 ans : la seule utilisatrice, sur son PC Windows.
- **Toi** : tu l'installes, tu fais les mises à jour, tu la dépannes.

Détails dans `02-personas.md`.

## La promesse, en une phrase

> **Vous ajoutez un livre une seule fois : il se range tout seul à sa place dans votre classement, et toutes vos listes et vos comptes se mettent à jour.**

Ce qu'aucun autre ne fait **(hypothèse, à vérifier à l'étape 3)** : les logiciels de bibliothèque trient par titre, par auteur ou par étiquettes. Aucun ne respecte un classement personnel à plusieurs niveaux (genre → zone → pays → auteur), avec la place numérotée de chaque livre sur l'étagère.

## Objectif et date

- **Changé le 09/12/2026 : le dimanche 13/12/2026, installée par une proche** (au lieu de fin janvier 2027), avec les ajouts finis à temps (voir `09-ajouts.md`).
- *Objectif d'origine :* **fin janvier 2027**, une première version installée sur son PC, avec **toute** sa collection importée, l'ajout d'un livre, la recherche, ses listes et ses récapitulatifs, des sauvegardes automatiques et l'export vers un tableur.
- Ensuite : ce qui manque d'après son usage réel. Les couvertures de protection (V2) sont avancées : ce sont les protège-livres de l'étape 8.

## Comment on saura que c'est réussi

| Chiffre à suivre | Cible | Comment on le mesure |
|---|---|---|
| Livres importés sans perte | **100 %** des 9 764 lignes, et les mêmes totaux que ses feuilles « récap » | Comparaison automatique à l'import |
| Temps pour ajouter un livre | **moins d'une minute**, contre plusieurs minutes aujourd'hui **(hypothèse : à chronométrer avec elle)** | On la chronomètre sur 3 livres, avant et après |
| Autonomie | **un mois** d'usage sans qu'elle t'appelle pour ajouter ou retrouver un livre | On lui demande à la fin du mois |
| Données perdues | **aucune** : une sauvegarde automatique existe et se restaure | Un test de restauration lors de chaque visite |

## Les contraintes

- **Budget : 0 €.** Pas d'abonnement. L'option « chercher les infos en ligne » doit utiliser une API gratuite et sans compte.
- **Matériel** : son PC Windows 10 ou 11 de moins de 8 ans **(hypothèse)**. Pas de téléphone. **Aucun besoin d'Internet** pour s'en servir.
- **Temps** : plus de 10 h par semaine côté utilisateur. Claude écrit le code ; l'utilisateur teste et décide.
- **Maintenance** : légère. Les mises à jour se font lors des visites, ou par un fichier à double-cliquer. Le logiciel doit tourner des années sans qu'on y touche.
- **Ses données** restent sur son PC (et dans ses sauvegardes). Rien n'est envoyé ailleurs. Usage privé, donc pas de démarche RGPD.
- **Son classement n'est pas figé** : elle peut ajouter ou renommer un genre, une zone ou un pays sans toi.

## Ce qu'on ne fait pas

- **Pas en V1** : la musique et les films (ils sont dans son fichier, ils attendront), la liste « par texte » des recueils, les couvertures (V2), le scan des codes-barres.
- **Jamais** (sauf changement de décision) :
  - une version téléphone ou tablette (à garder en tête si elle en parle) ;
  - un site en ligne ou un compte à créer ;
  - plusieurs utilisateurs ;
  - le partage public de sa collection ;
  - ~~un logiciel pour d'autres collectionneurs~~ : **changé le 11/12/2026** : le code sera publié sur GitHub pour tout le monde, gratuit (GPL-3.0), dans plusieurs langues (`13-version-publique.md`). Sa collection, elle, reste privée ;
  - la gestion des prêts de livres **(hypothèse : à lui demander)**.
