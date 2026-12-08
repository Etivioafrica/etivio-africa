-- Selling rules for marketplace products: pre-orders and download limits.
--
-- release_at: a product with a release date in the future is a pre-order. Buyers pay now and own it straight away, but
--   cannot download until the date. It applies to products that hold files, not bundles.
-- release_notified_at: set once buyers have been told it is ready, so they are told once.
-- download_limit: how many times each buyer can download each file (empty = no limit).
--
-- Money held until delivery: what a seller earns from a pre-order is not available to withdraw until its release date
-- has passed and it has files to deliver. Products with no release date are untouched.

alter table public.products
  add column release_at timestamptz,
  add column release_notified_at timestamptz,
  add column download_limit integer check (download_limit is null or download_limit between 1 and 50),
  add constraint products_release_not_bundle check (release_at is null or kind <> 'bundle');

create index products_release_due_idx on public.products (release_at) where release_at is not null and release_notified_at is null;

-- Same as before (migration 0049), plus: sales of a pre-order count only once it has been released and has files.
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
      left join public.products pr on pr.id = p.product_id
     where p.instructor_id = p_user and p.status = 'success'
       and (g.id is null or g.status = 'filled')
       and (p.coach_booking_id is null or (b.status in ('confirmed', 'completed', 'no_show') and b.ends_at < now()))
       and (pr.release_at is null or (pr.release_at <= now() and exists (select 1 from public.product_files f where f.product_id = pr.id)))
  ), 0)::bigint
  - coalesce((select sum(amount_minor) from public.payouts where instructor_id = p_user and status in ('pending', 'paid')), 0)::bigint;
$$;
revoke all on function public.payout_available(uuid) from public, anon, authenticated;
