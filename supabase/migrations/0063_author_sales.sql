-- Authors and where sales come from.
--
-- Etivio staff can make a course and hand it to an author (courses.instructor_id); created_by keeps who built it.
-- Every sale records where the buyer came from: an author's own share link (etivio.co/courses/x?by=<code>) earns
-- the author the bigger share (author_link_commission_percent goes to Etivio), any other sale is an Etivio sale
-- (commission_percent goes to Etivio). Once a course has gone live its price is Etivio's: authors ask for a change
-- with a price request and staff decide.

alter table public.platform_settings
  add column author_link_commission_percent numeric(5, 2) not null default 20
    check (author_link_commission_percent between 0 and 100);

-- Etivio sales split 50/50 from now on. Past payments keep the split they were recorded with.
update public.platform_settings set commission_percent = 50;

alter table public.courses
  add column created_by uuid references public.profiles (id) on delete set null;

alter table public.payments
  add column sale_source text check (sale_source in ('etivio', 'author_link'));

create table public.course_price_requests (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  current_minor integer not null check (current_minor >= 0),
  requested_minor integer not null check (requested_minor >= 0),
  reason text check (char_length(reason) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decision_note text check (char_length(decision_note) <= 1000),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

-- One open request per course at a time.
create unique index course_price_requests_open_idx on public.course_price_requests (course_id) where status = 'pending';
create index course_price_requests_status_idx on public.course_price_requests (status, created_at desc);

-- Written and read through the server (service role) only.
alter table public.course_price_requests enable row level security;
revoke all on public.course_price_requests from anon, authenticated;

-- The lock itself, for anything a signed-in author sends straight to the database: once a course has gone live,
-- only admins (or the server, as service role) change its price.
create or replace function public.guard_course_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if old.published_at is not null and new.price_minor is distinct from old.price_minor then
    raise exception 'The price of a live course is set by Etivio. Ask for a change instead.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_course_price() from public, anon, authenticated;

create trigger courses_guard_price
  before update of price_minor on public.courses
  for each row execute function public.guard_course_price();
