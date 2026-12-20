-- Project chat (Projects phase 2): Slack-style channels inside a project. Every project has #general; owners and
-- admins add public channels, any member can start a private one. Guests only see channels they were added to.
-- Messages carry threads (parent_id), files (stored on R2, listed in `files`), reactions and pins. Reads are limited
-- by row level security, which Realtime also applies, so live updates only reach people who may see them. Every write
-- goes through a server action with the service role after it has checked who is asking.

create table if not exists public.project_channels (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  name text not null check (name ~ '^[a-z0-9][a-z0-9_-]{0,39}$'),
  topic text not null default '' check (char_length(topic) <= 250),
  private boolean not null default false,
  is_general boolean not null default false,
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (team_id, name)
);
create index if not exists project_channels_team_idx on public.project_channels (team_id, archived, created_at);
create unique index if not exists project_channels_general_idx on public.project_channels (team_id) where is_general;

-- One row per person per channel. `member` means they were added (private channels, and guests in public ones);
-- rows with member = false only keep a public channel's read position and mute switch.
create table if not exists public.project_channel_members (
  channel_id uuid not null references public.project_channels (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  member boolean not null default false,
  muted boolean not null default false,
  last_read_at timestamptz not null default now(),
  added_at timestamptz not null default now(),
  primary key (channel_id, user_id)
);
create index if not exists project_channel_members_user_idx on public.project_channel_members (user_id);

create table if not exists public.project_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.project_channels (id) on delete cascade,
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  parent_id uuid references public.project_messages (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  -- [{ url, name, size, type }]
  files jsonb not null default '[]'::jsonb,
  files_bytes bigint not null default 0,
  -- { "👍": [user ids] }
  reactions jsonb not null default '{}'::jsonb,
  reply_count int not null default 0,
  last_reply_at timestamptz,
  hidden boolean not null default false,
  edited_at timestamptz,
  deleted_at timestamptz,
  pinned_at timestamptz,
  pinned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists project_messages_channel_idx on public.project_messages (channel_id, created_at desc) where parent_id is null;
create index if not exists project_messages_parent_idx on public.project_messages (parent_id, created_at) where parent_id is not null;
create index if not exists project_messages_team_idx on public.project_messages (team_id, created_at desc);

-- True when the signed-in person may read a channel: an active member of its project, and either added to the
-- channel or (for a public channel) not a guest.
create or replace function public.can_read_project_channel(p_channel uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.project_channels c
      join public.campus_team_members m on m.team_id = c.team_id and m.user_id = auth.uid() and m.status = 'active'
     where c.id = p_channel
       and (
         exists (select 1 from public.project_channel_members cm where cm.channel_id = c.id and cm.user_id = auth.uid() and cm.member)
         or (not c.private and m.role <> 'guest')
       )
  );
$$;
revoke execute on function public.can_read_project_channel(uuid) from public, anon;
grant execute on function public.can_read_project_channel(uuid) to authenticated;

alter table public.project_channels enable row level security;
alter table public.project_channel_members enable row level security;
alter table public.project_messages enable row level security;

create policy "members see their channels" on public.project_channels for select to authenticated using (public.can_read_project_channel(id));
create policy "see your own channel rows and channel members" on public.project_channel_members for select to authenticated
  using (user_id = auth.uid() or public.can_read_project_channel(channel_id));
create policy "channel readers see messages" on public.project_messages for select to authenticated
  using (public.can_read_project_channel(channel_id) and (not hidden or author_id = auth.uid()));

revoke all on public.project_channels, public.project_channel_members, public.project_messages from anon, authenticated;
grant select on public.project_channels, public.project_channel_members, public.project_messages to authenticated;

-- Threads: keep the parent's reply count and last reply time in step.
create or replace function public.project_message_thread_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.parent_id is not null then
    update public.project_messages set reply_count = reply_count + 1, last_reply_at = new.created_at where id = new.parent_id;
  elsif tg_op = 'DELETE' and old.parent_id is not null then
    update public.project_messages set reply_count = greatest(reply_count - 1, 0) where id = old.parent_id;
  end if;
  return null;
end;
$$;
drop trigger if exists project_messages_thread_count on public.project_messages;
create trigger project_messages_thread_count after insert or delete on public.project_messages
  for each row execute function public.project_message_thread_count();

-- Adds or removes one person's reaction in a single statement, so two people reacting at once don't lose either.
create or replace function public.toggle_project_reaction(p_message uuid, p_user uuid, p_emoji text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  list jsonb;
begin
  select coalesce(reactions -> p_emoji, '[]'::jsonb) into list from public.project_messages where id = p_message for update;
  if list ? p_user::text then
    list := list - p_user::text;
  else
    list := list || to_jsonb(p_user::text);
  end if;
  update public.project_messages
     set reactions = case when jsonb_array_length(list) = 0 then reactions - p_emoji else jsonb_set(reactions, array[p_emoji], list) end
   where id = p_message;
end;
$$;
revoke execute on function public.toggle_project_reaction(uuid, uuid, text) from public, anon, authenticated;

-- Bytes of chat files across every project a person owns, for the plan's storage limit.
create or replace function public.project_storage_used(p_owner uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(m.files_bytes), 0)::bigint
    from public.project_messages m join public.campus_teams t on t.id = m.team_id
   where t.owner_id = p_owner and m.deleted_at is null;
$$;
revoke execute on function public.project_storage_used(uuid) from public, anon, authenticated;

-- Every project gets #general, which can't be archived or deleted.
create or replace function public.project_add_general()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.project_channels (team_id, name, topic, is_general, created_by)
  values (new.id, 'general', 'Everyone in the project', true, new.owner_id)
  on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists campus_teams_add_general on public.campus_teams;
create trigger campus_teams_add_general after insert on public.campus_teams
  for each row execute function public.project_add_general();

-- Existing projects: give each one #general and move its discussion posts there, so nothing is lost.
insert into public.project_channels (team_id, name, topic, is_general, created_by, created_at)
select t.id, 'general', 'Everyone in the project', true, t.owner_id, t.created_at from public.campus_teams t
on conflict do nothing;

insert into public.project_messages (channel_id, team_id, author_id, body, hidden, created_at)
select c.id, p.team_id, p.author_id, p.body, p.hidden, p.created_at
  from public.campus_team_posts p
  join public.project_channels c on c.team_id = p.team_id and c.is_general
 where not exists (select 1 from public.project_messages pm where pm.team_id = p.team_id and pm.author_id = p.author_id and pm.created_at = p.created_at);

-- Live updates.
alter publication supabase_realtime add table public.project_messages;
