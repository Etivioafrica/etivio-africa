-- Signups by country (white paper plan, step 1).
-- Each account keeps where it signed up from, written once on the server when the account is first confirmed
-- (email link or Google), from Vercel's IP location headers. Never overwritten later.

alter table public.profiles
  add column if not exists signup_country text check (signup_country is null or signup_country ~ '^[A-Z]{2}$'),
  add column if not exists signup_city text check (signup_city is null or char_length(signup_city) <= 80);

-- Private like the other non-public profile fields: only the service role reads them. Column grants on profiles
-- are explicit (0019), so new columns are not visible to anon/authenticated unless granted; make that certain.
revoke select (signup_country, signup_city) on public.profiles from anon, authenticated;

create index if not exists profiles_signup_country_idx on public.profiles (signup_country);

-- Backfill older accounts from their earliest tracked visit that has a country.
update public.profiles p
set signup_country = upper(v.country), signup_city = left(v.city, 80)
from (
  select distinct on (user_id) user_id, country, city
  from public.visits
  where user_id is not null and country ~* '^[a-z]{2}$'
  order by user_id, created_at
) v
where p.signup_country is null and p.id = v.user_id;

-- Signups per country in a period, with how many are still active and how many have paid.
-- Active = signed in, used the app or visited in the last 30 days (profiles.last_seen_at is never written, so it
-- isn't used). Paying = at least one successful payment.
create or replace function public.admin_signups_by_country(p_since timestamptz default null)
returns table (country text, signups bigint, active_30d bigint, paying bigint)
language sql stable security definer
set search_path = public
as $$
  with active as (
    select id from auth.users where last_sign_in_at > now() - interval '30 days'
    union select user_id from public.activity_events where user_id is not null and created_at > now() - interval '30 days'
    union select user_id from public.visits where user_id is not null and created_at > now() - interval '30 days'
  )
  select
    coalesce(p.signup_country, '??') as country,
    count(*) as signups,
    count(*) filter (where p.id in (select id from active)) as active_30d,
    count(*) filter (where exists (select 1 from public.payments pay where pay.user_id = p.id and pay.status = 'success')) as paying
  from public.profiles p
  where p.deleted_at is null and (p_since is null or p.created_at >= p_since)
  group by 1
  order by 2 desc;
$$;

revoke all on function public.admin_signups_by_country(timestamptz) from public, anon, authenticated;
grant execute on function public.admin_signups_by_country(timestamptz) to service_role;
