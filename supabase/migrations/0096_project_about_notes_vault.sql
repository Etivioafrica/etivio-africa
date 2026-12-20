-- Projects phase 3: About (the project's brief), shared Notes, and an encrypted Vault for logins, API keys,
-- environment settings and private files. Reads of About and Notes are limited by row level security. The vault is
-- never read directly by browsers: secrets are encrypted by the server (AES-256-GCM, key in VAULT_KEY) and every
-- reveal, copy, change and download goes through a server action that checks the person and writes to the log.

-- About: optional sections next to the existing `goal` ("What it is").
alter table public.campus_teams
  add column if not exists about jsonb not null default '{}'::jsonb,
  add column if not exists about_updated_at timestamptz,
  add column if not exists about_updated_by uuid references public.profiles (id) on delete set null;

-- True when the signed-in person is an active member of the project and not a guest.
create or replace function public.is_team_insider(p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.campus_team_members m
     where m.team_id = p_team and m.user_id = auth.uid() and m.status = 'active' and m.role <> 'guest'
  );
$$;
revoke execute on function public.is_team_insider(uuid) from public, anon;
grant execute on function public.is_team_insider(uuid) to authenticated;

create table if not exists public.project_notes (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  title text not null default '' check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 50000),
  pinned boolean not null default false,
  -- "Only me": a private note inside the project, seen only by its author.
  private boolean not null default false,
  milestone_id uuid references public.campus_team_milestones (id) on delete set null,
  hidden boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_notes_team_idx on public.project_notes (team_id, pinned desc, updated_at desc);

create table if not exists public.project_vault_items (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  kind text not null check (kind in ('login', 'api', 'env', 'file')),
  label text not null check (char_length(label) between 1 and 120),
  url text not null default '' check (char_length(url) <= 500),
  username text not null default '' check (char_length(username) <= 300),
  -- iv.tag.ciphertext, base64. Empty when there is no secret.
  secret_enc text not null default '',
  note text not null default '' check (char_length(note) <= 2000),
  file_key text,
  file_name text,
  file_size bigint,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_vault_items_team_idx on public.project_vault_items (team_id, label);

create table if not exists public.project_vault_log (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.campus_teams (id) on delete cascade,
  item_id uuid references public.project_vault_items (id) on delete set null,
  item_label text not null default '',
  user_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('create', 'update', 'delete', 'reveal', 'copy', 'download')),
  created_at timestamptz not null default now()
);
create index if not exists project_vault_log_team_idx on public.project_vault_log (team_id, created_at desc);

alter table public.project_notes enable row level security;
alter table public.project_vault_items enable row level security;
alter table public.project_vault_log enable row level security;

-- Shared notes: everyone active in the project (guests included) can read them; private notes only their author.
create policy "members read shared notes" on public.project_notes for select to authenticated
  using (public.is_team_member(team_id) and (author_id = auth.uid() or (not private and not hidden)));

revoke all on public.project_notes, public.project_vault_items, public.project_vault_log from anon, authenticated;
grant select on public.project_notes to authenticated;
-- No browser access to the vault tables at all: only the server (service role) reads them.
