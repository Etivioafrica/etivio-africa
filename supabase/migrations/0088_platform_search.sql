-- Platform-wide search (roadmap step 4). Postgres full-text search, no paid service.
-- Each searchable table gets a generated tsvector column and a GIN index.

alter table public.campus_posts add column if not exists search_tsv tsvector
  generated always as (to_tsvector('english'::regconfig, coalesce(body, ''))) stored;
create index if not exists campus_posts_search_idx on public.campus_posts using gin (search_tsv);

alter table public.campus_comments add column if not exists search_tsv tsvector
  generated always as (to_tsvector('english'::regconfig, coalesce(body, ''))) stored;
create index if not exists campus_comments_search_idx on public.campus_comments using gin (search_tsv);

alter table public.courses add column if not exists search_tsv tsvector
  generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english'::regconfig, coalesce(description, '')), 'C')
  ) stored;
create index if not exists courses_search_idx on public.courses using gin (search_tsv);

alter table public.products add column if not exists search_tsv tsvector
  generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english'::regconfig, coalesce(description, '')), 'C')
  ) stored;
create index if not exists products_search_idx on public.products using gin (search_tsv);

alter table public.communities add column if not exists search_tsv tsvector
  generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(description, '')), 'B')
  ) stored;
create index if not exists communities_search_idx on public.communities using gin (search_tsv);

alter table public.projects add column if not exists search_tsv tsvector
  generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(brief, '')), 'B')
  ) stored;
create index if not exists projects_search_idx on public.projects using gin (search_tsv);

alter table public.blog_posts add column if not exists search_tsv tsvector
  generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('english'::regconfig, coalesce(content, '')), 'C')
  ) stored;
create index if not exists blog_posts_search_idx on public.blog_posts using gin (search_tsv);

-- Names use the 'simple' config so they are not stemmed.
alter table public.profiles add column if not exists search_tsv tsvector
  generated always as (
    setweight(to_tsvector('simple'::regconfig, coalesce(full_name, '') || ' ' || coalesce(username, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(headline, '') || ' ' || coalesce(bio, '')), 'B')
  ) stored;
create index if not exists profiles_search_idx on public.profiles using gin (search_tsv);

-- Searches that returned nothing, so admins know what content to seed.
create table if not exists public.search_misses (
  id bigint generated always as identity primary key,
  query text not null,
  filters jsonb not null default '{}'::jsonb,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists search_misses_created_idx on public.search_misses (created_at desc);
alter table public.search_misses enable row level security;
revoke all on public.search_misses from anon, authenticated;
