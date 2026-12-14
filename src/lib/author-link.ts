// Author share links: etivio.co/courses/<slug>?by=<referral code>. The browser remembers each author link it came
// through for 30 days; a sale of that author's own course or product inside that window is an author sale (the
// author keeps the bigger share). No server-only imports, so the proxy can use it.

import { cleanRefCode } from "@/lib/referral";

export const BY_COOKIE = "et_by";
export const BY_DAYS = 30;
const MAX_LINKS = 10;

type Seen = { code: string; at: number };

// Cookie value: "code.unixSeconds|code.unixSeconds", newest first.
export function parseAuthorLinks(value: string | undefined | null, now = Date.now()): Seen[] {
  const cutoff = now / 1000 - BY_DAYS * 86400;
  return (value ?? "")
    .split("|")
    .map((part) => {
      const [raw, at] = part.split(".");
      const code = cleanRefCode(raw);
      const time = Number(at);
      return code && Number.isFinite(time) && time >= cutoff ? { code, at: time } : null;
    })
    .filter((s): s is Seen => s !== null);
}

export function addAuthorLink(value: string | undefined | null, code: string, now = Date.now()) {
  const kept = parseAuthorLinks(value, now).filter((s) => s.code !== code);
  return [{ code, at: Math.floor(now / 1000) }, ...kept]
    .slice(0, MAX_LINKS)
    .map((s) => `${s.code}.${s.at}`)
    .join("|");
}

export const byCookieOptions = { path: "/", maxAge: BY_DAYS * 86400, sameSite: "lax" as const, httpOnly: true };

export const authorLink = (site: string, kind: "course" | "product", slug: string, code: string) => `${site}/${kind === "course" ? "courses" : "products"}/${slug}?by=${code}`;
