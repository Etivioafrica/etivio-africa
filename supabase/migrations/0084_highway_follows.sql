-- Highway feed redesign: follow people (Following feed, "Liked by someone you follow", Follow buttons), and a stage
-- plus open-roles count on Teams (Idea / Planning / Building / Launched, "3 open roles").
-- Writes go through server actions with the service role after checking who is asking; clients can't touch these.

create table public.campus_follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create index campus_follows_followee_idx on public.campus_follows (followee_id);

alter table public.campus_follows enable row level security;
revoke all on public.campus_follows from anon, authenticated;

alter table public.campus_teams
  add column if not exists stage text not null default 'idea' check (stage in ('idea', 'planning', 'building', 'launched')),
  add column if not exists open_roles smallint not null default 0 check (open_roles between 0 and 50);
