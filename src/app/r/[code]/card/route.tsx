import { ImageResponse } from "next/og";
import { cleanRefCode } from "@/lib/referral";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/email/site";

// A square share card for an invite link (Instagram posts and stories, WhatsApp status). Square so it fits both.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = cleanRefCode((await params).code);
  if (!code) return new Response("Not found", { status: 404 });
  const db = createAdminClient();
  const [{ data }, { data: settings }] = await Promise.all([
    db.from("profiles").select("full_name").eq("referral_code", code).is("deleted_at", null).maybeSingle(),
    db.from("platform_settings").select("referral_friend_percent").maybeSingle(),
  ]);
  const cashBack = Number(settings?.referral_friend_percent ?? 0) > 0;
  if (!data) return new Response("Not found", { status: 404 });
  const first = (data.full_name ?? "").trim().split(/\s+/)[0] || "A friend";
  const link = `${siteUrl().replace(/^https?:\/\//, "")}/r/${code}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#070b14", color: "#f1f5fb", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 52, fontWeight: 700, color: "#3b82f6", letterSpacing: -1 }}>etivio</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 40, color: "#8a94a8" }}>{first} invited you</div>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>Learn practical skills with me.</div>
          <div style={{ display: "flex", fontSize: 34, color: "#8a94a8", lineHeight: 1.35 }}>Courses from instructors across Africa, with certificates you can share.{cashBack ? " Your first course earns you cash back." : ""}</div>
        </div>
        <div style={{ display: "flex", alignSelf: "flex-start", padding: "20px 32px", borderRadius: 999, background: "#2563eb", fontSize: 36, fontWeight: 700 }}>{link}</div>
      </div>
    ),
    { width: 1080, height: 1080, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
