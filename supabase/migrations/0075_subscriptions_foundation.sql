-- Subscriptions (foundation only): recurring access to a course, billed monthly or yearly through Paystack.
-- Nothing here is reachable by buyers yet: the `subscriptions` feature switch starts off, and the billing code that
-- fills these tables comes in later steps (see docs/subscriptions-plan.md).
--
-- subscription_plans: what a seller offers for a course. One active plan per course and interval. The price is fixed
--   per plan; each plan maps to one Paystack plan (paystack_plan_code, set when the plan is created there).
-- subscriptions: one buyer's subscription to a plan. price_minor is the price they signed up at, so a later price
--   change affects only new subscribers. paid_through is the end of the period they have paid for: access runs to it.
--   cancel_at_period_end means they cancelled and won't be charged again.
-- subscription_charges: one row per successful charge, keyed by the Paystack reference. The unique reference is what
--   makes a repeated webhook harmless: the second delivery finds the row and does nothing.
--
-- Written and read by the server with the service role only. No policies on purpose: the email token that cancels a
-- Paystack subscription must never be readable from the browser.

create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  interval text not null check (interval in ('month', 'year')),
  amount_minor integer not null check (amount_minor >= 10000),
  currency text not null default 'NGN',
  paystack_plan_code text,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index subscription_plans_one_active on public.subscription_plans (course_id, interval) where status = 'active';
create unique index subscription_plans_paystack_code on public.subscription_plans (paystack_plan_code) where paystack_plan_code is not null;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'past_due', 'cancelled', 'ended')),
  price_minor integer not null check (price_minor >= 10000),
  currency text not null default 'NGN',
  paystack_subscription_code text,
  paystack_email_token text,
  paid_through timestamptz,
  cancel_at_period_end boolean not null default false,
  past_due_since timestamptz,
  started_at timestamptz not null default now(),
  cancelled_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

-- A buyer has at most one live subscription to a course.
create unique index subscriptions_one_live on public.subscriptions (user_id, course_id) where status in ('pending', 'active', 'past_due');
create unique index subscriptions_paystack_code on public.subscriptions (paystack_subscription_code) where paystack_subscription_code is not null;
create index subscriptions_user_idx on public.subscriptions (user_id);
create index subscriptions_due_idx on public.subscriptions (paid_through) where status in ('active', 'past_due');

create table public.subscription_charges (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  payment_id uuid references public.payments (id) on delete set null,
  paystack_reference text not null unique,
  amount_minor integer not null check (amount_minor > 0),
  period_start timestamptz not null,
  period_end timestamptz not null,
  created_at timestamptz not null default now()
);

create index subscription_charges_sub_idx on public.subscription_charges (subscription_id, period_end desc);

alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_charges enable row level security;
