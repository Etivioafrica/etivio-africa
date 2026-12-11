-- Content editor: staff who upload and edit books, products and courses on behalf of the admin. They cannot publish, archive or delete.
-- Anything they add lands in the review queue, and "added by" is kept so the admin can see who added what.
-- (A new enum value cannot be used in the transaction that adds it, so nothing here uses it; the app does.)
alter type public.app_role add value if not exists 'content_editor';

-- Courses already record created_by. Products recorded only the owner (creator_id), so keep who actually added it.
alter table public.products add column if not exists added_by uuid references public.profiles(id) on delete set null;
create index if not exists products_added_by_idx on public.products (added_by) where added_by is not null;
