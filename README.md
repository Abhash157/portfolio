# Abhash Limbu — portfolio

A single-page portfolio built around one live hologram: a WebGL particle field that
reshapes itself as you scroll (gyroscope, double helix, skill rings, chess knight, globe).
Plain HTML, CSS and JavaScript modules, with no build step. The one outside library
loads only if a visitor asks the terminal to search by meaning.

## Run it

The scripts are ES modules, so serve the folder over HTTP rather than opening the file:

```powershell
python -m http.server 8000
```

`npm start` also works; `server.js` needs a `GITHUB_TOKEN` variable to be set, though the
page does not use that server's API.

## Where things live

| File | What it does |
| --- | --- |
| `index.html` | All page content |
| `css/style.css` | Layout, type and colour |
| `js/main.js` | Scroll choreography, pointer effects, contact form, themes |
| `js/hologram.js` | WebGL renderer and shaders |
| `js/shapes.js`, `js/earth.js` | The five particle shapes, and the coastlines for the globe |
| `js/places.js` | Guesses the visitor's place from their time zone, for the globe |
| `js/greeting.js` | The `?say=` greeting |
| `js/board.js`, `js/puzzle.js` | The chess board replay and the puzzle |
| `js/versus.js`, `js/rules.js` | The shared chess game and its rules |
| `js/sync.js` | The mysync demonstration |
| `js/terminal.js`, `js/ask.js` | The command terminal and its project search |
| `js/projects.js` | Which repositories are shown, and descriptions for bare ones |
| `js/live.js`, `js/githubService.js` | Repositories, languages and contributions from GitHub |
| `js/readme.js`, `js/mail.js` | README-to-text, and email compose links |
| `scripts/`, `.github/workflows/` | What runs on GitHub (below) |

## Greet someone

Send a link ending in `?say=Acme` and the particles spell "Hi Acme" as the page opens.
Use `+` for spaces. Only names get through: at most 20 characters, no dots.

## What runs on GitHub

The site is static, so two workflows do what a server would. Both write to a `data`
branch that the page reads directly, so they never redeploy the site, and both use
GitHub's own workflow token, so there is nothing to create or renew.

| Workflow | When | Writes |
| --- | --- | --- |
| `site-data.yml` | Every six hours, and when its scripts change | The contribution graph, and the READMEs `ask` searches |
| `chess.yml` | When someone opens a `chess: ...` issue | `game.json` |

GitHub switches off scheduled workflows in a public repository after 60 days without
activity; turn it back on from the Actions tab if the graph goes stale.

## The shared game

Visitors play White and you play Black. Make your move on the site's board like anyone
else, or open an issue titled `chess: e7e5` yourself; only the repository owner's
account can move Black. `chess: new` starts over: the owner at any time, anyone once a
game has finished. Every move is an issue the workflow closes, and GitHub notifies you
of each one.

## Editing

- **Skills:** each `.skill` button in `index.html` lists its repositories in
  `data-projects`. The count, the ring and the links all follow that list.
- **Repository list:** filled from GitHub, newest pushes first, skipping forks. Hide a
  repository, or describe one, in `js/projects.js`.
- **CV:** add `cv.pdf` beside `index.html` and remove `hidden` from the `cvLink` link.
- **Preview image:** `og.png`, 1200 by 630, is what shows when the link is shared.

## Terminal

Press `` ` `` or `Ctrl`+`K`, then type `help` or tap a suggestion.

| Command | What it does |
| --- | --- |
| `tour` | Walks through the page in five stops |
| `ls`, `open <name>` | Lists your public repositories and shows a README |
| `ask <question>` | Finds projects by their words, or by meaning with a model in the browser (about 30 MB) |
| `say <words>` | Spells the words in the hologram's particles |
| `puzzle` | The last two moves of the Opera Game, played on a board |
| `hire` | Asks two questions and drafts an email |

`ls` and `open` read GitHub from the visitor's browser, so a README is what they see:
give the projects you want noticed a good one. The tour's wording is in `TOUR` in
`js/terminal.js`.
