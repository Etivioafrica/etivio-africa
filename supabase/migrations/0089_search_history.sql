-- Each person's own recent searches, shown on /search so they can run them again.
create table if not exists public.search_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  query text not null,
  results int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists search_history_user_idx on public.search_history (user_id, created_at desc);
alter table public.search_history enable row level security;
revoke all on public.search_history from anon, authenticated;
