-- MR. MC Smart Connect: database, roles and security rules for Supabase.
-- Run once in the Supabase SQL editor (Project > SQL Editor > New query).

-- Staff who can sign in to the management dashboard.
-- Create the login in Authentication > Users first, then add a row here with that user's id.
create table if not exists public.staff (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('owner','ceo','regional','sales','crm')),
  region text,                       -- state name, used for regional managers
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id bigint generated always as identity primary key,
  ref text unique not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  category text not null check (category in ('farmer','dealer','dist','inst','biz','product','mgmt','other')),
  name text not null check (char_length(name) between 2 and 120),
  mobile text not null check (char_length(mobile) between 10 and 16),
  whatsapp text check (char_length(whatsapp) <= 16),
  language text check (char_length(language) <= 8),
  state text check (char_length(state) <= 60),
  district text check (char_length(district) <= 80),
  pin text check (pin ~ '^[1-9][0-9]{5}$'),
  email text check (char_length(email) <= 160),
  details jsonb not null default '{}' check (pg_column_size(details) < 8000),
  contact_pref text check (contact_pref in ('wa','call','email','meet')),
  time_window text,
  route text,
  consent boolean not null check (consent),
  priority text not null default 'normal' check (priority in ('normal','high','urgent')),
  status text not null default 'new' check (status in ('new','assigned','contacted','follow_up','meeting','discussion','converted','closed')),
  assigned_to uuid references public.staff(id),
  follow_up_on date
);
create index if not exists enquiries_created on public.enquiries (created_at desc);
create index if not exists enquiries_status on public.enquiries (status);

create table if not exists public.enquiry_notes (
  id bigint generated always as identity primary key,
  enquiry_id bigint not null references public.enquiries(id) on delete cascade,
  author uuid not null references public.staff(id) default auth.uid(),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  enquiry_id bigint references public.enquiries(id) on delete cascade,
  actor uuid default auth.uid(),
  action text not null,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

-- Helpers
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as
$$ select role from public.staff where id = auth.uid() and active $$;

create or replace function public.my_region() returns text
language sql stable security definer set search_path = public as
$$ select region from public.staff where id = auth.uid() and active $$;

create or replace function public.can_see(e public.enquiries) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.my_role()
    when 'owner' then true
    when 'ceo' then true
    when 'regional' then e.state = public.my_region() or e.assigned_to = auth.uid()
    when 'sales' then e.category in ('dealer','dist','inst','biz','mgmt') or e.assigned_to = auth.uid()
    when 'crm' then e.category in ('farmer','product','other') or e.assigned_to = auth.uid()
    else false end
$$;

-- Audit trail and timestamps
create or replace function public.enquiry_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.status is distinct from old.status or new.assigned_to is distinct from old.assigned_to
       or new.priority is distinct from old.priority or new.follow_up_on is distinct from old.follow_up_on then
      insert into public.audit_log (enquiry_id, action, before, after) values (new.id, 'update',
        jsonb_build_object('status', old.status, 'assigned_to', old.assigned_to, 'priority', old.priority, 'follow_up_on', old.follow_up_on),
        jsonb_build_object('status', new.status, 'assigned_to', new.assigned_to, 'priority', new.priority, 'follow_up_on', new.follow_up_on));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists enquiry_audit on public.enquiries;
create trigger enquiry_audit before update on public.enquiries for each row execute function public.enquiry_audit();

-- Row level security
alter table public.staff enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_notes enable row level security;
alter table public.audit_log enable row level security;

-- Website visitors (anon) may only add a new, unassigned enquiry. They cannot read anything.
drop policy if exists "visitors submit" on public.enquiries;
create policy "visitors submit" on public.enquiries for insert to anon
  with check (status = 'new' and assigned_to is null and consent and follow_up_on is null);

drop policy if exists "staff read" on public.enquiries;
create policy "staff read" on public.enquiries for select to authenticated using (public.can_see(enquiries));
drop policy if exists "staff update" on public.enquiries;
create policy "staff update" on public.enquiries for update to authenticated using (public.can_see(enquiries)) with check (public.can_see(enquiries));
drop policy if exists "owner delete" on public.enquiries;
create policy "owner delete" on public.enquiries for delete to authenticated using (public.my_role() = 'owner');

drop policy if exists "staff list" on public.staff;
create policy "staff list" on public.staff for select to authenticated using (public.my_role() is not null);
drop policy if exists "owner manages staff" on public.staff;
create policy "owner manages staff" on public.staff for all to authenticated using (public.my_role() = 'owner') with check (public.my_role() = 'owner');

drop policy if exists "notes read" on public.enquiry_notes;
create policy "notes read" on public.enquiry_notes for select to authenticated
  using (exists (select 1 from public.enquiries e where e.id = enquiry_id and public.can_see(e)));
drop policy if exists "notes add" on public.enquiry_notes;
create policy "notes add" on public.enquiry_notes for insert to authenticated
  with check (author = auth.uid() and exists (select 1 from public.enquiries e where e.id = enquiry_id and public.can_see(e)));

drop policy if exists "audit read" on public.audit_log;
create policy "audit read" on public.audit_log for select to authenticated
  using (public.my_role() in ('owner','ceo') or exists (select 1 from public.enquiries e where e.id = enquiry_id and public.can_see(e)));

-- Anon gets insert only; no read of any table.
revoke all on public.enquiries, public.staff, public.enquiry_notes, public.audit_log from anon;
grant insert on public.enquiries to anon;
grant select, update, delete on public.enquiries to authenticated;
grant select, insert, update, delete on public.staff to authenticated;
grant select, insert on public.enquiry_notes to authenticated;
grant select on public.audit_log to authenticated;
