-- Feedback from the feedback page and the chat box. Anyone can send it, signed in or not; only staff read it (the
-- table has RLS on and no policies, so it is reached through the service role only).
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,
  email text check (char_length(email) <= 200),
  kind text not null default 'idea' check (kind in ('bug', 'idea', 'praise', 'other')),
  message text not null check (char_length(message) between 5 and 3000),
  rating smallint check (rating between 1 and 5),
  page text check (char_length(page) <= 300),
  source text not null default 'page' check (source in ('page', 'chat')),
  status text not null default 'new' check (status in ('new', 'reviewed', 'done')),
  -- Made on the device when the message is written, so one that was queued offline and retried is saved once.
  client_id text unique check (char_length(client_id) <= 64),
  -- A hash of the sender's address, only for the hourly send limit. Never the address itself.
  ip_hash text check (char_length(ip_hash) <= 64)
);
alter table public.feedback enable row level security;
create index if not exists feedback_status_created_idx on public.feedback (status, created_at desc);
create index if not exists feedback_ip_created_idx on public.feedback (ip_hash, created_at desc);
