-- Highway structured questions and answers (white paper section 8, roadmap step 3).
-- Question posts get topic tags (course categories) and an optional country. A top-level comment on a question is an
-- answer: it carries a label (personal experience, source-backed with a link, or opinion), an optional date and place
-- of what was seen, and a count of "useful" votes. The asker can accept one answer. Replies to an answer stay plain
-- comments. Writes go through server actions with the service role after checking who is asking.

alter table public.campus_posts
  add column if not exists topics text[] not null default '{}',
  add column if not exists country text check (country is null or char_length(country) between 2 and 60),
  add column if not exists accepted_comment_id uuid references public.campus_comments (id) on delete set null;

create index if not exists campus_posts_topics_idx on public.campus_posts using gin (topics);

alter table public.campus_comments
  add column if not exists answer_label text check (answer_label in ('experience', 'source', 'opinion')),
  add column if not exists source_url text check (source_url is null or char_length(source_url) <= 500),
  add column if not exists observed_on date,
  add column if not exists observed_place text check (observed_place is null or char_length(observed_place) <= 120),
  add column if not exists useful_count integer not null default 0;

-- A source-backed answer must carry its link.
alter table public.campus_comments
  add constraint campus_comments_source_link check (answer_label is distinct from 'source' or source_url is not null);

create table public.campus_answer_votes (
  comment_id uuid not null references public.campus_comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

alter table public.campus_answer_votes enable row level security;
revoke all on public.campus_answer_votes from anon, authenticated;

create or replace function public.campus_answer_vote_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.campus_comments
    set useful_count = greatest(0, useful_count + case when tg_op = 'INSERT' then 1 else -1 end)
    where id = coalesce(new.comment_id, old.comment_id);
  return null;
end;
$$;

create trigger campus_answer_votes_count
  after insert or delete on public.campus_answer_votes
  for each row execute function public.campus_answer_vote_count();
