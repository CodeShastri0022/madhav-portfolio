-- Takoyama company panel: contacts directory and resource library (website v1.5).
-- Run AFTER schema.sql, commerce.sql and select.sql, in the Supabase SQL editor.
--
-- What it gives the company:
--   * Contacts: farmers, dealers, distributors, institutions, suppliers, partners,
--     logistics and media contacts across India, with zone, crops and farm size, the
--     source of the contact and the person's consent to be contacted.
--   * Scrutiny: every new contact starts "under review". A different staff member
--     verifies or rejects it (maker-checker), with a note. Possible duplicates by
--     mobile number are shown before saving.
--   * Resources: spec sheets, brochures, price lists, training material, photos, videos
--     and links. A resource is used publicly only after a reviewer (not its author)
--     approves it. Expired resources drop out automatically.
--   * Every change lands in commerce_audit. Staff never write these tables directly.
--   * Privacy (DPDP Act 2023): no contact is stored without consent; the owner can erase
--     a person's details on request, leaving only an anonymous audit line.

-- ---------------------------------------------------------------- contacts
create table if not exists public.contacts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('farmer','dealer','dist','inst','supplier','partner','logistics','media','govt','other')),
  name text not null check (char_length(name) between 2 and 120),
  org text check (char_length(org) <= 160),
  title text check (char_length(title) <= 80),
  mobile text check (mobile ~ '^\+?[0-9 ]{10,16}$'),
  mobile_norm text generated always as (right(regexp_replace(coalesce(mobile,''), '\D', '', 'g'), 10)) stored,
  whatsapp text check (whatsapp ~ '^\+?[0-9 ]{10,16}$'),
  email text check (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  state text check (char_length(state) <= 60),
  district text check (char_length(district) <= 80),
  zone text check (zone in ('north','central_west','south','east','north_east','other')),
  crops text[] not null default '{}',
  farm_acres numeric check (farm_acres >= 0 and farm_acres < 1000000),
  source text not null default 'other' check (source in ('enquiry','event','referral','dealer','field_visit','social','campaign','import','other')),
  enquiry_id bigint references public.enquiries(id) on delete set null,
  consent boolean not null check (consent),
  consent_note text check (char_length(consent_note) <= 300),
  tags text[] not null default '{}',
  status text not null default 'under_review' check (status in ('under_review','verified','rejected','inactive')),
  review_note text check (char_length(review_note) <= 500),
  verified_by uuid,
  verified_at timestamptz,
  owner_id uuid references public.staff(id),
  last_contacted_on date,
  next_action_on date,
  next_action text check (char_length(next_action) <= 200),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (mobile is not null or email is not null or whatsapp is not null)
);
create index if not exists contacts_mobile_norm on public.contacts (mobile_norm) where mobile_norm <> '';
create index if not exists contacts_status on public.contacts (status);
create index if not exists contacts_zone on public.contacts (zone);

-- ---------------------------------------------------------------- resources
create table if not exists public.resources (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('spec_sheet','brochure','price_list','training','photo','video','link','legal','other')),
  title text not null check (char_length(title) between 3 and 160),
  url text not null check (url ~ '^https://[^\s]+$' and char_length(url) between 12 and 500),
  description text check (char_length(description) <= 800),
  varieties text[] not null default '{}',     -- variety ids from data.js
  language text not null default 'en' check (language ~ '^[a-z]{2}$'),
  audience text not null default 'internal' check (audience in ('public','dealers','internal')),
  status text not null default 'in_review' check (status in ('in_review','approved','rejected','archived')),
  version int not null default 1,
  expires_on date,
  review_note text check (char_length(review_note) <= 500),
  reviewed_by uuid,
  reviewed_at timestamptz,
  author uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.contacts enable row level security;
alter table public.resources enable row level security;
revoke all on public.contacts, public.resources from anon, authenticated;

-- Who sees which contacts. Mirrors the enquiry rules: owner, director and auditor see all;
-- regional managers see their state; sales sees trade contacts; customer relations sees
-- farmers and media; everyone sees contacts they created or own.
create or replace function public.can_see_contact(c public.contacts) returns boolean
language sql stable security definer set search_path = public as $$
  select c.created_by = auth.uid() or c.owner_id = auth.uid() or case public.my_role()
    when 'owner' then true when 'ceo' then true when 'auditor' then true
    when 'regional' then c.state = public.my_region()
    when 'sales' then c.kind in ('dealer','dist','inst','supplier','partner','logistics','govt')
    when 'crm' then c.kind in ('farmer','media','other')
    else false end
$$;

drop policy if exists "contacts staff" on public.contacts;
create policy "contacts staff" on public.contacts for select to authenticated using (public.my_role() is not null and public.can_see_contact(contacts));
drop policy if exists "resources staff" on public.resources;
create policy "resources staff" on public.resources for select to authenticated using (public.my_role() is not null);
grant select on public.contacts, public.resources to authenticated;

-- ---------------------------------------------------------------- contact functions
-- Possible duplicates for a mobile number, limited to what the caller may see.
create or replace function public.contact_duplicates(p_mobile text, p_except bigint default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'org', c.org, 'status', c.status)), '[]')
  from public.contacts c
  where right(regexp_replace(coalesce(p_mobile,''), '\D', '', 'g'), 10) <> ''
    and c.mobile_norm = right(regexp_replace(coalesce(p_mobile,''), '\D', '', 'g'), 10)
    and c.id is distinct from p_except and public.can_see_contact(c)
$$;

create or replace function public.save_contact(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.contacts; v_id bigint := nullif(p->>'id','')::bigint;
  arr text := 'select coalesce(array_agg(trim(x)) filter (where trim(x) <> ''''), ''{}'') from jsonb_array_elements_text(coalesce($1, ''[]''::jsonb)) x';
  v_crops text[]; v_tags text[];
begin
  perform public.require_staff('owner','ceo','sales','regional','crm');
  execute arr into v_crops using p->'crops';
  execute arr into v_tags using p->'tags';
  if array_length(v_crops, 1) > 20 or array_length(v_tags, 1) > 20 then raise exception 'Keep crops and tags to 20 each'; end if;
  if v_id is null then
    if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'Record the person''s consent to be contacted before saving'; end if;
    insert into public.contacts (kind, name, org, title, mobile, whatsapp, email, state, district, zone, crops, farm_acres, source,
      enquiry_id, consent, consent_note, tags, owner_id, next_action_on, next_action)
    values (p->>'kind', trim(p->>'name'), nullif(trim(p->>'org'),''), nullif(trim(p->>'title'),''), nullif(trim(p->>'mobile'),''),
      nullif(trim(p->>'whatsapp'),''), nullif(lower(trim(p->>'email')),''), nullif(p->>'state',''), nullif(trim(p->>'district'),''),
      nullif(p->>'zone',''), v_crops, nullif(p->>'farm_acres','')::numeric, coalesce(nullif(p->>'source',''), 'other'),
      nullif(p->>'enquiry_id','')::bigint, true, nullif(trim(p->>'consent_note'),''), v_tags,
      coalesce(nullif(p->>'owner_id','')::uuid, auth.uid()), nullif(p->>'next_action_on','')::date, nullif(trim(p->>'next_action'),''))
    returning * into c;
    perform public.audit('contact', c.id::text, 'created', jsonb_build_object('kind', c.kind));
  else
    select * into c from public.contacts where id = v_id for update;
    if c.id is null or not public.can_see_contact(c) then raise exception 'Contact not found'; end if;
    if c.status = 'rejected' then raise exception 'A rejected contact cannot be edited. Add it again if it is genuine.'; end if;
    update public.contacts set kind = coalesce(nullif(p->>'kind',''), kind), name = trim(p->>'name'), org = nullif(trim(p->>'org'),''),
      title = nullif(trim(p->>'title'),''), mobile = nullif(trim(p->>'mobile'),''), whatsapp = nullif(trim(p->>'whatsapp'),''),
      email = nullif(lower(trim(p->>'email')),''), state = nullif(p->>'state',''), district = nullif(trim(p->>'district'),''),
      zone = nullif(p->>'zone',''), crops = v_crops, farm_acres = nullif(p->>'farm_acres','')::numeric,
      source = coalesce(nullif(p->>'source',''), source), consent_note = coalesce(nullif(trim(p->>'consent_note'),''), consent_note),
      tags = v_tags, owner_id = coalesce(nullif(p->>'owner_id','')::uuid, owner_id),
      next_action_on = nullif(p->>'next_action_on','')::date, next_action = nullif(trim(p->>'next_action'),''),
      -- Changing contact details sends a verified contact back for review.
      status = case when c.status = 'verified' and (nullif(trim(p->>'mobile'),'') is distinct from c.mobile
                 or nullif(lower(trim(p->>'email')),'') is distinct from c.email or trim(p->>'name') is distinct from c.name)
               then 'under_review' else c.status end,
      updated_at = now()
    where id = c.id returning * into c;
    perform public.audit('contact', c.id::text, 'edited', jsonb_build_object('status', c.status));
  end if;
  return jsonb_build_object('id', c.id, 'status', c.status, 'duplicates', public.contact_duplicates(c.mobile, c.id));
end $$;

-- Scrutiny: a different person verifies or rejects.
create or replace function public.review_contact(p_id bigint, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.contacts;
begin
  perform public.require_staff('owner','ceo','sales','regional','crm');
  if p_decision not in ('verified','rejected','inactive','under_review') then raise exception 'Unknown decision'; end if;
  select * into c from public.contacts where id = p_id for update;
  if c.id is null or not public.can_see_contact(c) then raise exception 'Contact not found'; end if;
  if p_decision in ('verified','rejected') and c.created_by = auth.uid() then
    raise exception 'A different team member must verify or reject a contact you added' using errcode = '42501';
  end if;
  if p_decision = 'rejected' and coalesce(trim(p_note),'') = '' then raise exception 'Say why the contact is rejected'; end if;
  update public.contacts set status = p_decision, review_note = nullif(trim(p_note),''),
    verified_by = case when p_decision = 'verified' then auth.uid() else verified_by end,
    verified_at = case when p_decision = 'verified' then now() else verified_at end, updated_at = now()
  where id = c.id;
  perform public.audit('contact', c.id::text, 'review_' || p_decision, jsonb_build_object('note', p_note));
  return jsonb_build_object('status', p_decision);
end $$;

create or replace function public.log_contact_touch(p_id bigint, p_next_on date default null, p_next text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.contacts;
begin
  perform public.require_staff('owner','ceo','sales','regional','crm');
  select * into c from public.contacts where id = p_id for update;
  if c.id is null or not public.can_see_contact(c) then raise exception 'Contact not found'; end if;
  update public.contacts set last_contacted_on = current_date, next_action_on = p_next_on, next_action = nullif(trim(p_next),''), updated_at = now() where id = c.id;
  perform public.audit('contact', c.id::text, 'contacted', null);
  return jsonb_build_object('ok', true);
end $$;

-- Right to erasure: owner removes a person's details. The audit keeps only the id.
create or replace function public.erase_contact(p_id bigint, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.require_staff('owner');
  if coalesce(trim(p_reason),'') = '' then raise exception 'Record why the details are erased (for example: the person asked)'; end if;
  delete from public.contacts where id = p_id;
  if not found then raise exception 'Contact not found'; end if;
  perform public.audit('contact', p_id::text, 'erased', jsonb_build_object('reason', p_reason));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- resource functions
create or replace function public.save_resource(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.resources; v_id bigint := nullif(p->>'id','')::bigint;
  v_var text[] := (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(p->'varieties','[]')) x);
begin
  perform public.require_staff('owner','ceo','catalogue','sales','crm','tech');
  if v_id is null then
    insert into public.resources (kind, title, url, description, varieties, language, audience, expires_on)
    values (p->>'kind', trim(p->>'title'), trim(p->>'url'), nullif(trim(p->>'description'),''), v_var,
      coalesce(nullif(p->>'language',''), 'en'), coalesce(nullif(p->>'audience',''), 'internal'), nullif(p->>'expires_on','')::date)
    returning * into r;
    perform public.audit('resource', r.id::text, 'created', jsonb_build_object('kind', r.kind, 'audience', r.audience));
  else
    select * into r from public.resources where id = v_id for update;
    if r.id is null then raise exception 'Resource not found'; end if;
    -- Any edit sends the resource back for review and bumps its version.
    update public.resources set kind = coalesce(nullif(p->>'kind',''), kind), title = trim(p->>'title'), url = trim(p->>'url'),
      description = nullif(trim(p->>'description'),''), varieties = v_var, language = coalesce(nullif(p->>'language',''), language),
      audience = coalesce(nullif(p->>'audience',''), audience), expires_on = nullif(p->>'expires_on','')::date,
      status = 'in_review', version = version + 1, author = auth.uid(), reviewed_by = null, reviewed_at = null, updated_at = now()
    where id = r.id returning * into r;
    perform public.audit('resource', r.id::text, 'edited_v' || r.version, null);
  end if;
  return jsonb_build_object('id', r.id, 'status', r.status, 'version', r.version);
end $$;

create or replace function public.review_resource(p_id bigint, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.resources;
begin
  perform public.require_staff('owner','ceo','catalogue');
  if p_decision not in ('approved','rejected','archived') then raise exception 'Unknown decision'; end if;
  select * into r from public.resources where id = p_id for update;
  if r.id is null then raise exception 'Resource not found'; end if;
  if p_decision in ('approved','rejected') and r.author = auth.uid() then
    raise exception 'A different reviewer must approve or reject a resource you added' using errcode = '42501';
  end if;
  if p_decision = 'approved' and r.audience = 'public' and not public.has_role('owner','ceo') then
    raise exception 'Only the owner or a director can approve public material';
  end if;
  update public.resources set status = p_decision, review_note = nullif(trim(p_note),''), reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  where id = r.id;
  perform public.audit('resource', r.id::text, 'review_' || p_decision, jsonb_build_object('note', p_note));
  return jsonb_build_object('status', p_decision);
end $$;

-- Approved, unexpired public material, for the website.
create or replace function public.public_resources()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'title', title, 'url', url, 'description', description,
    'varieties', varieties, 'language', language) order by updated_at desc), '[]')
  from public.resources
  where status = 'approved' and audience = 'public' and (expires_on is null or expires_on >= current_date)
$$;

-- ---------------------------------------------------------------- permissions
revoke execute on function public.can_see_contact(public.contacts), public.contact_duplicates(text, bigint),
  public.save_contact(jsonb), public.review_contact(bigint, text, text), public.log_contact_touch(bigint, date, text),
  public.erase_contact(bigint, text), public.save_resource(jsonb), public.review_resource(bigint, text, text),
  public.public_resources() from public, anon;
grant execute on function public.public_resources() to anon, authenticated;
grant execute on function public.can_see_contact(public.contacts), public.contact_duplicates(text, bigint),
  public.save_contact(jsonb), public.review_contact(bigint, text, text), public.log_contact_touch(bigint, date, text),
  public.erase_contact(bigint, text), public.save_resource(jsonb), public.review_resource(bigint, text, text) to authenticated;
