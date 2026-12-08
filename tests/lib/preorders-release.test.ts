import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPreorderReleases } from "@/lib/data/preorders";

const product = (over = {}) => ({ id: "p1", title: "Guide", slug: "guide", creator_id: "seller", product_files: [{ id: "f1" }], ...over });
const use = (tables: Parameters<typeof fakeClient>[0]) => {
  const db = fakeClient(tables);
  vi.mocked(createAdminClient).mockReturnValue(db as never);
  return db;
};

describe("sendPreorderReleases", () => {
  beforeEach(() => vi.mocked(createAdminClient).mockReset());

  it("notifies everyone who owns a released product, except the seller", async () => {
    const db = use({ products: [{ data: [product()] }, { data: [{ id: "p1" }] }], product_access: [{ data: [{ user_id: "a" }, { user_id: "seller" }, { user_id: "b" }] }], notifications: [{}] });
    expect(await sendPreorderReleases()).toBe(2);
    const rows = db.argsOf("notifications", "insert")[0][0] as { user_id: string; href: string }[];
    expect(rows.map((r) => r.user_id)).toEqual(["a", "b"]);
    expect(rows[0].href).toBe("/learn/library");
  });

  it("does not announce a product that has no files yet", async () => {
    const db = use({ products: [{ data: [product({ product_files: [] })] }] });
    expect(await sendPreorderReleases()).toBe(0);
    expect(db.did("notifications", "insert")).toBe(false);
    expect(db.argsOf("products", "update")).toEqual([]);
  });

  it("sends nothing when another run has already claimed the product", async () => {
    const db = use({ products: [{ data: [product()] }, { data: [] }], product_access: [{ data: [{ user_id: "a" }] }] });
    expect(await sendPreorderReleases()).toBe(0);
    expect(db.did("notifications", "insert")).toBe(false);
  });

  it("gives the claim back when the notices can't be saved, so the next run retries", async () => {
    const db = use({ products: [{ data: [product()] }, { data: [{ id: "p1" }] }, {}], product_access: [{ data: [{ user_id: "a" }] }], notifications: [{ error: { message: "down" } }] });
    expect(await sendPreorderReleases()).toBe(0);
    expect(db.argsOf("products", "update").at(-1)).toEqual([{ release_notified_at: null }]);
  });

  it("does nothing when no product is due", async () => {
    use({ products: [{ data: [] }] });
    expect(await sendPreorderReleases()).toBe(0);
  });
});
