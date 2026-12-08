import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/email/notify", () => ({ emailProductSubmitted: vi.fn() }));
vi.mock("@/lib/sanitize", () => ({ sanitizeRichText: (s: string) => s }));
vi.mock("@/lib/r2", () => ({
  keyFromUrl: vi.fn((u: string) => (u.startsWith("https://cdn.test/") ? u.slice(17) : null)),
  publicUrl: vi.fn((k: string) => `https://cdn.test/${k}`),
  deleteObject: vi.fn(async () => {}),
}));

import { createAdminClient } from "@/lib/supabase/admin";
import { saveProduct, type ProductInput } from "@/lib/data/products-admin";
import { emptyDetails } from "@/lib/product-types";

const admin = vi.mocked(createAdminClient);
const ME = { id: "u1", isAdmin: false };
const ADMIN = { id: "a1", isAdmin: true };

const input = (over: Partial<ProductInput> = {}): ProductInput => ({
  kind: "ebook",
  productType: "workbook",
  details: { ...emptyDetails(), pages: "40" },
  title: "30-day launch workbook",
  slug: "",
  summary: "",
  description: "",
  coverUrl: "https://cdn.test/covers/a.png",
  gallery: [],
  priceNaira: "2000",
  compareAtNaira: "",
  categoryId: "",
  formats: "PDF",
  tags: "",
  featured: false,
  files: [{ url: "https://cdn.test/products/f.pdf", key: "products/f.pdf", name: "f.pdf", size: 10, type: "application/pdf" }],
  bundle: [],
  intent: "submit",
  ...over,
});

const created = () => fakeClient({ products: [{ data: { id: "p1", slug: "x" } }], product_files: [{ data: [] }] });

beforeEach(() => vi.clearAllMocks());

describe("saveProduct: type and details", () => {
  it("saves the type and its details, and derives the kind from the type", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    // The client says "template", but a workbook is an e-book: the type wins.
    const res = await saveProduct(ME, input({ kind: "template" }));
    expect(res.error).toBeUndefined();
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ kind: "ebook", product_type: "workbook", details: { pages: 40 }, creator_id: "u1" });
  });

  it("refuses an unknown type, and a new product with no type", async () => {
    admin.mockReturnValue(created() as never);
    expect((await saveProduct(ME, input({ productType: "constructor" }))).error).toMatch(/kind of product/);
    expect((await saveProduct(ME, input({ productType: "" }))).error).toMatch(/kind of product/);
  });

  it("refuses bad detail numbers before touching the database", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    const res = await saveProduct(ME, input({ details: { ...emptyDetails(), pages: "-5" } }));
    expect(res.error).toMatch(/Pages/);
    expect(db.did("products", "insert")).toBe(false);
  });

  it("needs a preview image to publish types buyers can't judge unseen", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    const deck = input({ productType: "pitch_deck", details: { ...emptyDetails(), slides: "20" } });
    expect((await saveProduct(ME, deck)).error).toMatch(/preview image/);
    expect((await saveProduct(ME, { ...deck, intent: "draft" })).error).toBeUndefined();
    expect((await saveProduct(ME, { ...deck, gallery: ["https://cdn.test/blog/p.png"] })).error).toBeUndefined();
    // A preview from somewhere else doesn't count.
    expect((await saveProduct(ME, { ...deck, gallery: ["https://evil.test/p.png"] })).error).toMatch(/preview image/);
  });

  it("lets an older listing without a type keep saving", async () => {
    const db = fakeClient({ products: [{ data: { id: "p1", kind: "template", product_type: null, creator_id: "u1", slug: "old", status: "draft", cover_url: null, gallery: [], published_at: null } }], product_files: [{ data: [] }] });
    admin.mockReturnValue(db as never);
    const res = await saveProduct(ME, input({ id: "p1", kind: "template", productType: "", details: emptyDetails() }));
    expect(res.error).toBeUndefined();
    const update = db.argsOf("products", "update")[0][0] as Record<string, unknown>;
    expect(update.kind).toBe("template");
    expect("product_type" in update).toBe(false);
    expect("details" in update).toBe(false);
  });

  it("won't turn a bundle into a file product, or the reverse", async () => {
    const row = { id: "p1", kind: "bundle", product_type: "bundle", creator_id: "u1", slug: "b", status: "draft", cover_url: null, gallery: [], published_at: null };
    admin.mockReturnValue(fakeClient({ products: [{ data: row }] }) as never);
    expect((await saveProduct(ME, input({ id: "p1" }))).error).toMatch(/bundle can't be changed/);
    admin.mockReturnValue(fakeClient({ products: [{ data: { ...row, kind: "ebook", product_type: "ebook" } }] }) as never);
    expect((await saveProduct(ME, input({ id: "p1", productType: "bundle", kind: "bundle", files: [], bundle: [{ type: "product", id: "a" }, { type: "product", id: "b" }] }))).error).toMatch(/bundle can't be changed/);
  });

  it("won't remove the type from a typed product", async () => {
    const row = { id: "p1", kind: "ebook", product_type: "workbook", creator_id: "u1", slug: "b", status: "draft", cover_url: null, gallery: [], published_at: null };
    admin.mockReturnValue(fakeClient({ products: [{ data: row }] }) as never);
    expect((await saveProduct(ME, input({ id: "p1", productType: "" }))).error).toMatch(/kind of product/);
  });

  it("keeps other people's products out of reach", async () => {
    const row = { id: "p1", kind: "ebook", product_type: "ebook", creator_id: "someone-else", slug: "b", status: "draft", cover_url: null, gallery: [], published_at: null };
    admin.mockReturnValue(fakeClient({ products: [{ data: row }] }) as never);
    expect((await saveProduct(ME, input({ id: "p1" }))).error).toMatch(/your own/);
  });

  it("lets an admin publish a typed product", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    const res = await saveProduct(ADMIN, input({ intent: "publish" }));
    expect(res.ok).toMatch(/live/);
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ status: "published", product_type: "workbook" });
  });
});
