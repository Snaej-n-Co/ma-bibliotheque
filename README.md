# Ma bibliothèque

**[Version française](README.fr.md)**

> 🤖 **100 % written by an AI** · Windows 10 and 11 · Free and open source (GPL-3.0) · No account, no subscription, no tracking

**Add a book once: it goes to its place in *your own* shelving order, and every list and count updates itself.**

A program for a large home library (thousands of books, plus your records and films), kept on your PC, in your language. It was first made for a 70-year-old reader and her 9,700 books: everything is designed so that it can be used without help.

| The list, in the order of your shelves | Adding a book: its place, before you confirm | Your numbers |
|---|---|---|
| ![The list](docs/captures/en-liste.png) | ![Adding a book](docs/captures/en-ajout.png) | ![My numbers](docs/captures/en-chiffres.png) |

*The screenshots show the example library (old, public-domain works, made-up purchases).*

## What it does

- **Your own shelving order**: genre → region → country → author → title, in the order you choose. Every paper book has its **shelf number**, recalculated by itself.
- **Adding a book**: its place and its neighbours are shown **before** you confirm. A known author fills in the country. “Did you mean HUGO Victor?”. Duplicates are flagged.
- **A stack of books** back from the bookshop or the flea market: what they have in common is filled in once.
- **Everything can be undone**: the “↶ Undo” button is always there.
- **Never lose anything**: automatic backups (when closing, every day, in the folder you choose), going back to a backup, and **export to a spreadsheet** (.ods, .xlsx): your way out.
- **Your back covers written in LibreOffice**: each text goes into its book's card (your files are not changed); search also finds a word in the summaries.
- **Cards**: a book's card (its blurb, your notes), an author's card (what they wrote, what you have), a film's, an album's, a director's, an actor's.
- **Your numbers**: your purchases, genres, authors… and “Did you know?” (the height of your books stacked up, your authors' birthdays…).
- **Your music and your films**, with their covers.
- **Book covers** to print, sized to your books.
- **The Internet only when you click**: a book's details (Open Library; the French National Library for French), an author's (Wikipedia, Wikidata), a film's or an album's (Wikidata, MusicBrainz).
- **For everyone**: 3 text sizes, buttons with words, nothing to “save”, colours to choose.

## 🤖 100 % written by an AI

**All the code, all the tests and all the documents in this repository were written by an AI: [Claude Code](https://www.anthropic.com/claude-code) (Anthropic).** A human had the idea, made the decisions, tried every version, and installed it for the person it was made for.

How it was made (it is all in the repository, in French):
- **Planning before code** (`docs/cadrage/`): the problem, the people, the existing software, the user journeys, the mock-ups, the technical choices, the plan. Not a line of code before the plan was approved.
- **The rules for the AI**: `CLAUDE.md`.
- **Automated tests** on an example library (`npm test`, `npm run test:fenetre`), and **an AI tester** (`.claude/agents/`) that plays the users without reading the code, at the end of every step.

What this means for you: the software is provided **as is, without any warranty** (the license says so too), and **without promised support**. The code and its comments are written in French.

## Install

1. Download `Ma-bibliotheque-…-installateur.exe` from the **[Releases](../../releases/latest)**.
2. Double-click it. Windows will probably say **“Windows protected your PC”**: the installer is not signed (a certificate costs money every year, and this software is free). Click **“More info”**, then **“Run anyway”**.
3. ⚠ **If Smart App Control is on** (Windows Security → App & browser control), Windows blocks the installation, and there is no free way around it. Don't turn it off lightly: depending on your version of Windows, it may be impossible to turn it back on.

It installs for you alone, **without administrator rights**. Your data is in `%APPDATA%\Ma bibliothèque\`.

## Getting started

On first launch, choose your language, then:
- **an empty library**, with an example shelving order (change it in “My shelving order”);
- **the spreadsheet template**: an empty Excel file (“Books”, “Music”, “Films” sheets) to fill in and import; the software shows you what it understood, row by row, before shelving anything;
- **your books are in another spreadsheet?** The software gives you **a ready-made text for an AI** (ChatGPT, Claude, Le Chat…): paste it with your file, and the AI fills in the template for you. *Your file is then sent to that AI: you decide; the software itself sends nothing.*

## Add your language

One language = **one file** (`src/langues/en.json` for example): the French text on the left, its translation on the right.
1. Copy `src/langues/en.json` to `pt.json` (your language code) and translate the right-hand side. A ready-made prompt for a translating AI is in [`src/langues/TRADUIRE.md`](src/langues/TRADUIRE.md).
2. In the software: **Settings → Language → Add a language…**, and choose your file. Nothing to build: the software switches to your language and tells you what is missing (shown in English meanwhile).
3. To have it shipped with the software, offer it here (a pull request, or a file attached to an issue).

To check a file: `node outils/langue.js verifier C:\path\pt.json`.

## Privacy

- **No account, no subscription, no tracking.** Your data stays on your PC (and in your backups).
- **The Internet only when you click**, one request per second at most, without your name or e-mail address. Sites contacted: `openlibrary.org`, `*.wikipedia.org`, `www.wikidata.org`, `query.wikidata.org`, `musicbrainz.org`, `coverartarchive.org`, `catalogue.bnf.fr` and `data.bnf.fr` (French National Library), and `api.github.com` / `github.com` for “Check for an update”.
- The software works **without the Internet**.

## Build from source

You need [Node.js](https://nodejs.org) 24 or later, on Windows.

```powershell
npm ci                  # the packages (Electron, SheetJS, electron-builder, Playwright)
npm start               # the software
npm test                # the logic tests
npm run test:fenetre    # the real-window tests
npm run apercu          # the interface in a browser, on a test copy (http://localhost:5199) ; -- --langue en
npm run installateur    # the installer, in dist\
```

## Contributing

Issues and pull requests are welcome, **with no promise of an answer**. Translations above all!

## License and credits

[GPL-3.0-or-later](LICENSE): you may use, study, modify and redistribute this software; modified copies must stay free. The license says it: **without any warranty**.

Credits: [Electron](https://www.electronjs.org) (MIT), [SheetJS](https://sheetjs.com) (Apache-2.0), [electron-builder](https://www.electron.build) (MIT), [Playwright](https://playwright.dev) (Apache-2.0). Data from the Internet: the French National Library (BnF), Open Library, Wikipedia and Wikidata, MusicBrainz and Cover Art Archive (see [`CREDITS.md`](CREDITS.md)).
