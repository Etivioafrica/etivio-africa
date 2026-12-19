-- Course outcomes (roadmap step 11): proof of what students built on a course, added by the course's coach or tutor.
-- Each outcome is images, a link, a video, or a written testimonial. A credited student must consent before it shows
-- publicly (same rule as project showcase consent, 0085). Admins can hide or remove any outcome.

create table if not exists public.course_outcomes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  student_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('images', 'link', 'video', 'testimonial')),
  title text not null check (char_length(title) between 2 and 140),
  description text not null default '' check (char_length(description) <= 1000),
  images text[] not null default '{}',
  url text not null default '' check (char_length(url) <= 1000),
  quote text not null default '' check (char_length(quote) <= 1500),
  -- 'given' when no student is credited; otherwise the student says yes or no.
  consent text not null default 'given' check (consent in ('pending', 'given', 'declined')),
  consent_at timestamptz,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check (array_length(images, 1) is null or array_length(images, 1) <= 6)
);
create index if not exists course_outcomes_course_idx on public.course_outcomes (course_id, created_at desc);
create index if not exists course_outcomes_student_idx on public.course_outcomes (student_id) where student_id is not null;
alter table public.course_outcomes enable row level security;
revoke all on public.course_outcomes from anon, authenticated;

-- Ask the credited student for consent.
create or replace function public.notify_course_outcome()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c record;
begin
  if new.student_id is not null and new.consent = 'pending' then
    select title into c from public.courses where id = new.course_id;
    perform public.notify(new.student_id, 'course', 'Your work on ' || c.title, 'Your coach wants to show "' || new.title || '" on the course page. Say yes or no.', '/learn/outcomes');
  end if;
  return new;
end;
$$;
drop trigger if exists course_outcomes_notify on public.course_outcomes;
create trigger course_outcomes_notify after insert on public.course_outcomes
  for each row execute function public.notify_course_outcome();
