import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { DEVICE_COOKIE, REF_COOKIE, cleanDeviceId, cleanRefCode, deviceCookieOptions, refCookieOptions } from "@/lib/referral";
import { BY_COOKIE, addAuthorLink, byCookieOptions } from "@/lib/author-link";

export async function proxy(request: NextRequest) {
  // One address for Google: www.etivio.co redirects permanently to etivio.co.
  const host = request.headers.get("host") ?? "";
  if (host.startsWith("www.")) {
    const url = request.nextUrl.clone();
    url.host = host.slice(4);
    url.port = "";
    url.protocol = "https:";
    return NextResponse.redirect(url, 308);
  }
  const response = await updateSession(request);
  // Any page shared with ?ref=<code> counts as an invite, like etivio.co/r/<code>.
  const ref = cleanRefCode(request.nextUrl.searchParams.get("ref"));
  if (ref) response.cookies.set(REF_COOKIE, ref, refCookieOptions);
  // A device id for the referral fraud checks, given once per browser.
  if (!cleanDeviceId(request.cookies.get(DEVICE_COOKIE)?.value)) response.cookies.set(DEVICE_COOKIE, crypto.randomUUID(), deviceCookieOptions);
  // An author's own share link (?by=<code>): their sales from it within 30 days earn them the author rate.
  const by = cleanRefCode(request.nextUrl.searchParams.get("by"));
  if (by) response.cookies.set(BY_COOKIE, addAuthorLink(request.cookies.get(BY_COOKIE)?.value, by), byCookieOptions);
  return response;
}

export const config = {
  matcher: [
    // Pages whose proxy work changes what the prefetch should show (profile rewrite, auth-page redirects)
    // run on every request, prefetches included.
    "/(@.*|login|signup|welcome|verify|set-password|admin/login)",
    // Everything else skips link prefetches (each visible link fires one; layouts re-check the session anyway),
    // static files, the visit tracker, cron jobs and webhooks, to keep function usage down.
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|opengraph-image|sw\\.js|sw-push\\.js|app-sw\\.js|api/t$|api/cron|api/upload|api/paystack/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|avif|mp4|webm|mp3|woff2?|ttf|css|js|map|txt|xml|json|pdf)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
