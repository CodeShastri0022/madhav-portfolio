# Connecting the dashboard to Supabase

The dashboard (`/tps-ltd/admin/`) is built and runs on sample data until a Supabase project is connected. These steps connect it. They need the owner's own Supabase account; nothing here creates accounts or keys.

## 1. Create the project
1. Sign in at supabase.com and create a project: name "Takoyama Business", region **Mumbai (ap-south-1)**, a strong unique database password (keep it in a password manager), free plan to start.

## 2. Create the tables and rules
Open **SQL Editor → New query** and run these files from `tps-ltd/supabase/` in this order, one at a time:

1. `schema.sql`: staff, enquiries, notes, history, and the rules that let visitors only *add* an enquiry.
2. `commerce.sql`: roles, quotations, approvals, orders, payments, refunds, gateway settings, the append-only audit log.
3. `select.sql`: Takoyama Select offers and the conversion funnel.
4. `directory.sql`: the company panel (contacts and resources).

Every table has row-level security switched on, and staff change money, offers, contacts and resources only through checked server functions. `tests/run.sh` runs all the rules on a local Postgres if someone technical wants to check them first.

## 3. Add staff
1. **Authentication → Users → Add user** for Mr. Sharma and each staff member.
2. In **Table Editor → staff**, add a row per person: the user's id, name, and one role: `owner`, `ceo`, `finance`, `accounts`, `sales`, `regional` (also fill `region` with the state), `crm`, `catalogue`, `tech` or `auditor`.
3. Owner, finance and accounts users sign in and turn on two-step verification under **Security & access**.

## 4. Connect the website
1. **Project Settings → API keys**: copy the **Project URL** and the **publishable key** (`sb_publishable_…`, called "anon public" in older projects).
2. Put both in `tps-ltd/config.js` under `supabase: { url: "…", anonKey: "…" }` and publish. The publishable key is meant to be public; the row-level security rules protect the data.
3. **Never** put the `service_role` / secret key in `config.js` or anywhere in this repository.

## 5. Owner settings
- **Approval matrix**: the starting limits are safe defaults, not business limits. Review them.
- **Takoyama Select**: off, with a liability cap of ₹0. The owner switches it on and sets the cap on the **Select offers** page (needs two-step verification).
- **Bank details** for bank transfers: `settings → bank_details`, owner only.
- Payments stay off until `docs/PAYMENTS.md` is followed.
