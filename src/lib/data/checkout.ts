import "server-only";
import { activeAccess } from "@/lib/access";
import { renewAccess } from "@/lib/data/access";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { cookies } from "next/headers";
import { BY_COOKIE, parseAuthorLinks } from "@/lib/author-link";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaff } from "@/lib/roles";
import { grantProduct } from "./grants";
import { groupPaymentCleared } from "./group-buy";
import { sessionPaid } from "./coaching";
import { recordRedemption } from "./coupons";
import { emailGuestAccess, emailOrderReceipt, emailSellerSales } from "@/lib/email/notify";
import { accountForGuest, maskEmail } from "./guest";
import { createSubaccount, initializeTransaction, type PaymentSplit, type PaystackAuthorization, type VerifiedTransaction } from "@/lib/paystack";
import { siteUrl } from "@/lib/email/site";
import { isUpcoming } from "@/lib/preorder";
import { isBook } from "@/lib/product-types";
import { chooseAmount } from "@/lib/pricing";
import { awardSellerBadges } from "./seller-badges";

// Cart checkout. The buyer's items become one order with one Paystack payment; each item is also a row in payments
// (with its own commission split). Nothing is granted until Paystack itself confirms the charge (callback or
// webhook, whichever comes first) and the amount and currency match the order.

// `amountMinor` is only used for pay-what-you-want products: what the buyer chose to pay. It is always checked again
// against the product's minimum here, so a changed cart can't pay less.
export type CartRef = { type: "course" | "product"; id: string; amountMinor?: number };
export type PricedItem = CartRef & {
  slug: string;
  title: string;
  kind: string;
  priceMinor: number;
  currency: string;
  coverUrl: string | null;
  sellerId: string;
  href: string;
  // A pre-order opens on this day (null for everything else).
  releaseAt: string | null;
  // Why it can't be bought right now, if it can't.
  problem: "unavailable" | "free" | "owned" | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_CART = 20;

// Current price and availability for each cart item, read fresh from the database (the browser's copy of the cart
// is only a list of ids). `ownerId` marks items that account already has.
export async function priceItems(refs: CartRef[], ownerId: string | null): Promise<PricedItem[]> {
  const seen = new Set<string>();
  const clean = refs
    .filter((r) => (r.type === "course" || r.type === "product") && UUID.test(r.id))
    .filter((r) => !seen.has(`${r.type}:${r.id}`) && !!seen.add(`${r.type}:${r.id}`))
    .slice(0, MAX_CART)
    // Only the fields we know; anything else in the browser's copy is dropped.
    .map((r): CartRef => ({ type: r.type, id: r.id, ...(typeof r.amountMinor === "number" ? { amountMinor: r.amountMinor } : {}) }));
  const courseIds = clean.filter((r) => r.type === "course").map((r) => r.id);
  const productIds = clean.filter((r) => r.type === "product").map((r) => r.id);
  const db = createAdminClient();
  const [{ data: courses }, { data: products }, { data: enrolled }, { data: owned }] = await Promise.all([
    courseIds.length ? db.from("courses").select("id, slug, title, price_minor, currency, status, cover_url, instructor_id").in("id", courseIds) : Promise.resolve({ data: [] }),
    productIds.length ? db.from("products").select("id, slug, title, kind, price_minor, currency, status, cover_url, creator_id, release_at, video_url, pay_what_you_want, suggested_minor").in("id", productIds) : Promise.resolve({ data: [] }),
    ownerId && courseIds.length ? db.from("enrollments").select("course_id").eq("user_id", ownerId).in("course_id", courseIds).or(activeAccess()) : Promise.resolve({ data: [] }),
    ownerId && productIds.length ? db.from("product_access").select("product_id").eq("user_id", ownerId).in("product_id", productIds) : Promise.resolve({ data: [] }),
  ]);
  // Released products that were listed before their files were ready can't be sold until something can be downloaded.
  const released = (products ?? []).filter((p) => p.release_at && p.kind !== "bundle" && !isUpcoming(p.release_at)).map((p) => p.id);
  const { data: stocked } = released.length ? await db.from("product_files").select("product_id").in("product_id", released) : { data: [] as { product_id: string }[] };
  const withVideo = new Set((products ?? []).filter((p) => p.video_url).map((p) => p.id));
  const empty = new Set(released.filter((id) => !withVideo.has(id) && !(stocked ?? []).some((f) => f.product_id === id)));
  const ownedSet = new Set([...(enrolled ?? []).map((e) => `course:${e.course_id}`), ...(owned ?? []).map((o) => `product:${o.product_id}`)]);
  return clean.map((r): PricedItem => {
    const isCourse = r.type === "course";
    const c = isCourse ? (courses ?? []).find((x) => x.id === r.id) : null;
    const p = isCourse ? null : (products ?? []).find((x) => x.id === r.id);
    const row = c ?? p;
    if (!row) return { ...r, slug: "", title: "This item is no longer available", kind: r.type, priceMinor: 0, currency: "NGN", coverUrl: null, sellerId: "", href: "/explore", releaseAt: null, problem: "unavailable" };
    return {
      ...r,
      slug: row.slug,
      title: row.title,
      kind: p ? p.kind : "course",
      // Pay what you want: the buyer's amount, never below the minimum (which is the stored price).
      priceMinor: p?.pay_what_you_want ? chooseAmount({ minMinor: p.price_minor, suggestedMinor: p.suggested_minor, requested: r.amountMinor }) : row.price_minor,
      currency: row.currency,
      coverUrl: row.cover_url,
      sellerId: c ? c.instructor_id : p!.creator_id,
      href: isCourse ? `/courses/${row.slug}` : `/products/${row.slug}`,
      releaseAt: p?.release_at ?? null,
      problem: row.status !== "published" || (p && empty.has(p.id)) ? "unavailable" : row.price_minor <= 0 ? "free" : ownedSet.has(`${r.type}:${r.id}`) ? "owned" : null,
    };
  });
}

// Tutors earn the price minus Etivio's commission. Items made by Etivio staff are all Etivio's. The commission depends
// on where the buyer came from: through the author's own share link (?by=<their code>, remembered 30 days) it's the
// author-link rate, otherwise the Etivio rate. Authors buying their own items never count as author sales.
async function splits(items: PricedItem[], buyerId: string | null, useLinks = true) {
  const db = createAdminClient();
  const sellers = [...new Set(items.map((i) => i.sellerId).filter(Boolean))];
  const linkCodes = useLinks ? await authorLinkCodes() : [];
  const productIds = items.filter((i) => i.type === "product").map((i) => i.id);
  const [{ data: roles }, { data: settings }, { data: codes }, { data: kinds }] = await Promise.all([
    sellers.length ? db.from("user_roles").select("user_id, role").in("user_id", sellers) : Promise.resolve({ data: [] }),
    db.from("platform_settings").select("commission_percent, author_link_commission_percent, book_commission_percent, book_link_commission_percent").maybeSingle(),
    sellers.length && linkCodes.length ? db.from("profiles").select("id, referral_code").in("id", sellers).in("referral_code", linkCodes) : Promise.resolve({ data: [] }),
    productIds.length ? db.from("products").select("id, kind, product_type").in("id", productIds) : Promise.resolve({ data: [] }),
  ]);
  const bookIds = new Set((kinds ?? []).filter((k) => isBook(k.kind, k.product_type)).map((k) => k.id));
  const bookRate = Number(settings?.book_commission_percent ?? 20);
  const bookLinkRate = Number(settings?.book_link_commission_percent ?? 10);
  const etivioRate = Number(settings?.commission_percent ?? 50);
  const authorRate = Number(settings?.author_link_commission_percent ?? 20);
  const linked = new Set((codes ?? []).map((c) => c.id));
  return items.map((item) => {
    const theirRoles = (roles ?? []).filter((r) => r.user_id === item.sellerId).map((r) => r.role);
    if (isStaff(theirRoles)) return { instructorId: null, share: 0, fee: item.priceMinor, source: "etivio" as const };
    const viaAuthor = linked.has(item.sellerId) && item.sellerId !== buyerId;
    // Author-submitted books have their own rates; everything else keeps the course and product rates.
    const isBookSale = item.type === "product" && bookIds.has(item.id);
    const commission = isBookSale ? (viaAuthor ? bookLinkRate : bookRate) : viaAuthor ? authorRate : etivioRate;
    const share = Math.floor((item.priceMinor * (100 - commission)) / 100);
    return { instructorId: item.sellerId, share, fee: item.priceMinor - share, source: viaAuthor ? ("author_link" as const) : ("etivio" as const) };
  });
}

// Author links this browser came through in the last 30 days. Empty outside a request (no cookies to read).
async function authorLinkCodes() {
  try {
    return parseAuthorLinks((await cookies()).get(BY_COOKIE)?.value).map((s) => s.code);
  } catch {
    return [];
  }
}

export type Billing = { firstName: string; lastName: string; email: string; phone: string; country: string; state: string };

// Records a pending order and one pending payment row per item. Items must already be checked (no `problem`).
// `coupon` takes its per-item discounts off first (each item is recorded at what the buyer pays for it, and the
// tutor split is on that). `walletMinor` is paid from the buyer's wallet (taken when the order completes); Paystack
// charges the rest. `authorLinks: false` ignores the browser's author links (orders placed by Etivio staff for someone).
export async function createOrder(
  userId: string | null,
  billing: Billing,
  items: PricedItem[],
  {
    groupBuyId = null,
    walletMinor = 0,
    coupon = null,
    authorLinks = true,
  }: { groupBuyId?: string | null; walletMinor?: number; coupon?: { id: string; discounts: number[] } | null; authorLinks?: boolean } = {},
) {
  const db = createAdminClient();
  const reference = `ET${randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase()}`;
  const discounts = items.map((_, i) => coupon?.discounts[i] ?? 0);
  const paid = items.map((item, i) => ({ ...item, priceMinor: item.priceMinor - discounts[i] }));
  const discountMinor = discounts.reduce((n, d) => n + d, 0);
  const total = paid.reduce((n, i) => n + i.priceMinor, 0) - walletMinor;
  const { data: order, error } = await db
    .from("orders")
    .insert({
      reference,
      user_id: userId,
      email: billing.email,
      first_name: billing.firstName,
      last_name: billing.lastName,
      phone: billing.phone || null,
      country: billing.country || null,
      state: billing.state || null,
      total_minor: total,
      currency: items[0]?.currency ?? "NGN",
      group_buy_id: groupBuyId,
      wallet_minor: walletMinor,
      coupon_id: coupon && discountMinor > 0 ? coupon.id : null,
      discount_minor: discountMinor,
    })
    .select("id, reference, total_minor, currency")
    .single();
  if (error || !order) return null;
  const parts = await splits(paid, userId, authorLinks);
  const { error: itemsError } = await db.from("payments").insert(
    paid.map((item, i) => ({
      order_id: order.id,
      user_id: userId,
      course_id: item.type === "course" ? item.id : null,
      product_id: item.type === "product" ? item.id : null,
      amount_minor: item.priceMinor,
      discount_minor: discounts[i],
      currency: item.currency,
      instructor_id: parts[i].instructorId,
      instructor_share_minor: parts[i].share,
      platform_fee_minor: parts[i].fee,
      sale_source: parts[i].source,
      provider: "paystack",
      reference: `${reference}-${i + 1}`,
      status: "pending" as const,
    })),
  );
  if (itemsError) {
    await db.from("orders").delete().eq("id", order.id);
    return null;
  }
  return order;
}

// Marks a verified Paystack charge as paid and grants every item. Safe to call more than once: only the call that
// flips the order from pending (or failed) to success does anything.
export async function fulfillOrder(tx: VerifiedTransaction): Promise<{ ok: boolean; destination?: string; reason?: string }> {
  const db = createAdminClient();
  const { data: order } = await db
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("reference", tx.reference)
    .maybeSingle();
  if (!order) return { ok: false, reason: "unknown reference" };
  // Guests aren't signed in when they come back from Paystack, so the page tells them which inbox to check.
  const destination =
    order.purpose === "wallet_topup" ? "/learn/wallet?topup=done" : order.purpose === "coach_booking" ? "/learn/sessions?booked=1" : `/checkout/complete?order=${order.reference}${order.user_id ? "" : `&email=${encodeURIComponent(maskEmail(order.email))}`}`;
  if (order.status === "success") return { ok: true, destination };
  if (tx.status !== "success") {
    // Only a definite failure closes it. "abandoned" or "ongoing" may still turn into a payment.
    if (tx.status === "failed") {
      await db.from("orders").update({ status: "failed" }).eq("id", order.id).eq("status", "pending");
      await db.from("payments").update({ status: "failed" }).eq("order_id", order.id).eq("status", "pending");
    }
    return { ok: false, reason: tx.status, ...(order.purpose === "wallet_topup" ? { destination: "/learn/wallet?topup=failed" } : {}) };
  }
  if (tx.amount !== order.total_minor || tx.currency !== order.currency) {
    const note = `Amount mismatch: paid ${tx.amount} ${tx.currency}`;
    await db.from("orders").update({ status: "failed", note }).eq("id", order.id).eq("status", "pending");
    await db.from("payments").update({ status: "failed", note }).eq("order_id", order.id).eq("status", "pending");
    return { ok: false, reason: "amount mismatch" };
  }
  const done = await completeOrder(order, tx.paid_at ?? new Date().toISOString(), destination);
  // Remember the card for the Billing page. Guests get their account inside completeOrder, so re-read the owner.
  if (tx.channel === "card" && tx.authorization?.reusable) {
    const { data: owner } = await db.from("orders").select("user_id").eq("id", order.id).maybeSingle();
    if (owner?.user_id) await saveCard(owner.user_id, tx.authorization).catch(() => {});
  }
  return done;
}

// Stores a reusable Paystack card (brand, last four, expiry). The first card a person saves becomes their default.
async function saveCard(userId: string, a: PaystackAuthorization) {
  if (!a.authorization_code || !/^\d{4}$/.test(a.last4 ?? "")) return;
  const db = createAdminClient();
  const month = Number(a.exp_month), year = Number(a.exp_year);
  const { count } = await db.from("payment_methods").select("id", { count: "exact", head: true }).eq("user_id", userId);
  await db.from("payment_methods").upsert(
    {
      user_id: userId,
      provider: "paystack",
      authorization_code: a.authorization_code,
      brand: (a.card_type || a.brand || "card").trim().toLowerCase(),
      last4: a.last4!,
      exp_month: month >= 1 && month <= 12 ? month : null,
      exp_year: Number.isFinite(year) && year > 2000 ? year : null,
      bank: a.bank ?? null,
      is_default: !count,
    },
    { onConflict: "user_id,authorization_code", ignoreDuplicates: true },
  );
}

const ORDER_COLUMNS = "id, reference, user_id, email, first_name, last_name, total_minor, currency, status, group_buy_id, wallet_minor, purpose, coupon_id, discount_minor";
type OrderRow = { id: string; reference: string; user_id: string | null; email: string; first_name: string; last_name: string; status: string; total_minor: number; currency: string; group_buy_id: string | null; wallet_minor: number; purpose: string; coupon_id: string | null; discount_minor: number };

// Orders with nothing left to charge (the wallet and/or a coupon cover it all): nothing goes to Paystack, the order
// completes straight away. Guests can get here with a 100% coupon; their account is made in completeOrder.
export async function completeFreeOrder(orderId: string) {
  const db = createAdminClient();
  const { data: order } = await db.from("orders").select(ORDER_COLUMNS).eq("id", orderId).maybeSingle();
  if (!order || order.total_minor !== 0 || (order.wallet_minor > 0 && !order.user_id)) return { ok: false as const };
  const ok = order.wallet_minor > 0 ? await db.rpc("spend_wallet", { p_user: order.user_id!, p_amount: order.wallet_minor, p_order: order.id }) : { data: true };
  if (!ok.data) {
    await db.from("orders").update({ status: "failed", note: "Wallet balance too low when completing" }).eq("id", order.id).eq("status", "pending");
    return { ok: false as const };
  }
  return completeOrder(order, new Date().toISOString(), `/checkout/complete?order=${order.reference}${order.user_id ? "" : `&email=${encodeURIComponent(maskEmail(order.email))}`}`);
}

// Admin › Courses › Enrollment: a payment Etivio staff have confirmed by hand (the money arrived but checkout never
// finished, or it was paid outside Paystack). Completes the order exactly as a verified charge would.
export async function completeOrderByHand(orderId: string, paidAt = new Date().toISOString()) {
  const { data: order } = await createAdminClient().from("orders").select(ORDER_COLUMNS).eq("id", orderId).maybeSingle();
  if (!order || order.purpose !== "purchase") return { ok: false as const };
  return completeOrder(order, paidAt, "");
}

// Marks the order paid and grants every item (or adds the buyer to their group). Only the call that flips the order
// from pending (or failed) to success does anything.
async function completeOrder(order: OrderRow, paidAt: string, destination: string): Promise<{ ok: boolean; destination?: string; reason?: string }> {
  const db = createAdminClient();
  const { data: flipped } = await db
    .from("orders")
    .update({ status: "success", paid_at: paidAt })
    .eq("id", order.id)
    // A retry on Paystack's page can succeed after an earlier attempt was recorded as failed.
    .in("status", ["pending", "failed"])
    .select("id")
    .maybeSingle();
  if (!flipped) return { ok: true, destination };

  // Wallet top-up: credit the wallet and stop (no items, no receipt for a course).
  if (order.purpose === "wallet_topup") {
    if (order.user_id) await db.from("wallet_transactions").insert({ user_id: order.user_id, amount_minor: order.total_minor, currency: order.currency, kind: "topup", order_id: order.id, note: "Added with Paystack" });
    return { ok: true, destination };
  }

  // Coaching session: confirm it (or credit the wallet if the time was lost) and stop.
  if (order.purpose === "coach_booking") {
    await sessionPaid(order.id, paidAt);
    return { ok: true, destination };
  }

  // Guests: find or create their account now that the money is confirmed.
  let userId = order.user_id;
  let tempPassword: string | null = null;
  if (!userId) {
    const account = await accountForGuest(order.email, `${order.first_name} ${order.last_name}`.trim());
    if (!account) {
      await db.from("orders").update({ note: "Paid, but the buyer's account could not be created. Grant access by hand." }).eq("id", order.id);
      return { ok: true, destination };
    }
    userId = account.userId;
    tempPassword = account.password;
    await db.from("orders").update({ user_id: userId }).eq("id", order.id);
  }

  if (order.coupon_id) await recordRedemption({ ...order, user_id: userId });

  // Paystack charged the rest; take the wallet part now (orders with nothing to charge already took it).
  if (order.wallet_minor > 0 && order.total_minor > 0 && order.status !== "success") {
    const { data: spent } = await db.rpc("spend_wallet", { p_user: userId, p_amount: order.wallet_minor, p_order: order.id });
    if (!spent) await db.from("orders").update({ note: "Wallet balance was too low to cover its part when the payment cleared. Check before refunding." }).eq("id", order.id);
  }

  const { data: items } = await db
    .from("payments")
    .update({ status: "success", paid_at: paidAt, user_id: userId })
    .eq("order_id", order.id)
    .select("id, course_id, product_id, instructor_id, instructor_share_minor, split_subaccount");
  for (const item of items ?? []) {
    if (item.course_id && order.group_buy_id) await groupPaymentCleared(order.group_buy_id, userId, order.id);
    else if (item.course_id) {
      await db.from("enrollments").upsert({ user_id: userId, course_id: item.course_id }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
      await renewAccess(userId, [item.course_id]);
    }
    if (item.product_id) await grantProduct(userId, item.product_id, item.id);
  }
  // Shares Paystack already sent straight to the tutor (split payment) are recorded as paid payouts, so balances don't
  // count them as owed. One per tutor per order.
  const splitPaid = new Map<string, number>();
  for (const item of items ?? []) if (item.split_subaccount && item.instructor_id) splitPaid.set(item.instructor_id, (splitPaid.get(item.instructor_id) ?? 0) + item.instructor_share_minor);
  if (splitPaid.size)
    await db.from("payouts").insert(
      [...splitPaid].map(([instructorId, amount]) => ({ instructor_id: instructorId, amount_minor: amount, currency: order.currency, status: "paid" as const, paid_at: paidAt, reference: order.reference, note: "Paid automatically through Paystack split" })),
    );
  // A friend's first paid purchase earns the person who invited them (and the friend) wallet credit.
  await db.rpc("reward_referral", { p_order: order.id });
  after(() => emailOrderReceipt(order.id));
  // Sellers whose sale just cleared may have reached a milestone.
  const sellers = [...new Set((items ?? []).map((i) => i.instructor_id).filter((id): id is string => !!id))];
  if (sellers.length) after(() => Promise.all(sellers.map((id) => awardSellerBadges(id))));
  // Sellers hear about the sale and their share (free items and zero shares are skipped).
  if (sellers.length) after(() => emailSellerSales(order.id));
  // New accounts get their login details; buyers who already had an account just sign in as usual.
  if (tempPassword) {
    const password = tempPassword;
    after(() => emailGuestAccess(order.id, password));
  }
  return { ok: true, destination };
}

// Opens Paystack's checkout for an order. Cancelling there brings the buyer back through /checkout/cancelled,
// which sends the first reminder straight away.
export async function paystackCheckoutUrl(order: { id: string; reference: string; total_minor: number; currency: string }, billing: Billing, titles: string[]) {
  const site = siteUrl();
  const split = await paymentSplit(order.id);
  const start = (withSplit?: PaymentSplit) =>
    initializeTransaction({
    email: billing.email,
    amountMinor: order.total_minor,
    currency: order.currency,
    reference: order.reference,
    callbackUrl: `${site}/api/paystack/callback`,
    metadata: {
      order_id: order.id,
      cancel_action: `${site}/checkout/cancelled?order=${order.reference}`,
      custom_fields: [
        { display_name: "Name", variable_name: "name", value: `${billing.firstName} ${billing.lastName}`.trim() },
        { display_name: "Phone", variable_name: "phone", value: billing.phone },
        { display_name: "Items", variable_name: "items", value: titles.join(", ").slice(0, 250) },
      ],
    },
    split: withSplit,
  });
  let init = await start(split ?? undefined);
  // If Paystack won't take the split (a subaccount it rejects, say), the buyer still checks out; Etivio then collects
  // everything and the tutors' shares are paid out later, as before.
  if (split && !(init.status && init.data)) {
    await createAdminClient().from("payments").update({ split_subaccount: null }).eq("order_id", order.id);
    init = await start();
  }
  return init.status && init.data ? init.data.authorization_url : null;
}

// Which tutor shares of an order Paystack can send straight to the tutor, marked on the sale lines. Courses and
// released products only: pre-orders, group buys and coaching stay with Etivio until delivered, and orders partly
// paid from the wallet aren't split. Tutors need a verified payout account. Returns null when nothing is split.
async function paymentSplit(orderId: string): Promise<PaymentSplit | null> {
  const db = createAdminClient();
  const [{ data: order }, { data: lines }] = await Promise.all([
    db.from("orders").select("purpose, group_buy_id, wallet_minor, total_minor").eq("id", orderId).maybeSingle(),
    db.from("payments").select("id, instructor_id, instructor_share_minor, product_id, coach_booking_id, product:products(release_at)").eq("order_id", orderId),
  ]);
  await db.from("payments").update({ split_subaccount: null }).eq("order_id", orderId);
  if (!order || order.purpose !== "purchase" || order.group_buy_id || order.wallet_minor > 0) return null;
  const eligible = (lines ?? []).filter((l) => l.instructor_id && l.instructor_share_minor > 0 && !l.coach_booking_id && !(l.product_id && isUpcoming(l.product?.release_at)));
  if (!eligible.length) return null;

  const tutors = [...new Set(eligible.map((l) => l.instructor_id!))];
  const codes = new Map<string, string>();
  for (const id of tutors) {
    const code = await tutorSubaccount(id);
    if (code) codes.set(id, code);
  }
  const shares = new Map<string, number>();
  const marked: { id: string; code: string }[] = [];
  for (const l of eligible) {
    const code = codes.get(l.instructor_id!);
    if (!code) continue;
    shares.set(code, (shares.get(code) ?? 0) + l.instructor_share_minor);
    marked.push({ id: l.id, code });
  }
  const total = [...shares.values()].reduce((n, v) => n + v, 0);
  // Etivio must keep something from the payment (and coupons can make the charge smaller than the listed prices).
  if (!total || total >= order.total_minor) return null;
  await Promise.all(marked.map((m) => db.from("payments").update({ split_subaccount: m.code }).eq("id", m.id)));
  return { subaccounts: [...shares].map(([subaccount, share]) => ({ subaccount, share })) };
}

// A tutor's Paystack subaccount, created the first time from their verified payout account and remembered.
async function tutorSubaccount(userId: string): Promise<string | null> {
  const db = createAdminClient();
  const { data: acct } = await db.from("payout_accounts").select("account_name, account_number, bank_code, verified_at, paystack_subaccount_code").eq("user_id", userId).maybeSingle();
  if (!acct?.verified_at || !acct.bank_code || !acct.account_number) return null;
  if (acct.paystack_subaccount_code) return acct.paystack_subaccount_code;
  const res = await createSubaccount({ businessName: acct.account_name, bankCode: acct.bank_code, accountNumber: acct.account_number });
  if (!res.status || !res.data?.subaccount_code) return null;
  await db.from("payout_accounts").update({ paystack_subaccount_code: res.data.subaccount_code }).eq("user_id", userId);
  return res.data.subaccount_code;
}

// A wallet top-up: an order with no items for the amount the person wants to add. Signed-in buyers only.
export async function createTopupOrder(userId: string, billing: Billing, amountMinor: number) {
  const reference = `ET${randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase()}`;
  const { data } = await createAdminClient()
    .from("orders")
    .insert({ reference, user_id: userId, email: billing.email, first_name: billing.firstName, last_name: billing.lastName, total_minor: amountMinor, currency: "NGN", purpose: "wallet_topup" })
    .select("id, reference, total_minor, currency")
    .single();
  return data;
}
