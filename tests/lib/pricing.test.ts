import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";
import { PWYW_MAX_MINOR, PWYW_MIN_MINOR, chooseAmount, checkPwyw } from "@/lib/pricing";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/access", () => ({ activeAccess: vi.fn(() => "") }));
vi.mock("@/lib/data/access", () => ({ renewAccess: vi.fn() }));
vi.mock("@/lib/roles", () => ({ isStaff: vi.fn() }));
vi.mock("@/lib/data/grants", () => ({ grantProduct: vi.fn() }));
vi.mock("@/lib/data/group-buy", () => ({ groupPaymentCleared: vi.fn() }));
vi.mock("@/lib/data/coaching", () => ({ sessionPaid: vi.fn() }));
vi.mock("@/lib/data/coupons", () => ({ recordRedemption: vi.fn() }));
vi.mock("@/lib/email/notify", () => ({ emailGuestAccess: vi.fn(), emailOrderReceipt: vi.fn() }));
vi.mock("@/lib/data/guest", () => ({ accountForGuest: vi.fn(), maskEmail: (e: string) => e }));
vi.mock("@/lib/paystack", () => ({ initializeTransaction: vi.fn() }));
vi.mock("@/lib/email/site", () => ({ siteUrl: () => "https://etivio.test" }));
vi.mock("@/lib/author-link", () => ({ BY_COOKIE: "by", parseAuthorLinks: vi.fn(() => []) }));

import { priceItems } from "@/lib/data/checkout";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = "123e4567-e89b-42d3-a456-426614174000";

describe("checkPwyw", () => {
  const ok = (over = {}) => checkPwyw({ enabled: true, kind: "ebook", priceMinor: 50_000, suggested: "", ...over });
  it("does nothing when it's off, whatever else is sent", () => expect(checkPwyw({ enabled: false, kind: "bundle", priceMinor: 0, suggested: "999" })).toEqual({ suggestedMinor: null }));
  it("accepts a minimum and no suggestion", () => expect(ok()).toEqual({ suggestedMinor: null }));
  it("parses a suggestion in naira", () => expect(ok({ suggested: "1,500.50" })).toEqual({ suggestedMinor: 150_050 }));
  it("won't allow a bundle", () => expect(ok({ kind: "bundle" }).error).toMatch(/bundle/));
  it("needs a real minimum of at least ₦100", () => {
    expect(ok({ priceMinor: 0 }).error).toMatch(/at least/);
    expect(ok({ priceMinor: PWYW_MIN_MINOR - 1 }).error).toMatch(/at least/);
    expect(ok({ priceMinor: PWYW_MIN_MINOR }).error).toBeUndefined();
  });
  it("refuses a suggestion below the minimum, zero, negative or not a number", () => {
    expect(ok({ suggested: "100" }).error).toMatch(/below the minimum/);
    for (const s of ["0", "-5", "abc", "1e400"]) expect(ok({ suggested: s }).error).toBeDefined();
  });
  it("refuses a minimum or suggestion above the ceiling", () => {
    expect(ok({ priceMinor: PWYW_MAX_MINOR + 1 }).error).toMatch(/too high/);
    expect(ok({ suggested: String(PWYW_MAX_MINOR / 100 + 1) }).error).toMatch(/too high/);
  });
});

describe("chooseAmount", () => {
  const pick = (requested: unknown, over = {}) => chooseAmount({ minMinor: 50_000, suggestedMinor: 200_000, requested, ...over });
  it("uses what the buyer chose when it's in range", () => expect(pick(300_000)).toBe(300_000));
  it("raises anything under the minimum to the minimum, never lower", () => {
    expect(pick(1)).toBe(50_000);
    expect(pick(0)).toBe(50_000);
    expect(pick(-100)).toBe(50_000);
  });
  it("cuts anything above the ceiling", () => expect(pick(PWYW_MAX_MINOR * 10)).toBe(PWYW_MAX_MINOR));
  it("falls back to the suggested price when nothing usable was sent", () => {
    for (const r of [undefined, null, "300000", Number.NaN, Infinity, {}]) expect(pick(r)).toBe(200_000);
  });
  it("falls back to the minimum when there is no suggestion", () => expect(pick(undefined, { suggestedMinor: null })).toBe(50_000));
  it("rounds a fractional amount down", () => expect(pick(300_000.9)).toBe(300_000));
});

describe("priceItems with pay what you want", () => {
  const product = (over = {}) => ({ id: UUID, slug: "guide", title: "Guide", kind: "ebook", price_minor: 50_000, currency: "NGN", status: "published", cover_url: null, creator_id: "seller", release_at: null, pay_what_you_want: true, suggested_minor: 200_000, ...over });
  const price = async (ref: Record<string, unknown>, p = product()) => {
    vi.mocked(createAdminClient).mockReturnValue(fakeClient({ products: [{ data: [p] }], product_files: [{ data: [] }] }) as never);
    return (await priceItems([{ type: "product", id: UUID, ...ref }], null))[0];
  };
  beforeEach(() => vi.mocked(createAdminClient).mockReset());

  it("charges the amount the buyer chose", async () => expect((await price({ amountMinor: 400_000 })).priceMinor).toBe(400_000));
  it("never charges less than the minimum, even if the cart says so", async () => expect((await price({ amountMinor: 100 })).priceMinor).toBe(50_000));
  it("uses the suggested price when the cart has no amount", async () => expect((await price({})).priceMinor).toBe(200_000));
  it("caps an absurd amount at the ceiling", async () => expect((await price({ amountMinor: 1e15 })).priceMinor).toBe(PWYW_MAX_MINOR));
  it("ignores an amount on a normal product (the price is the price)", async () => {
    expect((await price({ amountMinor: 1 }, product({ pay_what_you_want: false, suggested_minor: null }))).priceMinor).toBe(50_000);
  });
  it("treats a non-numeric amount as missing", async () => expect((await price({ amountMinor: "1" })).priceMinor).toBe(200_000));
  it("drops anything else the browser put on the item", async () => {
    const item = await price({ amountMinor: 300_000, priceMinor: 1, sellerId: "me", problem: null });
    expect(item.sellerId).toBe("seller");
    expect(item.priceMinor).toBe(300_000);
  });
});
