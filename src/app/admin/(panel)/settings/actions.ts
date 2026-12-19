"use server";
import { refresh, updateTag } from "next/cache";
import { PLATFORM_TAG } from "@/lib/platform";
import { audit, requireAdmin } from "@/lib/admin";
import { deleteObject, keyFromUrl } from "@/lib/r2";
import type { FormState } from "@/app/(app)/teach/actions";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

// "x.com/etivio" or a full URL → https URL; "" stays empty; null when it isn't a valid link.
function link(raw: string): string | null {
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function savePlatformSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("platform");
  const commission = Number(str(fd, "commission_percent"));
  if (!Number.isFinite(commission) || commission < 0 || commission > 100) return { error: "Commission must be between 0 and 100." };
  const authorCommission = Number(str(fd, "author_link_commission_percent"));
  if (!Number.isFinite(authorCommission) || authorCommission < 0 || authorCommission > 100) return { error: "Author link commission must be between 0 and 100." };
  const bookCommission = Number(str(fd, "book_commission_percent"));
  const bookLinkCommission = Number(str(fd, "book_link_commission_percent"));
  if (![bookCommission, bookLinkCommission].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) return { error: "Book commissions must be between 0 and 100." };
  const whatsapp = str(fd, "support_whatsapp");
  if (whatsapp && !/^\+?[0-9 ]{7,20}$/.test(whatsapp)) return { error: "WhatsApp number should look like +234 801 234 5678." };

  const referralPercent = Number(str(fd, "referral_percent"));
  const friendPercent = Number(str(fd, "referral_friend_percent"));
  const cap = Number(str(fd, "referral_cap"));
  const days = Number(str(fd, "referral_days"));
  if (![referralPercent, friendPercent].every((n) => Number.isFinite(n) && n >= 0 && n <= 50)) return { error: "Invite rewards must be between 0 and 50%." };
  if (!Number.isFinite(cap) || cap < 0 || cap > 10_000_000) return { error: "Set a sensible most-per-reward amount." };
  if (!Number.isInteger(days) || days < 1 || days > 365) return { error: "Days to buy must be between 1 and 365." };
  const holdDays = Number(str(fd, "referral_hold_days") || 7);
  const tutorPercent = Number(str(fd, "tutor_referral_percent") || 5);
  const tutorDays = Number(str(fd, "tutor_referral_days") || 90);
  if (!Number.isInteger(holdDays) || holdDays < 0 || holdDays > 60) return { error: "Hold before paying must be between 0 and 60 days." };
  if (!Number.isFinite(tutorPercent) || tutorPercent < 0 || tutorPercent > 50) return { error: "Inviting a tutor must be between 0 and 50%." };
  if (!Number.isInteger(tutorDays) || tutorDays < 1 || tutorDays > 365) return { error: "Tutor reward window must be between 1 and 365 days." };

  const socials: Record<string, string | null> = {};
  for (const key of ["social_x", "social_instagram", "social_linkedin", "social_youtube", "social_tiktok"]) {
    const url = link(str(fd, key));
    if (url === null) return { error: "One of the social links isn't a valid web address." };
    socials[key] = url || null;
  }

  const { error } = await db
    .from("platform_settings")
    .update({
      commission_percent: commission,
      author_link_commission_percent: authorCommission,
      book_commission_percent: bookCommission,
      book_link_commission_percent: bookLinkCommission,
      referral_percent: referralPercent,
      referral_friend_percent: friendPercent,
      referral_cap_minor: Math.round(cap * 100),
      referral_days: days,
      referral_hold_days: holdDays,
      tutor_referral_percent: tutorPercent,
      tutor_referral_days: tutorDays,
      usd_rate_naira: (() => { const n = Number(str(fd, "usd_rate_naira")); return n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null; })(),
      support_email: str(fd, "support_email") || null,
      support_whatsapp: whatsapp || null,
      ...socials,
      updated_by: admin.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) return { error: "Could not save settings." };
  await audit(admin.id, "settings.update", undefined, { commission_percent: commission, author_link_commission_percent: authorCommission, book_commission_percent: bookCommission, book_link_commission_percent: bookLinkCommission, referral_percent: referralPercent, referral_friend_percent: friendPercent, referral_hold_days: holdDays, tutor_referral_percent: tutorPercent, tutor_referral_days: tutorDays });
  updateTag(PLATFORM_TAG);
  refresh();
  return { ok: "Platform settings saved. Commission changes apply to future sales only." };
}

export async function saveAdminProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("settings");
  const name = str(fd, "full_name");
  if (!name) return { error: "Add your name." };
  // The photo saves on its own from the crop modal (saveAvatar), so this only touches the name.
  const { error } = await db.from("profiles").update({ full_name: name }).eq("id", admin.id);
  if (error) return { error: "Could not save your profile." };
  updateTag(PLATFORM_TAG);
  refresh();
  return { ok: "Profile saved." };
}

// Dashboard welcome banner background. Empty (or "reset") goes back to the built-in default image.
export async function saveHeroBackground(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("platform");
  const url = fd.get("reset") === "1" ? "" : str(fd, "hero_bg_url");
  if (url && !/^https?:\/\//.test(url)) return { error: "Upload an image first." };

  const { data: before } = await db.from("platform_settings").select("hero_bg_url").single();
  const { error } = await db
    .from("platform_settings")
    .update({ hero_bg_url: url || null, updated_by: admin.id, updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) return { error: "Could not save the banner." };
  // Remove the replaced image from R2 so old uploads don't pile up.
  if (before?.hero_bg_url && before.hero_bg_url !== url) await deleteObject(keyFromUrl(before.hero_bg_url));
  await audit(admin.id, "settings.hero_background", undefined, { hero_bg_url: url || null });
  updateTag(PLATFORM_TAG);
  refresh();
  return { ok: url ? "Banner background updated for all learners." : "Banner reset to the default background." };
}

// Used by the crop modal: saves (or with null, resets) the banner background directly.
export async function setHeroBackground(url: string | null): Promise<{ error?: string }> {
  const fd = new FormData();
  if (url) fd.set("hero_bg_url", url);
  else fd.set("reset", "1");
  const res = await saveHeroBackground(null, fd);
  return res?.error ? { error: res.error } : {};
}

export async function saveLearningSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("platform");
  const { error } = await db
    .from("platform_settings")
    .update({
      tutor_applications_open: fd.get("tutor_applications_open") === "on",
      certificate_signer_name: str(fd, "certificate_signer_name").slice(0, 80) || null,
      certificate_signer_title: str(fd, "certificate_signer_title").slice(0, 80) || null,
      updated_by: admin.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) return { error: "Could not save learning settings." };
  await audit(admin.id, "settings.learning", undefined, { tutor_applications_open: fd.get("tutor_applications_open") === "on" });
  updateTag(PLATFORM_TAG);
  refresh();
  return { ok: "Learning settings saved." };
}

export async function saveAnnouncement(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("platform");
  const text = str(fd, "announcement_text").slice(0, 200);
  const active = fd.get("announcement_active") === "on";
  const href = str(fd, "announcement_link");
  const url = href.startsWith("/") ? href : link(href);
  if (url === null) return { error: "The link isn't a valid web address. Use a full link or a path like /learn/browse." };
  if (active && !text) return { error: "Write the announcement before turning it on." };

  const { error } = await db
    .from("platform_settings")
    .update({ announcement_text: text || null, announcement_link: url || null, announcement_active: active, updated_by: admin.id, updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) return { error: "Could not save the announcement." };
  await audit(admin.id, "settings.announcement", undefined, { active, text });
  updateTag(PLATFORM_TAG);
  refresh();
  return { ok: active ? "Announcement is live on learners' dashboards." : "Announcement saved (hidden)." };
}

// Tutor and coach onboarding: auto-approve, the agreement each role signs, and the walkthrough videos. Changing an
// agreement's text bumps its version, so everyone who signed the old one is asked to sign again.
export async function saveOnboardingSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("platform");
  if (!admin.isSuper) return { error: "Only a super admin can change onboarding." };
  const tutorAgreement = str(fd, "tutor_agreement").slice(0, 60000);
  const coachAgreement = str(fd, "coach_agreement").slice(0, 60000);
  const videos: Record<string, string | null> = {};
  for (const key of ["tutor_onboarding_video", "coach_onboarding_video"]) {
    const url = link(str(fd, key));
    if (url === null) return { error: "One of the video links isn't a valid web address." };
    if (url && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//.test(url)) return { error: "Walkthrough videos must be YouTube links." };
    videos[key] = url || null;
  }
  const { data: before } = await db.from("platform_settings").select("tutor_agreement, tutor_agreement_version, coach_agreement, coach_agreement_version").single();
  const tutorChanged = (before?.tutor_agreement ?? "") !== tutorAgreement;
  const coachChanged = (before?.coach_agreement ?? "") !== coachAgreement;
  const autoApprove = fd.get("auto_approve_creators") === "on";
  const company = {
    company_rc_number: str(fd, "company_rc_number").slice(0, 40) || null,
    company_address: str(fd, "company_address").slice(0, 300) || null,
    agreement_signer_name: str(fd, "agreement_signer_name").slice(0, 80) || null,
    agreement_signer_title: str(fd, "agreement_signer_title").slice(0, 80) || null,
  };
  const { error } = await db
    .from("platform_settings")
    .update({
      auto_approve_creators: autoApprove,
      ...company,
      tutor_agreement: tutorAgreement || null,
      coach_agreement: coachAgreement || null,
      ...(tutorChanged ? { tutor_agreement_version: (before?.tutor_agreement_version ?? 1) + 1 } : {}),
      ...(coachChanged ? { coach_agreement_version: (before?.coach_agreement_version ?? 1) + 1 } : {}),
      ...videos,
      updated_by: admin.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) return { error: "Could not save onboarding settings." };
  await audit(admin.id, "settings.onboarding", undefined, { auto_approve_creators: autoApprove, tutor_agreement_changed: tutorChanged, coach_agreement_changed: coachChanged });
  updateTag(PLATFORM_TAG);
  refresh();
  return { ok: tutorChanged || coachChanged ? "Saved. Creators will be asked to sign the new agreement." : "Onboarding settings saved." };
}
