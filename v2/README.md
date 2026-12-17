# Portfolio 2.0: Madhav Sharma

Live: https://codeshastri0022.github.io/madhav-portfolio/v2/

An editorial, phone-first portfolio. Every fact about me comes from my resume. Every app link opens a working app on this site. Anything not built yet is marked as planned.

## Sections

| # | Section | What it shows |
|---|---------|---------------|
| | Hero | A giant MADHAV wordmark with a cut-out portrait standing in front of its lower half. The overlap holds on phones too: the head always sits over the letters, never under them. |
| 01 | What I do | Four numbered capabilities that open to show resume points and the apps that prove them. |
| 02 | Experience | STPI (VAPT), Takoyama, the media club, NCC and Avinya. |
| | Proof | CGPA, SGPA climb, the 57-page report, HackArena, apps, NCC. |
| 03 | Projects | Four featured apps as cards that stack while you scroll, then the other ten with real screenshots, then resume projects and the 21 planned builds. |
| 04 | Codex | Every glowing term, explained simply or for an interviewer. |
| | Stack | Tools and languages from the resume. |
| 05 | About | Headshot, leadership and creative highlights. |
| 06 | Contact | GitHub and current availability. |

It also has a short loader (shown once per visit), dark and light themes, a Motion switch that honours `prefers-reduced-motion`, and a full-screen menu on phones.

## Phones first

- The base CSS targets 360–430px; layers at 700px and 1000px add the wider layouts.
- The wordmark is sized in `vw` so it always fits the screen. The photo is pulled up into it with a negative margin.
- No sideways scrolling, every control is at least 44px, and nothing depends on hover.

## Files

```
v2/
  index.html, v2.css, app.js
  data.js              the single source of truth (profile, skills, experience, work, Codex, stack)
  img/                 cut-out portrait (webp, png fallback) and headshot
  covers/              screenshots of each app, used as project covers
  fonts/archivo.woff2  Archivo variable font, SIL Open Font License (fonts/OFL.txt)
```

## Updating it

- **Content:** edit `v2/data.js`. Wrap a term in `[[ ]]` to make it tappable, and add it to `CODEX`.
- **Photo:** replace the files in `v2/img/` with a cut-out (transparent background) waist-up photo of the same names.
- **Cover:** when an app changes, replace its screenshot in `v2/covers/<id>.webp` (720×450).

```bash
git add v2
git commit -m "v2: <what changed>"
git push origin main
```

This project was built with AI assistance.
