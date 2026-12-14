import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { startOnboarding } from "@/lib/data/onboarding";

// Auto-approve (Settings > Onboarding): grant the role now, record it as an approved application and open onboarding.
export async function grantCreatorInstantly(userId: string, role: "tutor" | "coach", applicationId?: string) {
  const db = createAdminClient();
  const now = new Date().toISOString();
  if (applicationId) {
    await db.from("role_applications").update({ status: "approved", reviewed_at: now, review_note: "Approved automatically" }).eq("id", applicationId);
  } else {
    await db.from("role_applications").insert({ user_id: userId, role, message: "Started onboarding", status: "approved", reviewed_at: now, review_note: "Approved automatically" });
  }
  await db.from("user_roles").upsert({ user_id: userId, role }, { onConflict: "user_id,role", ignoreDuplicates: true });
  await startOnboarding(userId, role);
}

export async function autoApproveOn() {
  const { data } = await createAdminClient().from("platform_settings").select("auto_approve_creators").maybeSingle();
  return !!data?.auto_approve_creators;
}
