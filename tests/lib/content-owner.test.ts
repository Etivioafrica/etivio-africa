import { describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));

import { handsToTutor } from "@/lib/data/content-owner";

const rolesOf = (...roles: string[]) => fakeClient({ user_roles: [{ data: roles.map((role) => ({ role })) }] });

describe("handsToTutor", () => {
  it("hands the item to a tutor who publishes it themselves", async () => {
    expect(await handsToTutor(rolesOf("student", "tutor") as never, "t1")).toBe(true);
  });
  it("keeps Etivio-owned items for admin approval", async () => {
    expect(await handsToTutor(rolesOf("super_admin") as never, "a1")).toBe(false);
    expect(await handsToTutor(rolesOf("tutor", "super_admin") as never, "a1")).toBe(false);
  });
  it("treats an owner with no tutor role, or no owner, as not a tutor", async () => {
    expect(await handsToTutor(rolesOf("student") as never, "s1")).toBe(false);
    expect(await handsToTutor(rolesOf() as never, null)).toBe(false);
  });
});
