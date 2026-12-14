import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_AGREEMENT, fillAgreement, type AgreementVars, type OnboardRole, type StepKey } from "@/lib/onboarding";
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

const pct = (n: unknown) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0;
};
const share = (n: unknown) => String(100 - pct(n));

export const agreementDate = (at: Date | string = new Date()) =>
  new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

// The agreement the role signs today. Without `userId` only the platform details (commissions, Etivio's company
// details) are filled; with it, the creator's name, address, field and bank details are filled too, which is the
// text they read and the exact copy stored when they sign.
export async function currentAgreement(role: OnboardRole, userId?: string) {
  const db = createAdminClient();
  // Separate reads, so commissions still fill in if a newer settings column can't be read.
  const [{ data: s }, { data: c }, { data: co }] = await Promise.all([
    db.from("platform_settings").select("tutor_agreement, tutor_agreement_version, coach_agreement, coach_agreement_version").maybeSingle(),
    db.from("platform_settings").select("commission_percent, coach_commission_percent, author_link_commission_percent, book_commission_percent").maybeSingle(),
    db.from("platform_settings").select("company_rc_number, company_address").maybeSingle(),
  ]);
  const raw = (role === "tutor" ? s?.tutor_agreement : s?.coach_agreement)?.trim() || DEFAULT_AGREEMENT[role];
  const commission = role === "tutor" ? c?.commission_percent : c?.coach_commission_percent;
  const company = [co?.company_rc_number && ` with registration number ${co.company_rc_number}`, co?.company_address && ` whose registered address is ${co.company_address}`]
    .filter(Boolean)
    .join(",");
  const vars: AgreementVars = {
    date: agreementDate(),
    commission: String(pct(commission)),
    tutor_share: share(commission),
    link_commission: String(pct(c?.author_link_commission_percent)),
    link_tutor_share: share(c?.author_link_commission_percent),
    book_commission: String(pct(c?.book_commission_percent)),
    book_tutor_share: share(c?.book_commission_percent),
    etivio_company: company ? `,${company}` : "",
  };
  if (userId) Object.assign(vars, await creatorVars(userId, role));
  return { text: fillAgreement(raw, vars), version: (role === "tutor" ? s?.tutor_agreement_version : s?.coach_agreement_version) ?? 1 };
}

async function creatorVars(userId: string, role: OnboardRole): Promise<AgreementVars> {
  const db = createAdminClient();
  const [{ data: auth }, { data: p }, o, { data: bank }] = await Promise.all([
    db.auth.admin.getUserById(userId),
    db.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    getOnboarding(userId, role),
    db.from("payout_accounts").select("account_name, bank_name, account_number").eq("user_id", userId).maybeSingle(),
  ]);
  const later = "to be added in Settings";
  return {
    tutor_name: p?.full_name?.trim() || "the Tutor",
    tutor_email: auth.user?.email ?? "",
    tutor_address: o?.address?.trim() || "the address given to Etivio",
    tutor_field: o?.expertise.length ? o.expertise.join(", ") : "their field",
    account_name: bank?.account_name ?? later,
    bank_name: bank?.bank_name ?? later,
    account_number: bank?.account_number ?? later,
    tin: o?.tin?.trim() || "Not provided",
  };
}

// Who signs for Etivio on the signed copy.
export async function etivioSigner() {
  const { data } = await createAdminClient().from("platform_settings").select("agreement_signer_name, agreement_signer_title").maybeSingle();
  return { name: data?.agreement_signer_name?.trim() || "Etivio Africa", title: data?.agreement_signer_title?.trim() || "" };
}

export async function onboardingVideo(role: OnboardRole) {
  const { data: s } = await createAdminClient().from("platform_settings").select("tutor_onboarding_video, coach_onboarding_video").maybeSingle();
  return (role === "tutor" ? s?.tutor_onboarding_video : s?.coach_onboarding_video) ?? null;
}
