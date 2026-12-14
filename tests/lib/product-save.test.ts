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

describe("saveProduct: pay what you want", () => {
  const run = async (over: Partial<ProductInput>) => {
    const db = created();
    admin.mockReturnValue(db as never);
    const res = await saveProduct(ME, input(over));
    return { res, db };
  };

  it("saves the minimum as the price, plus the suggested price", async () => {
    const { res, db } = await run({ payWhatYouWant: true, priceNaira: "500", suggestedNaira: "2000" });
    expect(res.error).toBeUndefined();
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ pay_what_you_want: true, price_minor: 50_000, suggested_minor: 200_000 });
  });
  it("leaves it off by default and clears the suggestion", async () => {
    const { db } = await run({ suggestedNaira: "2000" });
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ pay_what_you_want: false, suggested_minor: null });
  });
  it("refuses a free minimum", async () => expect((await run({ payWhatYouWant: true, priceNaira: "0" })).res.error).toMatch(/at least ₦100/));
  it("refuses a suggestion below the minimum", async () => expect((await run({ payWhatYouWant: true, priceNaira: "500", suggestedNaira: "100" })).res.error).toMatch(/below the minimum/));
  it("drops the 'was' price, which means nothing when the buyer names the price", async () => {
    const { db } = await run({ payWhatYouWant: true, priceNaira: "500", compareAtNaira: "900" });
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ compare_at_minor: null });
  });
  it("refuses a bundle", async () => {
    const { res } = await run({ kind: "bundle", productType: "bundle", payWhatYouWant: true, priceNaira: "500", bundle: [{ type: "product", id: "a" }, { type: "product", id: "b" }] });
    expect(res.error).toMatch(/bundle/);
  });
});

describe("saveProduct: content editors (adding on the admin's behalf)", () => {
  const EDITOR = { id: "c1", isAdmin: true, contentEditor: true };

  it("records who added it and gives it to the chosen owner", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    const res = await saveProduct(EDITOR, input({ ownerId: "tutor-9", intent: "submit" }));
    expect(res.error).toBeUndefined();
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ creator_id: "tutor-9", added_by: "c1", status: "pending" });
  });

  it("never leaves a content editor's new product live", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    await saveProduct(EDITOR, input({ ownerId: "tutor-9", intent: "draft" }));
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ status: "draft" });
  });

  it("sends a live product back for approval when a content editor changes it, and cannot feature it", async () => {
    const row = { id: "p1", kind: "ebook", product_type: "workbook", creator_id: "tutor-9", slug: "b", status: "published", cover_url: null, gallery: [], published_at: "2026-01-01" };
    const db = fakeClient({ products: [{ data: row }, { data: null }], product_files: [{ data: [] }] });
    admin.mockReturnValue(db as never);
    const res = await saveProduct(EDITOR, input({ id: "p1", intent: "draft", featured: true }));
    expect(res.error).toBeUndefined();
    const update = db.argsOf("products", "update")[0][0] as Record<string, unknown>;
    expect(update.status).toBe("pending");
    expect("featured" in update).toBe(false);
  });

  it("keeps the owner as the person adding it when an admin picks nobody", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    await saveProduct(ADMIN, input({ intent: "publish" }));
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ creator_id: "a1" });
    expect("added_by" in (db.argsOf("products", "insert")[0][0] as Record<string, unknown>)).toBe(false);
  });
});

describe("saveProduct: a tutor's pending product stays pending when a content editor saves a draft", () => {
  it("does not reset the tutor's submission", async () => {
    const row = { id: "p1", kind: "ebook", product_type: "workbook", creator_id: "tutor-9", slug: "b", status: "pending", cover_url: null, gallery: [], published_at: null };
    const db = fakeClient({ products: [{ data: row }, { data: null }], product_files: [{ data: [] }] });
    admin.mockReturnValue(db as never);
    await saveProduct({ id: "c1", isAdmin: true, contentEditor: true }, input({ id: "p1", intent: "draft" }));
    expect((db.argsOf("products", "update")[0][0] as Record<string, unknown>).status).toBe("pending");
  });
});

describe("saveProduct: webinar replay link", () => {
  const replay = (over: Partial<ProductInput> = {}) => input({ productType: "webinar_replay", details: emptyDetails(), files: [], gallery: ["https://cdn.test/g/1.png"], ...over });

  it("saves a valid recording link and publishes without files", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    const res = await saveProduct(ME, replay({ videoUrl: "https://www.youtube.com/watch?v=abcdefghijk" }));
    expect(res.error).toBeUndefined();
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ video_url: "https://www.youtube.com/watch?v=abcdefghijk" });
  });
  it("refuses a link that is not a video", async () => {
    admin.mockReturnValue(created() as never);
    const res = await saveProduct(ME, replay({ videoUrl: "https://example.com/x" }));
    expect(res.error).toBeTruthy();
  });
  it("refuses to submit with neither a link nor files", async () => {
    admin.mockReturnValue(created() as never);
    const res = await saveProduct(ME, replay());
    expect(res.error).toBeTruthy();
  });
  it("ignores a link on other types", async () => {
    const db = created();
    admin.mockReturnValue(db as never);
    await saveProduct(ME, input({ videoUrl: "https://www.youtube.com/watch?v=abcdefghijk" }));
    expect(db.argsOf("products", "insert")[0][0]).toMatchObject({ video_url: null });
  });
});
