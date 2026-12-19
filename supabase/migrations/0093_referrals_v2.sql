-- Step 10 of the whitepaper roadmap: the referral program, extended. Everything from 0060 stays (invite links,
-- first-purchase reward, friend cash back, the "referrals" switch); this adds:
--   * referral_clicks: each visit through an invite link, for the funnel (clicks > signups > paid > credit).
--   * referral_devices: a random device id (cookie) seen for each account, to spot self-referrals on one device.
--   * referral_rewards: every reward is written here first as pending, then released into the wallet after a hold
--     (platform_settings.referral_hold_days), so a refund inside the window cancels it before anyone is paid.
--   * Refund clawback: a refunded payment voids pending rewards on it, and takes paid ones back from the wallet.
--   * Fraud checks: same person by email alias, same device, same card, or the inviter buying from the tutor they
--     invited. A flagged reward is kept as void with the reason, for Admin > Referrals.
--   * Tutor referrals: inviting someone who then sells earns the inviter tutor_referral_percent of each sale in the
--     tutor's first tutor_referral_days of selling, paid from Etivio's fee (never more than the fee; the tutor's
--     earnings are untouched).
-- New tables are read and written with the service role only.

alter table public.platform_settings
  add column if not exists referral_hold_days smallint not null default 7 check (referral_hold_days between 0 and 60),
  add column if not exists tutor_referral_percent numeric(5, 2) not null default 5 check (tutor_referral_percent between 0 and 50),
  add column if not exists tutor_referral_days smallint not null default 90 check (tutor_referral_days between 1 and 365);

alter table public.orders add column if not exists card_signature text;
create index if not exists orders_card_signature_idx on public.orders (card_signature) where card_signature is not null;

create table if not exists public.referral_clicks (
  id bigserial primary key,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  device text,
  country text,
  source text,
  created_at timestamptz not null default now()
);
create index if not exists referral_clicks_inviter_idx on public.referral_clicks (inviter_id, created_at desc);
create index if not exists referral_clicks_created_idx on public.referral_clicks (created_at desc);

create table if not exists public.referral_devices (
  user_id uuid not null references public.profiles (id) on delete cascade,
  device text not null check (char_length(device) between 8 and 64),
  last_seen timestamptz not null default now(),
  primary key (user_id, device)
);
create index if not exists referral_devices_device_idx on public.referral_devices (device);

create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('purchase', 'cashback', 'tutor_sale')),
  user_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  amount_minor integer not null check (amount_minor >= 0),
  clawed_minor integer not null default 0 check (clawed_minor >= 0),
  currency text not null default 'NGN',
  status text not null default 'pending' check (status in ('pending', 'paid', 'void')),
  void_reason text,
  release_at timestamptz not null default now(),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists referral_rewards_once on public.referral_rewards (kind, friend_id) where kind in ('purchase', 'cashback');
create unique index if not exists referral_rewards_payment_once on public.referral_rewards (payment_id) where kind = 'tutor_sale';
create index if not exists referral_rewards_user_idx on public.referral_rewards (user_id, status);
create index if not exists referral_rewards_release_idx on public.referral_rewards (release_at) where status = 'pending';
create index if not exists referral_rewards_order_idx on public.referral_rewards (order_id);

alter table public.referral_clicks enable row level security;
alter table public.referral_devices enable row level security;
alter table public.referral_rewards enable row level security;
revoke all on public.referral_clicks from anon, authenticated;
revoke all on public.referral_devices from anon, authenticated;
revoke all on public.referral_rewards from anon, authenticated;
revoke all on sequence public.referral_clicks_id_seq from anon, authenticated;

-- Wallet rows: released rewards point at their reward; clawbacks are their own kind (negative amounts).
alter table public.wallet_transactions drop constraint wallet_transactions_kind_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_kind_check check (kind in ('group_refund', 'spend', 'adjustment', 'topup', 'session_refund', 'referral', 'seat_refund', 'referral_clawback')),
  add column if not exists referral_reward_id uuid references public.referral_rewards (id) on delete set null;
create unique index if not exists wallet_referral_reward_once on public.wallet_transactions (referral_reward_id) where kind = 'referral';

-- Gmail ignores dots and anything after +, so a.b+x@gmail.com is the same inbox as ab@gmail.com.
create or replace function public.referral_email_key(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_email is null or position('@' in p_email) = 0 then null
    else (
      with parts as (select split_part(lower(trim(p_email)), '@', 1) as local, split_part(lower(trim(p_email)), '@', 2) as domain)
      select case when domain in ('gmail.com', 'googlemail.com')
        then replace(split_part(local, '+', 1), '.', '') || '@gmail.com'
        else split_part(local, '+', 1) || '@' || domain end
      from parts
    )
  end;
$$;
revoke all on function public.referral_email_key(text) from public, anon, authenticated;

-- Why a reward between these two people looks like one person rewarding themselves, or null when it looks fine.
create or replace function public.referral_fraud(p_inviter uuid, p_friend uuid, p_order uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sig text;
begin
  if p_inviter = p_friend then return 'Same account'; end if;
  if (select public.referral_email_key(email) from auth.users where id = p_inviter)
     = (select public.referral_email_key(email) from auth.users where id = p_friend) then
    return 'Same email address';
  end if;
  if exists (
    select 1 from public.referral_devices a join public.referral_devices b on b.device = a.device
     where a.user_id = p_inviter and b.user_id = p_friend
  ) then
    return 'Same device';
  end if;
  select card_signature into sig from public.orders where id = p_order;
  if sig is not null and exists (select 1 from public.orders where user_id = p_inviter and card_signature = sig and status = 'success') then
    return 'Same card';
  end if;
  return null;
end;
$$;
revoke all on function public.referral_fraud(uuid, uuid, uuid) from public, anon, authenticated;

-- Called when an order clears (completeOrder). Writes pending rewards; release_referral_rewards pays them after the
-- hold. Only money Paystack actually charged counts for friend rewards. Safe to call more than once.
create or replace function public.reward_referral(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o record;
  p record;
  s record;
  pay record;
  t record;
  amt integer;
  reason text;
  release timestamptz;
  first_sale timestamptz;
  money text;
begin
  if coalesce((select status from public.feature_flags where key = 'referrals'), 'on') = 'off' then return; end if;
  select id, user_id, total_minor, currency, status, purpose into o from public.orders where id = p_order;
  if o.id is null or o.status <> 'success' or o.purpose <> 'purchase' or o.user_id is null then return; end if;
  select * into s from public.platform_settings where id;
  release := now() + make_interval(days => s.referral_hold_days);

  -- 1. The buyer was invited: their first paid purchase earns the inviter a share and the buyer cash back.
  select id, referred_by, referred_at, coalesce(nullif(full_name, ''), 'Your friend') as name into p from public.profiles where id = o.user_id;
  if o.total_minor > 0 and p.referred_by is not null
     and p.referred_at >= now() - make_interval(days => s.referral_days)
     and not exists (select 1 from public.wallet_transactions where kind = 'referral' and referral_friend_id = p.id)
     and not exists (select 1 from public.referral_rewards where kind = 'purchase' and friend_id = p.id) then
    reason := public.referral_fraud(p.referred_by, p.id, o.id);
    amt := least(floor(o.total_minor * s.referral_percent / 100)::integer, s.referral_cap_minor);
    if amt > 0 then
      insert into public.referral_rewards (kind, user_id, friend_id, order_id, amount_minor, currency, status, void_reason, release_at)
        values ('purchase', p.referred_by, p.id, o.id, amt, o.currency, case when reason is null then 'pending' else 'void' end, reason, release)
        on conflict do nothing;
      if found and reason is null then
        money := case when o.currency = 'NGN' then '₦' else o.currency || ' ' end || to_char(amt / 100.0, 'FM999,999,990');
        perform public.notify(p.referred_by, 'referral', p.name || ' bought their first course',
          money || ' is on its way to your wallet' || case when s.referral_hold_days > 0 then ' in ' || s.referral_hold_days || ' days, once the refund window has passed.' else '.' end,
          '/learn/invite');
      end if;
    end if;
    amt := least(floor(o.total_minor * s.referral_friend_percent / 100)::integer, s.referral_cap_minor);
    if amt > 0 then
      insert into public.referral_rewards (kind, user_id, friend_id, order_id, amount_minor, currency, status, void_reason, release_at)
        values ('cashback', p.id, p.id, o.id, amt, o.currency, case when reason is null then 'pending' else 'void' end, reason, release)
        on conflict do nothing;
    end if;
  end if;

  -- 2. A seller on this order was invited: the inviter earns a share of the sale, out of Etivio's fee.
  for pay in
    select py.id, py.instructor_id, py.amount_minor, py.discount_minor, py.platform_fee_minor, py.currency
      from public.payments py
     where py.order_id = o.id and py.status = 'success' and py.instructor_id is not null and py.platform_fee_minor > 0
  loop
    select id, referred_by, coalesce(nullif(full_name, ''), 'A tutor you invited') as name into t from public.profiles where id = pay.instructor_id;
    continue when t.referred_by is null;
    select min(coalesce(paid_at, created_at)) into first_sale from public.payments where instructor_id = t.id and status = 'success';
    continue when first_sale is null or first_sale < now() - make_interval(days => s.tutor_referral_days);
    amt := least(floor(greatest(pay.amount_minor - pay.discount_minor, 0) * s.tutor_referral_percent / 100)::integer, pay.platform_fee_minor);
    continue when amt <= 0;
    reason := case when o.user_id = t.referred_by then 'Inviter bought from the tutor they invited' else public.referral_fraud(t.referred_by, o.user_id, o.id) end;
    insert into public.referral_rewards (kind, user_id, friend_id, order_id, payment_id, amount_minor, currency, status, void_reason, release_at)
      values ('tutor_sale', t.referred_by, t.id, o.id, pay.id, amt, pay.currency, case when reason is null then 'pending' else 'void' end, reason, release)
      on conflict do nothing;
  end loop;
end;
$$;
revoke all on function public.reward_referral(uuid) from public, anon, authenticated;

-- Pays out rewards whose hold has passed. Run every 30 minutes by pg_cron; safe to run at the same time twice.
create or replace function public.release_referral_rewards()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  paid integer := 0;
  friend text;
  note text;
  money text;
begin
  for r in
    select * from public.referral_rewards where status = 'pending' and release_at <= now() order by release_at limit 500 for update skip locked
  loop
    if r.order_id is null
       or (select status from public.orders where id = r.order_id) is distinct from 'success'
       or (r.payment_id is not null and (select status from public.payments where id = r.payment_id) is distinct from 'success') then
      update public.referral_rewards set status = 'void', void_reason = 'Order refunded or cancelled' where id = r.id;
      continue;
    end if;
    if r.amount_minor <= 0 then
      update public.referral_rewards set status = 'void', void_reason = coalesce(void_reason, 'Refunded') where id = r.id;
      continue;
    end if;
    select coalesce(nullif(full_name, ''), 'your friend') into friend from public.profiles where id = r.friend_id;
    note := case r.kind
      when 'purchase' then 'Invite reward: ' || friend || '''s first course'
      when 'cashback' then 'Cash back on your first course'
      else 'Invite reward: a sale by ' || friend end;
    insert into public.wallet_transactions (user_id, amount_minor, currency, kind, order_id, referral_friend_id, referral_reward_id, note)
      values (r.user_id, r.amount_minor, r.currency, 'referral', r.order_id, case when r.kind = 'tutor_sale' then null else r.friend_id end, r.id, note)
      on conflict do nothing;
    update public.referral_rewards set status = 'paid', paid_at = now() where id = r.id;
    money := case when r.currency = 'NGN' then '₦' else r.currency || ' ' end || to_char(r.amount_minor / 100.0, 'FM999,999,990');
    if r.kind = 'cashback' then
      perform public.notify(r.user_id, 'referral', money || ' cash back', 'A thank-you for joining through a friend. It''s in your wallet for your next course.', '/learn/wallet');
    else
      perform public.notify(r.user_id, 'referral', 'You earned ' || money, note || '. The credit is in your wallet.', '/learn/wallet');
    end if;
    paid := paid + 1;
  end loop;
  return paid;
end;
$$;
revoke all on function public.release_referral_rewards() from public, anon, authenticated;

-- A refunded payment cancels the referral rewards it earned: a pending one shrinks (or is voided), a paid one is
-- taken back from the wallet. A friend reward on an order with several items loses the refunded item's share.
create or replace function public.referral_refund()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  order_total bigint;
  claw integer;
  money text;
begin
  if new.status <> 'refunded' or old.status <> 'success' or new.order_id is null then return new; end if;
  select coalesce(sum(amount_minor), 0) into order_total from public.payments where order_id = new.order_id;
  for r in
    select * from public.referral_rewards
     where order_id = new.order_id and status <> 'void'
       and ((kind = 'tutor_sale' and payment_id = new.id) or kind in ('purchase', 'cashback'))
     for update
  loop
    if r.kind = 'tutor_sale' or order_total <= 0 then
      claw := r.amount_minor - r.clawed_minor;
    else
      claw := least(ceil(r.amount_minor::numeric * new.amount_minor / order_total)::integer, r.amount_minor - r.clawed_minor);
    end if;
    continue when claw <= 0;
    if r.status = 'pending' then
      update public.referral_rewards
         set amount_minor = amount_minor - claw,
             status = case when amount_minor - claw <= 0 then 'void' else status end,
             void_reason = case when amount_minor - claw <= 0 then 'Refunded' else void_reason end
       where id = r.id;
    else
      insert into public.wallet_transactions (user_id, amount_minor, currency, kind, order_id, note)
        values (r.user_id, -claw, r.currency, 'referral_clawback', r.order_id, 'Invite reward taken back: the purchase was refunded');
      update public.referral_rewards set clawed_minor = clawed_minor + claw where id = r.id;
      money := case when r.currency = 'NGN' then '₦' else r.currency || ' ' end || to_char(claw / 100.0, 'FM999,999,990');
      perform public.notify(r.user_id, 'referral', money || ' invite reward taken back', 'The purchase that earned it was refunded.', '/learn/wallet');
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.referral_refund() from public, anon, authenticated;

drop trigger if exists payments_referral_refund on public.payments;
create trigger payments_referral_refund
  after update of status on public.payments
  for each row
  when (new.status = 'refunded' and old.status = 'success')
  execute function public.referral_refund();

select cron.unschedule(jobid) from cron.job where jobname = 'release-referral-rewards';
select cron.schedule('release-referral-rewards', '*/30 * * * *', $$select public.release_referral_rewards()$$);
