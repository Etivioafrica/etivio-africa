import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { DONE_NOTE, PENDING_NOTE, cancelPreorder, markRefundsSent, preorderRefunds } from "@/lib/data/preorder-refunds";
import { canCancelPreorder, splitRefund } from "@/lib/preorder";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY = 86_400_000;
const FUTURE = new Date(Date.now() + 10 * DAY).toISOString();
const PAST = new Date(Date.now() - 10 * DAY).toISOString();
const mockDb = (db: ReturnType<typeof fakeClient>) => vi.mocked(createAdminClient).mockReturnValue(db as never);
beforeEach(() => vi.mocked(createAdminClient).mockReset());

describe("splitRefund", () => {
  it("sends it all to the card when no wallet was used", () => expect(splitRefund(500_000, 500_000, 0)).toEqual({ walletMinor: 0, cardMinor: 500_000 }));
  it("gives back the wallet part in proportion across an order's items", () => {
    // 1,000 wallet on an order of 4,000 + 1,000: the 1,000 item carries 200 of it
    expect(splitRefund(100_000, 500_000, 100_000)).toEqual({ walletMinor: 20_000, cardMinor: 80_000 });
  });
  it("the two parts always add up to the amount", () => {
    for (const [a, t, w] of [[333, 1000, 500], [1, 3, 2], [999, 1000, 1000], [7, 7, 7]]) {
      const s = splitRefund(a, t, w);
      expect(s.walletMinor + s.cardMinor).toBe(a);
      expect(s.walletMinor).toBeGreaterThanOrEqual(0);
      expect(s.cardMinor).toBeGreaterThanOrEqual(0);
    }
  });
  it("never gives back more wallet than the item cost", () => expect(splitRefund(100, 100, 9_999)).toEqual({ walletMinor: 100, cardMinor: 0 }));
  it("a free item refunds nothing", () => expect(splitRefund(0, 100, 50)).toEqual({ walletMinor: 0, cardMinor: 0 }));
});

describe("canCancelPreorder", () => {
  it("allows one that's still waiting for its date", () => expect(canCancelPreorder({ releaseAt: FUTURE, kind: "ebook", fileCount: 1 }).ok).toBe(true));
  it("allows one past its date with nothing to download (overdue)", () => expect(canCancelPreorder({ releaseAt: PAST, kind: "ebook", fileCount: 0 }).ok).toBe(true));
  it("refuses one that has been delivered", () => expect(canCancelPreorder({ releaseAt: PAST, kind: "ebook", fileCount: 2 })).toMatchObject({ ok: false, reason: expect.stringMatching(/delivered/) }));
  it("refuses a product that isn't a pre-order, and a bundle", () => {
    expect(canCancelPreorder({ releaseAt: null, kind: "ebook", fileCount: 0 }).ok).toBe(false);
    expect(canCancelPreorder({ releaseAt: FUTURE, kind: "bundle", fileCount: 0 }).ok).toBe(false);
  });
});

describe("cancelPreorder", () => {
  const product = { id: "p1", kind: "ebook", release_at: FUTURE, product_files: [] };
  const pay = (id: string, user: string, amount: number, order = "o1") => ({ id, user_id: user, amount_minor: amount, currency: "NGN", order_id: order });
  const setup = (opts: { product?: unknown; payments?: unknown[]; siblings?: unknown[]; orders?: unknown[]; claimed?: unknown } = {}) => {
    const db = fakeClient({
      products: [{ data: "product" in opts ? opts.product : product }],
      payments: [{ data: opts.payments ?? [] }, { data: opts.siblings ?? [] }, { data: opts.claimed ?? [{ id: "x" }] }],
      orders: [{ data: opts.orders ?? [] }],
    });
    mockDb(db);
    return db;
  };

  it("needs a reason, and writes nothing without one", async () => {
    const db = setup();
    expect((await cancelPreorder("a1", "p1", "   ")).error).toMatch(/why/i);
    expect(db.calls).toHaveLength(0);
  });
  it("refuses a product that isn't a cancellable pre-order, before changing anything", async () => {
    const db = setup({ product: { ...product, release_at: null } });
    expect((await cancelPreorder("a1", "p1", "Not finished")).error).toMatch(/isn't a pre-order/);
    expect(db.did("products", "update")).toBe(false);
    expect(db.did("payments", "update")).toBe(false);
  });
  it("archives the product, refunds every buyer, removes access, and tells them", async () => {
    const db = setup({ payments: [pay("pay1", "u1", 500_000), pay("pay2", "u2", 500_000, "o2")], siblings: [{ order_id: "o1", amount_minor: 500_000 }, { order_id: "o2", amount_minor: 500_000 }], orders: [{ id: "o1", wallet_minor: 0 }, { id: "o2", wallet_minor: 0 }] });
    const res = await cancelPreorder("a1", "p1", "Author couldn't finish");
    expect(res).toMatchObject({ refunded: 2 });
    expect(res.buyers?.sort()).toEqual(["u1", "u2"]);
    expect(db.argsOf("products", "update")[0][0]).toMatchObject({ status: "archived", featured: false });
    expect(db.argsOf("payments", "update")[0][0]).toMatchObject({ status: "refunded", note: PENDING_NOTE });
    expect(db.argsOf("product_access", "delete")).toHaveLength(2);
    expect(db.argsOf("notifications", "insert")[0][0]).toHaveLength(2);
    expect(db.did("wallet_transactions", "insert")).toBe(false);
  });
  it("puts the wallet part of an order straight back in the buyer's wallet", async () => {
    const db = setup({ payments: [pay("pay1", "u1", 500_000)], siblings: [{ order_id: "o1", amount_minor: 500_000 }], orders: [{ id: "o1", wallet_minor: 200_000 }] });
    await cancelPreorder("a1", "p1", "Author couldn't finish");
    expect(db.argsOf("wallet_transactions", "insert")[0][0]).toMatchObject({ user_id: "u1", amount_minor: 200_000, kind: "adjustment", order_id: "o1" });
  });
  it("marks an order paid entirely from the wallet as already done", async () => {
    const db = setup({ payments: [pay("pay1", "u1", 500_000)], siblings: [{ order_id: "o1", amount_minor: 500_000 }], orders: [{ id: "o1", wallet_minor: 500_000 }] });
    await cancelPreorder("a1", "p1", "Author couldn't finish");
    expect(db.argsOf("payments", "update")[0][0]).toMatchObject({ note: DONE_NOTE });
  });
  it("skips a payment another run already refunded, so nobody is refunded twice", async () => {
    const db = setup({ payments: [pay("pay1", "u1", 500_000)], siblings: [{ order_id: "o1", amount_minor: 500_000 }], orders: [{ id: "o1", wallet_minor: 200_000 }], claimed: [] });
    expect(await cancelPreorder("a1", "p1", "Author couldn't finish")).toMatchObject({ refunded: 0, buyers: [] });
    expect(db.did("product_access", "delete")).toBe(false);
    expect(db.did("wallet_transactions", "insert")).toBe(false);
    expect(db.did("notifications", "insert")).toBe(false);
  });
  it("works with nobody to refund", async () => {
    setup();
    expect(await cancelPreorder("a1", "p1", "Changed our minds")).toMatchObject({ refunded: 0, buyers: [] });
  });
});

describe("preorderRefunds and markRefundsSent", () => {
  it("lists what's still to refund by card, with the order reference to find in Paystack", async () => {
    mockDb(
      fakeClient({
        payments: [{ data: [{ id: "pay1", user_id: "u1", amount_minor: 500_000, order_id: "o1", note: PENDING_NOTE }, { id: "pay2", user_id: "u2", amount_minor: 300_000, order_id: "o2", note: DONE_NOTE }] }, { data: [{ order_id: "o1", amount_minor: 500_000 }, { order_id: "o2", amount_minor: 300_000 }] }],
        orders: [{ data: [{ id: "o1", reference: "ETAAA", email: "a@b.co", first_name: "Ada", last_name: "L", wallet_minor: 100_000 }, { id: "o2", reference: "ETBBB", email: "c@d.co", first_name: "Bo", last_name: "K", wallet_minor: 0 }] }],
      }),
    );
    const rows = await preorderRefunds("p1");
    expect(rows[0]).toMatchObject({ orderReference: "ETAAA", email: "a@b.co", name: "Ada L", amountMinor: 500_000, cardMinor: 400_000, walletMinor: 100_000, done: false });
    expect(rows[1]).toMatchObject({ orderReference: "ETBBB", cardMinor: 300_000, done: true });
  });
  it("is empty when nothing was cancelled", async () => {
    mockDb(fakeClient({ payments: [{ data: [] }] }));
    expect(await preorderRefunds("p1")).toEqual([]);
  });
  it("markRefundsSent only touches refunds that were still pending", async () => {
    const db = fakeClient({ payments: [{ data: [{ id: "a" }, { id: "b" }] }] });
    mockDb(db);
    expect(await markRefundsSent("p1")).toBe(2);
    expect(db.argsOf("payments", "update")[0][0]).toEqual({ note: DONE_NOTE });
    expect(db.argsOf("payments", "eq").map((a) => a.join("="))).toContain(`note=${PENDING_NOTE}`);
  });
});
