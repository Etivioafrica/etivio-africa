-- Webinar replays: a product type whose recording can be a video link (YouTube, Vimeo, Loom...) that buyers watch in
-- their library, the same links Campus posts accept. A replay can also carry uploaded files, or be link-only.
--
-- video_url: the recording link. Only webinar replays use it. The public product page never receives it; only
--   people who own the product (and its seller and staff) get it, on the watch page.
--
-- A link counts as something to deliver. The earnings hold for a released pre-order waited for an uploaded file, so a
-- link-only replay's money would have stayed held forever; payment_settled now accepts the link too. Everything else in
-- it is unchanged from migration 0068.

alter table public.products
  add column video_url text check (video_url is null or char_length(video_url) <= 500);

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
           and (pr.release_at is null or (pr.release_at <= now() and (pr.video_url is not null or exists (select 1 from public.product_files f where f.product_id = pr.id))))
      )
    );
$$;
revoke all on function public.payment_settled(public.payments) from public, anon, authenticated;
