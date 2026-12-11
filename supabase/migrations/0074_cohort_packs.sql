-- Cohort packs: a course or product sold for a fixed intake, with a start date and a limited number of seats.
--
-- cohorts: one intake. An item has at most one OPEN intake at a time; when it ends the seller opens the next.
--   Sales stop when the intake is full, closed by the seller, or its start date has passed.
-- cohort_seats: who holds a seat. A seat is HELD when an order is created (for a short time, so an abandoned checkout
--   frees it) and CONFIRMED when the payment clears. Counting and taking a seat happen under a row lock on the cohort,
--   so two buyers can never take the last one.
-- cohort_waitlist: people who asked to hear when a seat opens on a full intake.
--
-- Everything here is read and written by the server with the service role, after the checks in the app.

create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses (id) on delete cascade,
  product_id uuid references public.products (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  starts_at timestamptz not null,
  seat_limit integer not null check (seat_limit between 1 and 10000),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint cohorts_one_item check ((course_id is not null)::int + (product_id is not null)::int = 1)
);

create unique index cohorts_one_open_course on public.cohorts (course_id) where status = 'open' and course_id is not null;
create unique index cohorts_one_open_product on public.cohorts (product_id) where status = 'open' and product_id is not null;
create index cohorts_course_idx on public.cohorts (course_id) where course_id is not null;
create index cohorts_product_idx on public.cohorts (product_id) where product_id is not null;

create table public.cohort_seats (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  email text not null,
  status text not null default 'held' check (status in ('held', 'confirmed', 'released')),
  held_until timestamptz not null,
  created_at timestamptz not null default now(),
  unique (cohort_id, order_id)
);

create index cohort_seats_cohort_idx on public.cohort_seats (cohort_id, status);
create index cohort_seats_user_idx on public.cohort_seats (user_id) where user_id is not null;

create table public.cohort_waitlist (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  email text not null check (char_length(email) between 3 and 254),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (cohort_id, email)
);

create index cohort_waitlist_cohort_idx on public.cohort_waitlist (cohort_id, created_at);

alter table public.cohorts enable row level security;
alter table public.cohort_seats enable row level security;
alter table public.cohort_waitlist enable row level security;

-- Seats taken right now: confirmed, plus holds that have not run out. `p_except` leaves one order out of the count.
create or replace function public.cohort_seats_taken(p_cohort uuid, p_except uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.cohort_seats s
   where s.cohort_id = p_cohort
     and (p_except is null or s.order_id <> p_except)
     and (s.status = 'confirmed' or (s.status = 'held' and s.held_until > now()));
$$;

-- Takes a seat for an order. Returns 'ok', 'full' or 'closed'. Asking again for the same order renews its hold.
create or replace function public.reserve_cohort_seat(p_cohort uuid, p_order uuid, p_email text, p_user uuid, p_hold_minutes integer default 30)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.cohorts;
begin
  -- The lock is what makes the count below safe: everyone who wants a seat on this cohort waits their turn.
  select * into c from public.cohorts where id = p_cohort for update;
  if not found or c.status <> 'open' or c.starts_at <= now() then
    return 'closed';
  end if;
  if public.cohort_seats_taken(p_cohort, p_order) >= c.seat_limit then
    return 'full';
  end if;
  insert into public.cohort_seats (cohort_id, order_id, user_id, email, status, held_until)
  values (p_cohort, p_order, p_user, p_email, 'held', now() + make_interval(mins => greatest(p_hold_minutes, 1)))
  on conflict (cohort_id, order_id) do update
    set held_until = excluded.held_until,
        user_id = coalesce(excluded.user_id, public.cohort_seats.user_id),
        status = case when public.cohort_seats.status = 'confirmed' then 'confirmed' else 'held' end;
  return 'ok';
end;
$$;

-- Called when an order's payment clears. Confirms each seat the order holds. A hold that ran out in the meantime is
-- taken again if there is still room (the buyer paid, so they get priority over an empty seat); if not, the seat is
-- released and counted as lost so the app can credit the buyer's wallet. Returns the cohorts whose seat was lost.
create or replace function public.confirm_cohort_seats(p_order uuid)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
  c public.cohorts;
  lost uuid[] := '{}';
begin
  for s in select * from public.cohort_seats where order_id = p_order and status = 'held' order by cohort_id loop
    select * into c from public.cohorts where id = s.cohort_id for update;
    if s.held_until > now() or public.cohort_seats_taken(s.cohort_id, p_order) < c.seat_limit then
      update public.cohort_seats set status = 'confirmed' where id = s.id;
    else
      update public.cohort_seats set status = 'released' where id = s.id;
      lost := lost || s.cohort_id;
    end if;
  end loop;
  return lost;
end;
$$;

-- Frees the seats an order holds (a refund, or an order that was cancelled).
create or replace function public.release_cohort_seats(p_order uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.cohort_seats set status = 'released' where order_id = p_order and status <> 'released';
$$;

-- A buyer who paid but lost their seat (the hold ran out and the intake filled) is credited to their wallet.
-- The list below keeps every kind already in use (0060 had dropped session_refund by mistake).
alter table public.wallet_transactions drop constraint wallet_transactions_kind_check;
alter table public.wallet_transactions add constraint wallet_transactions_kind_check check (kind in ('group_refund', 'spend', 'adjustment', 'topup', 'session_refund', 'referral', 'seat_refund'));
create unique index wallet_seat_refund_once on public.wallet_transactions (order_id) where kind = 'seat_refund';

revoke all on function public.cohort_seats_taken(uuid, uuid) from public, anon, authenticated;
revoke all on function public.reserve_cohort_seat(uuid, uuid, text, uuid, integer) from public, anon, authenticated;
revoke all on function public.confirm_cohort_seats(uuid) from public, anon, authenticated;
revoke all on function public.release_cohort_seats(uuid) from public, anon, authenticated;
grant execute on function public.cohort_seats_taken(uuid, uuid) to service_role;
grant execute on function public.reserve_cohort_seat(uuid, uuid, text, uuid, integer) to service_role;
grant execute on function public.confirm_cohort_seats(uuid) to service_role;
grant execute on function public.release_cohort_seats(uuid) to service_role;
