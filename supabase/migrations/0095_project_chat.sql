-- Project chat (Projects phase 2): one chat per project, for everyone in it (guests included). Messages carry files
-- (stored on R2, listed in `files`) and reactions. Each person's read position drives "Seen by". Reads are limited by
-- row level security, which Realtime also applies, so live updates only reach the project's members. Every write goes
-- through a server action with the service role after it has checked who is asking.

create table if not exists public.project_messages (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null default '' check (char_length(body) <= 5000),
  -- [{ url, name, size, type }]
  files jsonb not null default '[]'::jsonb,
  files_bytes bigint not null default 0,
  -- { "👍": [user ids] }
  reactions jsonb not null default '{}'::jsonb,
  hidden boolean not null default false,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists project_messages_team_idx on public.project_messages (team_id, created_at desc);

-- Where each person has read up to in a project's chat.
create table if not exists public.project_chat_reads (
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

alter table public.project_messages enable row level security;
alter table public.project_chat_reads enable row level security;

create policy "members read the project chat" on public.project_messages for select to authenticated
  using (public.is_team_member(team_id) and (not hidden or author_id = auth.uid()));
create policy "members see who has read" on public.project_chat_reads for select to authenticated
  using (public.is_team_member(team_id));

revoke all on public.project_messages, public.project_chat_reads from anon, authenticated;
grant select on public.project_messages, public.project_chat_reads to authenticated;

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

-- Existing projects: move the old team thread into the chat, so nothing is lost.
insert into public.project_messages (team_id, author_id, body, hidden, created_at)
select p.team_id, p.author_id, p.body, p.hidden, p.created_at
  from public.campus_team_posts p
 where not exists (select 1 from public.project_messages pm where pm.team_id = p.team_id and pm.author_id = p.author_id and pm.created_at = p.created_at);

-- Live updates: new and changed messages, and read positions for "Seen by".
alter publication supabase_realtime add table public.project_messages, public.project_chat_reads;
