import { describe, expect, it } from "vitest";
import { ADMIN_AREAS, STAFF_ROLES, canAccess, isStaff, primaryRole, type AppRole } from "@/lib/roles";

const editor: AppRole[] = ["content_editor"];

describe("content editor role", () => {
  it("is staff, so it can sign in to the admin", () => {
    expect(STAFF_ROLES).toContain("content_editor");
    expect(isStaff(editor)).toBe(true);
  });

  it("can add and edit content, and nothing that publishes, prices or removes it", () => {
    expect(canAccess(editor, "content")).toBe(true);
    for (const area of ["courses", "marketplace", "review", "financials", "coupons", "users", "team", "settings", "blog"] as const) {
      expect(canAccess(editor, area)).toBe(false);
    }
  });

  it("has no dashboard to land on", () => {
    expect(ADMIN_AREAS.dashboard).not.toContain("content_editor");
  });

  it("leaves super admins and tutors as they were", () => {
    expect(canAccess(["super_admin"], "content")).toBe(true);
    expect(canAccess(["tutor"], "content")).toBe(false);
    expect(primaryRole(["student", "content_editor"])).toBe("content_editor");
  });
});
