-- Seller profiles: country, sales badges and rewards.
--
-- country: where a seller is based, so buyers can find authors from a country. The list of countries lives in the app;
--   the database only limits the length. Sellers set it themselves in Settings.
-- seller_badges: one row per milestone a seller has reached (1, 10, 50 ... sales). Badges are earned once and stay.
-- seller_rewards: what Etivio owes a seller for reaching a milestone (a physical package at 10,000 sales, for example).
--   Sellers add a delivery address; staff mark it shipped.
-- Both tables are read and written through the server only.

alter table public.profiles add column country text check (char_length(country) <= 60);
grant update (country) on public.profiles to authenticated;

create table public.seller_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  milestone integer not null check (milestone > 0),
  earned_at timestamptz not null default now(),
  primary key (user_id, milestone)
);

create table public.seller_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  milestone integer not null check (milestone > 0),
  reward text not null check (char_length(reward) <= 200),
  -- A physical reward needs a delivery address; the others are handled by staff directly.
  ships boolean not null default false,
  status text not null default 'earned' check (status in ('earned', 'ready', 'shipped')),
  recipient_name text check (char_length(recipient_name) <= 120),
  phone text check (char_length(phone) <= 40),
  address text check (char_length(address) <= 400),
  city text check (char_length(city) <= 80),
  state text check (char_length(state) <= 80),
  country text check (char_length(country) <= 60),
  note text check (char_length(note) <= 500),
  shipped_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, milestone)
);
create index seller_rewards_status_idx on public.seller_rewards (status, created_at);

alter table public.seller_badges enable row level security;
alter table public.seller_rewards enable row level security;
revoke all on public.seller_badges, public.seller_rewards from anon, authenticated;

-- Gives the seller every badge on the ladder their sales have reached and returns the ones that are new, so the caller
-- can send the notice and create the reward once. Sales are paid, settled sales: not free, not refunded, and not a
-- group buy that hasn't filled. Safe to call as often as you like.
create or replace function public.award_seller_badges(p_user uuid, p_ladder integer[])
returns integer[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sales integer;
  v_new integer[];
begin
  select count(*) into v_sales
    from public.payments p
    left join public.orders o on o.id = p.order_id
    left join public.group_buys g on g.id = o.group_buy_id
   where p.instructor_id = p_user and p.status = 'success' and p.amount_minor > 0
     and (g.id is null or g.status = 'filled');

  with added as (
    insert into public.seller_badges (user_id, milestone)
    select p_user, m from unnest(p_ladder) as m where m > 0 and m <= v_sales
    on conflict do nothing
    returning milestone
  )
  select coalesce(array_agg(milestone order by milestone), '{}') into v_new from added;
  return v_new;
end;
$$;
revoke all on function public.award_seller_badges(uuid, integer[]) from public, anon, authenticated;

-- How many sales count toward the ladder (for showing progress).
create or replace function public.seller_sales(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.payments p
    left join public.orders o on o.id = p.order_id
    left join public.group_buys g on g.id = o.group_buy_id
   where p.instructor_id = p_user and p.status = 'success' and p.amount_minor > 0
     and (g.id is null or g.status = 'filled');
$$;
revoke all on function public.seller_sales(uuid) from public, anon, authenticated;
