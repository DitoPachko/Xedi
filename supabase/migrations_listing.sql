-- Listing with a name and one photo: run once in Supabase → SQL Editor (also part of schema.sql).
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

