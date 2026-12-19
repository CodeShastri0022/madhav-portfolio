-- Takoyama secure B2B commerce: products, pack configurations, quotations,
-- two-level approvals, payment requests, transactions, refunds, orders,
-- gateway settings and an append-only audit trail.
--
-- Run AFTER schema.sql, in the Supabase SQL editor.
--
-- Design rules enforced here, in the database, not in the browser:
--   * Customers (anon) can submit enquiries, read their own status by reference,
--     and open an APPROVED payment request by its secret link. Nothing else.
--   * Money moves only through security-definer functions (rpc). Staff cannot
--     write quotations, approvals, payments or orders directly.
--   * Maker-checker: whoever requests an approval can never decide it.
--   * Financial decisions (advance, refund, bank-transfer verification, gateway
--     changes) need a staff session that passed MFA (aal2).
--   * A payment is "verified" only by a signed gateway webhook (service role)
--     or by an accounts user other than the one who recorded a bank transfer.
--   * An order can be confirmed only when its quotation is approved and any
--     approved advance has been verified.
--   * Every change lands in commerce_audit, which nobody can edit or delete.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- roles
alter table public.staff drop constraint if exists staff_role_check;
alter table public.staff add constraint staff_role_check check (role in
  ('owner','ceo','finance','accounts','sales','regional','crm','catalogue','tech','auditor'));
comment on column public.staff.role is
  'owner = Owner / Super Admin, ceo = Director / Management, finance = Finance Administrator, accounts = Accounts Verification, sales = Sales Manager, regional = Regional Manager, crm = Customer Relations, catalogue = Product Catalogue Admin, tech = Technical Admin, auditor = Read-only Auditor';

create or replace function public.has_role(variadic roles text[]) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() = any(roles), false) $$;

create or replace function public.mfa_ok() returns boolean
language sql stable as $$ select coalesce(auth.jwt()->>'aal', '') = 'aal2' $$;

-- Regional managers / sales / crm keep their enquiry view from schema.sql;
-- auditors and finance roles can read all enquiries.
create or replace function public.can_see(e public.enquiries) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.my_role()
    when 'owner' then true when 'ceo' then true when 'auditor' then true
    when 'finance' then true when 'accounts' then true
    when 'regional' then e.state = public.my_region() or e.assigned_to = auth.uid()
    when 'sales' then e.category in ('dealer','dist','inst','biz','mgmt','bulk') or e.assigned_to = auth.uid()
    when 'crm' then e.category in ('farmer','product','other') or e.assigned_to = auth.uid()
    else false end
$$;
alter table public.enquiries drop constraint if exists enquiries_category_check;
alter table public.enquiries add constraint enquiries_category_check check (category in
  ('farmer','dealer','dist','inst','biz','product','mgmt','other','bulk'));
-- Auditors read only.
drop policy if exists "staff update" on public.enquiries;
create policy "staff update" on public.enquiries for update to authenticated
  using (public.can_see(enquiries) and not public.has_role('auditor'))
  with check (public.can_see(enquiries) and not public.has_role('auditor'));

-- ---------------------------------------------------------------- audit (append-only)
create table if not exists public.commerce_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  actor_role text default public.my_role(),
  entity text not null,
  entity_id text not null,
  action text not null,
  detail jsonb
);
create or replace function public.audit(p_entity text, p_id text, p_action text, p_detail jsonb default null)
returns void language sql security definer set search_path = public as
$$ insert into public.commerce_audit (entity, entity_id, action, detail) values (p_entity, p_id, p_action, p_detail) $$;
create or replace function public.audit_immutable() returns trigger language plpgsql as
$$ begin raise exception 'Audit records cannot be changed or deleted'; end $$;
drop trigger if exists audit_immutable on public.commerce_audit;
create trigger audit_immutable before update or delete on public.commerce_audit
  for each row execute function public.audit_immutable();

-- ---------------------------------------------------------------- settings
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
insert into public.settings (key, value) values
  ('quotation_validity_days', '15'),
  ('gst_note', '"Taxes as applicable"'),
  ('currency', '"INR"'),
  ('bank_details', 'null')   -- owner fills: {"account_name":..,"bank":..,"account_no":..,"ifsc":..,"branch":..}
on conflict (key) do nothing;

-- Who may decide what. Amounts in INR. The owner edits this table (with MFA).
create table if not exists public.approval_matrix (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('quotation','advance','refund','order_confirm','gateway_change','product_publish')),
  min_amount numeric not null default 0,
  max_amount numeric,                         -- null = no upper limit
  approver_roles text[] not null,
  approvers_required int not null default 1 check (approvers_required between 1 and 3),
  needs_mfa boolean not null default true
);
-- Safe starting policy. These are NOT business limits: the owner must review them.
insert into public.approval_matrix (kind, min_amount, max_amount, approver_roles, approvers_required, needs_mfa)
select * from (values
  ('quotation', 0::numeric, null::numeric, array['owner','ceo','sales'], 1, false),
  ('advance', 0, null, array['owner','ceo'], 1, true),
  ('refund', 0, null, array['owner','finance'], 1, true),
  ('order_confirm', 0, null, array['owner','ceo','sales'], 1, false),
  ('gateway_change', 0, null, array['owner'], 1, true),
  ('product_publish', 0, null, array['owner','ceo','catalogue'], 1, false)
) v where not exists (select 1 from public.approval_matrix);

-- ---------------------------------------------------------------- catalogue
create table if not exists public.products (
  id text primary key,                        -- same id as data.js, keeps URLs stable (#v-<id>)
  name text not null,
  crop text not null,
  family text,
  seed_type text,
  published boolean not null default true,
  featured boolean not null default false,
  editorial_label text check (editorial_label in ('Featured selection','New in catalogue','Seasonal pick') or editorial_label is null),
  on_demand boolean not null default true,
  current_version int,
  updated_at timestamptz not null default now()
);

create table if not exists public.product_versions (
  id bigint generated always as identity primary key,
  product_id text not null references public.products(id) on delete cascade,
  version int not null,
  data jsonb not null,                        -- description, highlights, specs, documents
  status text not null default 'draft' check (status in ('draft','review','approved','published','archived')),
  author uuid not null default auth.uid(),
  reviewer uuid,
  note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (product_id, version)
);

create table if not exists public.pack_configs (
  id bigint generated always as identity primary key,
  product_id text not null references public.products(id) on delete cascade,
  label text not null,                        -- e.g. Trial, Standard, Bulk: set by the team, never assumed
  qty numeric check (qty > 0),
  unit text not null check (unit in ('g','kg','seeds','packet','box','carton','bulk_lot','custom')),
  moq numeric check (moq > 0),
  max_qty numeric,
  order_multiple numeric check (order_multiple > 0),
  bulk_threshold numeric,
  custom_allowed boolean not null default false,
  regions text[],                             -- null = all regions
  availability text not null default 'on_request' check (availability in ('available','on_request','unavailable')),
  lead_time_days int,
  public_visible boolean not null default false, -- false = shown only as "available on request"
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- quotations
create table if not exists public.quotations (
  id bigint generated always as identity primary key,
  ref text unique not null default ('QT-' || upper(substr(encode(gen_random_bytes(5),'hex'),1,8))),
  enquiry_id bigint references public.enquiries(id),
  customer jsonb not null,                    -- name, mobile, email, state, firm (copied at quote time)
  items jsonb not null,                       -- [{product_id, pack_id, qty, unit, unit_price}]
  subtotal numeric not null,
  tax numeric not null default 0,
  logistics numeric not null default 0,
  discount numeric not null default 0,
  total numeric not null,
  currency text not null default 'INR',
  valid_until date not null,
  payment_terms text,
  special_terms text,
  delivery_note text,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected','changes_requested','issued','expired','superseded')),
  revision int not null default 1,
  prepared_by uuid not null default auth.uid(),
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- approvals
create table if not exists public.approvals (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('quotation','advance','refund','order_confirm','gateway_change','product_publish')),
  subject_id text not null,
  amount numeric,
  requested_by uuid not null default auth.uid(),
  reason text,
  payload jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected','changes_requested','more_info','withdrawn')),
  approvals_count int not null default 0,
  decided_by uuid[] not null default '{}',
  decision_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

-- ---------------------------------------------------------------- orders and payments
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  ref text unique not null default ('OR-' || upper(substr(encode(gen_random_bytes(5),'hex'),1,8))),
  quotation_id bigint not null references public.quotations(id),
  enquiry_id bigint references public.enquiries(id),
  status text not null default 'under_review' check (status in (
    'under_review','awaiting_team','awaiting_management','quotation_issued','advance_requested',
    'payment_pending_verification','payment_verified','confirmed','processing','dispatched','completed','on_hold','cancelled')),
  advance_required boolean not null default false,
  confirmed_by uuid,
  confirmed_at timestamptz,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_requests (
  id bigint generated always as identity primary key,
  ref text unique not null default ('PR-' || upper(substr(encode(gen_random_bytes(5),'hex'),1,8))),
  order_id bigint not null references public.orders(id),
  amount numeric not null check (amount > 0),
  percentage numeric check (percentage > 0 and percentage <= 100),
  currency text not null default 'INR',
  kind text not null default 'advance' check (kind in ('advance','balance','full')),
  reason text not null,
  due_date date,
  methods text[] not null default '{bank_transfer}',
  status text not null default 'awaiting_approval' check (status in (
    'awaiting_approval','approved','rejected','link_issued','paid_pending_verification','verified','failed','expired','cancelled')),
  approval_id bigint references public.approvals(id),
  pay_token uuid unique,                      -- secret link token, created only after approval
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  internal_ref text unique not null default ('TX-' || upper(substr(encode(gen_random_bytes(6),'hex'),1,10))),
  payment_request_id bigint not null references public.payment_requests(id),
  gateway text not null check (gateway in ('razorpay','cashfree','payu','ccavenue','bank_transfer')),
  gateway_order_id text,
  gateway_payment_id text,
  amount numeric not null check (amount > 0),
  currency text not null default 'INR',
  method text,
  status text not null default 'created' check (status in ('created','pending','captured','failed','refunded','partially_refunded')),
  verified boolean not null default false,
  verified_via text check (verified_via in ('webhook','gateway_api','accounts')),
  recorded_by uuid,                           -- bank transfers: the accounts user who entered the UTR
  verified_by uuid,
  verified_at timestamptz,
  settlement_status text not null default 'pending' check (settlement_status in ('pending','settled','not_applicable')),
  reconciliation_status text not null default 'open' check (reconciliation_status in ('open','matched','exception','resolved')),
  reconciliation_note text,
  created_at timestamptz not null default now(),
  unique (gateway, gateway_payment_id),
  unique (gateway, gateway_order_id)
);

-- Every webhook event id is stored once: replays and duplicates are ignored.
create table if not exists public.webhook_events (
  provider text not null,
  event_id text not null,
  received_at timestamptz not null default now(),
  event_type text,
  processed boolean not null default false,
  result text,
  primary key (provider, event_id)
);

create table if not exists public.refunds (
  id bigint generated always as identity primary key,
  transaction_id bigint not null references public.transactions(id),
  amount numeric not null check (amount > 0),
  reason text not null,
  status text not null default 'requested' check (status in ('requested','approved','rejected','initiated','processed','failed')),
  approval_id bigint references public.approvals(id),
  gateway_refund_id text,
  requested_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

-- Gateway settings. Secrets are NOT stored here: secret_ref is only the NAME of a
-- Supabase Edge Function secret (e.g. RAZORPAY_KEY_SECRET).
create table if not exists public.gateways (
  provider text primary key check (provider in ('razorpay','cashfree','payu','ccavenue','bank_transfer')),
  display_name text not null,
  enabled boolean not null default false,
  is_default boolean not null default false,
  environment text not null default 'sandbox' check (environment in ('sandbox','production')),
  public_key_id text,                         -- publishable key id / app id only
  secret_ref text,
  webhook_secret_ref text,
  methods text[] not null default '{}',
  min_amount numeric, max_amount numeric,
  integration_status text not null default 'not_connected' check (integration_status in ('not_connected','sandbox_tested','production_ready')),
  last_verified_at timestamptz,
  updated_by uuid, updated_at timestamptz default now()
);
insert into public.gateways (provider, display_name, methods, secret_ref, webhook_secret_ref) values
  ('razorpay','Razorpay','{upi,card,netbanking,wallet}','RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET'),
  ('cashfree','Cashfree Payments','{upi,card,netbanking,wallet}','CASHFREE_SECRET_KEY','CASHFREE_SECRET_KEY'),
  ('payu','PayU','{}',null,null),
  ('ccavenue','CCAvenue','{}',null,null),
  ('bank_transfer','Bank transfer (NEFT / RTGS / IMPS)','{neft,rtgs,imps}',null,null)
on conflict (provider) do nothing;

-- ---------------------------------------------------------------- row level security
do $$ declare t text; begin
  foreach t in array array['commerce_audit','settings','approval_matrix','products','product_versions','pack_configs',
    'quotations','approvals','orders','payment_requests','transactions','webhook_events','refunds','gateways'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;

-- Read access only. All writes go through the functions below.
drop policy if exists "catalogue public" on public.products;
create policy "catalogue public" on public.products for select to anon, authenticated using (published or public.my_role() is not null);
drop policy if exists "packs public" on public.pack_configs;
create policy "packs public" on public.pack_configs for select to anon, authenticated
  using ((active and public_visible) or public.has_role('owner','ceo','sales','regional','catalogue','finance','auditor'));
drop policy if exists "versions staff" on public.product_versions;
create policy "versions staff" on public.product_versions for select to authenticated using (public.my_role() is not null);
drop policy if exists "quotes staff" on public.quotations;
create policy "quotes staff" on public.quotations for select to authenticated
  using (public.has_role('owner','ceo','finance','accounts','auditor') or (public.has_role('sales','regional') and prepared_by = auth.uid())
         or (public.has_role('sales') ) or (public.has_role('regional') and customer->>'state' = public.my_region()));
drop policy if exists "approvals staff" on public.approvals;
create policy "approvals staff" on public.approvals for select to authenticated
  using (public.has_role('owner','ceo','finance','auditor') or requested_by = auth.uid()
         or exists (select 1 from public.approval_matrix m where m.kind = approvals.kind and public.my_role() = any(m.approver_roles)));
drop policy if exists "orders staff" on public.orders;
create policy "orders staff" on public.orders for select to authenticated
  using (public.has_role('owner','ceo','finance','accounts','sales','auditor') or created_by = auth.uid());
drop policy if exists "pr staff" on public.payment_requests;
create policy "pr staff" on public.payment_requests for select to authenticated
  using (public.has_role('owner','ceo','finance','accounts','sales','auditor'));
drop policy if exists "tx finance" on public.transactions;
create policy "tx finance" on public.transactions for select to authenticated using (public.has_role('owner','ceo','finance','accounts','auditor'));
drop policy if exists "refunds finance" on public.refunds;
create policy "refunds finance" on public.refunds for select to authenticated using (public.has_role('owner','ceo','finance','accounts','auditor'));
drop policy if exists "gateways view" on public.gateways;
create policy "gateways view" on public.gateways for select to authenticated using (public.has_role('owner','ceo','finance','tech','auditor'));
drop policy if exists "settings view" on public.settings;
create policy "settings view" on public.settings for select to authenticated using (public.my_role() is not null);
drop policy if exists "matrix view" on public.approval_matrix;
create policy "matrix view" on public.approval_matrix for select to authenticated using (public.my_role() is not null);
drop policy if exists "audit view" on public.commerce_audit;
create policy "audit view" on public.commerce_audit for select to authenticated using (public.has_role('owner','ceo','auditor','finance'));
-- webhook_events: service role only (no policy = no access for anon/authenticated)

grant select on public.products, public.pack_configs to anon;
grant select on public.products, public.pack_configs, public.product_versions, public.quotations, public.approvals,
  public.orders, public.payment_requests, public.transactions, public.refunds, public.gateways, public.settings,
  public.approval_matrix, public.commerce_audit to authenticated;

-- ---------------------------------------------------------------- internal helpers
create or replace function public.require_staff(variadic roles text[]) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or public.my_role() is null then raise exception 'Staff sign-in required' using errcode = '42501'; end if;
  if not (public.my_role() = any(roles)) then raise exception 'Your role (%) cannot do this', public.my_role() using errcode = '42501'; end if;
end $$;

create or replace function public.open_approval(p_kind text, p_subject text, p_amount numeric, p_reason text, p_payload jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if not exists (select 1 from public.approval_matrix m where m.kind = p_kind
                 and coalesce(p_amount,0) >= m.min_amount and (m.max_amount is null or coalesce(p_amount,0) <= m.max_amount)) then
    raise exception 'No approval rule covers % of %. Ask the owner to update the approval matrix.', p_kind, p_amount;
  end if;
  insert into public.approvals (kind, subject_id, amount, reason, payload) values (p_kind, p_subject, p_amount, p_reason, p_payload)
  returning id into v_id;
  perform public.audit('approval', v_id::text, 'requested', jsonb_build_object('kind', p_kind, 'subject', p_subject, 'amount', p_amount));
  return v_id;
end $$;

-- ---------------------------------------------------------------- customer-facing functions
-- Status lookup: reference + last 4 digits of the mobile number. Returns status only.
create table if not exists public.lookup_attempts (ref text, at timestamptz not null default now());
alter table public.lookup_attempts enable row level security;
revoke all on public.lookup_attempts from anon, authenticated;

create or replace function public.track_status(p_ref text, p_mobile_last4 text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e record; o record; pr record;
begin
  if p_ref is null or p_mobile_last4 !~ '^[0-9]{4}$' then return jsonb_build_object('found', false); end if;
  if (select count(*) from public.lookup_attempts where ref = upper(p_ref) and at > now() - interval '15 minutes') >= 8 then
    return jsonb_build_object('found', false, 'error', 'Too many attempts. Please try again later.');
  end if;
  insert into public.lookup_attempts (ref) values (upper(p_ref));
  select id, ref, status, category, created_at into e from public.enquiries
    where ref = upper(p_ref) and right(regexp_replace(mobile,'\D','','g'), 4) = p_mobile_last4;
  if not found then return jsonb_build_object('found', false); end if;
  select ref, status into o from public.orders where enquiry_id = e.id order by id desc limit 1;
  select p.status, p.pay_token into pr from public.payment_requests p join public.orders x on x.id = p.order_id
    where x.enquiry_id = e.id and p.status in ('link_issued','paid_pending_verification','verified') order by p.id desc limit 1;
  return jsonb_build_object('found', true, 'ref', e.ref, 'received', e.created_at, 'enquiry_status', e.status,
    'order_ref', o.ref, 'order_status', o.status,
    'payment_status', pr.status, 'pay_token', case when pr.status = 'link_issued' then pr.pay_token end);
end $$;

-- Payment page: shows an approved payment request by its secret token.
create or replace function public.get_payment_request(p_token uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ref', p.ref, 'order_ref', o.ref, 'amount', p.amount, 'currency', p.currency, 'kind', p.kind,
    'due_date', p.due_date, 'status', p.status,
    'methods', (select coalesce(jsonb_agg(jsonb_build_object('provider', g.provider, 'name', g.display_name, 'environment', g.environment)), '[]')
                from public.gateways g where g.enabled and g.integration_status <> 'not_connected'
                and g.provider = any(p.methods) and g.provider <> 'bank_transfer'
                and (g.min_amount is null or p.amount >= g.min_amount) and (g.max_amount is null or p.amount <= g.max_amount)),
    'bank_transfer', case when 'bank_transfer' = any(p.methods) and exists (select 1 from public.gateways where provider = 'bank_transfer' and enabled)
      then (select value from public.settings where key = 'bank_details') end)
  from public.payment_requests p join public.orders o on o.id = p.order_id
  where p.pay_token = p_token and p.status in ('link_issued','paid_pending_verification','verified')
    and (p.due_date is null or p.due_date >= current_date or p.status <> 'link_issued')
$$;

-- ---------------------------------------------------------------- staff workflow functions
create or replace function public.submit_quotation(p_enquiry_id bigint, p_customer jsonb, p_items jsonb,
  p_tax numeric, p_logistics numeric, p_discount numeric, p_valid_days int, p_payment_terms text,
  p_special_terms text, p_delivery_note text, p_replaces bigint default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_sub numeric; v_total numeric; v_q public.quotations; v_rev int := 1; it jsonb;
begin
  perform public.require_staff('owner','ceo','sales','regional');
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Add at least one item'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    if not exists (select 1 from public.products where id = it->>'product_id') then raise exception 'Unknown product %', it->>'product_id'; end if;
    if (it->>'qty')::numeric <= 0 or (it->>'unit_price')::numeric < 0 then raise exception 'Quantity and price must be positive'; end if;
  end loop;
  -- Totals are computed here, never taken from the browser.
  select coalesce(sum((x->>'qty')::numeric * (x->>'unit_price')::numeric), 0) into v_sub from jsonb_array_elements(p_items) x;
  if coalesce(p_discount,0) < 0 or coalesce(p_tax,0) < 0 or coalesce(p_logistics,0) < 0 then raise exception 'Amounts cannot be negative'; end if;
  v_total := round(v_sub + coalesce(p_tax,0) + coalesce(p_logistics,0) - coalesce(p_discount,0), 2);
  if v_total <= 0 then raise exception 'Quotation total must be above zero'; end if;
  if p_replaces is not null then
    update public.quotations set status = 'superseded' where id = p_replaces and status in ('submitted','changes_requested','approved','issued')
      returning revision + 1 into v_rev;
  end if;
  insert into public.quotations (enquiry_id, customer, items, subtotal, tax, logistics, discount, total, valid_until,
    payment_terms, special_terms, delivery_note, revision)
  values (p_enquiry_id, p_customer, p_items, v_sub, coalesce(p_tax,0), coalesce(p_logistics,0), coalesce(p_discount,0), v_total,
    current_date + greatest(1, least(coalesce(p_valid_days, 15), 90)), p_payment_terms, p_special_terms, p_delivery_note, coalesce(v_rev,1))
  returning * into v_q;
  perform public.open_approval('quotation', v_q.id::text, v_q.total, 'Quotation ' || v_q.ref, jsonb_build_object('ref', v_q.ref));
  perform public.audit('quotation', v_q.id::text, 'submitted', jsonb_build_object('ref', v_q.ref, 'total', v_q.total));
  return jsonb_build_object('id', v_q.id, 'ref', v_q.ref, 'total', v_q.total);
end $$;

create or replace function public.create_order(p_quotation_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q public.quotations; o public.orders;
begin
  perform public.require_staff('owner','ceo','sales');
  select * into q from public.quotations where id = p_quotation_id;
  if q.id is null or q.status not in ('approved','issued') then raise exception 'Quotation must be approved first'; end if;
  if q.valid_until < current_date then raise exception 'Quotation has expired. Issue a revised quotation.'; end if;
  insert into public.orders (quotation_id, enquiry_id, status) values (q.id, q.enquiry_id, 'quotation_issued') returning * into o;
  update public.quotations set status = 'issued' where id = q.id;
  perform public.audit('order', o.id::text, 'created', jsonb_build_object('ref', o.ref, 'quotation', q.ref));
  return jsonb_build_object('id', o.id, 'ref', o.ref);
end $$;

-- Team recommends an advance. It stays a recommendation until the owner/management approves it.
create or replace function public.request_advance(p_order_id bigint, p_amount numeric, p_reason text, p_due date, p_methods text[], p_kind text default 'advance')
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.orders; q public.quotations; pr public.payment_requests; v_appr bigint;
begin
  perform public.require_staff('owner','ceo','sales','finance');
  select * into o from public.orders where id = p_order_id;
  if o.id is null or o.status in ('cancelled','completed') then raise exception 'Order not open'; end if;
  select * into q from public.quotations where id = o.quotation_id;
  if p_amount is null or p_amount <= 0 or p_amount > q.total then raise exception 'Advance must be between 0 and the quotation total (%)', q.total; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'Give a reason for the advance'; end if;
  insert into public.payment_requests (order_id, amount, percentage, reason, due_date, methods, kind)
    values (o.id, round(p_amount,2), round(p_amount * 100 / q.total, 2), p_reason, p_due, coalesce(p_methods,'{bank_transfer}'), p_kind)
    returning * into pr;
  v_appr := public.open_approval('advance', pr.id::text, pr.amount, p_reason,
    jsonb_build_object('payment_ref', pr.ref, 'order_ref', o.ref, 'quotation_ref', q.ref, 'quotation_total', q.total,
      'percentage', pr.percentage, 'customer', q.customer, 'due', p_due));
  update public.payment_requests set approval_id = v_appr where id = pr.id;
  update public.orders set status = 'awaiting_management', advance_required = true, updated_at = now() where id = o.id;
  return jsonb_build_object('payment_ref', pr.ref, 'approval_id', v_appr);
end $$;

create or replace function public.decide_approval(p_id bigint, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.approvals; m public.approval_matrix; v_new text;
begin
  if p_decision not in ('approved','rejected','changes_requested','more_info') then raise exception 'Unknown decision'; end if;
  if auth.uid() is null or public.my_role() is null then raise exception 'Staff sign-in required' using errcode = '42501'; end if;
  select * into a from public.approvals where id = p_id for update;
  if a.id is null or a.status not in ('pending','more_info') then raise exception 'This approval is not open'; end if;
  -- Maker-checker: you can never decide your own request, and you can count only once.
  if a.requested_by = auth.uid() then raise exception 'You cannot approve your own request' using errcode = '42501'; end if;
  if auth.uid() = any(a.decided_by) then raise exception 'You have already decided this request'; end if;
  select * into m from public.approval_matrix where kind = a.kind and coalesce(a.amount,0) >= min_amount
    and (max_amount is null or coalesce(a.amount,0) <= max_amount) order by min_amount desc limit 1;
  if m.id is null or not (public.my_role() = any(m.approver_roles)) then raise exception 'Your role cannot decide this request' using errcode = '42501'; end if;
  if m.needs_mfa and not public.mfa_ok() then raise exception 'Verify with your authenticator app (MFA) first' using errcode = '42501'; end if;

  if p_decision = 'approved' then
    update public.approvals set approvals_count = approvals_count + 1, decided_by = decided_by || auth.uid() where id = a.id returning * into a;
    if a.approvals_count < m.approvers_required then
      perform public.audit('approval', a.id::text, 'approved_partial', jsonb_build_object('note', p_note));
      return jsonb_build_object('status', 'pending', 'approvals', a.approvals_count, 'required', m.approvers_required);
    end if;
  end if;
  v_new := p_decision;
  update public.approvals set status = v_new, decision_note = p_note, decided_at = now(),
    decided_by = case when p_decision = 'approved' then decided_by else decided_by || auth.uid() end where id = a.id;
  perform public.audit('approval', a.id::text, v_new, jsonb_build_object('kind', a.kind, 'subject', a.subject_id, 'note', p_note));

  -- Effects of a final decision
  if a.kind = 'quotation' then
    update public.quotations set status = case v_new when 'approved' then 'approved' when 'rejected' then 'rejected' else 'changes_requested' end,
      approved_by = case when v_new = 'approved' then auth.uid() end, approved_at = case when v_new = 'approved' then now() end
      where id = a.subject_id::bigint and status = 'submitted';
  elsif a.kind = 'advance' then
    if v_new = 'approved' then
      update public.payment_requests set status = 'link_issued', pay_token = gen_random_uuid(), updated_at = now()
        where id = a.subject_id::bigint and status = 'awaiting_approval';
      update public.orders set status = 'advance_requested', updated_at = now()
        where id = (select order_id from public.payment_requests where id = a.subject_id::bigint);
    elsif v_new = 'rejected' then
      update public.payment_requests set status = 'rejected', updated_at = now() where id = a.subject_id::bigint;
      update public.orders set status = 'under_review', updated_at = now()
        where id = (select order_id from public.payment_requests where id = a.subject_id::bigint);
    end if;
  elsif a.kind = 'refund' then
    update public.refunds set status = case v_new when 'approved' then 'approved' when 'rejected' then 'rejected' else status end
      where id = a.subject_id::bigint;
  elsif a.kind = 'product_publish' and v_new = 'approved' then
    perform public.apply_product_version(a.subject_id::bigint);
  end if;
  return jsonb_build_object('status', v_new);
end $$;

-- Accounts records a bank transfer (UTR). It is NOT verified until a different
-- accounts/finance user checks it against the bank statement.
create or replace function public.record_bank_transfer(p_payment_request_id bigint, p_amount numeric, p_utr text, p_method text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pr public.payment_requests; t public.transactions;
begin
  perform public.require_staff('accounts','finance','owner');
  select * into pr from public.payment_requests where id = p_payment_request_id for update;
  if pr.id is null or pr.status not in ('link_issued','paid_pending_verification') then raise exception 'Payment request is not open for payment'; end if;
  if p_utr !~ '^[A-Za-z0-9]{8,22}$' then raise exception 'Enter a valid UTR / reference number'; end if;
  if p_method not in ('neft','rtgs','imps','upi_bank') then raise exception 'Unknown bank method'; end if;
  insert into public.transactions (payment_request_id, gateway, gateway_payment_id, amount, method, status, recorded_by)
    values (pr.id, 'bank_transfer', upper(p_utr), p_amount, p_method, 'pending', auth.uid()) returning * into t;
  update public.payment_requests set status = 'paid_pending_verification', updated_at = now() where id = pr.id;
  update public.orders set status = 'payment_pending_verification', updated_at = now() where id = pr.order_id;
  perform public.audit('transaction', t.id::text, 'bank_transfer_recorded', jsonb_build_object('utr', upper(p_utr), 'amount', p_amount));
  return jsonb_build_object('tx', t.internal_ref);
end $$;

create or replace function public.verify_bank_transfer(p_tx_id bigint, p_ok boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.transactions; pr public.payment_requests;
begin
  perform public.require_staff('accounts','finance','owner');
  if not public.mfa_ok() then raise exception 'Verify with your authenticator app (MFA) first' using errcode = '42501'; end if;
  select * into t from public.transactions where id = p_tx_id for update;
  if t.id is null or t.gateway <> 'bank_transfer' or t.verified or t.status <> 'pending' then raise exception 'Nothing to verify'; end if;
  if t.recorded_by = auth.uid() then raise exception 'A different person must verify this transfer' using errcode = '42501'; end if;
  select * into pr from public.payment_requests where id = t.payment_request_id for update;
  if p_ok then
    if t.amount < pr.amount then raise exception 'Received % is less than requested %. Record as exception instead.', t.amount, pr.amount; end if;
    update public.transactions set status = 'captured', verified = true, verified_via = 'accounts', verified_by = auth.uid(),
      verified_at = now(), reconciliation_status = 'matched', reconciliation_note = p_note where id = t.id;
    update public.payment_requests set status = 'verified', updated_at = now() where id = pr.id;
    update public.orders set status = 'payment_verified', updated_at = now() where id = pr.order_id;
  else
    update public.transactions set status = 'failed', reconciliation_status = 'exception', reconciliation_note = p_note,
      verified_by = auth.uid(), verified_at = now() where id = t.id;
    update public.payment_requests set status = 'link_issued', updated_at = now() where id = pr.id;
    update public.orders set status = 'advance_requested', updated_at = now() where id = pr.order_id;
  end if;
  perform public.audit('transaction', t.id::text, case when p_ok then 'bank_transfer_verified' else 'bank_transfer_rejected' end, jsonb_build_object('note', p_note));
  return jsonb_build_object('ok', p_ok);
end $$;

create or replace function public.confirm_order(p_order_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.orders; q public.quotations; m public.approval_matrix;
begin
  perform public.require_staff('owner','ceo','sales');
  select * into o from public.orders where id = p_order_id for update;
  select * into q from public.quotations where id = o.quotation_id;
  select * into m from public.approval_matrix where kind = 'order_confirm' order by min_amount desc limit 1;
  if not (public.my_role() = any(m.approver_roles)) then raise exception 'Your role cannot confirm orders' using errcode = '42501'; end if;
  if o.id is null or o.status in ('confirmed','processing','dispatched','completed','cancelled') then raise exception 'Order cannot be confirmed from status %', o.status; end if;
  if q.status not in ('approved','issued') then raise exception 'Quotation is not approved'; end if;
  if exists (select 1 from public.payment_requests where order_id = o.id and status in ('awaiting_approval','link_issued','paid_pending_verification')) then
    raise exception 'A payment for this order is still awaiting approval or verification';
  end if;
  if o.advance_required and not exists (select 1 from public.payment_requests where order_id = o.id and status = 'verified') then
    raise exception 'The approved advance has not been verified yet';
  end if;
  update public.orders set status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = now(), updated_at = now() where id = o.id;
  perform public.audit('order', o.id::text, 'confirmed', jsonb_build_object('ref', o.ref));
  return jsonb_build_object('status', 'confirmed');
end $$;

create or replace function public.set_order_status(p_order_id bigint, p_status text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  perform public.require_staff('owner','ceo','sales');
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'Order not found'; end if;
  -- Only post-confirmation steps or hold/cancel. Confirmation has its own checks.
  if not (
    (p_status = 'processing' and o.status = 'confirmed') or
    (p_status = 'dispatched' and o.status = 'processing') or
    (p_status = 'completed' and o.status = 'dispatched') or
    (p_status in ('on_hold','cancelled') and o.status not in ('completed','cancelled')) or
    (p_status = 'under_review' and o.status = 'on_hold')
  ) then raise exception 'Cannot move order from % to %', o.status, p_status; end if;
  update public.orders set status = p_status, updated_at = now() where id = o.id;
  perform public.audit('order', o.id::text, 'status_' || p_status, jsonb_build_object('from', o.status, 'note', p_note));
  return jsonb_build_object('status', p_status);
end $$;

create or replace function public.request_refund(p_tx_id bigint, p_amount numeric, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.transactions; r public.refunds; v_done numeric; v_appr bigint;
begin
  perform public.require_staff('owner','ceo','finance','accounts','sales');
  select * into t from public.transactions where id = p_tx_id;
  if t.id is null or not t.verified then raise exception 'Only verified payments can be refunded'; end if;
  select coalesce(sum(amount),0) into v_done from public.refunds where transaction_id = t.id and status not in ('rejected','failed');
  if p_amount <= 0 or p_amount + v_done > t.amount then raise exception 'Refund exceeds the refundable amount (%)', t.amount - v_done; end if;
  insert into public.refunds (transaction_id, amount, reason) values (t.id, p_amount, p_reason) returning * into r;
  v_appr := public.open_approval('refund', r.id::text, p_amount, p_reason, jsonb_build_object('tx', t.internal_ref, 'gateway', t.gateway));
  update public.refunds set approval_id = v_appr where id = r.id;
  return jsonb_build_object('refund_id', r.id, 'approval_id', v_appr);
end $$;

-- Gateway settings: owner only, with MFA. Production needs a successful sandbox test first.
create or replace function public.update_gateway(p_provider text, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.gateways; k text;
begin
  perform public.require_staff('owner');
  if not public.mfa_ok() then raise exception 'Verify with your authenticator app (MFA) first' using errcode = '42501'; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k not in ('enabled','is_default','environment','public_key_id','methods','min_amount','max_amount') then
      raise exception 'Field % cannot be changed here (secrets live in Supabase Edge Function secrets)', k;
    end if;
  end loop;
  select * into g from public.gateways where provider = p_provider for update;
  if g.provider is null then raise exception 'Unknown gateway'; end if;
  if p_patch->>'environment' = 'production' and g.integration_status <> 'sandbox_tested' and g.environment = 'sandbox' then
    raise exception 'Test this gateway in sandbox before switching to production';
  end if;
  if coalesce((p_patch->>'enabled')::boolean, g.enabled) and g.integration_status = 'not_connected' and g.provider <> 'bank_transfer' then
    raise exception 'Connect and test this gateway before enabling it';
  end if;
  -- Switching environment invalidates the last test: keys differ between sandbox and production.
  if p_patch ? 'environment' and p_patch->>'environment' <> g.environment then
    update public.gateways set integration_status = 'not_connected', enabled = false, last_verified_at = null where provider = p_provider;
    perform public.audit('gateway', p_provider, 'environment_changed', jsonb_build_object('to', p_patch->>'environment'));
    return jsonb_build_object('ok', true, 'note', 'Environment changed. Run the connection test again before enabling.');
  end if;
  if (p_patch->>'is_default')::boolean then update public.gateways set is_default = false where provider <> p_provider; end if;
  update public.gateways set
    enabled = coalesce((p_patch->>'enabled')::boolean, enabled),
    is_default = coalesce((p_patch->>'is_default')::boolean, is_default),
    environment = coalesce(p_patch->>'environment', environment),
    public_key_id = coalesce(p_patch->>'public_key_id', public_key_id),
    methods = coalesce((select array_agg(x) from jsonb_array_elements_text(p_patch->'methods') x), methods),
    min_amount = coalesce((p_patch->>'min_amount')::numeric, min_amount),
    max_amount = coalesce((p_patch->>'max_amount')::numeric, max_amount),
    updated_by = auth.uid(), updated_at = now()
  where provider = p_provider;
  perform public.audit('gateway', p_provider, 'updated', p_patch);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.set_setting(p_key text, p_value jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.require_staff('owner');
  if not public.mfa_ok() then raise exception 'Verify with your authenticator app (MFA) first' using errcode = '42501'; end if;
  insert into public.settings (key, value, updated_by, updated_at) values (p_key, p_value, auth.uid(), now())
    on conflict (key) do update set value = excluded.value, updated_by = auth.uid(), updated_at = now();
  perform public.audit('setting', p_key, 'set', null);
  return jsonb_build_object('ok', true);
end $$;

-- Owner changes approval limits (MFA required). Logged.
create or replace function public.set_approval_rule(p_kind text, p_min numeric, p_max numeric, p_roles text[], p_required int, p_mfa boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.require_staff('owner');
  if not public.mfa_ok() then raise exception 'Verify with your authenticator app (MFA) first' using errcode = '42501'; end if;
  if p_kind in ('advance','refund','gateway_change') and not p_mfa then raise exception 'Financial approvals always need MFA'; end if;
  delete from public.approval_matrix where kind = p_kind and min_amount = p_min;
  insert into public.approval_matrix (kind, min_amount, max_amount, approver_roles, approvers_required, needs_mfa)
    values (p_kind, p_min, p_max, p_roles, p_required, p_mfa);
  perform public.audit('approval_matrix', p_kind, 'set', jsonb_build_object('min', p_min, 'max', p_max, 'roles', p_roles, 'required', p_required));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- product versions
create or replace function public.save_product_draft(p_product_id text, p_data jsonb, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v int; vid bigint; apr bigint;
begin
  perform public.require_staff('owner','ceo','catalogue');
  select coalesce(max(version),0) + 1 into v from public.product_versions where product_id = p_product_id;
  insert into public.product_versions (product_id, version, data, status, note) values (p_product_id, v, p_data, 'review', p_note) returning id into vid;
  apr := public.open_approval('product_publish', vid::text, null, coalesce(p_note, 'Catalogue update'), jsonb_build_object('product', p_product_id, 'version', v));
  return jsonb_build_object('version', v, 'approval_id', apr);
end $$;

create or replace function public.apply_product_version(p_version_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare pv public.product_versions;
begin
  select * into pv from public.product_versions where id = p_version_id;
  update public.product_versions set status = 'archived' where product_id = pv.product_id and status = 'published';
  update public.product_versions set status = 'published', reviewer = auth.uid(), decided_at = now() where id = pv.id;
  update public.products set current_version = pv.version, updated_at = now() where id = pv.product_id;
  perform public.audit('product', pv.product_id, 'published_v' || pv.version, null);
end $$;
revoke execute on function public.apply_product_version(bigint) from public, anon, authenticated;

create or replace function public.rollback_product(p_product_id text, p_version int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pv public.product_versions;
begin
  perform public.require_staff('owner','ceo','catalogue');
  select * into pv from public.product_versions where product_id = p_product_id and version = p_version and status in ('archived','published');
  if pv.id is null then raise exception 'Only previously published versions can be restored'; end if;
  return public.save_product_draft(p_product_id, pv.data, 'Restore of version ' || p_version);
end $$;

-- ---------------------------------------------------------------- function permissions
revoke execute on all functions in schema public from public, anon;
grant execute on function public.track_status(text, text), public.get_payment_request(uuid), public.my_role(), public.has_role(text[]) to anon, authenticated;
grant execute on function public.my_role(), public.my_region(), public.can_see(public.enquiries), public.has_role(text[]), public.mfa_ok(),
  public.submit_quotation(bigint, jsonb, jsonb, numeric, numeric, numeric, int, text, text, text, bigint),
  public.create_order(bigint), public.request_advance(bigint, numeric, text, date, text[], text),
  public.decide_approval(bigint, text, text), public.record_bank_transfer(bigint, numeric, text, text),
  public.verify_bank_transfer(bigint, boolean, text), public.confirm_order(bigint), public.set_order_status(bigint, text, text),
  public.request_refund(bigint, numeric, text), public.update_gateway(text, jsonb),
  public.set_approval_rule(text, numeric, numeric, text[], int, boolean),
  public.save_product_draft(text, jsonb, text), public.rollback_product(text, int), public.set_setting(text, jsonb) to authenticated;
-- Internal helpers stay callable only from inside other functions.
revoke execute on function public.audit(text, text, text, jsonb), public.open_approval(text, text, numeric, text, jsonb),
  public.require_staff(text[]) from authenticated;
