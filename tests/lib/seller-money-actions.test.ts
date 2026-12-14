import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient, type Result } from "../helpers/fake-supabase";

vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/data/features", () => ({ featureOn: vi.fn(async () => true) }));
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(), audit: vi.fn() }));
vi.mock("@/lib/data/access", () => ({ renewAccess: vi.fn() }));

import { getCurrentUser } from "@/lib/auth";
import { audit, requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { requestWithdrawal } from "@/app/(app)/teach/earnings/actions";
import { refundPayment } from "@/app/admin/(panel)/financials/actions";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("requestWithdrawal", () => {
  const account = { data: { bank_name: "GTBank", account_number: "0123456789", account_name: "Ada", verified_at: "2026-01-01" } };
  const use = (rpcs: Record<string, Result>) => {
    const db = fakeClient({ payout_accounts: [account] }, rpcs);
    vi.mocked(createAdminClient).mockReturnValue(db as never);
    return db;
  };
  beforeEach(() => vi.mocked(getCurrentUser).mockResolvedValue({ id: "u1", roles: ["tutor"] } as never));

  it("asks the database for the money and reports success", async () => {
    const db = use({ request_payout: { data: "payout-1" } });
    const res = await requestWithdrawal(null, fd({ amount: "5000" }));
    expect(res?.ok).toMatch(/Requested/);
    expect(db.argsOf("rpc:request_payout", "args")[0][0]).toMatchObject({ p_user: "u1", p_amount: 500_000 });
  });

  it("tells the seller when they have already withdrawn this week, and when the next one opens", async () => {
    use({ request_payout: { error: { message: "weekly_limit" } }, next_withdrawal_at: { data: "2027-01-15T10:00:00Z" } });
    const res = await requestWithdrawal(null, fd({ amount: "5000" }));
    expect(res?.error).toMatch(/one withdrawal a week/);
    expect(res?.error).toMatch(/2027/);
  });

  it("still gives a clear message if the next date can't be read", async () => {
    use({ request_payout: { error: { message: "weekly_limit" } }, next_withdrawal_at: { data: null } });
    expect((await requestWithdrawal(null, fd({ amount: "5000" })))?.error).toBe("You can make one withdrawal a week.");
  });

  it("keeps the old message for other failures and for 'more than available'", async () => {
    use({ request_payout: { error: { message: "boom" } } });
    expect((await requestWithdrawal(null, fd({ amount: "5000" })))?.error).toMatch(/couldn't send/);
    use({ request_payout: { data: null } });
    expect((await requestWithdrawal(null, fd({ amount: "5000" })))?.error).toMatch(/more than you can withdraw/);
  });

  it("refuses an amount below the minimum before asking the database", async () => {
    const db = use({});
    expect((await requestWithdrawal(null, fd({ amount: "10" })))?.error).toMatch(/smallest withdrawal/);
    expect(db.calls.some((c) => c.table.startsWith("rpc:"))).toBe(false);
  });
});

describe("refundPayment", () => {
  const run = async (payment: Record<string, unknown> | null, form: Record<string, string>) => {
    const db = fakeClient({ payments: [{ data: payment }] });
    vi.mocked(requireAdmin).mockResolvedValue({ admin: { id: "admin-1" }, db } as never);
    await refundPayment(fd({ id: "pay-1", ...form }));
    return db;
  };

  it("marks the payment refunded, which takes the seller's earning out of their balance", async () => {
    const db = await run({ user_id: "b1", course_id: null, product_id: "p1", status: "success" }, {});
    expect(db.argsOf("payments", "update")).toContainEqual([{ status: "refunded" }]);
    expect(db.did("product_access", "delete")).toBe(false);
    expect(audit).toHaveBeenCalled();
  });

  it("takes a refunded product back from the buyer when asked", async () => {
    const db = await run({ user_id: "b1", course_id: null, product_id: "p1", status: "success" }, { revoke: "on" });
    expect(db.did("product_access", "delete")).toBe(true);
    expect(db.argsOf("product_access", "eq")).toEqual([["user_id", "b1"], ["product_id", "p1"]]);
  });

  it("still removes course access the way it did before", async () => {
    const db = await run({ user_id: "b1", course_id: "c1", product_id: null, status: "success" }, { revoke: "on" });
    expect(db.did("enrollments", "delete")).toBe(true);
    expect(db.did("product_access", "delete")).toBe(false);
  });

  it("does nothing for a payment that wasn't successful (no double refund)", async () => {
    const db = await run({ user_id: "b1", course_id: null, product_id: "p1", status: "refunded" }, { revoke: "on" });
    expect(db.did("payments", "update")).toBe(false);
    expect(db.did("product_access", "delete")).toBe(false);
  });
});
