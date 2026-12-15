import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn((u: string) => { throw new Error(`redirect:${u}`); }) }));
const from = vi.fn();
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(async () => ({ admin: { id: "a1" }, db: { from } })), audit: vi.fn(async () => {}) }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn(async () => ({ id: "t1", roles: ["tutor"] })) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from }) }));

import { saveCoupon } from "@/app/admin/(panel)/coupons/actions";
import { saveTutorCoupon } from "@/app/(app)/teach/coupons/actions";

const form = (id: string) => {
  const fd = new FormData();
  if (id) fd.set("id", id);
  fd.set("code", "CLASS20");
  return fd;
};
beforeEach(() => from.mockReset());

describe("coupons can't be edited after they're created", () => {
  it("admin: refuses an update and never touches the database", async () => {
    const res = await saveCoupon({}, form("c1"));
    expect(res.error).toMatch(/can't be edited/);
    expect(from).not.toHaveBeenCalled();
  });
  it("tutor: refuses an update and never touches the database", async () => {
    const res = await saveTutorCoupon({}, form("c1"));
    expect(res.error).toMatch(/can't be edited/);
    expect(from).not.toHaveBeenCalled();
  });
});
