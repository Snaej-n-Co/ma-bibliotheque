# Personas : Ma bibliothèque

> *Version publiée : les personnes et le contenu de la bibliothèque d'origine ont été remplacés par des exemples (œuvres du domaine public).*

> Version express du 09/12/2026, approfondie le 09/12/2026 par `demarrer-projet` (étape 2).
> **(hypothèse)** = déduit par Claude, à confirmer avec elle.
> **Ajouté le 11/12/2026** : les personas de la version publique (Karim le proche débrouillard, Ingrid en allemand, Ana la traductrice, Léo le curieux de l'IA) sont dans `13-version-publique.md`. **Elle reste l'étalon.**

**Persona principal et étalon : Elle.** Tout le logiciel est réglé pour elle : c'est la seule utilisatrice et la personne la plus fragile qui devra s'en servir.

## Elle (prénom à compléter), 70 ans : persona principal et étalon

- **Contexte** : une personne de 70 ans. Une très grande collection de livres : 7 937 papier, 789 numériques et 1 038 sur sa liste d'envies. Elle la tient à jour avec soin dans un tableur LibreOffice de 18 feuilles, qu'elle a construit elle-même. Elle achète beaucoup de livres d'occasion à petit prix. Pour ses livres papier dont le prix est noté (6 294), le prix médian est d'environ 3 €, et 4 sur 10 ont coûté 2 € ou moins (calculé dans son fichier le 09/12/2026). Elle en achète **souvent par lots** : jusqu'à 126 livres notés le même jour.
- **Appareil(s)** : ordinateur, son PC Windows 10 ou 11 **(hypothèse)**, avec souris et clavier.
- **Aisance avec les écrans** : bonne sur son tableur, qu'elle maîtrise très bien (18 feuilles, des récapitulatifs, des numéros). Un logiciel nouveau la déroutera sans doute au début **(hypothèse)**. Elle est rigoureuse : elle remarquera la moindre erreur de classement.
- **Ce qu'elle cherche** :
  - ajouter un livre une seule fois, et qu'il se range tout seul au bon endroit de **son** classement ;
  - entrer vite une pile de livres au retour d'une brocante ;
  - retrouver un livre (« est-ce que je l'ai déjà ? ») ;
  - faire passer un livre de sa liste d'envies à ses étagères ;
  - garder ses listes et ses comptes (par genre, par pays…) comme aujourd'hui.
- **Ses freins** :
  - la peur de perdre son travail ou son classement ;
  - un logiciel qui ne respecterait pas ses habitudes (son ordre, ses abréviations, NOM puis prénom) ;
  - les petits textes et les petits boutons **(hypothèse : 70 ans)** ;
  - les messages en anglais ou techniques ;
  - devoir appeler à l'aide.
- **Ce qui la fait revenir** : chaque achat de livre, donc plusieurs fois par mois. Elle reviendra si l'ajout est **plus rapide** que dans son tableur, et si elle a **confiance** : son classement est intact et ses comptes sont justes.
- **Comment elle le découvre** : tu l'installes chez elle et tu lui montres en 15 minutes, sur ses propres livres. Une petite fiche papier « comment faire » reste à côté de l'ordinateur **(hypothèse)**.
- **Origine** : proche réelle, décrite par l'utilisateur.

## Toi, l'installateur et le dépanneur : autre

- **Contexte** : tu lui fais ce logiciel. Tu n'habites pas chez elle **(hypothèse)** et tu la vois de temps en temps.
- **Appareil(s)** : ordinateur (ton PC Windows 11).
- **Aisance avec les écrans** : très à l'aise, niveau débutant à intermédiaire en programmation : c'est Claude qui écrit le code.
- **Ce que tu cherches** :
  - installer le logiciel en quelques minutes ;
  - importer son fichier une fois, proprement, en vérifiant que rien ne manque ;
  - des sauvegardes qui se font sans qu'elle y pense ;
  - des mises à jour simples (un fichier à double-cliquer) ;
  - pouvoir comprendre un problème sans être sur place.
- **Tes freins** :
  - une maintenance lourde ;
  - un logiciel qui dépend d'Internet ou d'un service payant ;
  - un problème que tu ne sais pas reproduire chez toi ;
  - casser ses données pendant une mise à jour.
- **Ce qui te fait revenir** : ses demandes (une idée, un souci), les mises à jour, puis la V2 (les couvertures).
- **Comment tu le découvres** : c'est ton projet.
- **Origine** : l'utilisateur lui-même.

## Une proche, le relais : autre **(hypothèse)**

- **Contexte** : elle voit l'utilisatrice plus souvent que toi **(hypothèse)**. C'est elle qu'on appelle en premier quand « ça ne marche plus ».
- **Changé le 09/12/2026** : **c'est elle qui installe le logiciel chez l'utilisatrice, le 13/12/2026**, sans toi, avec une fiche d'installation pas à pas (voir `09-ajouts.md`, l'étape 6 en détail).
- **Appareil(s)** : ordinateur, chez l'utilisatrice.
- **Aisance avec les écrans** : moyenne à bonne **(hypothèse)**.
- **Ce qu'elle cherche** : aider l'utilisatrice sans connaître le logiciel par cœur ; savoir où est la sauvegarde et comment refaire une action ratée.
- **Ses freins** : un logiciel dont elle ne comprend pas les écrans ; la peur d'aggraver un problème.
- **Ce qui la fait revenir** : les appels de l'utilisatrice.
- **Comment elle le découvre** : en même temps que l'utilisatrice, ou par la fiche papier.
- **Origine** : inventée **(hypothèse)**, à confirmer avec l'utilisateur.

## Ce que ces personas imposent au logiciel

- **Elle (étalon)** :
  - des textes grands et en français simple ;
  - des boutons avec des mots (pas seulement des icônes) ;
  - toujours voir où le livre va se ranger avant de valider ;
  - toujours pouvoir revenir en arrière ;
  - une saisie rapide pour une pile de livres.
- **Toi** :
  - une installation et une mise à jour en un double-clic ;
  - des sauvegardes automatiques qu'on sait restaurer ;
  - un import contrôlé, avec les mêmes totaux que ses récapitulatifs ;
  - un journal des erreurs lisible.
- **Ta proche** : un écran « Aide » court, et un bouton « Défaire » visible.
