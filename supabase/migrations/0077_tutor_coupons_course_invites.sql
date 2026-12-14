-- Tutor coupons, adding students by email, and admin email broadcasts.
--
-- 1. Coupons get an owner. A coupon with owner_id is a tutor's: it only ever takes money off that tutor's own
--    courses and products (checked in src/lib/data/coupons.ts), so a tutor can never discount someone else's work.
--    Admin coupons keep owner_id null and work as before.
-- 2. course_invites: a tutor (for their own course) or an admin adds students by email, for example people taught
--    offline. Someone who already has an account is enrolled straight away and the row is marked claimed. Anyone
--    else gets an email asking them to sign up; once they confirm that email address, the trigger below enrolls
--    them in every course they were added to. No account is ever made for them.
-- 3. email_broadcasts: a record of each email an admin sent to a group (who it went to, how many, the wording).

-- 1. Tutor coupons --------------------------------------------------------------------------------------------------

alter table public.coupons add column owner_id uuid references public.profiles (id) on delete cascade;
create index coupons_owner_idx on public.coupons (owner_id) where owner_id is not null;

-- 2. Course invites -------------------------------------------------------------------------------------------------

create table public.course_invites (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  name text,
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  emailed_at timestamptz,
  emails_sent integer not null default 0,
  claimed_at timestamptz,
  claimed_by uuid references public.profiles (id) on delete set null,
  unique (course_id, email)
);
create index course_invites_email_idx on public.course_invites (email) where claimed_at is null;
create index course_invites_course_idx on public.course_invites (course_id);

alter table public.course_invites enable row level security;
revoke all on public.course_invites from anon, authenticated;

-- Enrolls the account in every course its email was invited to and marks the invites claimed. Safe to run twice.
create or replace function public.claim_course_invites(p_user_id uuid, p_email text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer := 0;
begin
  if p_user_id is null or coalesce(p_email, '') = '' then
    return 0;
  end if;
  insert into public.enrollments (user_id, course_id)
  select p_user_id, i.course_id
  from public.course_invites i
  where i.email = lower(p_email) and i.claimed_at is null
  on conflict (user_id, course_id) do nothing;

  update public.course_invites
  set claimed_at = now(), claimed_by = p_user_id
  where email = lower(p_email) and claimed_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.claim_course_invites(uuid, text) from public, anon, authenticated;

-- Claims only once the email address is confirmed (or arrives confirmed, as with Google), so nobody can take
-- someone else's place by signing up with their address. A failure here must never stop a sign-up.
create or replace function public.claim_invites_on_confirm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    begin
      perform public.claim_course_invites(new.id, new.email);
    exception when others then null;
    end;
  end if;
  return new;
end;
$$;

-- Named to sort after on_auth_user_created, so the profile row exists before enrollments point at it.
create trigger on_auth_user_invites_claim
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.claim_invites_on_confirm();

-- 3. Admin broadcasts -----------------------------------------------------------------------------------------------

create table public.email_broadcasts (
  id uuid primary key default gen_random_uuid(),
  sent_by uuid references public.profiles (id) on delete set null,
  audience text not null,
  audience_label text not null,
  subject text not null,
  body text not null,
  recipients integer not null default 0,
  created_at timestamptz not null default now()
);
create index email_broadcasts_created_idx on public.email_broadcasts (created_at desc);

alter table public.email_broadcasts enable row level security;
revoke all on public.email_broadcasts from anon, authenticated;
