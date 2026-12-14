-- Pay what you want: the seller sets a minimum (price_minor) and the buyer chooses what to pay at or above it.
--
-- pay_what_you_want: when true, price_minor is the minimum, not the price.
-- suggested_minor: the amount offered by default (optional; never below the minimum).
--
-- The minimum can't be free: a pay-what-you-want product must ask for at least ₦100, so there is always a real payment
-- to settle. The amount a buyer chooses is checked on the server at checkout; it can never be below the minimum.

alter table public.products
  add column pay_what_you_want boolean not null default false,
  add column suggested_minor integer check (suggested_minor is null or suggested_minor > 0),
  add constraint products_pwyw_not_bundle check (not pay_what_you_want or kind <> 'bundle'),
  add constraint products_pwyw_minimum check (not pay_what_you_want or price_minor >= 10000),
  add constraint products_suggested_needs_pwyw check (suggested_minor is null or (pay_what_you_want and suggested_minor >= price_minor));
