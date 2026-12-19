# Security architecture: Takoyama Plant Science (v1.5)

This describes what is built, what each layer enforces, and what is **not** yet covered.
No system is 100% secure. Residual risks are listed at the end.

## Layers

| Layer | What enforces it |
|---|---|
| Public website (GitHub Pages, static) | No secrets in the browser. Only the Supabase URL and the public *anon* (publishable) key, which can do nothing that row-level security does not allow. |
| Database (Supabase Postgres) | Row-level security on every table. Anonymous visitors can only **insert an enquiry**, call `track_status` (ref + last 4 digits of mobile, rate-limited 8 per 15 min), `get_payment_request` (by unguessable token, only after approval), `public_offers` (live offers only) and `public_resources` (approved public material only), and add anonymous website counts through `log_conversion`. |
| Money workflow | All writes go through `security definer` functions in `supabase/commerce.sql`. Tables cannot be written directly by staff. Totals are computed on the server. |
| Maker-checker | `decide_approval` rejects a decision by the person who raised the request. The approval matrix sets which roles may decide, whether MFA is needed, and how many approvers. Bank transfers must be verified by a different person from the one who recorded them. Contacts and resources must be verified by someone other than the person who added them (`supabase/directory.sql`). |
| Offers | `supabase/select.sql`: offers go live only through the approval centre (owner with MFA for any offer with a cost); total liability is capped by the owner; one benefit per enquiry. |
| Contacts and privacy | A contact cannot be stored without recorded consent. Staff see contacts by role and region. The owner can erase a person's details; the audit keeps only the id and reason. |
| MFA | Advance, refund, gateway and business-setting changes require an `aal2` session (TOTP). Staff enrol from **Security & access** in the dashboard. |
| Payments | Hosted checkout only (Razorpay Checkout, Cashfree JS v3). No card, UPI PIN or bank login passes through our code. Success is recorded **only** by signed webhooks (HMAC-SHA256), never by the browser. Webhook events are de-duplicated (`webhook_events`) and transactions are unique per gateway id. |
| Secrets | Gateway secret keys live only in Supabase Edge Function secrets. The `gateways` table stores the *name* of the secret, never its value. |
| Audit | `commerce_audit` is append-only: a trigger blocks UPDATE and DELETE for everyone, including the owner. Contact, resource, offer and setting changes are logged there too. |
| Order status | Only allowed transitions. `confirm_order` needs an approved quotation, no pending payment requests and a verified advance where one was required. |

## Roles

owner · ceo · finance · accounts · sales · regional · crm · catalogue · tech · auditor.
See the permission matrix in the dashboard (**Security & access**) and the SQL files.

## Tested locally

`supabase/tests/run.sh` loads all four SQL files into a throwaway Postgres 16 and runs `tests/flow.sql` (the money path, 19 abuse cases) and `tests/panel.sql` (offers, contacts and resources: self-approval, missing consent, direct table writes, role visibility, cap and duplicate-benefit checks, http links, erasure by non-owners). It fails if any abuse case is not refused.

## Not yet covered (residual risks)

- No independent penetration test yet. **Required before production payments.**
- No WAF / bot challenge on the enquiry form beyond rate limits and validation; add Cloudflare Turnstile or hCaptcha if spam appears.
- Backups: Supabase free tier has no point-in-time recovery. Schedule a daily `pg_dump` to encrypted storage and test a restore monthly.
- Admin dashboard is a static page; its safety depends entirely on database rules (which is by design), so never weaken RLS.
- Legal pages are drafts and need professional review (DPDP Act 2023, payment provider terms, GST). Using contacts for lookalike ads needs the privacy notice to say so first.
- This repository is public, so the SQL and plans are readable by anyone. That is fine for the code (it holds no secrets) but keep business numbers you do not want public out of `config.js`.
