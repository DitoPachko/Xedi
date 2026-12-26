-- photohub.ge — database schema, security rules and storage.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Safe to re-run: every statement replaces what it creates.

-- ───────────────────────────────────────────────────────────── tables

create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  is_admin        boolean not null default false,
  slug            text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ka         text not null default '' check (length(name_ka) <= 80),
  name_en         text not null default '' check (length(name_en) <= 80),
  role            text not null default 'portrait' check (role in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone', 'other')),
  city            text not null default 'tbilisi' check (length(city) <= 40),
  bio_ka          text not null default '' check (length(bio_ka) <= 600),
  bio_en          text not null default '' check (length(bio_en) <= 600),
  available       boolean not null default true,
  paused          boolean not null default false,   -- the photographer hid their page from the site
  rate            integer not null default 300 check (rate between 0 and 1000000),
  since           integer not null default 2023 check (since between 1950 and 2100),
  response_hours  integer not null default 4 check (response_hours between 1 and 168),
  languages       text[] not null default '{ka,en}',
  phone           text not null default '' check (length(phone) <= 24),
  instagram       text not null default '' check (length(instagram) <= 60),
  contact_email   text not null default '' check (length(contact_email) <= 120),
  avatar_path     text,
  cover_work_id   uuid,
  packages        jsonb not null default '[]',
  gear            text not null default '' check (length(gear) <= 2000),
  status          text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  review_note     text check (length(review_note) <= 500),
  submitted_at    timestamptz,
  reviewed_at     timestamptz,
  views           integer not null default 0,
  phone_reveals   integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.works (
  id           uuid primary key default gen_random_uuid(),
  creator_id   uuid not null references public.profiles (id) on delete cascade,
  kind         text not null default 'photo' check (kind = 'photo'),
  title_ka     text not null default '' check (length(title_ka) <= 120),
  title_en     text not null default '' check (length(title_en) <= 120),
  categories   text[] not null default '{}',
  city         text,
  width        integer not null check (width > 0),
  height       integer not null check (height > 0),
  tone         text check (tone ~ '^#[0-9a-f]{6}$'),
  full_path    text not null,
  thumb_path   text not null,
  exif         jsonb,
  position     integer not null default 0,
  hidden       boolean not null default false,
  created_at   timestamptz not null default now()
);

create index if not exists works_creator_position on public.works (creator_id, position);

-- Upgrading from an earlier version of this file (photo + video): photos only now,
-- and a photographer's role is their main genre.
alter table public.works drop column if exists video_path;
alter table public.works drop column if exists duration_s;
alter table public.works add column if not exists exif jsonb;
-- Flagged by the upload check (possibly sexual): saved, but off the site until an admin decides.
alter table public.works add column if not exists review boolean not null default false;
delete from public.works where kind <> 'photo';
alter table public.works drop constraint if exists works_kind_check;
alter table public.works add constraint works_kind_check check (kind = 'photo');
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'portrait' where role not in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone', 'other');
alter table public.profiles alter column role set default 'portrait';
alter table public.profiles add constraint profiles_role_check check (role in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone', 'other'));
-- 'other' = the photographer's own genre, written in role_custom.
alter table public.profiles add column if not exists paused boolean not null default false;
alter table public.profiles add column if not exists role_custom text not null default '';
alter table public.profiles drop constraint if exists profiles_role_custom_check;
alter table public.profiles add constraint profiles_role_custom_check check (char_length(role_custom) <= 40);

-- Photo stories were tried and removed: clean up if an earlier run made them.
drop trigger if exists forget_work on public.works;
drop function if exists public.forget_work();
drop table if exists public.stories cascade;
drop function if exists public.guard_story();

-- Equipment is one free-text field now (it was a list of groups).
do $$ begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'gear') = 'jsonb' then
    alter table public.profiles alter column gear drop default;
    alter table public.profiles alter column gear type text
      using case when jsonb_typeof(gear) = 'string' then gear #>> '{}' else '' end;
    alter table public.profiles alter column gear set default '';
    alter table public.profiles add constraint profiles_gear_check check (length(gear) <= 2000);
  end if;
end $$;
create index if not exists profiles_status on public.profiles (status);

-- Plans (src/lib/plans.js). Payment is manual: an admin sets the plan and the
-- last day it runs. After that day the profile behaves as Free again.
alter table public.profiles add column if not exists plan text not null default 'free';
alter table public.profiles add column if not exists plan_until date;
-- The plan end date a reminder email was already sent for (one reminder per period).
alter table public.profiles add column if not exists plan_reminded_for date;
alter table public.profiles add column if not exists intro_offer boolean not null default false;
-- The owner can switch off automatic renewal ("Cancel subscription"); the plan still runs to plan_until.
alter table public.profiles add column if not exists auto_renew boolean not null default true;
-- More genres than the main one (role): a wedding photographer who also shoots portraits.
alter table public.profiles add column if not exists genres text[] not null default '{}';
alter table public.profiles drop constraint if exists profiles_genres_check;
alter table public.profiles add constraint profiles_genres_check check (
  cardinality(genres) <= 3 and genres <@ array['wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone']);
alter table public.profiles add column if not exists studio_lead uuid references public.profiles (id) on delete set null;
-- The Studio owner's invite code: photohub.ge/studio?join=<code>. A new code cancels the old link.
alter table public.profiles add column if not exists studio_code text unique;
alter table public.profiles drop constraint if exists profiles_plan_check;
alter table public.profiles add constraint profiles_plan_check check (plan in ('free', 'standard', 'pro', 'max', 'studio'));

-- ───────────────────────────────────────────────────────────── helpers

-- security definer so policies can ask "is this user an admin?" without
-- running into the profiles policies themselves.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

-- What a plan allows today (same as src/lib/plans.js). Photos / packages / albums:
-- Free 15 / 1 / 1. Standard 50 / 3 / 5. Pro and Studio 1000 / 6 / 30. Max 10000 / 20 / 100.
-- An ended plan counts as Free.
create or replace function public.plan_works_limit(p_plan text, p_until date) returns integer
language sql stable as $$
  select case when p_until >= current_date then
    case p_plan when 'max' then 10000 when 'pro' then 1000 when 'studio' then 1000 when 'standard' then 50 else 15 end
  else 15 end;
$$;
create or replace function public.plan_packages_limit(p_plan text, p_until date) returns integer
language sql stable as $$
  select case when p_until >= current_date then
    case p_plan when 'max' then 20 when 'pro' then 6 when 'studio' then 6 when 'standard' then 3 else 1 end
  else 1 end;
$$;
create or replace function public.plan_albums_limit(p_plan text, p_until date) returns integer
language sql stable as $$
  select case when p_until >= current_date then
    case p_plan when 'max' then 100 when 'pro' then 30 when 'studio' then 30 when 'standard' then 3 else 1 end
  else 1 end;
$$;
-- Higher plans first (list order, and no stepping down while a bigger plan runs).
create or replace function public.plan_rank(p_plan text) returns integer
language sql immutable as $$
  select case p_plan when 'max' then 3 when 'pro' then 2 when 'studio' then 2 when 'standard' then 1 else 0 end;
$$;

-- Max places per genre: "first place" only means something when few have it (3, as MAX_SEATS).
create or replace function public.max_seats_left(p_role text) returns integer
language sql stable security definer set search_path = public as $$
  select greatest(0, 3 - (select count(*)::int from profiles
    where plan = 'max' and plan_until >= current_date and role = p_role and id is distinct from auth.uid()));
$$;
revoke all on function public.max_seats_left(text) from public;
grant execute on function public.max_seats_left(text) to anon, authenticated;

-- Public: how many of the 50 first-month-for-5-₾ offers are left (for the pricing page).
create or replace function public.intro_offers_left() returns integer
language sql stable security definer set search_path = public as $$
  select greatest(0, 50 - (select count(*) from profiles where intro_offer))::integer;
$$;
revoke all on function public.intro_offers_left() from public;
grant execute on function public.intro_offers_left() to anon, authenticated;

-- New account → empty creator profile, filled from the sign-up form.
-- Albums: [{ "id", "title" }] on the profile; each photo may point at one.
alter table public.profiles add column if not exists albums jsonb not null default '[]';
alter table public.profiles drop constraint if exists profiles_albums_check;
alter table public.profiles add constraint profiles_albums_check
  check (jsonb_typeof(albums) = 'array' and jsonb_array_length(albums) <= 100 and length(albums::text) <= 60000);
alter table public.works add column if not exists album_id text;
-- Front-page picks, set by an admin: a photographer in "Spotlight", a photo in "Up close".
alter table public.profiles add column if not exists featured boolean not null default false;
alter table public.works add column if not exists featured boolean not null default false;
-- Checked by an admin: shows a ✓ next to the name.
alter table public.profiles add column if not exists verified boolean not null default false;
-- Days the photographer is already booked; clients see them crossed out.
alter table public.profiles add column if not exists busy_dates date[] not null default '{}';
alter table public.profiles drop constraint if exists profiles_busy_dates_check;
alter table public.profiles add constraint profiles_busy_dates_check check (cardinality(busy_dates) <= 500);
alter table public.works drop constraint if exists works_album_id_check;
alter table public.works add constraint works_album_id_check check (length(album_id) <= 40);

-- Usernames: photohub.ge/<username>. Same rules as src/lib/username.js.
create or replace function public.reserved_slug(s text) returns boolean
language sql immutable as $$
  select s = any (array['about', 'admin', 'api', 'app', 'photographers', 'assets', 'auth', 'creator', 'creators', 'favicon', 'help',
    'index', 'list', 'login', 'logout', 'media', 'p', 'photohub', 'pricing', 'privacy', 'profile', 'robots',
    'settings', 'shortlist', 'signup', 'sitemap', 'static', 'studio', 'support', 'terms', 'www']);
$$;

alter table public.profiles drop constraint if exists profiles_slug_reserved;
alter table public.profiles add constraint profiles_slug_reserved check (not public.reserved_slug(slug)) not valid;

-- The sign-up form asks before creating the account. Drafts are hidden by
-- row-level security, so this looks at every profile on the caller's behalf.
create or replace function public.username_available(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select u ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(u) between 3 and 30 and not public.reserved_slug(u)
    and not exists (select 1 from profiles where slug = u);
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  -- 'name' from our sign-up form; Google sends 'name' / 'full_name'.
  n text := left(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', ''), 80);
  r text := coalesce(new.raw_user_meta_data ->> 'role', 'portrait');
  rc text := left(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'role_custom', ''), '\s+', ' ', 'g')), 40);
  un text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  -- Everyone starts at name-k4x7 (made by the site, src/lib/username.js). Anything else,
  -- or a taken one, falls back to a temporary slug that the site renames the same way.
  if un !~ '-[a-z][0-9][a-z][0-9]$' or not public.username_available(un) then un := 'u-' || left(replace(new.id::text, '-', ''), 10); end if;
  if r not in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone', 'other') then r := 'portrait'; end if;
  if r <> 'other' then rc := ''; end if;
  insert into profiles (id, slug, name_ka, name_en, role, role_custom, contact_email)
  values (
    new.id,
    un,
    case when n ~ '[ა-ჰ]' then n else '' end,
    case when n ~ '[ა-ჰ]' then '' else n end,
    r,
    rc,
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts made before this trigger existed (e.g. a Google sign-in before the
-- schema was run) have no profile. Give each of them one; safe to re-run.
insert into public.profiles (id, slug, name_ka, name_en, contact_email)
select
  u.id,
  'u-' || left(replace(u.id::text, '-', ''), 10),
  case when n ~ '[ა-ჰ]' then n else '' end,
  case when n ~ '[ა-ჰ]' then '' else n end,
  coalesce(u.email, '')
from auth.users u
cross join lateral (select left(coalesce(u.raw_user_meta_data ->> 'name', u.raw_user_meta_data ->> 'full_name', ''), 80) as n) m
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Creators edit their own profile, but can't approve themselves, make
-- themselves admin or touch the counters. Only one status change is theirs:
-- draft / rejected → pending (submit for review).
-- Runs as the caller: the rules apply to app users (anon, authenticated);
-- the SQL editor, service role and track_profile() are not limited.
-- Pages go live without waiting for an admin. Return false to bring review back.
create or replace function public.auto_approve() returns boolean
language sql immutable as $$ select true $$;

create or replace function public.guard_profile() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  new.updated_at := now();
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if public.is_admin() then
    if new.status is distinct from old.status then new.reviewed_at := now(); end if;
    -- The 10 ₾ intro month: Pro only, 50 in total.
    if new.intro_offer and not old.intro_offer then
      if new.plan <> 'pro' then raise exception 'intro_plan' using errcode = 'P0001'; end if;
      if (select count(*) from profiles where intro_offer) >= 50 then raise exception 'intro_full' using errcode = 'P0001'; end if;
    end if;
    return new;
  end if;

  new.is_admin      := old.is_admin;
  new.views         := old.views;
  new.phone_reveals := old.phone_reveals;
  new.review_note   := old.review_note;
  new.reviewed_at   := old.reviewed_at;
  new.submitted_at  := old.submitted_at;
  -- Plans are set by an admin only.
  new.plan          := old.plan;
  new.plan_until    := old.plan_until;
  new.plan_reminded_for := old.plan_reminded_for;
  new.intro_offer   := old.intro_offer;
  new.studio_lead   := old.studio_lead;
  new.studio_code   := old.studio_code;
  new.featured      := old.featured;
  new.verified      := old.verified;

  -- Choosing the address (photohub.ge/name) is for Pro, Max and Studio. Below that the
  -- address stays as given at sign-up; a temporary u-… one may still become name-k4x7.
  if new.slug is distinct from old.slug
     and not (new.plan in ('pro', 'max', 'studio') and new.plan_until >= current_date)
     and not (old.slug like 'u-%' and new.slug ~ '-[a-z][0-9][a-z][0-9]$') then
    raise exception 'custom_link' using errcode = 'P0001';
  end if;

  -- Packages can't grow past the plan; editing or removing is always allowed.
  if new.packages is distinct from old.packages
     and jsonb_typeof(new.packages) = 'array'
     and jsonb_array_length(new.packages) > public.plan_packages_limit(new.plan, new.plan_until)
     and jsonb_array_length(new.packages) > coalesce(case when jsonb_typeof(old.packages) = 'array' then jsonb_array_length(old.packages) end, 0) then
    raise exception 'plan_limit' using errcode = 'P0001';
  end if;
  -- Albums: same rule.
  if new.albums is distinct from old.albums
     and jsonb_typeof(new.albums) = 'array'
     and jsonb_array_length(new.albums) > public.plan_albums_limit(new.plan, new.plan_until)
     and jsonb_array_length(new.albums) > coalesce(case when jsonb_typeof(old.albums) = 'array' then jsonb_array_length(old.albums) end, 0) then
    raise exception 'plan_limit' using errcode = 'P0001';
  end if;

  if new.status is distinct from old.status then
    if new.status = 'pending' and old.status in ('draft', 'rejected') then
      new.submitted_at := now();
      new.review_note  := null;
      -- For now there is no manual review: a complete page goes live at once.
      -- (An admin can still hide or reject a page later.)
      if public.auto_approve() then
        new.status      := 'approved';
        new.reviewed_at := now();
      end if;
    else
      raise exception 'status change not allowed' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

-- A creator's works always belong to them: no moving works between accounts,
-- and only an admin can hide or show one.
create or replace function public.guard_work() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then return new; end if;
  new.creator_id := old.creator_id;
  new.hidden     := old.hidden;
  new.review     := old.review;
  new.featured   := old.featured;
  new.full_path  := old.full_path;
  new.thumb_path := old.thumb_path;
  return new;
end $$;

drop trigger if exists guard_work on public.works;
create trigger guard_work before update on public.works
  for each row execute function public.guard_work();

-- Uploads stop at the plan's photo limit.
create or replace function public.guard_work_limit() returns trigger
language plpgsql security invoker set search_path = public as $$
declare lim integer;
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then return new; end if;
  new.featured := false;
  select public.plan_works_limit(plan, plan_until) into lim from profiles where id = new.creator_id;
  if (select count(*) from works where creator_id = new.creator_id) >= coalesce(lim, 50) then
    raise exception 'plan_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists guard_work_limit on public.works;
create trigger guard_work_limit before insert on public.works
  for each row execute function public.guard_work_limit();

-- Views and phone-number reveals, counted only for live profiles and
-- never for the creator looking at their own page.
-- Daily counts per profile, for the Pro statistics. Written only by track_profile()
-- and send_request(); the photographer reads their own rows.
create table if not exists public.profile_daily (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  day        date not null default current_date,
  kind       text not null check (kind in ('view', 'phone', 'whatsapp', 'instagram', 'email', 'request')),
  n          integer not null default 0,
  primary key (profile_id, day, kind)
);

create or replace function public.track_profile(p_id uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not distinct from p_id then return; end if;
  if p_kind not in ('view', 'phone', 'whatsapp', 'instagram', 'email') then return; end if;
  if not exists (select 1 from profiles where id = p_id and status = 'approved') then return; end if;
  if p_kind = 'view' then
    update profiles set views = views + 1 where id = p_id;
  elsif p_kind = 'phone' then
    update profiles set phone_reveals = phone_reveals + 1 where id = p_id;
  end if;
  insert into profile_daily (profile_id, day, kind, n) values (p_id, current_date, p_kind, 1)
  on conflict (profile_id, day, kind) do update set n = profile_daily.n + 1;
end $$;

-- Client requests (Pro, Max and Studio). Clients send them through send_request();
-- the photographer reads, marks and deletes their own.
create table if not exists public.requests (
  id          uuid primary key default gen_random_uuid(),
  creator_id  uuid not null references public.profiles (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  contact     text not null check (char_length(contact) between 3 and 120),
  event_date  date,
  package     text not null default '' check (char_length(package) <= 120),
  message     text not null default '' check (char_length(message) <= 1500),
  status      text not null default 'new' check (status in ('new', 'read', 'done')),
  created_at  timestamptz not null default now()
);
create index if not exists requests_creator_idx on public.requests (creator_id, created_at desc);

create or replace function public.plan_has_requests(p_plan text, p_until date) returns boolean
language sql stable as $$
  select p_plan in ('pro', 'max', 'studio') and p_until >= current_date;
$$;

create or replace function public.send_request(p_creator uuid, p_name text, p_contact text, p_date date, p_package text, p_message text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = p_creator and status = 'approved' and not paused and public.plan_has_requests(plan, plan_until)) then
    raise exception 'request_closed' using errcode = 'P0001';
  end if;
  -- A light brake on floods: at most 30 requests an hour per photographer.
  if (select count(*) from requests where creator_id = p_creator and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate' using errcode = 'P0001';
  end if;
  insert into requests (creator_id, name, contact, event_date, package, message)
  values (p_creator, btrim(left(p_name, 80)), btrim(left(p_contact, 120)), p_date, btrim(left(coalesce(p_package, ''), 120)), btrim(left(coalesce(p_message, ''), 1500)));
  insert into profile_daily (profile_id, day, kind, n) values (p_creator, current_date, 'request', 1)
  on conflict (profile_id, day, kind) do update set n = profile_daily.n + 1;
end $$;
revoke all on function public.send_request(uuid, text, text, date, text, text) from public;
grant execute on function public.send_request(uuid, text, text, date, text, text) to anon, authenticated;

-- Client reviews: anyone can write one; it shows on the profile once an admin approves it.
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  creator_id  uuid not null references public.profiles (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  rating      smallint not null check (rating between 1 and 5),
  body        text not null check (char_length(body) between 10 and 1000),
  status      text not null default 'pending' check (status in ('pending', 'approved')),
  created_at  timestamptz not null default now()
);
create index if not exists reviews_creator_idx on public.reviews (creator_id, status, created_at desc);

create or replace function public.send_review(p_creator uuid, p_name text, p_rating int, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = p_creator and status = 'approved' and not paused) then
    raise exception 'review_closed' using errcode = 'P0001';
  end if;
  -- A brake on floods: at most 10 reviews waiting for one photographer at a time.
  if (select count(*) from reviews where creator_id = p_creator and status = 'pending') >= 10 then
    raise exception 'rate' using errcode = 'P0001';
  end if;
  insert into reviews (creator_id, name, rating, body)
  values (p_creator, btrim(left(p_name, 60)), p_rating, btrim(left(p_body, 1000)));
end $$;
revoke all on function public.send_review(uuid, text, int, text) from public;
grant execute on function public.send_review(uuid, text, int, text) to anon, authenticated;

-- Drag-to-reorder: positions follow the order of ids; only the caller's works move.
create or replace function public.reorder_works(ids uuid[]) returns void
language sql security invoker set search_path = public as $$
  update works w set position = o.ord - 1
  from unnest(ids) with ordinality as o(id, ord)
  where w.id = o.id and w.creator_id = auth.uid();
$$;

revoke all on function public.track_profile(uuid, text) from public;
grant execute on function public.track_profile(uuid, text) to anon, authenticated;
grant execute on function public.reorder_works(uuid[]) to authenticated;

-- ───────────────────────────────────────────────────────────── row-level security

alter table public.profiles enable row level security;
alter table public.works    enable row level security;

drop policy if exists "profiles: public reads approved" on public.profiles;
create policy "profiles: public reads approved" on public.profiles for select
  using ((status = 'approved' and not paused) or id = auth.uid() or public.is_admin());

drop policy if exists "profiles: owner updates" on public.profiles;
create policy "profiles: owner updates" on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
-- no insert policy: rows are created by handle_new_user(); deletes cascade from auth.users

drop policy if exists "works: public reads live" on public.works;
create policy "works: public reads live" on public.works for select
  using (
    creator_id = auth.uid()
    or public.is_admin()
    or (not hidden and not review and exists (select 1 from public.profiles p where p.id = creator_id and p.status = 'approved' and not p.paused))
  );

drop policy if exists "works: owner inserts" on public.works;
create policy "works: owner inserts" on public.works for insert
  with check (creator_id = auth.uid() and hidden = false);

drop policy if exists "works: owner or admin updates" on public.works;
create policy "works: owner or admin updates" on public.works for update
  using (creator_id = auth.uid() or public.is_admin())
  with check (creator_id = auth.uid() or public.is_admin());

drop policy if exists "works: owner deletes" on public.works;
create policy "works: owner deletes" on public.works for delete
  using (creator_id = auth.uid() or public.is_admin());

-- ───────────────────────────────────────────────────────────── storage

-- Public bucket: files are readable by URL; paths start with the owner's id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 20971520,
        array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media: owner uploads" on storage.objects;
create policy "media: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "media: owner updates" on storage.objects;
create policy "media: owner updates" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "media: owner or admin deletes" on storage.objects;
create policy "media: owner or admin deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Statistics and requests: each photographer sees only their own.
alter table public.profile_daily enable row level security;
drop policy if exists "daily: owner reads" on public.profile_daily;
create policy "daily: owner reads" on public.profile_daily for select
  using (profile_id = auth.uid() or public.is_admin());

alter table public.requests enable row level security;
drop policy if exists "requests: owner reads" on public.requests;
create policy "requests: owner reads" on public.requests for select
  using (creator_id = auth.uid() or public.is_admin());
drop policy if exists "requests: owner updates" on public.requests;
create policy "requests: owner updates" on public.requests for update
  using (creator_id = auth.uid()) with check (creator_id = auth.uid());
drop policy if exists "requests: owner deletes" on public.requests;
create policy "requests: owner deletes" on public.requests for delete
  using (creator_id = auth.uid() or public.is_admin());

-- Reviews: approved ones are public; the admin sees and moderates the rest.
alter table public.reviews enable row level security;
drop policy if exists "reviews: public reads approved" on public.reviews;
create policy "reviews: public reads approved" on public.reviews for select
  using (status = 'approved' or public.is_admin());
drop policy if exists "reviews: admin updates" on public.reviews;
create policy "reviews: admin updates" on public.reviews for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "reviews: admin deletes" on public.reviews;
create policy "reviews: admin deletes" on public.reviews for delete
  using (public.is_admin());

-- ───────────────────────────────────────────────────────────── API access
-- Newer Supabase projects don't give the website's roles access to tables made
-- in SQL. Row-level security above still decides which rows each person sees.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.works to anon, authenticated;
grant update on public.profiles to authenticated;
grant select, insert, update, delete on public.works to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
-- Supabase grants everything on new tables by default; narrow these two.
revoke all on public.profile_daily, public.requests, public.reviews from anon, authenticated;
grant select on public.profile_daily to authenticated;
grant select, delete on public.requests to authenticated;
grant update (status) on public.requests to authenticated;
grant select on public.reviews to anon, authenticated;
grant update (status), delete on public.reviews to authenticated;

-- ───────────────────────────────────────────────────────────── email alerts
-- The database tells the website (api/notify) when something needs an email;
-- the website sends it through Resend. The shared secret stays in the private
-- schema, which the website's visitors can't read. Read it once with
--   select value from private.settings where key = 'notify_secret';
-- and save it in Vercel as NOTIFY_SECRET.
alter table public.profiles add column if not exists email_alerts boolean not null default true;

do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net not available: emails are off'; end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.settings (key text primary key, value text not null);
revoke all on private.settings from public, anon, authenticated;
insert into private.settings values ('notify_url', 'https://www.photohub.ge/api/notify') on conflict (key) do nothing;
insert into private.settings values ('notify_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (key) do nothing;

create or replace function private.notify(payload jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  select value into v_url from private.settings where key = 'notify_url';
  select value into v_secret from private.settings where key = 'notify_secret';
  if v_url is null or v_secret is null or coalesce(payload->>'to', '') in ('', '[]', 'null') then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using v_url, payload, jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret);
exception when others then
  -- An email must never stop a request, a review or a profile from being saved.
  raise notice 'notify failed: %', sqlerrm;
end $$;

create or replace function private.admin_emails() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(u.email), '[]') from profiles p join auth.users u on u.id = p.id
  where p.is_admin and u.email is not null;
$$;

-- New client request → the photographer.
create or replace function private.on_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare p profiles; v_email text;
begin
  select * into p from profiles where id = new.creator_id;
  select email into v_email from auth.users where id = new.creator_id;
  if p.email_alerts and v_email is not null then
    perform private.notify(jsonb_build_object('kind', 'request', 'to', jsonb_build_array(v_email),
      'photographer', coalesce(nullif(p.name_ka, ''), p.name_en), 'client', new.name, 'contact', new.contact,
      'date', new.event_date, 'package', new.package, 'message', new.message));
  end if;
  return null;
end $$;
drop trigger if exists notify_request on public.requests;
create trigger notify_request after insert on public.requests for each row execute function private.on_request();

-- A photo the upload check flagged → the admins, to publish or hide it.
create or replace function private.on_flagged_work() returns trigger
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  if new.review then
    select * into p from profiles where id = new.creator_id;
    perform private.notify(jsonb_build_object('kind', 'photo_review', 'to', private.admin_emails(),
      'photographer', coalesce(nullif(p.name_ka, ''), p.name_en), 'slug', p.slug));
  end if;
  return null;
end $$;
drop trigger if exists notify_flagged_work on public.works;
create trigger notify_flagged_work after insert on public.works for each row execute function private.on_flagged_work();

-- New review → the admins.
create or replace function private.on_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  select * into p from profiles where id = new.creator_id;
  perform private.notify(jsonb_build_object('kind', 'review', 'to', private.admin_emails(),
    'photographer', coalesce(nullif(p.name_ka, ''), p.name_en), 'slug', p.slug, 'client', new.name, 'rating', new.rating, 'message', new.body));
  return null;
end $$;
drop trigger if exists notify_review on public.reviews;
create trigger notify_review after insert on public.reviews for each row execute function private.on_review();

-- Profile sent for review → the admins. Approved or rejected → the photographer.
create or replace function private.on_profile_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  if new.status is not distinct from old.status or new.is_admin then return null; end if;
  if new.status = 'pending' then
    perform private.notify(jsonb_build_object('kind', 'profile', 'to', private.admin_emails(),
      'photographer', coalesce(nullif(new.name_ka, ''), new.name_en), 'slug', new.slug));
  elsif new.status in ('approved', 'rejected') then
    -- Published straight away (no review): the admins still hear about the new page.
    if new.status = 'approved' and new.submitted_at is distinct from old.submitted_at then
      perform private.notify(jsonb_build_object('kind', 'profile', 'to', private.admin_emails(),
        'photographer', coalesce(nullif(new.name_ka, ''), new.name_en), 'slug', new.slug));
    end if;
    select email into v_email from auth.users where id = new.id;
    if v_email is not null then
      perform private.notify(jsonb_build_object('kind', new.status, 'to', jsonb_build_array(v_email),
        'photographer', coalesce(nullif(new.name_ka, ''), new.name_en), 'slug', new.slug, 'message', new.review_note));
    end if;
  end if;
  return null;
end $$;
drop trigger if exists notify_profile_status on public.profiles;
create trigger notify_profile_status after update of status on public.profiles for each row execute function private.on_profile_status();

-- ───────────────────────────────────────────────────────────── payments (BOG)
-- A photographer starts a payment here (the price is set by the database, never
-- by the browser); api/pay/* creates the BOG order and, once BOG confirms it,
-- calls pay_complete(), which switches the plan on. The api/* functions prove
-- who they are with the same private secret as the email alerts (NOTIFY_SECRET).
create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid references public.profiles (id) on delete set null,
  plan         text not null check (plan in ('standard', 'pro', 'max', 'studio')),
  period       text not null check (period in ('month', 'year')),
  amount       numeric(10, 2) not null check (amount > 0),
  intro        boolean not null default false,
  status       text not null default 'created' check (status in ('created', 'completed', 'rejected', 'refunded')),
  bog_order_id text unique,
  plan_until   date,
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
-- The table may predate Standard: widen its plan check.
alter table public.payments drop constraint if exists payments_plan_check;
alter table public.payments add constraint payments_plan_check check (plan in ('standard', 'pro', 'max', 'studio'));
create index if not exists payments_profile_idx on public.payments (profile_id, created_at desc);
alter table public.payments enable row level security;
drop policy if exists "payments: owner reads" on public.payments;
create policy "payments: owner reads" on public.payments for select
  using (profile_id = auth.uid() or public.is_admin());
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;

create or replace function public.plan_price(p_plan text, p_period text) returns numeric
language sql immutable as $$
  select case p_plan || '/' || p_period
    when 'standard/month' then 10 when 'standard/year' then 100
    when 'pro/month' then 39 when 'pro/year' then 390
    when 'max/month' then 149 when 'max/year' then 1490
    when 'studio/month' then 99 when 'studio/year' then 990 end::numeric;
$$;

create or replace function private.server_ok(p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_secret, '') <> '' and p_secret = (select value from private.settings where key = 'notify_secret');
$$;

-- The photographer, from the browser: start a payment. Returns its id and amount.
create or replace function public.pay_create(p_plan text, p_period text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p profiles; v_amount numeric; v_intro boolean := false; v_id uuid;
begin
  select * into p from profiles where id = auth.uid();
  if p.id is null then raise exception 'session' using errcode = 'P0001'; end if;
  v_amount := public.plan_price(p_plan, p_period);
  if v_amount is null then raise exception 'bad_plan' using errcode = 'P0001'; end if;
  -- No stepping down while a bigger plan is running (it would cut it short).
  if p.plan_until >= current_date and public.plan_rank(p_plan) < public.plan_rank(p.plan) then raise exception 'downgrade' using errcode = 'P0001'; end if;
  -- Max: a few places per genre. Renewing your own Max is always allowed.
  if p_plan = 'max' and not (p.plan = 'max' and p.plan_until >= current_date) and public.max_seats_left(p.role) <= 0 then
    raise exception 'max_full' using errcode = 'P0001';
  end if;
  if (select count(*) from payments where profile_id = p.id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate' using errcode = 'P0001';
  end if;
  -- The 10 ₾ first month of Pro (the price of Standard): once per photographer, for the first 50.
  if p_plan = 'pro' and p_period = 'month' and not p.intro_offer and public.intro_offers_left() > 0
     and not exists (select 1 from payments where profile_id = p.id and status = 'completed') then
    v_amount := 10; v_intro := true;
  end if;
  insert into payments (profile_id, plan, period, amount, intro) values (p.id, p_plan, p_period, v_amount, v_intro) returning id into v_id;
  return jsonb_build_object('id', v_id, 'amount', v_amount, 'intro', v_intro, 'plan', p_plan, 'period', p_period);
end $$;
revoke all on function public.pay_create(text, text) from public;
grant execute on function public.pay_create(text, text) to authenticated;

alter table public.payments add column if not exists consent_at timestamptz;
alter table public.payments add column if not exists consent_terms text;
alter table public.payments add column if not exists consent_lang text;

-- The site calls this one: the same as pay_create, and it keeps the consent on the payment.
-- The time is the database's own, not the browser's.
create or replace function public.pay_create(p_plan text, p_period text, p_terms text, p_lang text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if p_terms is null or p_terms !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'consent' using errcode = 'P0001'; end if;
  v := public.pay_create(p_plan, p_period);
  update payments set consent_at = now(), consent_terms = p_terms,
         consent_lang = case when p_lang in ('ka', 'en') then p_lang else null end
   where id = (v->>'id')::uuid and profile_id = auth.uid();
  return v;
end $$;
revoke all on function public.pay_create(text, text, text, text) from public;
grant execute on function public.pay_create(text, text, text, text) to authenticated;

-- The server: read a payment.
create or replace function public.pay_get(p_secret text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r payments;
begin
  if not private.server_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from payments where id = p_id;
  if r.id is null then return null; end if;
  return to_jsonb(r);
end $$;

-- The server: remember the BOG order made for a payment.
create or replace function public.pay_attach(p_secret text, p_id uuid, p_order text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.server_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  update payments set bog_order_id = p_order where id = p_id and status = 'created' and bog_order_id is null;
  if not found then raise exception 'pay_state' using errcode = 'P0001'; end if;
end $$;

-- The server, after asking BOG itself: record the outcome and switch the plan on.
create or replace function public.pay_complete(p_secret text, p_id uuid, p_order text, p_status text, p_amount numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r payments; p profiles; v_from date; v_until date;
begin
  if not private.server_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from payments where id = p_id for update;
  if r.id is null or r.bog_order_id is distinct from p_order then raise exception 'pay_unknown' using errcode = 'P0001'; end if;

  if p_status = 'completed' then
    if r.status = 'completed' then return jsonb_build_object('status', 'completed', 'plan_until', r.plan_until); end if;
    if r.status <> 'created' then raise exception 'pay_state' using errcode = 'P0001'; end if;
    if coalesce(p_amount, 0) < r.amount then raise exception 'pay_amount' using errcode = 'P0001'; end if;
    select * into p from profiles where id = r.profile_id for update;
    if p.id is null then raise exception 'pay_unknown' using errcode = 'P0001'; end if;
    -- Same plan still running: add the time to its end. Otherwise start today; when
    -- moving up from a running plan, its unused days carry over at their value
    -- (e.g. 10 days of Pro at 19 ₾ become 3 days of Max at 49 ₾).
    v_from := case
      when p.plan = r.plan and p.plan_until >= current_date then p.plan_until
      when p.plan in ('standard', 'pro', 'max', 'studio') and coalesce(p.studio_lead, p.id) = p.id
           and p.plan_until > current_date and public.plan_price(r.plan, 'month') > 0 then
        current_date + floor((p.plan_until - current_date) * public.plan_price(p.plan, 'month') / public.plan_price(r.plan, 'month'))::int
      else current_date end;
    v_until := (v_from + case r.period when 'year' then interval '1 year' else interval '1 month' end)::date;
    update profiles set plan = r.plan, plan_until = v_until, intro_offer = intro_offer or r.intro,
      studio_lead = case when r.plan = 'studio' then p.id end where id = p.id;
    if r.plan = 'studio' then
      -- The team runs on the owner's dates.
      update profiles set plan = 'studio', plan_until = v_until where studio_lead = p.id and id <> p.id;
    elsif p.studio_lead = p.id then
      -- The owner moved to another plan: the team's places end with it.
      update profiles set plan = 'free', plan_until = null, studio_lead = null where studio_lead = p.id and id <> p.id;
    end if;
    update payments set status = 'completed', paid_at = now(), plan_until = v_until where id = r.id;
    perform private.notify(jsonb_build_object('kind', 'paid', 'to', (select jsonb_build_array(email) from auth.users where id = p.id),
      'photographer', coalesce(nullif(p.name_ka, ''), p.name_en), 'plan', r.plan, 'period', r.period, 'amount', r.amount, 'until', v_until, 'auto', r.auto));
    perform private.notify(jsonb_build_object('kind', 'sale', 'to', private.admin_emails(),
      'photographer', coalesce(nullif(p.name_ka, ''), p.name_en), 'slug', p.slug, 'plan', r.plan, 'period', r.period, 'amount', r.amount, 'until', v_until));
    return jsonb_build_object('status', 'completed', 'plan_until', v_until);
  elsif p_status = 'rejected' and r.status = 'created' then
    update payments set status = 'rejected' where id = r.id;
  elsif p_status = 'refunded' and r.status = 'completed' then
    -- The plan is left as it is: an admin decides what a refund changes.
    update payments set status = 'refunded' where id = r.id;
  end if;
  return jsonb_build_object('status', (select status from payments where id = r.id));
end $$;
revoke all on function public.pay_get(text, uuid) from public;
revoke all on function public.pay_attach(text, uuid, text) from public;
revoke all on function public.pay_complete(text, uuid, text, text, numeric) from public;
grant execute on function public.pay_get(text, uuid) to anon, authenticated;
grant execute on function public.pay_attach(text, uuid, text) to anon, authenticated;
grant execute on function public.pay_complete(text, uuid, text, text, numeric) to anon, authenticated;

-- A name and one visible photo are enough: the page is listed as soon as a photo arrives
-- (or a held photo is published), without opening the dashboard again.
create or replace function private.list_on_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.hidden and not new.review then
    update public.profiles set status = 'approved', submitted_at = now(), reviewed_at = now()
    where id = new.creator_id and status = 'draft' and coalesce(nullif(name_ka, ''), nullif(name_en, '')) is not null;
  end if;
  return null;
end $$;
drop trigger if exists list_on_photo on public.works;
create trigger list_on_photo after insert or update of hidden, review on public.works
  for each row execute function private.list_on_photo();

-- Pages that already have a name and a photo but were still waiting: list them now.
update public.profiles p set status = 'approved', submitted_at = now(), reviewed_at = now()
where p.status = 'draft' and coalesce(nullif(p.name_ka, ''), nullif(p.name_en, '')) is not null
  and exists (select 1 from public.works w where w.creator_id = p.id and not w.hidden and not w.review);

-- ───────────────────────────────────────────────────────────── first admin
-- After you sign up with your own email, make that account an admin:
--   update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'you@example.com');

-- While pages go live without review, anything still waiting is published too.
update public.profiles set status = 'approved', reviewed_at = now()
where status = 'pending' and public.auto_approve();

-- ───────────────────────────────────────────────────────── plan reminders
-- Every morning: photographers whose paid plan ends within 3 days get one email
-- with a button to renew. pg_cron runs it; without pg_cron nothing breaks.
create or replace function private.plan_reminders() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in
    select p.id, p.slug, p.plan, p.plan_until, coalesce(nullif(p.name_ka, ''), p.name_en) as who, u.email
    from profiles p join auth.users u on u.id = p.id
    where p.plan in ('standard', 'pro', 'max', 'studio') and coalesce(p.studio_lead, p.id) = p.id
      and p.plan_until between current_date and current_date + 3
      and p.plan_reminded_for is distinct from p.plan_until
      and u.email is not null
  loop
    perform private.notify(jsonb_build_object('kind', 'plan_ending', 'to', jsonb_build_array(r.email),
      'photographer', r.who, 'plan', r.plan, 'until', r.plan_until, 'days', r.plan_until - current_date, 'slug', r.slug));
    update profiles set plan_reminded_for = r.plan_until where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.plan_reminders() from public, anon, authenticated;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'photohub-plan-reminders';
  -- 06:05 UTC = 10:05 in Tbilisi.
  perform cron.schedule('photohub-plan-reminders', '5 6 * * *', 'select private.plan_reminders()');
exception when others then raise notice 'pg_cron not available: plan reminders are off (%)', sqlerrm;
end $$;

-- ───────────────────────────────────────────── automatic renewals (BOG saved card)
-- When a photographer pays by hand, the bank is asked to keep the card for automatic
-- charges (api/pay/create.js). Once a day the database wakes api/pay/renew, which
-- charges the card of every plan that ends today or tomorrow. BOG charges the same
-- amount, plan and period as the payment the card was saved on. Five tries per
-- period, one a day; after the fifth failure an email asks to pay by hand. Cancelling in the
-- dashboard (auto_renew = false) stops it.
alter table public.payments add column if not exists card_saved boolean not null default false;
alter table public.payments add column if not exists auto boolean not null default false;
alter table public.payments add column if not exists parent_order text;
alter table public.payments add column if not exists for_until date;

-- The server: the bank keeps this payment's card for automatic charges.
create or replace function public.pay_saved(p_secret text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.server_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  update payments set card_saved = true where id = p_id and status = 'created' and not auto;
end $$;

-- The payment a profile's plan renews from: its latest payment made by hand, if the
-- card was kept on it, it wasn't the 10 ₾ first month, and it is for the plan running now.
create or replace function private.renewal_source(p_profile uuid) returns payments
language sql stable security definer set search_path = public as $$
  select r.* from payments r join profiles p on p.id = r.profile_id
  where r.id = (select id from payments where profile_id = p_profile and status = 'completed' and not auto
                order by paid_at desc nulls last, created_at desc limit 1)
    and r.card_saved and not r.intro and r.plan = p.plan and r.bog_order_id is not null;
$$;
revoke all on function private.renewal_source(uuid) from public, anon, authenticated;

-- The server, once a day: start the charges that are due. Returns [{ id, parent_order }].
create or replace function public.pay_due(p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p record; src payments; v_id uuid; v_out jsonb := '[]';
begin
  if not private.server_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  for p in
    select id, plan_until from profiles
    where auto_renew and plan in ('standard', 'pro', 'max', 'studio') and coalesce(studio_lead, id) = id
      and plan_until between current_date - 3 and current_date + 1
  loop
    src := private.renewal_source(p.id);
    continue when src.id is null;
    -- once per period: not after a charge went through, not while one is still waiting, not after five tries (one a day)
    continue when exists (select 1 from payments where profile_id = p.id and auto and for_until = p.plan_until and status = 'completed');
    continue when exists (select 1 from payments where profile_id = p.id and auto and for_until = p.plan_until and status = 'created' and created_at > now() - interval '20 hours');
    continue when (select count(*) from payments where profile_id = p.id and auto and for_until = p.plan_until) >= 5;
    insert into payments (profile_id, plan, period, amount, intro, auto, parent_order, for_until)
    values (p.id, src.plan, src.period, src.amount, false, true, src.bog_order_id, p.plan_until)
    returning id into v_id;
    v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_id, 'parent_order', src.bog_order_id));
  end loop;
  return v_out;
end $$;


-- ── Studio: one payment, up to three photographers ─────────────────────────────
-- The owner buys Studio, copies an invite link and sends it; a colleague with their own
-- account opens it and joins. Each keeps their own page; the team shares the owner's dates.

create or replace function private.studio_owner() returns profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid() and plan = 'studio' and plan_until >= current_date and studio_lead = id;
$$;
revoke all on function private.studio_owner() from public, anon, authenticated;

-- The owner: the invite code (made on first ask) and the team.
create or replace function public.studio_team() returns jsonb
language plpgsql security definer set search_path = public as $$
declare o profiles; me profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'session' using errcode = 'P0001'; end if;
  -- A member: whose team they are on.
  if me.studio_lead is not null and me.studio_lead <> me.id and me.plan = 'studio' and me.plan_until >= current_date then
    return jsonb_build_object('role', 'member', 'owner', (select jsonb_build_object('name', coalesce(nullif(name_ka, ''), name_en), 'slug', slug) from profiles where id = me.studio_lead));
  end if;
  o := private.studio_owner();
  if o.id is null then return jsonb_build_object('role', 'none'); end if;
  if o.studio_code is null then
    update profiles set studio_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 18) where id = o.id returning * into o;
  end if;
  return jsonb_build_object('role', 'owner', 'code', o.studio_code, 'seats', 3, 'until', o.plan_until,
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', coalesce(nullif(name_ka, ''), name_en), 'slug', slug) order by name_ka)
      from profiles where studio_lead = o.id and id <> o.id), '[]'));
end $$;

-- The owner: a new link (the old one stops working).
create or replace function public.studio_new_code() returns text
language plpgsql security definer set search_path = public as $$
declare o profiles; c text;
begin
  o := private.studio_owner();
  if o.id is null then raise exception 'not_studio' using errcode = 'P0001'; end if;
  c := substr(replace(gen_random_uuid()::text, '-', ''), 1, 18);
  update profiles set studio_code = c where id = o.id;
  return c;
end $$;

-- Anyone with the link: whose Studio it is and whether there is a place (shown before joining).
create or replace function public.studio_invite(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', coalesce(nullif(o.name_ka, ''), o.name_en), 'slug', o.slug,
    'free', 2 - (select count(*) from profiles m where m.studio_lead = o.id and m.id <> o.id))
  from profiles o
  where o.studio_code = p_code and o.plan = 'studio' and o.plan_until >= current_date and o.studio_lead = o.id;
$$;

-- A colleague: join with the link.
create or replace function public.studio_join(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o profiles; me profiles;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'session' using errcode = 'P0001'; end if;
  select * into o from profiles where studio_code = p_code and plan = 'studio' and plan_until >= current_date and studio_lead = id for update;
  if o.id is null then raise exception 'studio_link' using errcode = 'P0001'; end if;
  if o.id = me.id or me.studio_lead = o.id then return jsonb_build_object('ok', true); end if;
  -- A plan of their own still running: joining would throw it away.
  if me.plan <> 'free' and me.plan_until >= current_date then raise exception 'studio_has_plan' using errcode = 'P0001'; end if;
  if (select count(*) from profiles where studio_lead = o.id and id <> o.id) >= 2 then raise exception 'studio_full' using errcode = 'P0001'; end if;
  update profiles set plan = 'studio', plan_until = o.plan_until, studio_lead = o.id where id = me.id;
  perform private.notify(jsonb_build_object('kind', 'studio_joined', 'to', (select jsonb_build_array(email) from auth.users where id = o.id),
    'photographer', coalesce(nullif(o.name_ka, ''), o.name_en), 'member', coalesce(nullif(me.name_ka, ''), me.name_en), 'slug', me.slug));
  return jsonb_build_object('ok', true);
end $$;

-- A member leaves, or the owner takes a member off: that page goes back to Free.
create or replace function public.studio_remove(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m profiles;
begin
  select * into m from profiles where id = coalesce(p_member, auth.uid());
  if m.id is null or m.studio_lead is null or m.studio_lead = m.id then raise exception 'not_member' using errcode = 'P0001'; end if;
  if not (m.id = auth.uid() or m.studio_lead = auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  update profiles set plan = 'free', plan_until = null, studio_lead = null where id = m.id;
end $$;

revoke all on function public.studio_team() from public;
revoke all on function public.studio_new_code() from public;
revoke all on function public.studio_invite(text) from public;
revoke all on function public.studio_join(text) from public;
revoke all on function public.studio_remove(uuid) from public;
grant execute on function public.studio_team() to authenticated;
grant execute on function public.studio_new_code() to authenticated;
grant execute on function public.studio_invite(text) to anon, authenticated;
grant execute on function public.studio_join(text) to authenticated;
grant execute on function public.studio_remove(uuid) to authenticated;

-- The server: the bank refused an automatic charge before making an order (e.g. an expired card).
create or replace function public.pay_fail(p_secret text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.server_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  update payments set status = 'rejected' where id = p_id and auto and status = 'created';
end $$;
revoke all on function public.pay_saved(text, uuid) from public;
revoke all on function public.pay_due(text) from public;
revoke all on function public.pay_fail(text, uuid) from public;
grant execute on function public.pay_saved(text, uuid) to anon, authenticated;
grant execute on function public.pay_due(text) to anon, authenticated;
grant execute on function public.pay_fail(text, uuid) to anon, authenticated;

-- A failed automatic charge: an email each time (see renew_retry / renew_failed in api/notify.js).
create or replace function private.on_payment_rejected() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Every failed try gets an email: tries 1-4 say we try again tomorrow, the fifth asks to pay by hand.
  if new.auto and new.status = 'rejected' and old.status = 'created' then
    perform private.notify(jsonb_build_object('kind',
      case when (select count(*) from payments where profile_id = new.profile_id and auto and for_until = new.for_until) >= 5 then 'renew_failed' else 'renew_retry' end,
      'to', (select jsonb_build_array(email) from auth.users where id = new.profile_id),
      'photographer', (select coalesce(nullif(name_ka, ''), name_en) from profiles where id = new.profile_id),
      'plan', new.plan, 'period', new.period, 'amount', new.amount, 'until', new.for_until));
  end if;
  return null;
end $$;
drop trigger if exists notify_payment_rejected on public.payments;
create trigger notify_payment_rejected after update of status on public.payments
  for each row execute function private.on_payment_rejected();

-- The reminder email: for a plan that renews by itself it says so, with the amount,
-- 3 days before the charge (the day before the plan's last day).
create or replace function private.plan_reminders() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; src payments; v_auto boolean; n integer := 0;
begin
  for r in
    select p.id, p.slug, p.plan, p.plan_until, p.auto_renew, coalesce(nullif(p.name_ka, ''), p.name_en) as who, u.email
    from profiles p join auth.users u on u.id = p.id
    where p.plan in ('standard', 'pro', 'max', 'studio') and p.studio_lead is null
      and p.plan_until between current_date and current_date + 4
      and p.plan_reminded_for is distinct from p.plan_until
      and u.email is not null
  loop
    src := private.renewal_source(r.id);
    v_auto := r.auto_renew and src.id is not null;
    continue when not v_auto and r.plan_until > current_date + 3;
    if v_auto then
      perform private.notify(jsonb_build_object('kind', 'renew_soon', 'to', jsonb_build_array(r.email),
        'photographer', r.who, 'plan', src.plan, 'period', src.period, 'amount', src.amount,
        'date', greatest(r.plan_until - 1, current_date), 'until', r.plan_until));
    else
      perform private.notify(jsonb_build_object('kind', 'plan_ending', 'to', jsonb_build_array(r.email),
        'photographer', r.who, 'plan', r.plan, 'until', r.plan_until, 'days', r.plan_until - current_date, 'slug', r.slug));
    end if;
    update profiles set plan_reminded_for = r.plan_until where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.plan_reminders() from public, anon, authenticated;

-- Wakes api/pay/renew (same address as the emails, same secret).
create or replace function private.renew_tick() returns void
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  select replace(value, '/api/notify', '/api/pay/renew') into v_url from private.settings where key = 'notify_url';
  select value into v_secret from private.settings where key = 'notify_secret';
  if v_url is null or v_secret is null then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 60000)'
    using v_url, '{}'::jsonb, jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret);
end $$;
revoke all on function private.renew_tick() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'photohub-renewals';
  -- 05:15 UTC = 09:15 in Tbilisi.
  perform cron.schedule('photohub-renewals', '15 5 * * *', 'select private.renew_tick()');
exception when others then raise notice 'pg_cron not available: automatic renewals are off (%)', sqlerrm;
end $$;

-- The 10 ₾ first month of Pro is closed: nobody gets it any more.
create or replace function public.intro_offers_left() returns integer
language sql stable security definer set search_path = public as $$
  select 0;
$$;

-- Starting price: 300 ₾ by default. Profiles still on the old 800 ₾ default move to 300.
alter table public.profiles alter column rate set default 300;
update public.profiles set rate = 300 where rate = 800;

-- ───────────────────────────────────────────── newsletter (with consent only)
-- A photographer's yes to newsletters: ticked at sign-up or in the profile settings.
alter table public.profiles add column if not exists newsletter boolean not null default false;

-- The tick at sign-up arrives with the account; copy it onto the new profile.
create or replace function private.newsletter_from_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'newsletter', '') = 'true' then
    update profiles set newsletter = true where id = new.id;
  end if;
  return new;
end $$;
revoke all on function private.newsletter_from_signup() from public, anon, authenticated;
-- named to run after on_auth_user_created, which makes the profile
drop trigger if exists zz_newsletter_on_signup on auth.users;
create trigger zz_newsletter_on_signup after insert on auth.users
  for each row execute function private.newsletter_from_signup();

-- Admin: everyone who said yes, for the mailing tool.
create or replace function public.admin_newsletter()
returns table (email text, name text, plan text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select u.email::text, coalesce(nullif(p.name_ka, ''), p.name_en)::text, p.plan::text, u.created_at
    from profiles p join auth.users u on u.id = p.id
    where p.newsletter and u.email is not null
    order by u.created_at;
end $$;
revoke all on function public.admin_newsletter() from public, anon;
grant execute on function public.admin_newsletter() to authenticated;
