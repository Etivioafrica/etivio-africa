-- Seller money for the marketplace: book rates, a hold on product sales, and one withdrawal a week.
--
-- Book rates apply to author-submitted books only. Courses and other products keep the commission they already have
-- (commission_percent and author_link_commission_percent).
--   book_commission_percent       Etivio's share of a normal book sale (author keeps 80%)
--   book_link_commission_percent  Etivio's share when the buyer came through the author's own link (author keeps 90%)
--
-- Product sales are held for 7 days before they can be withdrawn, so a refund or a chargeback can still be taken back
-- from money the seller hasn't touched. Courses and coaching are unchanged.
--
-- A seller can make one withdrawal request in any 7 days. It is checked inside the database function that creates the
-- request, under the same lock that stops overdrawing, so two requests at the same moment can't both get through.
-- A cancelled request doesn't use up the week.

alter table public.platform_settings
  add column book_commission_percent numeric(5, 2) not null default 20 check (book_commission_percent between 0 and 100),
  add column book_link_commission_percent numeric(5, 2) not null default 10 check (book_link_commission_percent between 0 and 100);

create index payouts_tutor_requests_idx on public.payouts (instructor_id, created_at desc) where requested_by_tutor;

-- Whether a sale's money can be withdrawn yet. Only product sales have the extra rules.
create or replace function public.payment_settled(p_payment public.payments)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_payment.product_id is null
    or (
      coalesce(p_payment.paid_at, p_payment.created_at) <= now() - interval '7 days'
      and exists (
        select 1 from public.products pr
         where pr.id = p_payment.product_id
           and (pr.release_at is null or (pr.release_at <= now() and exists (select 1 from public.product_files f where f.product_id = pr.id)))
      )
    );
$$;
revoke all on function public.payment_settled(public.payments) from public, anon, authenticated;

-- What a seller can withdraw now: settled sales minus requests already paid or waiting. (Refunded sales are not
-- 'success', so they drop out; if the money was already withdrawn this goes below zero and blocks the next request.)
create or replace function public.payout_available(p_user uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select sum(p.instructor_share_minor)
      from public.payments p
      left join public.orders o on o.id = p.order_id
      left join public.group_buys g on g.id = o.group_buy_id
      left join public.coach_bookings b on b.id = p.coach_booking_id
     where p.instructor_id = p_user and p.status = 'success'
       and (g.id is null or g.status = 'filled')
       and (p.coach_booking_id is null or (b.status in ('confirmed', 'completed', 'no_show') and b.ends_at < now()))
       and public.payment_settled(p)
  ), 0)::bigint
  - coalesce((select sum(amount_minor) from public.payouts where instructor_id = p_user and status in ('pending', 'paid')), 0)::bigint;
$$;
revoke all on function public.payout_available(uuid) from public, anon, authenticated;

-- Earned but not yet withdrawable product sales (still in the 7-day hold, or a pre-order not yet delivered).
create or replace function public.payout_held(p_user uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(p.instructor_share_minor), 0)::bigint
    from public.payments p
    left join public.orders o on o.id = p.order_id
    left join public.group_buys g on g.id = o.group_buy_id
   where p.instructor_id = p_user and p.status = 'success' and p.product_id is not null
     and (g.id is null or g.status = 'filled')
     and not public.payment_settled(p);
$$;
revoke all on function public.payout_held(uuid) from public, anon, authenticated;

-- When the seller can next ask for a withdrawal (null = now).
create or replace function public.next_withdrawal_at(p_user uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(created_at) + interval '7 days'
    from public.payouts
   where instructor_id = p_user and requested_by_tutor and status in ('pending', 'paid') and created_at > now() - interval '7 days';
$$;
revoke all on function public.next_withdrawal_at(uuid) from public, anon, authenticated;

-- Same as before (migration 0043), plus the weekly limit. Raises 'weekly_limit' when one was already made this week.
create or replace function public.request_payout(p_user uuid, p_amount integer, p_bank text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_amount <= 0 then return null; end if;
  perform pg_advisory_xact_lock(hashtext('payout:' || p_user::text));
  if public.next_withdrawal_at(p_user) is not null then
    raise exception 'weekly_limit' using errcode = 'P0001';
  end if;
  if public.payout_available(p_user) < p_amount then return null; end if;
  insert into public.payouts (instructor_id, amount_minor, status, requested_by_tutor, bank_details, note)
  values (p_user, p_amount, 'pending', true, p_bank, 'Withdrawal requested by the tutor')
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.request_payout(uuid, integer, text) from public, anon, authenticated;
