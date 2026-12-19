-- Open projects (roadmap step 5). Teams become collaborative open projects; nothing existing is removed.
-- Adds the brief (deliverable, time, rules), open or approval-only joining, terms people accept before joining,
-- milestones, credit kept when someone leaves, and published or archived endings.

alter table public.campus_teams
  add column if not exists deliverable text not null default '' check (char_length(deliverable) <= 1000),
  add column if not exists commitment text not null default '' check (char_length(commitment) <= 200),
  add column if not exists rules text not null default '' check (char_length(rules) <= 1500),
  add column if not exists join_mode text not null default 'approval' check (join_mode in ('open', 'approval')),
  add column if not exists terms_ownership text not null default '' check (char_length(terms_ownership) <= 500),
  add column if not exists terms_credit text not null default '' check (char_length(terms_credit) <= 500),
  add column if not exists terms_payment text not null default '' check (char_length(terms_payment) <= 500),
  add column if not exists outcome text not null default '' check (char_length(outcome) <= 3000),
  add column if not exists published_at timestamptz,
  add column if not exists from_post_id uuid references public.campus_posts (id) on delete set null;

-- New end states: published (with its output) and archived. 'done' stays for teams finished before this.
alter table public.campus_teams drop constraint if exists campus_teams_status_check;
alter table public.campus_teams add constraint campus_teams_status_check check (status in ('open', 'closed', 'done', 'published', 'archived'));

-- Leaving keeps the row (status 'left') so the person keeps credit for what they did.
alter table public.campus_team_members
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists left_at timestamptz,
  add column if not exists contribution text not null default '' check (char_length(contribution) <= 300);
alter table public.campus_team_members drop constraint if exists campus_team_members_status_check;
alter table public.campus_team_members add constraint campus_team_members_status_check check (status in ('pending', 'active', 'left'));

create table if not exists public.campus_team_milestones (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 200),
  due_on date,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  done_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists campus_team_milestones_team_idx on public.campus_team_milestones (team_id, created_at);
alter table public.campus_team_milestones enable row level security;
revoke all on public.campus_team_milestones from anon, authenticated;

-- Notifications pointed at the old /campus path; Highway lives at /highway. Joining an open project tells the owner.
create or replace function public.notify_campus_team_member()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t record;
  who text;
begin
  select title, owner_id into t from public.campus_teams where id = new.team_id;
  select coalesce(nullif(full_name, ''), 'Someone') into who from public.profiles where id = new.user_id;
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.notify(t.owner_id, 'campus', who || ' asked to join ' || t.title, new.message, '/highway/teams/' || new.team_id);
  elsif tg_op = 'INSERT' and new.status = 'active' and new.role = 'member' then
    perform public.notify(t.owner_id, 'campus', who || ' joined ' || t.title, '', '/highway/teams/' || new.team_id);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'active' then
    perform public.notify(new.user_id, 'campus', 'You''re in: ' || t.title, 'Your request to join was approved.', '/highway/teams/' || new.team_id);
  end if;
  return new;
end;
$$;
