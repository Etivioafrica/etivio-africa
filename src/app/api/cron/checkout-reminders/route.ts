import { NextResponse, type NextRequest } from "next/server";
import { sendDueReminders } from "@/lib/data/reminders";
import { sendPreorderReleases } from "@/lib/data/preorders";
import { sendWaitlistOffers } from "@/lib/data/waitlist";

// Sends abandoned-checkout reminders that have come due, tells pre-order buyers when their product is ready, and offers
// freed cohort seats to the people waiting for them.
// Called every 10 minutes by a scheduled job with "Authorization: Bearer <CRON_SECRET>".
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sent = await sendDueReminders();
  // A failure here must not stop the reminders above from being reported.
  try {
    await sendPreorderReleases();
  } catch (e) {
    console.error("[preorder-release]", e);
  }
  try {
    await sendWaitlistOffers();
  } catch (e) {
    console.error("[waitlist-offers]", e);
  }
  return NextResponse.json({ sent });
}
