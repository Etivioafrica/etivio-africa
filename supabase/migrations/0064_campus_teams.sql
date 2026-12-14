-- Campus teams: students team up to build a project or study together. A student starts a team, others ask to join, the owner
-- approves, and members share a workspace (tasks, links, a discussion thread). Teams can link to a course and to a tutor's
-- project brief. Reads are limited by row level security; every write goes through a server action with the service role
-- after it has checked who is asking (the same approach as projects and communities).

create table public.campus_teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 4 and 120),
  goal text not null default '' check (char_length(goal) <= 2000),
  looking_for text not null default '' check (char_length(looking_for) <= 300),
  skills text[] not null default '{}',
  kind text not null default 'project' check (kind in ('project', 'study', 'other')),
  course_id uuid references public.courses (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  max_members int not null default 6 check (max_members between 2 and 50),
  status text not null default 'open' check (status in ('open', 'closed', 'done')),
  -- Held by an automatic check or a moderator. Hidden from everyone but the owner.
  hidden boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index campus_teams_browse_idx on public.campus_teams (status, created_at desc);
create index campus_teams_owner_idx on public.campus_teams (owner_id);
create index campus_teams_course_idx on public.campus_teams (course_id) where course_id is not null;
create index campus_teams_project_idx on public.campus_teams (project_id) where project_id is not null;

create table public.campus_team_members (
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  -- A request to join is 'pending' until the owner approves it. Declining deletes the row.
  status text not null default 'pending' check (status in ('pending', 'active')),
  message text not null default '' check (char_length(message) <= 500),
  created_at timestamptz not null default now(),
  joined_at timestamptz,
  primary key (team_id, user_id)
);
create index campus_team_members_user_idx on public.campus_team_members (user_id, status);

create table public.campus_team_tasks (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  done boolean not null default false,
  assignee_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  done_by uuid references public.profiles (id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index campus_team_tasks_team_idx on public.campus_team_tasks (team_id, done, created_at);

create table public.campus_team_links (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  url text not null check (url ~* '^https?://' and char_length(url) <= 1000),
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index campus_team_links_team_idx on public.campus_team_links (team_id, created_at desc);

create table public.campus_team_posts (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index campus_team_posts_team_idx on public.campus_team_posts (team_id, created_at desc);

-- True when the signed-in person is an approved member of the team. Used by the read policies below.
create or replace function public.is_team_member(p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.campus_team_members m
     where m.team_id = p_team and m.user_id = auth.uid() and m.status = 'active'
  );
$$;
revoke execute on function public.is_team_member(uuid) from public, anon;
grant execute on function public.is_team_member(uuid) to authenticated;

alter table public.campus_teams enable row level security;
alter table public.campus_team_members enable row level security;
alter table public.campus_team_tasks enable row level security;
alter table public.campus_team_links enable row level security;
alter table public.campus_team_posts enable row level security;

-- Anyone signed in can browse teams (held ones only show to their owner). The workspace is for members only.
create policy "signed-in people browse teams" on public.campus_teams for select to authenticated using (not hidden or owner_id = auth.uid());
create policy "see your own requests and your team's members" on public.campus_team_members for select to authenticated using (user_id = auth.uid() or public.is_team_member(team_id));
create policy "members read tasks" on public.campus_team_tasks for select to authenticated using (public.is_team_member(team_id));
create policy "members read links" on public.campus_team_links for select to authenticated using (public.is_team_member(team_id));
create policy "members read the thread" on public.campus_team_posts for select to authenticated using (public.is_team_member(team_id) and (not hidden or author_id = auth.uid()));

revoke all on public.campus_teams, public.campus_team_members, public.campus_team_tasks, public.campus_team_links, public.campus_team_posts from anon, authenticated;
grant select on public.campus_teams, public.campus_team_members, public.campus_team_tasks, public.campus_team_links, public.campus_team_posts to authenticated;

-- Whoever starts a team is its first member, so it is never left without an owner row.
create or replace function public.campus_team_add_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.campus_team_members (team_id, user_id, role, status, joined_at)
  values (new.id, new.owner_id, 'owner', 'active', now())
  on conflict do nothing;
  return new;
end;
$$;
create trigger campus_teams_add_owner after insert on public.campus_teams
  for each row execute function public.campus_team_add_owner();

-- A request to join tells the owner. An approved request tells the person who asked.
create or replace function public.notify_campus_team_member()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t record;
  who text;
begin
  select title, owner_id into t from public.campus_teams where id = new.team_id;
  if tg_op = 'INSERT' and new.status = 'pending' then
    select coalesce(nullif(full_name, ''), 'Someone') into who from public.profiles where id = new.user_id;
    perform public.notify(t.owner_id, 'campus', who || ' asked to join ' || t.title, new.message, '/campus/teams/' || new.team_id);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'active' then
    perform public.notify(new.user_id, 'campus', 'You''re in: ' || t.title, 'Your request to join the team was approved.', '/campus/teams/' || new.team_id);
  end if;
  return new;
end;
$$;
create trigger campus_team_members_notify after insert or update of status on public.campus_team_members
  for each row execute function public.notify_campus_team_member();

-- Reports and automatic checks can point at teams and their thread posts.
alter table public.moderation_flags drop constraint moderation_flags_target_type_check;
alter table public.moderation_flags add constraint moderation_flags_target_type_check check (target_type in (
  'community_post', 'community_comment', 'community', 'message', 'support_message', 'blog_comment',
  'course_review', 'product_review', 'course', 'lesson', 'product', 'profile', 'image', 'campus_post', 'campus_comment',
  'project', 'project_submission', 'campus_team', 'campus_team_post'
));
