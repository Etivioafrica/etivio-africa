import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// A content editor adds courses and products on the admin's behalf. When the owner is a tutor, the item is handed to
// them as a draft and they publish it themselves, under the usual tutor rules. When Etivio owns it (a super admin account),
// it goes to the admin for approval instead.
export async function handsToTutor(db: SupabaseClient<Database>, ownerId: string | null | undefined) {
  if (!ownerId) return false;
  const { data } = await db.from("user_roles").select("role").eq("user_id", ownerId);
  const roles = (data ?? []).map((r) => r.role);
  return roles.includes("tutor") && !roles.includes("super_admin");
}
