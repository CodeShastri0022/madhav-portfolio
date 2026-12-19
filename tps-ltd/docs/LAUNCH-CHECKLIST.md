# Production launch checklist

- [ ] Company confirms all public content (years in business, stats, testimonials, team names, regional offices, phone numbers).
- [ ] Native speakers review all 13 language files in `i18n/`.
- [ ] Original logo file supplied and swapped in.
- [ ] Supabase project created; `schema.sql`, `commerce.sql`, `select.sql`, `directory.sql` run in order; URL + publishable key in `config.js` (`docs/SUPABASE-SETUP.md`).
- [ ] Owner account created, role set to `owner`, MFA enrolled. Other staff added with the least role they need.
- [ ] Approval matrix limits set by the owner. Takoyama Select cap set before any offer with a cost.
- [ ] Payment provider KYC done; sandbox tests in `PAYMENTS.md` all pass; owner authorises production.
- [ ] Legal pages reviewed by a lawyer; grievance officer named; privacy notice covers the contacts directory.
- [ ] Independent security test of the database rules, functions and pay page.
- [ ] Daily encrypted backup + one successful restore.
- [ ] Own domain connected (HTTPS) and `ALLOWED_ORIGINS` / `PUBLIC_SITE_URL` updated (`docs/CUSTOM-DOMAIN.md`).
- [ ] Instagram handle set in `config.js`; bio links to the site with `?src=instagram`.
