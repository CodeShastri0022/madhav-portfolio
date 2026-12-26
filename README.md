# Madhav Sharma · Video Editor Portfolio

Live: https://codeshastri0022.github.io/madhav-portfolio/

A single-page portfolio for pitching creator and influencer teams. It's static HTML, CSS and JS, with no build step, hosted on GitHub Pages.

## What's inside
- `index.html`: the whole site (hero, featured Instagram edits, feed, services, reel anatomy, why hire, process, contact).
- `magic/index.html`: the magical edition, the same content recast as a candlelit spellbook. The end of each edition has a mode switch that asks before switching.
- A "Beyond the edit" / "Master works" section in both editions links to the apps in `apps/`, plus MITTIVERSE, which is hosted at https://takoyamaplantscience.online (data in the `tomes` array).
- `apps/banner-generator/web/`: public demo of the Takoyama banner generator. It stamps SAMPLE on every banner and leaves out the director design and photo; the company's working copy lives in its dashboard.
- A "2027 series" roadmap in both editions lists shipped and upcoming milestones (data in the `series` array); update a row as each milestone merges.
- `security/index.html`: network security and systems showcase (case studies for netflow-inspector, logsentry, kv-engine and orderbook), linked from the apps section of both editions.
- `404.html`, `favicon.svg`, `og.png` (link preview image), `site.webmanifest`, `robots.txt`, `sitemap.xml`.

## Editing content
All the repeated content lives in arrays near the bottom of `index.html`:
- `reels`: featured Instagram reels and posts (type, id, title, date).
- `posts`: the "From my feed" grid.
- `svcs`, `skills`, `whys`, `steps`, `tat`: services, skills, reasons to hire, workflow and turnaround.

Contact goes through Instagram DM (`ig.me/m/madhav12142020`), WhatsApp and SMS to +91 68261 06640. To enable the email button, set `const MAIL='you@example.com'`.
