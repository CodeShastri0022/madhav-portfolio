-- Takoyama Select offers and the conversion funnel (website v1.3+).
-- Run AFTER schema.sql and commerce.sql, in the Supabase SQL editor.
--
-- Rules enforced here:
--   * Customers only ever see offers that are LIVE, inside their dates, and only while
--     the owner has switched Takoyama Select on (settings.offers_enabled = true).
--   * An offer goes live only through the approval centre. No-cost offers: owner or a
--     director. Offers with any cost: owner, with two-step verification (MFA).
--   * Liability = estimated cost per use x maximum uses. It must fit the offer's budget
--     and, together with every other live or pending offer, the company cap
--     (settings.offers_max_liability, which starts at 0 = no offer with a cost can go live).
--   * One benefit per enquiry. Nobody approves their own offer (decide_approval).
--   * The funnel counts real outcomes from enquiries, quotations, orders and verified
--     payments. Website clicks are stored as anonymous counts only (no names, no phones).

-- ---------------------------------------------------------------- approval kinds
alter table public.approvals drop constraint if exists approvals_kind_check;
alter table public.approvals add constraint approvals_kind_check check (kind in
  ('quotation','advance','refund','order_confirm','gateway_change','product_publish','offer_publish'));
alter table public.approval_matrix drop constraint if exists approval_matrix_kind_check;
alter table public.approval_matrix add constraint approval_matrix_kind_check check (kind in
  ('quotation','advance','refund','order_confirm','gateway_change','product_publish','offer_publish'));

insert into public.approval_matrix (kind, min_amount, max_amount, approver_roles, approvers_required, needs_mfa)
select * from (values
  ('offer_publish', 0::numeric, 0::numeric, array['owner','ceo'], 1, false),
  ('offer_publish', 0.01, null, array['owner'], 1, true)
) v(kind, min_amount, max_amount, approver_roles, approvers_required, needs_mfa)
where not exists (select 1 from public.approval_matrix where kind = 'offer_publish');

insert into public.settings (key, value) values
  ('offers_enabled', 'false'),
  ('offers_max_liability', '0')
on conflict (key) do nothing;

-- ---------------------------------------------------------------- offers
create table if not exists public.offers (
  id bigint generated always as identity primary key,
  code text unique not null check (code ~ '^[a-z0-9-]{3,40}$'),
  name text not null check (char_length(name) between 3 and 120),
  line text check (char_length(line) <= 300),
  terms text not null check (char_length(terms) between 10 and 1500),
  benefit_type text not null default 'digital' check (benefit_type in
    ('digital','advisory','operational','loyalty','discount','cashback','credit')),
  financial boolean generated always as (benefit_type in ('discount','cashback','credit')) stored,
  who text[] not null default '{farmer,dealer,dist,inst}',
  advance_only boolean not null default false,
  est_unit_cost numeric not null default 0 check (est_unit_cost >= 0),
  max_redemptions int check (max_redemptions > 0),
  budget numeric not null default 0 check (budget >= 0),
  starts_on date,
  ends_on date,
  internal_note text check (char_length(internal_note) <= 1000),
  status text not null default 'draft' check (status in ('draft','pending_approval','live','paused','ended','rejected')),
  approval_id bigint references public.approvals(id),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on),
  check (est_unit_cost = 0 or max_redemptions is not null),
  check (est_unit_cost * coalesce(max_redemptions, 0) <= budget)
);

create table if not exists public.offer_redemptions (
  id bigint generated always as identity primary key,
  offer_id bigint not null references public.offers(id),
  enquiry_id bigint not null references public.enquiries(id),
  status text not null default 'given' check (status in ('given','withdrawn')),
  est_cost numeric not null default 0,
  note text check (char_length(note) <= 500),
  given_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
-- One benefit per enquiry (a withdrawn one frees the slot).
create unique index if not exists offer_redemptions_one_per_enquiry
  on public.offer_redemptions (enquiry_id) where status <> 'withdrawn';

-- Anonymous first-party website counts. No personal data is accepted.
create table if not exists public.conversion_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  event text not null check (event in ('cart_add','cart_ready','cart_sent','offer_view','offer_pick')),
  cart_ref text check (cart_ref ~ '^TPS-C-[A-Z0-9]{4,8}$'),
  variety text check (variety ~ '^[a-z0-9-]{1,60}$'),
  who text check (who in ('farmer','dealer','dist','inst'))
);
create index if not exists conversion_events_at on public.conversion_events (at desc);

alter table public.offers enable row level security;
alter table public.offer_redemptions enable row level security;
alter table public.conversion_events enable row level security;
revoke all on public.offers, public.offer_redemptions, public.conversion_events from anon, authenticated;

drop policy if exists "offers staff" on public.offers;
create policy "offers staff" on public.offers for select to authenticated using (public.my_role() is not null);
drop policy if exists "redemptions staff" on public.offer_redemptions;
create policy "redemptions staff" on public.offer_redemptions for select to authenticated
  using (public.has_role('owner','ceo','sales','crm','finance','auditor') or given_by = auth.uid());
-- conversion_events: no policy, read only through conversion_funnel().
grant select on public.offers, public.offer_redemptions to authenticated;

-- ---------------------------------------------------------------- helpers
create or replace function public.offer_liability(o public.offers) returns numeric
language sql immutable as $$ select o.est_unit_cost * coalesce(o.max_redemptions, 0) $$;

create or replace function public.offers_committed(p_except bigint default null) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(est_unit_cost * coalesce(max_redemptions, 0)), 0) from public.offers
  where status in ('live','pending_approval') and id is distinct from p_except
$$;

create or replace function public.offers_cap() returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::numeric from public.settings where key = 'offers_max_liability'), 0)
$$;

-- ---------------------------------------------------------------- staff functions
-- Create or edit a draft. Editing a live or pending offer is not allowed: pause it first.
create or replace function public.save_offer(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.offers; v_id bigint := nullif(p->>'id','')::bigint;
  v_who text[] := (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(p->'who','[]')) x);
begin
  perform public.require_staff('owner','ceo','sales','catalogue');
  if v_who = '{}' or not (v_who <@ array['farmer','dealer','dist','inst']) then raise exception 'Choose at least one valid customer group'; end if;
  if coalesce(p->>'benefit_type','') in ('discount','cashback','credit')
     and not (coalesce(nullif(p->>'est_unit_cost','')::numeric, 0) > 0 and coalesce(nullif(p->>'max_redemptions','')::int, 0) > 0) then
    raise exception 'A money benefit needs a cost per use and a maximum number of uses';
  end if;
  if coalesce(nullif(p->>'est_unit_cost','')::numeric, 0) > 0 and nullif(p->>'max_redemptions','') is null then
    raise exception 'Set a maximum number of uses for an offer that has a cost';
  end if;
  if coalesce(nullif(p->>'est_unit_cost','')::numeric, 0) * coalesce(nullif(p->>'max_redemptions','')::int, 0) > coalesce(nullif(p->>'budget','')::numeric, 0) then
    raise exception 'Liability (cost per use x maximum uses) is above the offer budget';
  end if;
  if v_id is null then
    insert into public.offers (code, name, line, terms, benefit_type, who, advance_only, est_unit_cost, max_redemptions, budget, starts_on, ends_on, internal_note)
    values (p->>'code', p->>'name', nullif(p->>'line',''), p->>'terms', coalesce(nullif(p->>'benefit_type',''), 'digital'), v_who,
      coalesce((p->>'advance_only')::boolean, false), coalesce(nullif(p->>'est_unit_cost','')::numeric, 0),
      nullif(p->>'max_redemptions','')::int, coalesce(nullif(p->>'budget','')::numeric, 0),
      nullif(p->>'starts_on','')::date, nullif(p->>'ends_on','')::date, nullif(p->>'internal_note',''))
    returning * into o;
    perform public.audit('offer', o.id::text, 'created', jsonb_build_object('code', o.code));
  else
    select * into o from public.offers where id = v_id for update;
    if o.id is null then raise exception 'Offer not found'; end if;
    if o.status not in ('draft','rejected','paused') then raise exception 'Only draft, rejected or paused offers can be edited'; end if;
    update public.offers set name = p->>'name', line = nullif(p->>'line',''), terms = p->>'terms',
      benefit_type = coalesce(nullif(p->>'benefit_type',''), benefit_type), who = v_who,
      advance_only = coalesce((p->>'advance_only')::boolean, false),
      est_unit_cost = coalesce(nullif(p->>'est_unit_cost','')::numeric, 0), max_redemptions = nullif(p->>'max_redemptions','')::int,
      budget = coalesce(nullif(p->>'budget','')::numeric, 0), starts_on = nullif(p->>'starts_on','')::date,
      ends_on = nullif(p->>'ends_on','')::date, internal_note = nullif(p->>'internal_note',''),
      status = 'draft', updated_at = now()
    where id = o.id returning * into o;
    perform public.audit('offer', o.id::text, 'edited', null);
  end if;
  return jsonb_build_object('id', o.id, 'code', o.code, 'status', o.status);
end $$;

create or replace function public.submit_offer(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.offers; v_l numeric; v_appr bigint;
begin
  perform public.require_staff('owner','ceo','sales','catalogue');
  select * into o from public.offers where id = p_id for update;
  if o.id is null or o.status not in ('draft','rejected','paused') then raise exception 'Only draft, rejected or paused offers can be sent for approval'; end if;
  v_l := public.offer_liability(o);
  if v_l > 0 and public.offers_committed(o.id) + v_l > public.offers_cap() then
    raise exception 'Total offer liability would be %, above the company cap of %. The owner can raise the cap.', public.offers_committed(o.id) + v_l, public.offers_cap();
  end if;
  v_appr := public.open_approval('offer_publish', o.id::text, v_l,
    format('Publish offer "%s" (%s)', o.name, o.benefit_type), jsonb_build_object('code', o.code, 'liability', v_l));
  update public.offers set status = 'pending_approval', approval_id = v_appr, updated_at = now() where id = o.id;
  return jsonb_build_object('approval_id', v_appr, 'liability', v_l);
end $$;

create or replace function public.set_offer_status(p_id bigint, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.offers;
begin
  perform public.require_staff('owner','ceo','sales');
  if p_status not in ('paused','ended') then raise exception 'Use the approval centre to make an offer live'; end if;
  select * into o from public.offers where id = p_id for update;
  if o.id is null or o.status not in ('live','paused') then raise exception 'Only live or paused offers can be paused or ended'; end if;
  update public.offers set status = p_status, updated_at = now() where id = o.id;
  perform public.audit('offer', o.id::text, 'status_' || p_status, null);
  return jsonb_build_object('status', p_status);
end $$;

-- Staff record that a customer received a benefit (one per enquiry, within max uses).
create or replace function public.redeem_offer(p_offer_id bigint, p_enquiry_id bigint, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.offers; e public.enquiries; v_used int; r public.offer_redemptions;
begin
  perform public.require_staff('owner','ceo','sales','crm','regional');
  select * into o from public.offers where id = p_offer_id for update;
  if o.id is null or o.status <> 'live' then raise exception 'Only live offers can be given'; end if;
  if (o.starts_on is not null and current_date < o.starts_on) or (o.ends_on is not null and current_date > o.ends_on) then raise exception 'Offer is outside its dates'; end if;
  select * into e from public.enquiries where id = p_enquiry_id;
  if e.id is null or not public.can_see(e) then raise exception 'Enquiry not found'; end if;
  if e.category not in (select unnest(o.who)) and not (e.category = 'bulk' and 'dist' = any(o.who)) then raise exception 'This customer group is not eligible'; end if;
  select count(*) into v_used from public.offer_redemptions where offer_id = o.id and status <> 'withdrawn';
  if o.max_redemptions is not null and v_used >= o.max_redemptions then raise exception 'This offer has reached its maximum uses'; end if;
  insert into public.offer_redemptions (offer_id, enquiry_id, est_cost, note) values (o.id, e.id, o.est_unit_cost, p_note) returning * into r;
  perform public.audit('offer', o.id::text, 'redeemed', jsonb_build_object('enquiry', e.ref));
  return jsonb_build_object('redemption_id', r.id);
end $$;

-- Approval centre decision -> offer status. Re-checks the cap at the moment of approval.
create or replace function public.offer_approval_effect() returns trigger
language plpgsql security definer set search_path = public as $$
declare o public.offers;
begin
  if new.kind <> 'offer_publish' or new.status is not distinct from old.status then return new; end if;
  select * into o from public.offers where id = new.subject_id::bigint for update;
  if o.id is null or o.status <> 'pending_approval' then return new; end if;
  if new.status = 'approved' then
    if public.offer_liability(o) > 0 and public.offers_committed(o.id) + public.offer_liability(o) > public.offers_cap() then
      raise exception 'Approving would exceed the company offer cap (%)', public.offers_cap();
    end if;
    update public.offers set status = 'live', updated_at = now() where id = o.id;
  elsif new.status = 'rejected' then
    update public.offers set status = 'rejected', updated_at = now() where id = o.id;
  elsif new.status in ('changes_requested','withdrawn') then
    update public.offers set status = 'draft', updated_at = now() where id = o.id;
  end if;
  return new;
end $$;
drop trigger if exists offer_approval_effect on public.approvals;
create trigger offer_approval_effect after update of status on public.approvals
  for each row execute function public.offer_approval_effect();

-- ---------------------------------------------------------------- public functions
create or replace function public.public_offers()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'name', name, 'line', line, 'terms', terms, 'who', who, 'ends_on', ends_on) order by id), '[]')
  from public.offers
  where status = 'live' and (starts_on is null or starts_on <= current_date) and (ends_on is null or ends_on >= current_date)
    and coalesce((select value = 'true'::jsonb from public.settings where key = 'offers_enabled'), false)
$$;

create or replace function public.log_conversion(p_event text, p_cart_ref text default null, p_variety text default null, p_who text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_event not in ('cart_add','cart_ready','cart_sent','offer_view','offer_pick') then return; end if;
  if p_cart_ref is not null and p_cart_ref !~ '^TPS-C-[A-Z0-9]{4,8}$' then return; end if;
  if p_variety is not null and p_variety !~ '^[a-z0-9-]{1,60}$' then p_variety := null; end if;
  if p_who is not null and p_who not in ('farmer','dealer','dist','inst') then p_who := null; end if;
  -- Simple flood guard: at most 60 events per list per hour.
  if p_cart_ref is not null and (select count(*) from public.conversion_events where cart_ref = p_cart_ref and at > now() - interval '1 hour') >= 60 then return; end if;
  insert into public.conversion_events (event, cart_ref, variety, who) values (p_event, p_cart_ref, p_variety, p_who);
end $$;

create or replace function public.conversion_funnel(p_days int default 90)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 90), 730)));
begin
  perform public.require_staff('owner','ceo','sales','auditor');
  return jsonb_build_object(
    'activity', jsonb_build_object(
      'carts_started', (select count(distinct cart_ref) from public.conversion_events where event = 'cart_add' and at >= since),
      'carts_ready', (select count(distinct cart_ref) from public.conversion_events where event = 'cart_ready' and at >= since),
      'offer_views', (select count(*) from public.conversion_events where event = 'offer_view' and at >= since)),
    'outcomes', jsonb_build_object(
      'enquiries', (select count(*) from public.enquiries where created_at >= since),
      'from_cart', (select count(*) from public.enquiries where created_at >= since and details ? 'cart'),
      'offer_requested', (select count(*) from public.enquiries where created_at >= since and details ? 'offer_requested'),
      'quotations_issued', (select count(*) from public.quotations where created_at >= since and status in ('approved','issued')),
      'orders_confirmed', (select count(*) from public.orders where created_at >= since and status in ('confirmed','processing','dispatched','completed')),
      'payments_verified', (select count(*) from public.transactions where created_at >= since and verified),
      'offers_redeemed', (select count(*) from public.offer_redemptions where created_at >= since and status <> 'withdrawn'),
      'reward_cost', (select coalesce(sum(est_cost), 0) from public.offer_redemptions where created_at >= since and status <> 'withdrawn')));
end $$;

-- ---------------------------------------------------------------- permissions
revoke execute on function public.offer_liability(public.offers), public.offers_committed(bigint), public.offers_cap(),
  public.offer_approval_effect(), public.save_offer(jsonb), public.submit_offer(bigint), public.set_offer_status(bigint, text),
  public.redeem_offer(bigint, bigint, text), public.public_offers(), public.log_conversion(text, text, text, text),
  public.conversion_funnel(int) from public, anon;
grant execute on function public.public_offers(), public.log_conversion(text, text, text, text) to anon, authenticated;
grant execute on function public.save_offer(jsonb), public.submit_offer(bigint), public.set_offer_status(bigint, text),
  public.redeem_offer(bigint, bigint, text), public.conversion_funnel(int) to authenticated;
