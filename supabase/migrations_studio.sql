-- Studio payments: let the payments table hold them.
alter table public.payments drop constraint if exists payments_plan_check;
alter table public.payments add constraint payments_plan_check check (plan in ('standard', 'pro', 'max', 'studio'));

-- Studio without asking: run once in Supabase → SQL Editor (also part of schema.sql).
alter table public.profiles add column if not exists studio_code text unique;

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

create or replace function public.plan_price(p_plan text, p_period text) returns numeric
language sql immutable as $$
  select case p_plan || '/' || p_period
    when 'standard/month' then 10 when 'standard/year' then 100
    when 'pro/month' then 39 when 'pro/year' then 390
    when 'max/month' then 149 when 'max/year' then 1490
    when 'studio/month' then 99 when 'studio/year' then 990 end::numeric;
$$;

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
