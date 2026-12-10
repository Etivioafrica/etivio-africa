import { NextResponse, type NextRequest } from "next/server";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPlatformSettings } from "@/lib/platform";
import { autoApproveOn, grantCreatorInstantly } from "@/lib/data/creator-start";
import { emailApplicationDecision } from "@/lib/email/notify";

// The "Create" button. Signed in: straight into creator setup (or the dashboard if already a creator).
// Signed out: the Become a creator page, whose sign-up links come back here.
export async function GET(req: NextRequest) {
  const go = (path: string) => NextResponse.redirect(new URL(path, req.url));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  // From a button on the creator page itself, go straight to sign up instead of reloading the page.
  if (!user) return go(req.nextUrl.searchParams.has("signup") ? "/signup?next=/start-creating" : "/become-a-creator");

  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  if ((roles ?? []).some((r) => r.role === "tutor" || r.role === "super_admin")) return go("/teach");

  const [{ tutorApplicationsOpen }, instant, { data: pending }] = await Promise.all([
    getPlatformSettings(),
    autoApproveOn(),
    supabase.from("role_applications").select("id").eq("user_id", user.id).eq("role", "tutor").eq("status", "pending").maybeSingle(),
  ]);
  if (!tutorApplicationsOpen || !instant) return go("/become-a-creator#apply");

  await grantCreatorInstantly(user.id, "tutor", pending?.id);
  after(() => emailApplicationDecision(user.id, "tutor", true, null));
  return go("/onboarding/tutor");
}
