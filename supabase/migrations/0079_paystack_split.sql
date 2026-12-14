-- Paystack split payments: a tutor's share of a course or product sale goes straight to their bank through a Paystack
-- subaccount, instead of Etivio collecting it and paying it out later.

-- The tutor's Paystack subaccount, created from their verified payout account on their first split sale. Cleared when
-- they change bank details, so the next sale creates a fresh one.
alter table public.payout_accounts add column paystack_subaccount_code text;

-- Set on a sale line whose tutor share Paystack sends directly (the subaccount it went to). When the order is paid, a
-- matching paid payout is recorded so balances don't count that share as owed.
alter table public.payments add column split_subaccount text;

-- A share Paystack already sent to the tutor is settled at once: it isn't "held" for 7 days, and its paid payout
-- balances it out of what's available. Otherwise unchanged from 0076.
create or replace function public.payment_settled(p_payment public.payments)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_payment.split_subaccount is not null
    or p_payment.product_id is null
    or (
      coalesce(p_payment.paid_at, p_payment.created_at) <= now() - interval '7 days'
      and exists (
        select 1 from public.products pr
         where pr.id = p_payment.product_id
           and (pr.release_at is null or (pr.release_at <= now() and (pr.video_url is not null or exists (select 1 from public.product_files f where f.product_id = pr.id))))
      )
    );
$$;
revoke all on function public.payment_settled(public.payments) from public, anon, authenticated;
