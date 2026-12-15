-- Bachs (international card payments in dollars). One exchange rate, set by the admin, turns naira prices into dollars.
alter table public.platform_settings add column if not exists usd_rate_naira numeric(10, 2) check (usd_rate_naira is null or usd_rate_naira > 0);

-- What we asked Bachs to charge, so the webhook can check the amount actually paid.
alter table public.orders add column if not exists bachs_usd_minor integer;
alter table public.orders add column if not exists bachs_checkout_id text;

