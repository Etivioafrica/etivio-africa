"use server";
import { createClient } from "@/lib/supabase/server";
import { sessionUser } from "@/lib/supabase/session";

// The explore page is cached for everyone, so each visitor's hearts are filled in after it loads.
export async function mySavedCourses(): Promise<{ signedIn: boolean; ids: string[] }> {
  const supabase = await createClient();
  const user = await sessionUser(supabase);
  if (!user) return { signedIn: false, ids: [] };
  const { data } = await supabase.from("saved_courses").select("course_id").eq("user_id", user.id);
  return { signedIn: true, ids: (data ?? []).map((r) => r.course_id) };
}
