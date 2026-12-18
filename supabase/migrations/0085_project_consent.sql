-- A learner chooses whether Etivio may show their project work on public pages (the Projects showcase, sign-up and
-- sign-in). Work already featured before this stays visible; new submissions start private until the learner ticks it.
alter table public.project_submissions add column if not exists show_publicly boolean not null default true;
alter table public.project_submissions alter column show_publicly set default false;
