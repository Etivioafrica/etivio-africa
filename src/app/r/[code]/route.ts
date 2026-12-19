import { NextResponse, after, type NextRequest } from "next/server";
import { DEVICE_COOKIE, REF_COOKIE, cleanDeviceId, cleanRefCode, deviceCookieOptions, refCookieOptions } from "@/lib/referral";
import { recordClick } from "@/lib/data/referrals";

// Invite links: etivio.co/r/<code> keeps the code for 30 days and opens sign-up, which says who sent the invite.
// Each real visit is counted for the inviter's funnel (migration 0093).
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = cleanRefCode((await params).code);
  const response = NextResponse.redirect(new URL("/signup", request.url));
  if (!code) return response;
  response.cookies.set(REF_COOKIE, code, refCookieOptions);
  let device = cleanDeviceId(request.cookies.get(DEVICE_COOKIE)?.value);
  if (!device) {
    device = crypto.randomUUID();
    response.cookies.set(DEVICE_COOKIE, device, deviceCookieOptions);
  }
  const h = request.headers;
  const click = { ua: h.get("user-agent"), country: h.get("x-vercel-ip-country")?.toUpperCase() ?? null, referer: h.get("referer"), device, heldCode: cleanRefCode(request.cookies.get(REF_COOKIE)?.value) };
  after(() => recordClick(code, click).catch(() => {}));
  return response;
}
