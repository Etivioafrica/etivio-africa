"use server";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteObject, putObject } from "@/lib/r2";
import { isCountry } from "@/lib/countries";
import { moderate } from "@/lib/moderation";
import { currentAgreement, getOnboarding, startOnboarding } from "@/lib/data/onboarding";
import { isOnboardRole, type OnboardRole } from "@/lib/onboarding";
import { savePayoutAccount } from "@/app/(app)/settings/actions";
import type { FormState } from "@/app/(app)/teach/actions";

const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const now = () => new Date().toISOString();

// The signed-in creator, checked to hold the role, with their onboarding row (created if missing: someone approved
// before onboarding existed who opens it themselves isn't blocked by it).
async function creator(fd: FormData) {
  const role = String(fd.get("role") ?? "");
  if (!isOnboardRole(role)) throw new Error("Unknown role.");
  const user = await getCurrentUser();
  if (!user.roles.includes(role)) redirect(role === "coach" ? "/coaches/apply" : "/become-a-creator");
  if (!(await getOnboarding(user.id, role))) await startOnboarding(user.id, role, false);
  return { user, role: role as OnboardRole, db: createAdminClient() };
}

function link(raw: string): string | null | undefined {
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes(".") ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function saveOnboardingProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const { user, role, db } = await creator(fd);
  const fullName = str(fd, "full_name", 80);
  const headline = str(fd, "headline", 120);
  const bio = str(fd, "bio", 2000);
  const expertise = [...new Set(str(fd, "expertise", 600).split(",").map((t) => t.trim().slice(0, 40)).filter(Boolean))].slice(0, 12);
  const years = Number(str(fd, "years_experience", 3));
  const qualifications = str(fd, "qualifications", 2000);
  const phone = str(fd, "phone", 30);
  const address = str(fd, "address", 300);
  const tin = str(fd, "tin", 40);
  const country = str(fd, "country", 60);
  const linkedin = link(str(fd, "linkedin_url", 300));
  const website = link(str(fd, "website_url", 300));

  if (fullName.length < 2) return { error: "Add your full name." };
  if (headline.length < 5) return { error: "Add a short headline, like \"Product designer at Paystack\"." };
  if (bio.length < 50) return { error: "Tell learners about yourself in at least 50 characters." };
  if (!expertise.length) return { error: "Add at least one area you teach." };
  if (!Number.isInteger(years) || years < 0 || years > 70) return { error: "Years of experience should be a whole number." };
  if (address.length < 8) return { error: "Add your address. Your agreement is made out to it." };
  if (!/^\+?[0-9 ()-]{7,20}$/.test(phone)) return { error: "Add a phone number we can reach you on, like +234 801 234 5678." };
  if (!isCountry(country)) return { error: "Pick your country." };
  if (linkedin === undefined || website === undefined) return { error: "One of your links isn't a valid web address." };

  const check = await moderate("profile", user.id, [fullName, headline, bio, qualifications, expertise.join(", ")], `/admin/users/${user.id}`);
  if (check.error) return { error: check.error };

  const [{ error: pErr }, { error: oErr }] = await Promise.all([
    db.from("profiles").update({ full_name: fullName, headline, bio, country, linkedin_url: linkedin, website_url: website }).eq("id", user.id),
    db
      .from("creator_onboarding")
      .update({ expertise, years_experience: years, qualifications: qualifications || null, phone, address, tin: tin || null, profile_done_at: now(), updated_at: now() })
      .eq("user_id", user.id)
      .eq("role", role),
  ]);
  if (pErr || oErr) return { error: "Could not save your profile. Please try again." };
  redirect(`/onboarding/${role}?step=payout`);
}

export async function saveOnboardingPayout(_prev: FormState, fd: FormData): Promise<FormState> {
  const { user, role, db } = await creator(fd);
  const res = await savePayoutAccount(null, fd);
  if (res?.error) return res;
  await db.from("creator_onboarding").update({ payout_done_at: now(), updated_at: now() }).eq("user_id", user.id).eq("role", role);
  redirect(`/onboarding/${role}?step=agreement`);
}

// Keeps the payout account they already have (added in Settings before onboarding).
export async function keepPayout(fd: FormData) {
  const { user, role, db } = await creator(fd);
  const { data: acct } = await db.from("payout_accounts").select("user_id").eq("user_id", user.id).maybeSingle();
  if (acct) await db.from("creator_onboarding").update({ payout_done_at: now(), updated_at: now() }).eq("user_id", user.id).eq("role", role);
  redirect(`/onboarding/${role}?step=agreement`);
}

const MAX_SIGNATURE_BYTES = 1_500_000;

// `signature` is a PNG data URL from the signature pad (drawn, or an uploaded photo redrawn on a canvas). It's
// re-encoded with sharp so only pixels are stored, under a random name, and the exact agreement text is kept with it.
export async function signAgreement(_prev: FormState, fd: FormData): Promise<FormState> {
  const { user, role, db } = await creator(fd);
  const signedName = str(fd, "signed_name", 120);
  const data = String(fd.get("signature") ?? "");
  if (fd.get("agree") !== "on") return { error: "Tick the box to confirm you agree." };
  if (signedName.length < 2) return { error: "Type your full name." };
  const m = data.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return { error: "Add your signature: draw it or upload a photo of it." };
  const raw = Buffer.from(m[1], "base64");
  if (raw.length > MAX_SIGNATURE_BYTES) return { error: "That signature image is too large. Try a smaller photo." };

  let png: Buffer;
  try {
    png = await sharp(raw, { limitInputPixels: 8_000_000 }).resize(1200, 500, { fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer();
  } catch {
    return { error: "We couldn't read that signature. Try drawing it instead." };
  }
  const current = await getOnboarding(user.id, role);
  if (!current?.profile_done_at || !current.address) return { error: "Finish your profile first. Your agreement is made out to the details you give there." };
  const { text, version } = await currentAgreement(role, user.id);
  const key = `signatures/${randomUUID()}.png`;
  try {
    await putObject(key, png, "image/png");
  } catch {
    return { error: "Could not save your signature. Please try again." };
  }

  const h = await headers();
  const before = await getOnboarding(user.id, role);
  const { error } = await db
    .from("creator_onboarding")
    .update({
      signed_name: signedName,
      signature_key: key,
      agreement_version: version,
      agreement_text: text,
      signed_at: now(),
      signed_ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64) || null,
      signed_ua: (h.get("user-agent") ?? "").slice(0, 400) || null,
      updated_at: now(),
    })
    .eq("user_id", user.id)
    .eq("role", role);
  if (error) return { error: "Could not save your signature. Please try again." };
  // Signing again (a new agreement version) replaces the old signature picture.
  if (before?.signature_key && before.signature_key !== key) await deleteObject(before.signature_key);
  redirect(`/onboarding/${role}?step=learn`);
}

export async function finishOnboarding(fd: FormData) {
  const { user, role, db } = await creator(fd);
  const o = await getOnboarding(user.id, role);
  if (!o?.profile_done_at) redirect(`/onboarding/${role}?step=profile`);
  if (!o.signed_at) redirect(`/onboarding/${role}?step=agreement`);
  await db.from("creator_onboarding").update({ training_done_at: now(), completed_at: o.completed_at ?? now(), updated_at: now() }).eq("user_id", user.id).eq("role", role);
  refresh();
  redirect(`/onboarding/${role}?step=done`);
}
