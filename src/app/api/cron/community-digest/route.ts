import { NextResponse, type NextRequest } from "next/server";
import { sendCommunityDigests } from "@/lib/email/community-digest";

// The weekly community digest. Called once a week by a scheduled job with "Authorization: Bearer <CRON_SECRET>".
// Safe to call more often: nobody is emailed twice within 6 days.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sent = await sendCommunityDigests();
  return NextResponse.json({ sent });
}
