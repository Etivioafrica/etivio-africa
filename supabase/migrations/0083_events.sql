-- Events: talks, study sessions, meetups and workshops that people can say they're going to.
-- Made by staff in Admin › Events (Event Hosts later). Online events keep their join link private: only people who
-- said they're going (and staff) get it. Reads and writes go through the server with the service role after it has
-- checked who is asking (same approach as Highway teams and communities); RLS stays closed to clients.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles (id) on delete set null,
  title text not null check (char_length(title) between 4 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  mode text not null default 'online' check (mode in ('online', 'in_person')),
  join_url text check (join_url is null or join_url ~* '^https?://'),
  venue text check (venue is null or char_length(venue) <= 200),
  city text check (city is null or char_length(city) <= 80),
  country text check (country is null or char_length(country) <= 80),
  cover_url text,
  community_id uuid references public.communities (id) on delete set null,
  capacity int check (capacity is null or capacity between 1 and 100000),
  status text not null default 'published' check (status in ('draft', 'published', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create index events_upcoming_idx on public.events (status, starts_at);

create table public.event_attendees (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index event_attendees_user_idx on public.event_attendees (user_id);

alter table public.events enable row level security;
alter table public.event_attendees enable row level security;
revoke all on public.events, public.event_attendees from anon, authenticated;

-- Admin area and feature switch live in code (lib/roles.ts, lib/features.ts).
