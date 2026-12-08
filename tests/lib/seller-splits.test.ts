import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient, type Result } from "../helpers/fake-supabase";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/access", () => ({ activeAccess: vi.fn() }));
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
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: () => ({ value: "linked" }) })) }));
vi.mock("@/lib/author-link", () => ({ BY_COOKIE: "by", parseAuthorLinks: vi.fn() }));

import { parseAuthorLinks } from "@/lib/author-link";
import { createOrder, type PricedItem } from "@/lib/data/checkout";
import { isStaff } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";

const billing = { firstName: "Ada", lastName: "L", email: "ada@example.com", phone: "", country: "NG", state: "" };
const item = (over: Partial<PricedItem> = {}) => ({ type: "product", id: "p1", slug: "x", title: "X", kind: "ebook", priceMinor: 100_000, currency: "NGN", coverUrl: null, sellerId: "seller", href: "/x", releaseAt: null, problem: null, ...over }) as PricedItem;

type Setup = { product?: { kind: string; product_type: string | null }; viaLink?: boolean; settings?: Record<string, number> | null };
async function sale(items: PricedItem[], { product = { kind: "ebook", product_type: "ebook" }, viaLink = false, settings = { commission_percent: 50, author_link_commission_percent: 20, book_commission_percent: 20, book_link_commission_percent: 10 } }: Setup = {}, userId: string | null = "buyer") {
  vi.mocked(parseAuthorLinks).mockReturnValue(viaLink ? ([{ code: "CODE" }] as never) : []);
  const tables: Record<string, Result[]> = {
    user_roles: [{ data: [] }],
    platform_settings: [{ data: settings }],
    profiles: [{ data: viaLink ? [{ id: "seller" }] : [] }],
    products: [{ data: items.map((i) => ({ id: i.id, ...product })) }],
    orders: [{ data: { id: "o1", reference: "ET1", total_minor: 1, currency: "NGN" } }],
    payments: [{}],
  };
  const db = fakeClient(tables);
  vi.mocked(createAdminClient).mockReturnValue(db as never);
  await createOrder(userId, billing, items);
  return db.argsOf("payments", "insert")[0][0] as { instructor_share_minor: number; platform_fee_minor: number; sale_source: string; instructor_id: string | null }[];
}

describe("sale splits", () => {
  beforeEach(() => vi.mocked(isStaff).mockReturnValue(false));

  describe("books", () => {
    it("pays the author 80% of a normal book sale", async () => {
      const [p] = await sale([item()]);
      expect(p).toMatchObject({ instructor_share_minor: 80_000, platform_fee_minor: 20_000, sale_source: "etivio" });
    });
    it("pays the author 90% when the buyer came through the author's own link", async () => {
      const [p] = await sale([item()], { viaLink: true });
      expect(p).toMatchObject({ instructor_share_minor: 90_000, platform_fee_minor: 10_000, sale_source: "author_link" });
    });
    it("counts a listing from before product types existed (kind ebook, no type) as a book", async () => {
      const [p] = await sale([item()], { product: { kind: "ebook", product_type: null } });
      expect(p.instructor_share_minor).toBe(80_000);
    });
    it("covers every type in the books group", async () => {
      for (const type of ["mini_book", "workbook", "report", "glossary"]) {
        const [p] = await sale([item()], { product: { kind: "ebook", product_type: type } });
        expect(p.instructor_share_minor).toBe(80_000);
      }
    });
    it("follows the settings when the admin changes the book rates", async () => {
      const [p] = await sale([item()], { settings: { commission_percent: 50, author_link_commission_percent: 20, book_commission_percent: 30, book_link_commission_percent: 5 } });
      expect(p.instructor_share_minor).toBe(70_000);
    });
    it("falls back to 20% / 10% when the settings can't be read", async () => {
      expect((await sale([item()], { settings: null }))[0].instructor_share_minor).toBe(80_000);
      expect((await sale([item()], { settings: null, viaLink: true }))[0].instructor_share_minor).toBe(90_000);
    });
    it("rounds the author's share down so the two parts always add up to the price", async () => {
      const [p] = await sale([item({ priceMinor: 333_33 })]);
      expect(p.instructor_share_minor + p.platform_fee_minor).toBe(333_33);
    });
  });

  describe("everything else keeps the existing rates", () => {
    it("a template stays at the Etivio sale rate (50/50) and the author link rate (80/20)", async () => {
      const product = { kind: "template", product_type: "pitch_deck" };
      expect((await sale([item({ kind: "template" })], { product }))[0].instructor_share_minor).toBe(50_000);
      expect((await sale([item({ kind: "template" })], { product, viaLink: true }))[0].instructor_share_minor).toBe(80_000);
    });
    it("a fillable PDF (kind ebook, but in the media group) is not a book", async () => {
      const [p] = await sale([item()], { product: { kind: "ebook", product_type: "fillable_pdf" } });
      expect(p.instructor_share_minor).toBe(50_000);
    });
    it("a course is untouched even if a product with the same id is a book", async () => {
      const course = item({ type: "course", kind: "course" });
      expect((await sale([course]))[0].instructor_share_minor).toBe(50_000);
      expect((await sale([course], { viaLink: true }))[0].instructor_share_minor).toBe(80_000);
    });
  });

  describe("edge cases", () => {
    it("ignores the author link when the seller is buying their own book", async () => {
      const [p] = await sale([item()], { viaLink: true }, "seller");
      expect(p).toMatchObject({ instructor_share_minor: 80_000, sale_source: "etivio" });
    });
    it("gives staff-owned books to Etivio in full", async () => {
      vi.mocked(isStaff).mockReturnValue(true);
      const [p] = await sale([item()]);
      expect(p).toMatchObject({ instructor_id: null, instructor_share_minor: 0, platform_fee_minor: 100_000 });
    });
    it("splits each item in a mixed cart by its own rule", async () => {
      vi.mocked(parseAuthorLinks).mockReturnValue([]);
      const db = fakeClient({
        user_roles: [{ data: [] }],
        platform_settings: [{ data: { commission_percent: 50, author_link_commission_percent: 20, book_commission_percent: 20, book_link_commission_percent: 10 } }],
        profiles: [{ data: [] }],
        products: [{ data: [{ id: "b", kind: "ebook", product_type: "ebook" }, { id: "t", kind: "template", product_type: "pitch_deck" }] }],
        orders: [{ data: { id: "o1", reference: "ET1", total_minor: 1, currency: "NGN" } }],
        payments: [{}],
      });
      vi.mocked(createAdminClient).mockReturnValue(db as never);
      await createOrder("buyer", billing, [item({ id: "b" }), item({ id: "t", kind: "template" })]);
      const rows = db.argsOf("payments", "insert")[0][0] as { instructor_share_minor: number }[];
      expect(rows.map((r) => r.instructor_share_minor)).toEqual([80_000, 50_000]);
    });
  });
});
