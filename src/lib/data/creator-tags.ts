import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type CreatorTag = "Tutor" | "Author" | "Coach";

// Tags are earned by publishing, never applied for: Tutor for a published course, Author for a published book or
// product, Coach for a live coach page.
export async function creatorTags(userId: string): Promise<CreatorTag[]> {
  const db = createAdminClient();
  const [courses, products, coach] = await Promise.all([
    db.from("courses").select("id", { count: "exact", head: true }).eq("instructor_id", userId).eq("status", "published"),
    db.from("products").select("id", { count: "exact", head: true }).eq("creator_id", userId).eq("status", "published"),
    db.from("coach_profiles").select("user_id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "live"),
  ]);
  return [courses.count ? "Tutor" : null, products.count ? "Author" : null, coach.count ? "Coach" : null].filter((t): t is CreatorTag => !!t);
}
