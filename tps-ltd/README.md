# Takoyama Plant Science: company website

Live: https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/ · Dashboard: [/admin/](https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/admin/) · Payment page: [/pay/](https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/pay/) · Build progress: [/progress/](https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/progress/)

Static site, no build step. Open `index.html` through any static server, for example `python3 -m http.server`. Earlier releases are kept in `v1.0/` to `v1.5/`.

| Path | What it is |
|---|---|
| `index.html`, `data.js`, `i18n/` | The public site: seed catalogue (77 varieties), variety pages, requirement list, Smart Connect enquiries, 13 languages |
| `config.js` | Everything the company may change: contacts, offices, team switch, offers, site address, Instagram, reach plan |
| `connect.js`, `cart.js` | Enquiry form and requirement list |
| `admin/` | Business dashboard: enquiries, approvals, quotations and orders, payments, catalogue, offers, funnel, **contacts, review queue, resources, reach plan** |
| `progress/` | Build progress: releases with links, owner switch-on steps (some read live from `config.js`), reach-plan stages |
| `pay/` | Secure payment page (setup pending until a gateway is connected) |
| `supabase/` | Database rules (`schema.sql` → `commerce.sql` → `select.sql` → `directory.sql`), payment functions, tests |
| `docs/` | Setup guides: Supabase, payments, custom domain, security, launch checklist, pan-India growth plan, PR and client messages in English and Hindi |
| `legal/` | Draft terms, privacy, payment and refund policies (need legal review) |

## Owner decisions still open
- Stats from the old site (years, farmers, dealers, states) and the three testimonials: unconfirmed, so not shown as facts.
- Staff names and positions: hidden (`showTeamDirectory: false`) until the owner decides.
- Spec corrections noted earlier: Excel-mangled ranges (for example "14-Dec" → 12–14 cm), Takatak fruit weight 3500 g → 350 g, White Seed Champa yield (8–10 q/ha) left out.
- Takoyama Select offers: proposals only until approved; advance privileges off.
- Reach plan budgets in `config.js`: estimates for the owner to set.
