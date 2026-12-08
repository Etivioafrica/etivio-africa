-- Marketplace product types. Every product keeps its kind (template, ebook, resource_pack, bundle) so Explore, checkout,
-- bundles and downloads are untouched. The type is the finer label a seller picks (workbook, pitch deck, prompt library...),
-- and details holds the facts that go with it (pages, slides, level, language, who it is for, what's inside).
-- Both are checked by the app before saving; the database only keeps them to a sane shape and size.
-- Products listed before this have no type and keep showing their kind.

alter table public.products
  add column product_type text check (product_type is null or product_type ~ '^[a-z_]{2,40}$'),
  add column details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4096);

create index products_type_idx on public.products (product_type) where product_type is not null;
