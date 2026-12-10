-- Etivio Africa: the tutor partnership agreement names both parties, so onboarding now collects the creator's
-- address (and optional tax ID), and Settings → Onboarding holds Etivio's company details and who signs for Etivio.
-- These fill the {placeholders} in the agreement text when a creator reads and signs it.

alter table public.creator_onboarding
  add column address text check (length(address) <= 300),
  add column tin text check (length(tin) <= 40);

alter table public.platform_settings
  add column company_rc_number text check (length(company_rc_number) <= 40),
  add column company_address text check (length(company_address) <= 300),
  add column agreement_signer_name text check (length(agreement_signer_name) <= 80),
  add column agreement_signer_title text check (length(agreement_signer_title) <= 80);

-- The built-in tutor agreement was replaced with the full Etivio Tutor Partnership Agreement, so anyone who signed
-- the earlier placeholder text is asked to sign the new version.
update public.platform_settings set tutor_agreement_version = tutor_agreement_version + 1 where tutor_agreement is null;
