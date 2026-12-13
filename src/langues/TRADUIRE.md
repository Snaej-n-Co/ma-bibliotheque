# Traduire « Ma bibliothèque » dans votre langue / Translate “Ma bibliothèque” into your language

*(English below.)*

## En français

Une langue = **un fichier JSON** : à gauche le texte français (ne le changez jamais : c'est la clé), à droite sa traduction.

1. Copiez `en.json` (ou partez de `textes.json`, la liste de tous les textes) et nommez la copie avec le code de votre langue : `pt.json`, `de.json`, `pt-BR.json`…
2. Mettez en tête `"_nom": "Português"` (le nom de votre langue, écrit dans votre langue) et `"_code": "pt"`.
3. Traduisez les textes de droite. Règles :
   - les `{variables}` restent telles quelles (vous pouvez les déplacer dans la phrase) ;
   - `<b>`, `<i>`, `<br>` et `**gras**` restent ;
   - une clé avec `|` (« {n} livre|{n} livres ») est un pluriel : sa valeur est `{ "one": "…", "other": "…" }` (et `few`, `many`… si votre langue en a besoin) ;
   - des mots simples : le logiciel a été fait pour une lectrice de 70 ans.
4. Essayez-la dans le logiciel : **« Réglages » → « Langue » → « Ajouter une langue… »**. Ce qui manque s'affiche en anglais, et la liste en est donnée.
5. Vérifiez : `node outils/langue.js verifier chemin\vers\pt.json` (les textes manquants, les variables oubliées).
6. Proposez-la au dépôt (une « pull request », ou un fichier joint à un signalement).

### Le texte pour une IA traductrice

Copiez ce texte dans l'IA de votre choix, en joignant `en.json` :

> Voici le fichier de langue anglais d'un logiciel de bibliothèque personnelle, fait pour des personnes âgées. Traduis-le en **[votre langue]**. Rends un fichier JSON avec exactement les mêmes clés (à gauche : ne les change jamais), et les traductions à droite. Garde les `{variables}` telles quelles, les balises `<b>`, `<i>`, `<br>` et `**…**`. Une valeur qui est un objet `{ "one": …, "other": … }` est un pluriel : donne les formes de pluriel de ta langue (`one`, `few`, `many`, `other`…). Des mots simples et chaleureux, sans jargon. Mets en tête `"_nom"` (le nom de la langue dans la langue) et `"_code"` (son code, par exemple `pt`).

## In English

One language = **one JSON file**: on the left, the French text (never change it: it is the key); on the right, its translation.

1. Copy `en.json` (or start from `textes.json`, the list of all texts) and name it with your language code: `pt.json`, `de.json`, `pt-BR.json`…
2. Put `"_nom": "Português"` (your language's name, in your language) and `"_code": "pt"` at the top.
3. Translate the right-hand side. Keep `{variables}` unchanged (you may move them), keep `<b>`, `<i>`, `<br>` and `**bold**`. A key containing `|` is a plural: its value is `{ "one": "…", "other": "…" }` (plus `few`, `many`… if your language needs them). Use simple words: the software was made for a 70-year-old reader.
4. Try it in the software: **Settings → Language → Add a language…**. Missing texts are shown in English, and listed.
5. Check it: `node outils/langue.js verifier path\to\pt.json`.
6. Offer it to the repository (a pull request, or a file attached to an issue).

### A prompt for a translating AI

> Here is the English language file of a home-library program made for elderly people. Translate it into **[your language]**. Return a JSON file with exactly the same keys (left side: never change them) and the translations on the right. Keep `{variables}` unchanged, and the `<b>`, `<i>`, `<br>` tags and `**…**`. A value that is an object `{ "one": …, "other": … }` is a plural: give your language's plural forms (`one`, `few`, `many`, `other`…). Simple, warm words, no jargon. Put `"_nom"` (the language's name, in that language) and `"_code"` (its code, e.g. `pt`) at the top.
