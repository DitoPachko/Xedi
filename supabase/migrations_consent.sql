-- Consent before paying: when the photographer ticked "I agree to the terms and the privacy
-- policy", and which version of the terms that was. Run once in Supabase → SQL Editor
-- (also part of schema.sql). Safe to run again.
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
