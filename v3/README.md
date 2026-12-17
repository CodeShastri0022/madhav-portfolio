# Portfolio 3.0: Madhav Sharma

Live: https://codeshastri0022.github.io/madhav-portfolio/v3/

An editorial, phone-first portfolio with three pages that share one data file. Every fact about me comes from my resume. Every app link opens a working app on this site. Anything not built yet is marked as planned.

## What changed from 2.0

- **A case study for every project** (`work.html?id=<id>`): what it does, the ideas inside it, the skill it shows, where I used that skill, connected projects, and previous/next links.
- **A project index** (`projects.html`): all 39 projects, filtered by skill and status, with search. Filters are kept in the URL so a filtered view can be shared.
- **How it connects**: a map from skills to projects to the ideas each project rests on. Tap any node to light up its threads. On phones the map shows skills and projects, and the panel lists the ideas.
- **Journey**: every milestone from the resume on one timeline, filterable by track.
- **Search everything**: Ctrl K (or Cmd K, or /) opens a palette for sections, projects, apps and Codex terms, with arrow-key and Enter support.
- **Details**: a "View" cursor over projects (mouse only, off when motion is off), a numbered rail beside the featured projects on wide screens, text-roll navigation links, a live Delhi clock and a large outline wordmark in the footer.

## Sections (home)

| # | Section | What it shows |
|---|---------|---------------|
| | Hero | The MADHAV wordmark with the cut-out portrait overlapping it, on phones too. |
| 01 | Skills | Four numbered capabilities with resume points and links to their case studies. |
| 02 | Experience, Journey | STPI, Takoyama, the media club, NCC and Avinya, then the full timeline. |
| 03 | Projects | Four featured projects that stack while you scroll, the other ten, the project index link, resume projects and planned builds. |
| 04 | Connects | The skills, projects and ideas map. |
| 05 | Codex | Every highlighted term, explained simply or for an interviewer. |
| 06 | About | Headshot, leadership and creative highlights. |
| 07 | Contact | GitHub and current availability. |

## Phones first

- The base CSS targets 320–430px; layers at 700px and 1000px add the wider layouts. The full navigation appears at 1240px; below that the Menu button opens it.
- No sideways scrolling, every control is at least 44px on touch screens, and nothing depends on hover.
- Tested on iPhone SE, iPhone 13, Galaxy S8, a 820px tablet, and 1100px and 1440px desktops.

## Files

```
v3/
  index.html, app.js     home page
  more.js                connections map, journey, search palette, cursor, rail, clock
  projects.html, work.html, sub.js   project index and case studies
  v3.css                 all styles
  data.js                the single source of truth (profile, skills, experience, work, Codex, links between them)
  img/  covers/  fonts/  portrait, app screenshots, Archivo font (SIL Open Font License, fonts/OFL.txt)
```

## Updating it

- **Content:** edit `v3/data.js`. Wrap a term in `[[ ]]` to make it tappable, and add it to `CODEX`.
- **Connections:** `APP_TERMS` lists the ideas each project uses; `PILLAR_EXPERIENCE` links skills to experience.
- **A new app:** add it to `LIVE_APPS` in `multiverse/data.js`, give it a line in `APP_DESC` and `APP_TERMS`, and add `covers/<id>.webp` (720×450). It then appears on every page.

```bash
git add v3
git commit -m "v3: <what changed>"
git push origin main
```

This project was built with AI assistance.
