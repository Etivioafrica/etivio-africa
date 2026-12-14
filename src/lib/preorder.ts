// Pre-order and download-limit rules. Pure, so the form, the server and the tests all use the same ones.
//
// A product with a release date in the future is a pre-order: buyers pay now and own it, and can download from the
// release date. Dates are whole days in Nigerian time (Africa/Lagos, UTC+1): a product released on 12 Jan opens at
// midnight on the morning of 12 Jan in Lagos.

export const MAX_PREORDER_DAYS = 180;
export const MAX_DOWNLOAD_LIMIT = 50;

const DAY = 86_400_000;

// Today's date in Lagos as YYYY-MM-DD.
export const lagosDate = (now: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

// A real calendar date (no 31 February), written YYYY-MM-DD.
export const isRealDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && (() => { const t = Date.parse(`${date}T00:00:00Z`); return Number.isFinite(t) && new Date(t).toISOString().startsWith(date); })();

// The moment a release date opens: midnight at the start of that day in Lagos.
export const releaseInstant = (date: string) => new Date(`${date}T00:00:00+01:00`);

// The date part of a stored release time, as the form shows it.
export const releaseDateOf = (releaseAt: string | null | undefined) => (releaseAt ? lagosDate(new Date(releaseAt)) : "");

// True while the product is still waiting for its release date.
export const isUpcoming = (releaseAt: string | null | undefined, now: number = Date.now()) => !!releaseAt && Date.parse(releaseAt) > now;

// "12 Jan 2027", for showing a release date.
export const showRelease = (releaseAt: string) => new Date(releaseAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });

export type ReleaseCheck = {
  // What the form sent: YYYY-MM-DD, or empty for "release now".
  date: string;
  // What is stored today (an ISO time), or null.
  current: string | null;
  // Whether anyone besides the seller already owns it.
  hasBuyers: boolean;
  isAdmin: boolean;
  kind: string;
  now?: Date;
};

// Turns the form's date into what gets stored, or says why it can't be used.
export function checkRelease({ date, current, hasBuyers, isAdmin, kind, now = new Date() }: ReleaseCheck): { releaseAt: string | null; error?: string } {
  const wanted = String(date ?? "").trim();
  if (!wanted) return { releaseAt: null };
  if (kind === "bundle") return { releaseAt: current, error: "A bundle can't be a pre-order." };
  if (!isRealDate(wanted)) return { releaseAt: current, error: "Pick a real release date." };
  const instant = releaseInstant(wanted);
  // Saving something else on a product that already has this date is not a change.
  if (current && Date.parse(current) === instant.getTime()) return { releaseAt: current };

  const today = lagosDate(now);
  if (wanted <= today) return { releaseAt: current, error: "Pick a release date from tomorrow on, or leave it empty to release now." };
  const last = new Date(`${today}T00:00:00Z`).getTime() + MAX_PREORDER_DAYS * DAY;
  if (new Date(`${wanted}T00:00:00Z`).getTime() > last) return { releaseAt: current, error: `A pre-order can open up to ${MAX_PREORDER_DAYS} days from now.` };

  // People who already own it must never be locked out, or made to wait longer than they were promised.
  if (hasBuyers && !current) return { releaseAt: current, error: "People already own this product, so it can't become a pre-order." };
  if (hasBuyers && current && instant.getTime() > Date.parse(current) && !isAdmin) {
    return { releaseAt: current, error: "People have already pre-ordered this, so the date can't be pushed later. Contact Etivio support if you need more time." };
  }
  return { releaseAt: instant.toISOString() };
}

// "" means no limit; otherwise a whole number from 1 to 50.
export function checkDownloadLimit(raw: string): { limit: number | null; error?: string } {
  const text = String(raw ?? "").trim();
  if (!text) return { limit: null };
  const n = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(n) || n < 1 || n > MAX_DOWNLOAD_LIMIT) return { limit: null, error: `The download limit must be a whole number from 1 to ${MAX_DOWNLOAD_LIMIT}, or empty for no limit.` };
  return { limit: n };
}

// Whether a product that has been released can still be sold: something has to be there to download.
export const deliverable = (p: { releaseAt: string | null; kind: string; files: number }, now: number = Date.now()) => !p.releaseAt || p.kind === "bundle" || p.files > 0 || isUpcoming(p.releaseAt, now);

// What staff should see for a product in the admin list: still waiting for its date, or past it with buyers waiting and
// nothing to download.
export function preorderFlag(p: { releaseAt: string | null; kind: string; files: number; buyers: number }, now: number = Date.now()): { state: "upcoming" | "overdue"; releaseAt: string } | null {
  if (!p.releaseAt || p.kind === "bundle") return null;
  if (isUpcoming(p.releaseAt, now)) return { state: "upcoming", releaseAt: p.releaseAt };
  return p.files === 0 && p.buyers > 0 ? { state: "overdue", releaseAt: p.releaseAt } : null;
}

// Cancelling a pre-order refunds every buyer in full. An order can be paid partly from the buyer's wallet and the rest
// by card; the wallet part goes straight back to the wallet, and only the card part is refunded through Paystack.
// `amount` is what this item cost after any coupon, `orderTotal` the sum of every item in the same order.
// Wallet money is spread across the items in proportion to their price. The two parts always add up to `amount`.
export function splitRefund(amount: number, orderTotal: number, orderWalletMinor: number): { walletMinor: number; cardMinor: number } {
  if (amount <= 0 || orderTotal <= 0 || orderWalletMinor <= 0) return { walletMinor: 0, cardMinor: Math.max(0, amount) };
  const walletMinor = Math.min(amount, Math.round((orderWalletMinor * amount) / orderTotal));
  return { walletMinor, cardMinor: amount - walletMinor };
}

// A pre-order can only be cancelled while it hasn't been delivered: still waiting for its date, or past it with nothing
// to download. Once buyers can download it, refunds go through Payments one by one.
export function canCancelPreorder(p: { releaseAt: string | null; kind: string; fileCount: number }, now = Date.now()): { ok: boolean; reason?: string } {
  if (!p.releaseAt || p.kind === "bundle") return { ok: false, reason: "That product isn't a pre-order." };
  if (!isUpcoming(p.releaseAt, now) && p.fileCount > 0) return { ok: false, reason: "This pre-order has been delivered. Refund buyers one by one from Payments." };
  return { ok: true };
}
