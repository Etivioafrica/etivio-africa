"use server";
import { refresh } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { startOnboarding } from "@/lib/data/onboarding";
import { emailApplicationDecision, notifyApplicationReceived } from "@/lib/email/notify";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { getPlatformSettings } from "@/lib/platform";
import { CREATOR_ROLES, LIVE_CREATOR_ROLES, ROLE_LABELS, type AppRole } from "@/lib/roles";
import type { FormState } from "@/app/(app)/teach/actions";
import { moderate } from "@/lib/moderation";

// Users apply for creator roles; a super admin approves them in the admin.
export async function applyForRole(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const role = String(fd.get("role") ?? "") as AppRole;
  if (!CREATOR_ROLES.includes(role) || !LIVE_CREATOR_ROLES.includes(role)) return { error: "This role isn't open for applications yet." };
  if (user.roles.includes(role)) return { error: `You're already a ${ROLE_LABELS[role].toLowerCase()}.` };
  if (role === "tutor" && !(await getPlatformSettings()).tutorApplicationsOpen) return { error: "Tutor applications are closed right now. Please check back later." };
  // Auto-approve (Settings → Onboarding): no note needed, the role is granted now and they go straight into onboarding.
  const db = createAdminClient();
  const { data: s } = await db.from("platform_settings").select("auto_approve_creators").maybeSingle();
  const instant = !!s?.auto_approve_creators && (role === "tutor" || role === "coach");
  const message = String(fd.get("message") ?? "").trim().slice(0, 2000) || (instant ? "Started onboarding" : "");
  if (message.length < (instant ? 1 : 20)) return { error: "Tell us a little about what you want to teach (at least 20 characters)." };

  const check = await moderate("profile", user.id, [message], `/admin/users/${user.id}`);
  if (check.error) return { error: check.error };
  const supabase = await createClient();
  const { data: app, error } = await supabase.from("role_applications").insert({ user_id: user.id, role, message }).select("id").single();
  if (error) return { error: error.code === "23505" ? "Your application is already being reviewed." : "Could not send your application." };

  if (instant) {
    await db.from("role_applications").update({ status: "approved", reviewed_at: new Date().toISOString(), review_note: "Approved automatically" }).eq("id", app.id);
    await db.from("user_roles").upsert({ user_id: user.id, role }, { onConflict: "user_id,role", ignoreDuplicates: true });
    await startOnboarding(user.id, role);
    after(() => emailApplicationDecision(user.id, role, true, null));
    redirect(`/onboarding/${role}`);
  }

  after(() => notifyApplicationReceived(user.id, role, message));
  refresh();
  return { ok: "Application sent. We usually reply within a few hours, and we'll email you the moment you're approved." };
}
