-- Project workspaces (Projects phase 1). Teams grow into full projects: private or public, a type (personal, student,
-- university, startup, company), owner/admin/member/guest roles, invites by username, email or a shareable link, and
-- plans (free, student, pro) with limits on projects and members. Nothing existing is removed: every current team
-- becomes a public project and keeps its members, tasks, milestones and thread.

alter table public.campus_teams
  add column if not exists visibility text not null default 'public' check (visibility in ('public', 'private')),
  add column if not exists project_type text not null default 'student' check (project_type in ('personal', 'student', 'university', 'startup', 'company')),
  add column if not exists cover_url text check (cover_url is null or char_length(cover_url) <= 1000),
  add column if not exists invite_token text unique,
  add column if not exists invite_link_on boolean not null default false;

-- Paid plans have no member cap, stored as a large number.
alter table public.campus_teams drop constraint if exists campus_teams_max_members_check;
alter table public.campus_teams add constraint campus_teams_max_members_check check (max_members between 2 and 100000);

alter table public.campus_team_members drop constraint if exists campus_team_members_role_check;
alter table public.campus_team_members add constraint campus_team_members_role_check check (role in ('owner', 'admin', 'member', 'guest'));

-- Each person's plan. Students are confirmed by a school email or by an admin. Written by the server only.
create table if not exists public.project_plans (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'student', 'pro')),
  student_status text not null default 'none' check (student_status in ('none', 'pending', 'verified', 'rejected')),
  school text not null default '' check (char_length(school) <= 160),
  school_email text check (school_email is null or char_length(school_email) <= 254),
  school_token text unique,
  school_token_expires_at timestamptz,
  note text not null default '' check (char_length(note) <= 500),
  verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.project_plans enable row level security;
revoke all on public.project_plans from anon, authenticated;
grant select (user_id, plan, student_status, school, school_email, note, verified_at, updated_at) on public.project_plans to authenticated;
create policy "people read their own plan" on public.project_plans for select to authenticated using (user_id = auth.uid());

-- Invites by username (user_id set) or by email (user_id set once that person has an account).
create table if not exists public.campus_team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  email text check (email is null or char_length(email) <= 254),
  user_id uuid references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member', 'guest')),
  token text not null unique,
  invited_by uuid references public.profiles (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  expires_at timestamptz not null default now() + interval '14 days',
  sent_count int not null default 1,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (email is not null or user_id is not null)
);
create index if not exists campus_team_invites_team_idx on public.campus_team_invites (team_id, status);
create index if not exists campus_team_invites_user_idx on public.campus_team_invites (user_id, status) where user_id is not null;
create index if not exists campus_team_invites_email_idx on public.campus_team_invites (lower(email), status) where email is not null;
create unique index if not exists campus_team_invites_one_open_user on public.campus_team_invites (team_id, user_id) where status = 'pending' and user_id is not null;
create unique index if not exists campus_team_invites_one_open_email on public.campus_team_invites (team_id, lower(email)) where status = 'pending' and email is not null;
alter table public.campus_team_invites enable row level security;
revoke all on public.campus_team_invites from anon, authenticated;
grant select (id, team_id, email, user_id, role, invited_by, status, expires_at, created_at) on public.campus_team_invites to authenticated;
create policy "see invites to you and your project's invites" on public.campus_team_invites for select to authenticated
  using (user_id = auth.uid() or public.is_team_member(team_id));

-- Private projects are seen only by their members and the people invited to them.
drop policy if exists "signed-in people browse teams" on public.campus_teams;
create policy "signed-in people browse teams" on public.campus_teams for select to authenticated using (
  (visibility = 'public' and (not hidden or owner_id = auth.uid()))
  or owner_id = auth.uid()
  or public.is_team_member(campus_teams.id)
  or exists (select 1 from public.campus_team_invites i where i.team_id = campus_teams.id and i.user_id = auth.uid() and i.status = 'pending')
);

-- An invite to someone with an account tells them in the app.
create or replace function public.notify_campus_team_invite()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t record;
  who text;
begin
  if new.user_id is null or new.status <> 'pending' then return new; end if;
  if tg_op = 'UPDATE' and old.user_id is not distinct from new.user_id and old.sent_count = new.sent_count then return new; end if;
  select title into t from public.campus_teams where id = new.team_id;
  select coalesce(nullif(full_name, ''), 'Someone') into who from public.profiles where id = new.invited_by;
  perform public.notify(new.user_id, 'campus', who || ' invited you to ' || t.title, 'Open it to accept or decline.', '/workspace/invite/' || new.token);
  return new;
end;
$$;
drop trigger if exists campus_team_invites_notify on public.campus_team_invites;
create trigger campus_team_invites_notify after insert or update of user_id, sent_count on public.campus_team_invites
  for each row execute function public.notify_campus_team_invite();

-- Join requests and approvals now point at the project page.
create or replace function public.notify_campus_team_member()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t record;
  who text;
begin
  select title, owner_id into t from public.campus_teams where id = new.team_id;
  select coalesce(nullif(full_name, ''), 'Someone') into who from public.profiles where id = new.user_id;
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.notify(t.owner_id, 'campus', who || ' asked to join ' || t.title, new.message, '/workspace/' || new.team_id || '?tab=members');
  elsif tg_op = 'INSERT' and new.status = 'active' and new.role <> 'owner' then
    perform public.notify(t.owner_id, 'campus', who || ' joined ' || t.title, '', '/workspace/' || new.team_id || '?tab=members');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'active' then
    perform public.notify(new.user_id, 'campus', 'You''re in: ' || t.title, 'Your request to join was approved.', '/workspace/' || new.team_id);
  end if;
  return new;
end;
$$;
