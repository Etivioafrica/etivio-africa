-- Communities, made to be used: learners join their course's community automatically, tutors and moderators can
-- post announcements that reach everyone, and a member can mute a community without leaving it.

alter table public.community_members add column if not exists muted boolean not null default false;

alter table public.community_posts drop constraint if exists community_posts_category_check;
alter table public.community_posts
  add constraint community_posts_category_check check (category in ('discussion', 'question', 'win', 'resource', 'announcement'));

-- Enrolling in a course puts the learner in that course's community (every way of enrolling ends here).
create or replace function public.join_course_communities()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c record;
  added int;
begin
  for c in select id, slug, name from public.communities where join_mode = 'course' and course_id = new.course_id and status = 'active' loop
    insert into public.community_members (community_id, user_id, role, status) values (c.id, new.user_id, 'member', 'active')
      on conflict (community_id, user_id) do nothing;
    get diagnostics added = row_count;
    if added > 0 then
      perform public.notify(new.user_id, 'community', 'Your course community: ' || c.name, 'Say hello and ask your questions here.', '/communities/' || c.slug);
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists enrollments_join_communities on public.enrollments;
create trigger enrollments_join_communities after insert on public.enrollments
  for each row execute function public.join_course_communities();

-- Students already enrolled today (no notification for these; they were never asked).
insert into public.community_members (community_id, user_id, role, status)
select c.id, e.user_id, 'member', 'active'
  from public.communities c
  join public.enrollments e on e.course_id = c.course_id
 where c.join_mode = 'course' and c.status = 'active'
on conflict (community_id, user_id) do nothing;

-- An announcement tells every active member who hasn't muted the community (never its writer).
create or replace function public.notify_community_announcement()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c record;
begin
  if new.category <> 'announcement' or new.hidden then return new; end if;
  select slug, name into c from public.communities where id = new.community_id;
  insert into public.notifications (user_id, kind, title, body, href)
  select m.user_id, 'community', 'Announcement in ' || c.name, left(new.body, 200), '/communities/' || c.slug
    from public.community_members m
   where m.community_id = new.community_id and m.status = 'active' and not m.muted and m.user_id <> new.author_id;
  return new;
end;
$$;
drop trigger if exists community_posts_announce on public.community_posts;
create trigger community_posts_announce after insert on public.community_posts
  for each row execute function public.notify_community_announcement();
