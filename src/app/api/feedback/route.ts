import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sessionUser } from "@/lib/supabase/session";
import { MAX_FEEDBACK_PER_HOUR, cleanFeedback } from "@/lib/feedback";

// Takes feedback from the feedback page and the chat box, signed in or not. Saved with the service role.
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  // Bots fill the hidden field; pretend it worked.
  if (body && typeof body === "object" && (body as Record<string, unknown>).website) return NextResponse.json({ ok: true });
  const cleaned = cleanFeedback(body);
  if ("error" in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 });
  const f = cleaned.ok;

  const user = await sessionUser(await createClient());
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const ipHash = createHash("sha256").update(`etivio-feedback:${ip}`).digest("hex").slice(0, 32);
  const db = createAdminClient();

  // A queued message that was already saved (the reply got lost) counts as sent.
  if (f.clientId) {
    const { data: dup } = await db.from("feedback").select("id").eq("client_id", f.clientId).maybeSingle();
    if (dup) return NextResponse.json({ ok: true });
  }
  const { count } = await db.from("feedback").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if ((count ?? 0) >= MAX_FEEDBACK_PER_HOUR) return NextResponse.json({ error: "You've sent a lot of feedback in the last hour. Please try again later." }, { status: 429 });

  const { error } = await db.from("feedback").insert({
    user_id: user?.id ?? null,
    email: f.email || user?.email || null,
    kind: f.kind,
    message: f.message,
    rating: f.rating,
    page: f.page || null,
    source: f.source,
    client_id: f.clientId || null,
    ip_hash: ipHash,
  });
  if (error) return NextResponse.json({ error: "That couldn't be saved. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
