-- Community owners define their own post topics; posts from brand-new members wait for a moderator before they show.
alter table public.communities add column if not exists topics text[] not null default '{}' check (cardinality(topics) <= 8);
alter table public.community_posts add column if not exists topic text check (topic is null or char_length(topic) <= 24);
alter table public.community_posts add column if not exists pending_review boolean not null default false;
create index if not exists community_posts_topic_idx on public.community_posts (community_id, topic, created_at desc) where topic is not null;
