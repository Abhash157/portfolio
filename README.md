# Abhash Limbu — portfolio

A single-page portfolio built around one live hologram: a WebGL particle field that
reshapes itself as you scroll (gyroscope, double helix, skill rings, chess knight, globe).
Plain HTML, CSS and JavaScript modules, with no build step and no runtime libraries.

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
| `js/shapes.js` | The five particle shapes |
| `js/board.js` | Chess board replay on the project card |
| `js/terminal.js` | The command terminal |
| `js/puzzle.js` | The chess puzzle |
| `js/readme.js` | Turns a repository's README into terminal text |
| `js/mail.js` | Gmail, Outlook and email-app links for the contact form and `hire` |
| `js/live.js`, `js/githubService.js` | Repositories, languages and contributions from GitHub |
| `vercel-server/` | Serverless endpoint for the contribution calendar |

## Editing

- **Skills:** change the `data-level` and label of a `.skill` button in `index.html`; the
  hologram rings follow. Keep the two percentages on a button in step.
- **Repository list:** filled from GitHub, newest pushes first, skipping forks. Hide a
  repository by adding it to `NOT_LISTED` in `js/live.js`.
- **Contribution graph:** appears only when the Vercel endpoint answers, which needs a valid
  `GITHUB_TOKEN` set in the Vercel project.

## Terminal

Press `` ` `` or `Ctrl`+`K`, then type `help` or tap a suggestion.

| Command | What it does |
| --- | --- |
| `tour` | Walks through the page in five stops |
| `ls`, `open <name>` | Lists your public repositories and shows a README |
| `say <words>` | Spells the words in the hologram's particles |
| `puzzle` | The last two moves of the Opera Game, played on a board |
| `hire` | Asks two questions and drafts an email |

`ls` and `open` read GitHub from the visitor's browser, so a README is what they see:
give the projects you want noticed a good one. The tour's wording is in `TOUR` in
`js/terminal.js`.
