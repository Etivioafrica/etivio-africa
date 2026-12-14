import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
import { createAdminClient } from "@/lib/supabase/admin";
import { getReplay } from "@/lib/data/replay";
import { PRODUCT_TYPES } from "@/lib/product-types";

const NOW = Date.parse("2026-06-01T00:00:00Z");
const row = (over = {}) => ({ id: "p1", title: "Webinar", creator_id: "seller", release_at: null, video_url: "https://www.youtube.com/watch?v=abcdefghijk", creator: { full_name: "Ada" }, product_files: [], ...over });
const use = (product: unknown, access: unknown = null) => {
  vi.mocked(createAdminClient).mockReturnValue(fakeClient({ products: [{ data: product }], product_access: [{ data: access }] }) as never);
};
const buyer = { id: "b", staff: false };

describe("webinar_replay type", () => {
  it("is a media resource pack", () => {
    expect(PRODUCT_TYPES.webinar_replay).toMatchObject({ group: "media", kind: "resource_pack" });
  });
});

describe("getReplay", () => {
  beforeEach(() => vi.mocked(createAdminClient).mockReset());

  it("lets an owner watch", async () => {
    use(row(), { product_id: "p1" });
    const r = await getReplay(buyer, "p1", NOW);
    expect(r.replay?.video).toMatchObject({ kind: "embed" });
  });
  it("refuses someone who does not own it", async () => {
    use(row(), null);
    expect((await getReplay(buyer, "p1", NOW)).error).toBe("not-owned");
  });
  it("lets the seller and staff watch without owning", async () => {
    use(row());
    expect((await getReplay({ id: "seller", staff: false }, "p1", NOW)).replay).toBeTruthy();
    use(row());
    expect((await getReplay({ id: "x", staff: true }, "p1", NOW)).replay).toBeTruthy();
  });
  it("holds a pre-order until its release date", async () => {
    use(row({ release_at: "2026-07-01T00:00:00Z" }), { product_id: "p1" });
    expect((await getReplay(buyer, "p1", NOW)).error).toBe("not-released");
  });
  it("reports a missing product and a missing recording", async () => {
    use(null);
    expect((await getReplay(buyer, "p1", NOW)).error).toBe("missing");
    use(row({ video_url: null }), { product_id: "p1" });
    expect((await getReplay(buyer, "p1", NOW)).error).toBe("no-video");
  });
});
