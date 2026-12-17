-- Payout management: who approved a payout, how it was sent, where the money went, and whether it failed.
-- "Failed" is not a new status: a failed payout stays 'pending' (so its money stays reserved and the tutor can't
-- withdraw it twice) with failed_at set. Retrying clears failed_at; cancelling releases the money as before.

alter table public.payouts
  add column if not exists approved_by uuid references public.profiles (id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists method text check (method is null or method in ('paystack', 'manual')),
  add column if not exists paid_to text check (paid_to is null or char_length(paid_to) <= 200),
  add column if not exists failed_at timestamptz,
  add column if not exists failure_reason text check (failure_reason is null or char_length(failure_reason) <= 500);

create index if not exists payouts_status_created_idx on public.payouts (status, created_at desc);
create index if not exists payouts_failed_idx on public.payouts (failed_at) where failed_at is not null;

-- Backfill: how each finished payout was sent.
update public.payouts
set method = case when reference like 'etvpo\_%' or note like 'Sent through Paystack%' then 'paystack' else 'manual' end
where method is null and status = 'paid';

-- Backfill: who approved it, from the admin activity log (the last approve-type action on that payout).
update public.payouts p
set approved_by = a.actor_id, approved_at = a.created_at
from (
  select distinct on (target_id) target_id, actor_id, created_at
  from public.admin_audit_log
  where target_type = 'payout' and action in ('payout.send', 'payout.paid')
  order by target_id, created_at desc
) a
where p.approved_by is null and p.id::text = a.target_id;

-- Payouts an admin created already marked paid were approved by that admin at creation.
update public.payouts
set approved_by = created_by, approved_at = coalesce(paid_at, created_at)
where approved_by is null and status = 'paid' and created_by is not null;

-- Backfill: where the money went. Older payouts only have the tutor's current account, which is the best record left.
update public.payouts p
set paid_to = coalesce(
  nullif(p.bank_details, ''),
  (select a.account_name || ' · ' || a.bank_name || ' · ••••' || right(a.account_number, 4)
   from public.payout_accounts a where a.user_id = p.instructor_id)
)
where p.paid_to is null and p.status = 'paid';

-- Backfill: Paystack failures that were left as pending with a note.
update public.payouts
set failed_at = coalesce(paid_at, created_at), failure_reason = note
where failed_at is null and status = 'pending'
  and (note like 'Paystack transfer %' or note like 'Paystack didn''t send%');
