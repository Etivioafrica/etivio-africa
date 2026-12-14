"use server";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { nairaToMinor, formatPrice } from "@/lib/format";

// An author asks Etivio to change the price of their live course. Staff decide in Admin, Courses, Price requests.
export async function requestPriceChange(courseId: string, priceNaira: string, reason: string): Promise<{ ok?: string; error?: string; requestedMinor?: number }> {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) return { error: "Only authors can ask for a price change." };
  const db = createAdminClient();
  const { data: course } = await db.from("courses").select("id, title, instructor_id, price_minor, currency").eq("id", courseId).maybeSingle();
  if (!course || course.instructor_id !== user.id) return { error: "That course isn't yours." };

  const cleaned = priceNaira.replace(/[^\d.]/g, "");
  if (!cleaned) return { error: "Enter the price you'd like (0 for free)." };
  const requested = nairaToMinor(cleaned);
  if (requested > 0 && requested < 50000) return { error: "Paid courses need a price of at least ₦500." };
  if (requested === course.price_minor) return { error: "That's already the price." };

  const { error } = await db.from("course_price_requests").insert({
    course_id: course.id,
    requested_by: user.id,
    current_minor: course.price_minor,
    requested_minor: requested,
    reason: reason.trim().slice(0, 1000) || null,
  });
  if (error) return { error: error.code === "23505" ? "You already have a request waiting for this course." : "Could not send the request." };

  after(async () => {
    const { data: staff } = await db.from("user_roles").select("user_id").eq("role", "super_admin");
    const body = `${course.title}: ${formatPrice(course.price_minor, course.currency)} to ${formatPrice(requested, course.currency)}`;
    if (staff?.length) await db.from("notifications").insert(staff.map((s) => ({ user_id: s.user_id, kind: "price_request", title: "Price change requested", body: body.slice(0, 200), href: "/admin/courses/price-requests" })));
  });
  return { ok: "Request sent. We'll let you know when the team decides.", requestedMinor: requested };
}
