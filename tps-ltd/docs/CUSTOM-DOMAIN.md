# Connecting a custom domain (when the company buys one)

Today the site lives at https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/, inside the `madhav-portfolio` repository. Nothing here buys a domain or changes DNS; these are the steps for whoever does it.

## Why a separate repository is the better route

GitHub Pages gives **one custom domain per repository**, and it points at that repository's root. In `madhav-portfolio` the root is Madhav's own portfolio, so pointing a Takoyama domain here would open the portfolio, with Takoyama one folder down.

The Takoyama site uses only relative links and has no build step, so its folder can become the root of its own repository unchanged. Recommended:

1. Create a new public repository for the company site, ideally under a company GitHub account or organisation (for example `takoyama-site`).
2. Copy everything inside `tps-ltd/` (including `admin/`, `pay/`, `legal/`, `supabase/`, `docs/`, the `v1.x/` snapshots and `.nojekyll` from the repository root) to the **root** of the new repository.
3. In the new repository: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root**. Check the site at `https://<account>.github.io/<repo>/`.
4. Later, replace `tps-ltd/index.html` in this repository with a short page that links to the new address, so old links keep working.

## Domain and DNS

1. **Verify the domain first** (prevents takeover): GitHub profile or organisation **Settings → Pages → Add a domain**, then add the TXT record GitHub shows (`_github-pages-challenge-<account>.<domain>`) at the registrar and press **Verify**. Keep that TXT record.
2. In the site repository: **Settings → Pages → Custom domain**, type `www.<domain>` and **Save**. GitHub adds a `CNAME` file to the branch.
3. At the registrar's DNS settings:

| Type | Name | Value |
|---|---|---|
| CNAME | `www` | `<account>.github.io` (no repository name, no https) |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA (optional) | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |

   With both `www` and the apex set, GitHub redirects one to the other.
4. Wait for DNS (up to 24 hours), then tick **Enforce HTTPS** in Settings → Pages.

Source: GitHub Docs, "Managing a custom domain for your GitHub Pages site" and "Verifying your custom domain", checked 19 December 2026.

## After the domain works

- `config.js`: set `site.customDomain` to `"www.<domain>"`. Team messages in the dashboard then use the new address.
- Supabase: **Authentication → URL configuration**, set the Site URL and redirect URLs to the new domain.
- Supabase Edge Function secrets: `ALLOWED_ORIGINS=https://www.<domain>` and `PUBLIC_SITE_URL=https://www.<domain>`, then redeploy the functions.
- Razorpay (and Cashfree, if used): update the website URL in the account and the KYC details.
- Instagram bio and any printed material: `https://www.<domain>/?src=instagram`.
- Optional: add `robots.txt` and a `sitemap.xml` with the new address at the site root, and add the domain to Google Search Console.
