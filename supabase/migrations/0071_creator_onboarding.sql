-- Etivio Africa: tutor and coach onboarding. After an application is approved (by an admin, or straight away when
-- auto-approve is on) the creator goes through a short wizard: professional profile, payout account, the signed
-- creator agreement, then a how-to step. Until it's finished they can build drafts but can't submit a course or
-- product for review or publish a coach page.
--
-- A row is created when the role is granted. Creators approved before this migration have no row and aren't
-- blocked; if they start onboarding themselves their row has required = false.

alter table public.platform_settings
  -- Approve tutor and coach applications as soon as they're sent, so people go straight to onboarding.
  add column auto_approve_creators boolean not null default false,
  -- The agreement each role signs. Empty means the built-in default text. The version goes up on every change, and
  -- each signature keeps a copy of the exact text that was signed.
  add column tutor_agreement text check (length(tutor_agreement) <= 60000),
  add column tutor_agreement_version integer not null default 1,
  add column coach_agreement text check (length(coach_agreement) <= 60000),
  add column coach_agreement_version integer not null default 1,
  -- YouTube walkthroughs shown in the "how Etivio works" step.
  add column tutor_onboarding_video text check (tutor_onboarding_video is null or tutor_onboarding_video ~ '^https://'),
  add column coach_onboarding_video text check (coach_onboarding_video is null or coach_onboarding_video ~ '^https://');

create table public.creator_onboarding (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null check (role in ('tutor', 'coach')),
  required boolean not null default true,

  -- Professional details that don't already live on profiles (name, photo, headline, bio, links, country do).
  expertise text[] not null default '{}' check (cardinality(expertise) <= 12),
  years_experience smallint check (years_experience between 0 and 70),
  qualifications text check (length(qualifications) <= 2000),
  phone text check (length(phone) <= 30),
  profile_done_at timestamptz,
  payout_done_at timestamptz,

  -- The signed agreement.
  signed_name text check (length(signed_name) <= 120),
  signature_key text,
  agreement_version integer,
  agreement_text text,
  signed_at timestamptz,
  signed_ip text,
  signed_ua text check (length(signed_ua) <= 400),

  training_done_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, role)
);

create index creator_onboarding_open_idx on public.creator_onboarding (created_at desc) where completed_at is null;

alter table public.creator_onboarding enable row level security;

-- Read-only from the browser. Every write goes through server actions with the service role, so nobody can mark
-- their own agreement as signed.
create policy "read own onboarding" on public.creator_onboarding for select to authenticated using (user_id = auth.uid());
create policy "admins read onboarding" on public.creator_onboarding for select to authenticated using (public.is_admin());
