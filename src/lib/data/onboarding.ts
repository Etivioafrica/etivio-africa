import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_AGREEMENT, fillAgreement, type OnboardRole, type StepKey } from "@/lib/onboarding";
import type { Database } from "@/lib/database.types";

export type Onboarding = Database["public"]["Tables"]["creator_onboarding"]["Row"];

export async function getOnboarding(userId: string, role: OnboardRole): Promise<Onboarding | null> {
  const { data } = await createAdminClient().from("creator_onboarding").select("*").eq("user_id", userId).eq("role", role).maybeSingle();
  return data;
}

// Called whenever a tutor or coach role is granted. Leaves an existing row alone.
export async function startOnboarding(userId: string, role: string, required = true) {
  if (role !== "tutor" && role !== "coach") return;
  await createAdminClient().from("creator_onboarding").upsert({ user_id: userId, role, required }, { onConflict: "user_id,role", ignoreDuplicates: true });
}

// The message to show when onboarding stops someone submitting or publishing, or null when they may go ahead.
export async function onboardingBlock(userId: string, role: OnboardRole): Promise<string | null> {
  const o = await getOnboarding(userId, role);
  if (!o || !o.required || o.completed_at) return null;
  return "Finish your onboarding first. It takes a few minutes and includes signing the creator agreement.";
}

export function stepDone(o: Onboarding | null, step: StepKey) {
  if (!o) return false;
  if (step === "profile") return !!o.profile_done_at;
  if (step === "payout") return !!o.payout_done_at;
  if (step === "agreement") return !!o.signed_at;
  return !!o.training_done_at;
}

// The agreement the role signs today, with the live commission filled in.
export async function currentAgreement(role: OnboardRole) {
  const db = createAdminClient();
  // Two reads, so the commission is right even if the agreement columns can't be read.
  const [{ data: s }, { data: c }] = await Promise.all([
    db.from("platform_settings").select("tutor_agreement, tutor_agreement_version, coach_agreement, coach_agreement_version").maybeSingle(),
    db.from("platform_settings").select("commission_percent, coach_commission_percent").maybeSingle(),
  ]);
  const raw = (role === "tutor" ? s?.tutor_agreement : s?.coach_agreement)?.trim() || DEFAULT_AGREEMENT[role];
  const commission = Number(role === "tutor" ? c?.commission_percent : c?.coach_commission_percent) || 0;
  return { text: fillAgreement(raw, commission), version: (role === "tutor" ? s?.tutor_agreement_version : s?.coach_agreement_version) ?? 1 };
}

export async function onboardingVideo(role: OnboardRole) {
  const { data: s } = await createAdminClient().from("platform_settings").select("tutor_onboarding_video, coach_onboarding_video").maybeSingle();
  return (role === "tutor" ? s?.tutor_onboarding_video : s?.coach_onboarding_video) ?? null;
}
