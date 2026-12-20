-- ხედი / Khedi — database schema, security rules and storage.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Safe to re-run: every statement replaces what it creates.

-- ───────────────────────────────────────────────────────────── tables

create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  is_admin        boolean not null default false,
  slug            text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ka         text not null default '' check (length(name_ka) <= 80),
  name_en         text not null default '' check (length(name_en) <= 80),
  role            text not null default 'portrait' check (role in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone')),
  city            text not null default 'tbilisi' check (length(city) <= 40),
  bio_ka          text not null default '' check (length(bio_ka) <= 600),
  bio_en          text not null default '' check (length(bio_en) <= 600),
  available       boolean not null default true,
  rate            integer not null default 800 check (rate between 0 and 1000000),
  since           integer not null default 2023 check (since between 1950 and 2100),
  response_hours  integer not null default 4 check (response_hours between 1 and 168),
  languages       text[] not null default '{ka,en}',
  phone           text not null default '' check (length(phone) <= 24),
  instagram       text not null default '' check (length(instagram) <= 60),
  contact_email   text not null default '' check (length(contact_email) <= 120),
  avatar_path     text,
  cover_work_id   uuid,
  packages        jsonb not null default '[]',
  gear            jsonb not null default '[]',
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
delete from public.works where kind <> 'photo';
alter table public.works drop constraint if exists works_kind_check;
alter table public.works add constraint works_kind_check check (kind = 'photo');
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'portrait' where role not in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone');
alter table public.profiles alter column role set default 'portrait';
alter table public.profiles add constraint profiles_role_check check (role in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone'));

-- A story: 3–20 of the photographer's own works, in order, with a title and intro.
create table if not exists public.stories (
  id          uuid primary key default gen_random_uuid(),
  creator_id  uuid not null references public.profiles (id) on delete cascade,
  title_ka    text not null default '' check (length(title_ka) <= 120),
  title_en    text not null default '' check (length(title_en) <= 120),
  text_ka     text not null default '' check (length(text_ka) <= 1200),
  text_en     text not null default '' check (length(text_en) <= 1200),
  work_ids    uuid[] not null default '{}' check (cardinality(work_ids) <= 20),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stories_creator_position on public.stories (creator_id, position);
create index if not exists profiles_status on public.profiles (status);

-- ───────────────────────────────────────────────────────────── helpers

-- security definer so policies can ask "is this user an admin?" without
-- running into the profiles policies themselves.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

-- New account → empty creator profile, filled from the sign-up form.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  n text := left(coalesce(new.raw_user_meta_data ->> 'name', ''), 80);
  r text := coalesce(new.raw_user_meta_data ->> 'role', 'portrait');
begin
  if r not in ('wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone') then r := 'portrait'; end if;
  insert into profiles (id, slug, name_ka, name_en, role, contact_email)
  values (
    new.id,
    'u-' || left(replace(new.id::text, '-', ''), 10),     -- replaced by a name slug on first sign-in
    case when n ~ '[ა-ჰ]' then n else '' end,
    case when n ~ '[ა-ჰ]' then '' else n end,
    r,
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Creators edit their own profile, but can't approve themselves, make
-- themselves admin or touch the counters. Only one status change is theirs:
-- draft / rejected → pending (submit for review).
-- Runs as the caller: the rules apply to app users (anon, authenticated);
-- the SQL editor, service role and track_profile() are not limited.
create or replace function public.guard_profile() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  new.updated_at := now();
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if public.is_admin() then
    if new.status is distinct from old.status then new.reviewed_at := now(); end if;
    return new;
  end if;

  new.is_admin      := old.is_admin;
  new.views         := old.views;
  new.phone_reveals := old.phone_reveals;
  new.review_note   := old.review_note;
  new.reviewed_at   := old.reviewed_at;
  new.submitted_at  := old.submitted_at;

  if new.status is distinct from old.status then
    if new.status = 'pending' and old.status in ('draft', 'rejected') then
      new.submitted_at := now();
      new.review_note  := null;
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
  new.full_path  := old.full_path;
  new.thumb_path := old.thumb_path;
  return new;
end $$;

drop trigger if exists guard_work on public.works;
create trigger guard_work before update on public.works
  for each row execute function public.guard_work();

-- Views and phone-number reveals, counted only for live profiles and
-- never for the creator looking at their own page.
create or replace function public.track_profile(p_id uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not distinct from p_id then return; end if;
  if p_kind = 'view' then
    update profiles set views = views + 1 where id = p_id and status = 'approved';
  elsif p_kind = 'phone' then
    update profiles set phone_reveals = phone_reveals + 1 where id = p_id and status = 'approved';
  end if;
end $$;

-- Drag-to-reorder: positions follow the order of ids; only the caller's works move.
-- Stories: keep only the owner's own works, in order, without repeats; need a
-- title and at least 3 photos. The owner can't hand a story to someone else.
create or replace function public.guard_story() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then return new; end if;
  if tg_op = 'UPDATE' then new.creator_id := old.creator_id; new.created_at := old.created_at; end if;
  new.work_ids := coalesce((
    select array_agg(id order by ord) from (
      select distinct on (u.id) u.id, u.ord
      from unnest(new.work_ids) with ordinality as u(id, ord)
      join works w on w.id = u.id and w.creator_id = new.creator_id
      order by u.id, u.ord
    ) x
  ), '{}');
  if btrim(new.title_ka) = '' and btrim(new.title_en) = '' then
    raise exception 'story needs a title' using errcode = '23514';
  end if;
  if cardinality(new.work_ids) < 3 then
    raise exception 'story needs 3-20 own works' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists guard_story on public.stories;
create trigger guard_story before insert or update on public.stories
  for each row execute function public.guard_story();

-- A deleted work leaves every story it was in. (Runs as the table owner, so the
-- 3-photo minimum above doesn't block deleting a work; a story left with fewer
-- than 3 visible works is simply not shown.)
create or replace function public.forget_work() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update stories set work_ids = array_remove(work_ids, old.id)
  where creator_id = old.creator_id and old.id = any (work_ids);
  return old;
end $$;

drop trigger if exists forget_work on public.works;
create trigger forget_work after delete on public.works
  for each row execute function public.forget_work();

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
alter table public.stories  enable row level security;

drop policy if exists "profiles: public reads approved" on public.profiles;
create policy "profiles: public reads approved" on public.profiles for select
  using (status = 'approved' or id = auth.uid() or public.is_admin());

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
    or (not hidden and exists (select 1 from public.profiles p where p.id = creator_id and p.status = 'approved'))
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

drop policy if exists "stories: public reads live" on public.stories;
create policy "stories: public reads live" on public.stories for select
  using (
    creator_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.profiles p where p.id = creator_id and p.status = 'approved')
  );

drop policy if exists "stories: owner inserts" on public.stories;
create policy "stories: owner inserts" on public.stories for insert
  with check (creator_id = auth.uid());

drop policy if exists "stories: owner or admin updates" on public.stories;
create policy "stories: owner or admin updates" on public.stories for update
  using (creator_id = auth.uid() or public.is_admin())
  with check (creator_id = auth.uid() or public.is_admin());

drop policy if exists "stories: owner or admin deletes" on public.stories;
create policy "stories: owner or admin deletes" on public.stories for delete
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

-- ───────────────────────────────────────────────────────────── first admin
-- After you sign up with your own email, make that account an admin:
--   update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'you@example.com');
