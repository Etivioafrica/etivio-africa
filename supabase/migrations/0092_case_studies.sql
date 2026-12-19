-- Step 7 of the whitepaper roadmap: case studies (the Business Playbook).
-- A structured write-up of a real business: where, what sector, what stage, what it cost, what went wrong,
-- what was learned. Authors can post anonymously; sponsored ones are labelled and ranked after independent ones.
-- Read and written by the app with the service role only.

create table if not exists public.case_studies (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 4 and 140),
  summary text not null default '' check (char_length(summary) <= 600),
  country text not null default '',
  city text not null default '' check (char_length(city) <= 80),
  sector text not null default 'other',
  stage text not null default 'early' check (stage in ('idea', 'early', 'growing', 'established', 'closed')),
  currency text not null default 'NGN' check (currency in ('NGN', 'GHS', 'KES', 'ZAR', 'USD', 'GBP', 'EUR', 'XOF', 'XAF')),
  cost_min numeric check (cost_min is null or cost_min >= 0),
  cost_max numeric check (cost_max is null or cost_max >= 0),
  assumptions text not null default '' check (char_length(assumptions) <= 3000),
  suppliers text not null default '' check (char_length(suppliers) <= 3000),
  tools text not null default '' check (char_length(tools) <= 3000),
  channels text not null default '' check (char_length(channels) <= 3000),
  failures text not null default '' check (char_length(failures) <= 4000),
  lessons text not null default '' check (char_length(lessons) <= 4000),
  anonymous boolean not null default false,
  sponsored boolean not null default false,
  sponsor_name text not null default '' check (char_length(sponsor_name) <= 120),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_tsv tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '') || ' ' || coalesce(sector, '') || ' ' || coalesce(country, '') || ' ' || coalesce(city, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(lessons, '') || ' ' || coalesce(failures, '') || ' ' || coalesce(tools, '') || ' ' || coalesce(channels, '') || ' ' || coalesce(suppliers, '') || ' ' || coalesce(assumptions, '')), 'C')
  ) stored,
  constraint case_studies_cost_range check (cost_min is null or cost_max is null or cost_max >= cost_min),
  constraint case_studies_sponsor check (not sponsored or char_length(sponsor_name) > 0)
);

create index if not exists case_studies_search_idx on public.case_studies using gin (search_tsv);
create index if not exists case_studies_list_idx on public.case_studies (hidden, sponsored, created_at desc);
create index if not exists case_studies_sector_idx on public.case_studies (sector);
create index if not exists case_studies_country_idx on public.case_studies (country);
create index if not exists case_studies_author_idx on public.case_studies (author_id);

alter table public.case_studies enable row level security;
revoke all on public.case_studies from anon, authenticated;
