-- Course trash: deleting a course in Admin moves it here instead of erasing it. Trashed courses are archived (out of
-- the catalog and every list) and remember the status they had, so Restore puts them back as they were.
-- "Delete forever" removes the database rows only; the course's files stay in storage and show in Admin > Media.
alter table public.courses
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references public.profiles(id) on delete set null,
  add column if not exists trashed_status public.course_status;

create index if not exists courses_trashed_idx on public.courses (deleted_at) where deleted_at is not null;
