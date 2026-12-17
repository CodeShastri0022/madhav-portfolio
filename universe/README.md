# The Universe: Madhav Sharma's portfolio

Live: https://codeshastri0022.github.io/madhav-portfolio/universe/

A phone-first personal portfolio. Every fact about me comes from my resume; every app link opens a working app on this site; anything not built yet is tagged as planned.

## What is on the page

| # | Section | What it does |
|---|---------|--------------|
| — | Hero | Portrait with the surname and three resume badges overlapping its lower half; the face is never covered. On phones the copy overlaps the photo's faded bottom edge. |
| 01 | Pillars | Six numbered capability pillars (offence, defence, software, cloud/data/ML, leadership, creative). Tap to open each one. |
| 02 | Map | An SVG planet map: each pillar is a planet, each live app is a moon. Tap anything to inspect it. |
| 03 | Timeline | A vertical spine of real events from 2021 to 2027, filterable by pillar. It becomes a two-sided timeline on wide screens. |
| 04 | Work | 14 live apps, 4 resume projects and 21 planned builds, filterable and searchable, each with an honesty tag. |
| 05 | Codex | Every glowing term on the page explained twice: simply (ELI12) and for an interviewer. |
| 06 | Contact | GitHub link, and a legend explaining the tags. |

Also: a search sheet on `/`, a thumb dock on phones, a motion toggle that respects `prefers-reduced-motion`, and loading, empty and error states.

## Built for phones first

- Base CSS targets 360–430px; `min-width: 768px` and `1100px` layers add the wide layouts.
- No horizontal overflow: `overflow-x: hidden` on the root, fluid `clamp()` type, and an SVG map that scales by `viewBox`.
- Every control is at least 44px tall. Nothing depends on hover; every hover detail is also a tap.
- The star field draws 45 stars on phones and 120 on desktops, and stops when the tab is hidden or motion is off.
- Safe-area insets for notched phones; the dock sits above the home indicator.

## Files

```
universe/
  index.html     page skeleton and Content Security Policy
  universe.css   mobile-first styles
  data.js        the single source of truth (profile, proof, pillars, timeline, work, Codex)
  app.js         renders everything from data.js
```

The app list and the 21 planned builds are imported from `../multiverse/data.js`, so the two pages never disagree.

## Updating it

To swap the portrait, replace the four files in `universe/img/` (`madhav-480` and `madhav-900`, each as `.webp` and `.jpg`) with a waist-up photo whose face sits in the top half. The badges float over the lower half only. If the image fails to load, the frame shows an MS monogram instead.


1. Edit `universe/data.js`. Wrap a term in `[[ ]]` to make it tappable; add the term to `CODEX`.
2. Tag every fact with its source: `resume`, `site` or `planned`.
3. Push to `main`; GitHub Pages redeploys in about a minute.

```bash
git add universe
git commit -m "universe: <what changed>"
git push origin main
```

## The build prompt

This is the brief the page was built from, trimmed to what matters.

> Build a phone-first portfolio for Madhav Sharma that goes past a typical junior site (fast, clear identity) and a typical senior site (numbered capabilities, shipped work).
> Ground every claim in the uploaded resume. Never invent companies, metrics, certifications or links. Tag anything else as planned or not specified.
> Design for 360–430px first, then 768px and 1280px. No horizontal overflow, 44px tap targets, no hover-only details, a thumb dock, reduced motion on request.
> Emerald and obsidian palette, an original planet-and-orbit visual language, motion with `cubic-bezier(.22, 1, .36, 1)` on `transform` and `opacity` only.
> Keep all content in one data file so a resume change is a one-file edit, and ship it on `main`.

This project was built with AI assistance.
