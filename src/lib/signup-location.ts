import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

const WEEK = 7 * 24 * 60 * 60 * 1000;

// Saves where a new account signed up from (Vercel's IP location headers), once. Called from the routes every new
// account passes through (email confirm link, Google callback). Only for accounts made in the last week, so an old
// account signing in from somewhere new is never counted as a signup there. Locally there are no headers: skipped.
export async function recordSignupLocation(userId: string, createdAt: string | undefined, headers: Headers) {
  const country = headers.get("x-vercel-ip-country")?.toUpperCase();
  if (!country || !/^[A-Z]{2}$/.test(country)) return;
  if (!createdAt || Date.now() - Date.parse(createdAt) > WEEK) return;
  let city: string | null = null;
  try {
    city = decodeURIComponent(headers.get("x-vercel-ip-city") ?? "").slice(0, 80) || null;
  } catch {
    city = null;
  }
  await createAdminClient()
    .from("profiles")
    .update({ signup_country: country, signup_city: city })
    .eq("id", userId)
    .is("signup_country", null);
}
