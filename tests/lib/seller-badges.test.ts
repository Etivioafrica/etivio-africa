import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient, type Result } from "../helpers/fake-supabase";
import { COUNTRIES, isCountry } from "@/lib/countries";
import { LADDER, MILESTONES, milestoneAt, nextMilestone, topMilestone } from "@/lib/seller-badges";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(), audit: vi.fn() }));

import { getCurrentUser } from "@/lib/auth";
import { audit, requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { awardSellerBadges } from "@/lib/data/seller-badges";
import { saveRewardAddress } from "@/app/(app)/teach/earnings/reward-actions";
import { markRewardSent } from "@/app/admin/(panel)/marketplace/rewards/actions";

describe("the ladder", () => {
  it("goes up in order with no repeats", () => {
    expect([...LADDER]).toEqual([...new Set(LADDER)].sort((a, b) => a - b));
    expect(LADDER[0]).toBe(1);
  });
  it("sends a physical package at 10,000 sales", () => {
    expect(milestoneAt(10000)?.reward).toMatchObject({ ships: true });
  });
  it("only asks for an address on rewards that are posted", () => {
    for (const m of MILESTONES) if (m.reward && !m.reward.ships) expect(m.at).toBeLessThan(1000);
  });
  it("picks the highest badge earned, or none", () => {
    expect(topMilestone([1, 10, 50])?.at).toBe(50);
    expect(topMilestone([])).toBeNull();
    expect(topMilestone([7])).toBeNull(); // not on the ladder
  });
  it("says what's next and how many sales away", () => {
    expect(nextMilestone(0)).toMatchObject({ left: 1, milestone: { at: 1 } });
    expect(nextMilestone(49)).toMatchObject({ left: 1, milestone: { at: 50 } });
    expect(nextMilestone(50)).toMatchObject({ left: 50, milestone: { at: 100 } });
    expect(nextMilestone(10000)).toBeNull();
    expect(nextMilestone(99999)).toBeNull();
  });
});

describe("countries", () => {
  it("accepts a listed country and nothing else", () => {
    expect(isCountry("Nigeria")).toBe(true);
    expect(isCountry("Côte d'Ivoire")).toBe(true);
    expect(isCountry("Narnia")).toBe(false);
    expect(isCountry("nigeria")).toBe(false);
    expect(isCountry("")).toBe(false);
    expect(isCountry(undefined)).toBe(false);
  });
  it("has no duplicates", () => expect(new Set(COUNTRIES).size).toBe(COUNTRIES.length));
});

describe("awardSellerBadges", () => {
  const use = (rpc: Result, tables: Record<string, Result[]> = {}) => {
    const db = fakeClient({ seller_rewards: [{}], notifications: [{}], ...tables }, { award_seller_badges: rpc });
    vi.mocked(createAdminClient).mockReturnValue(db as never);
    return db;
  };
  beforeEach(() => vi.mocked(createAdminClient).mockReset());

  it("sends the whole ladder to the database", async () => {
    const db = use({ data: [] });
    await awardSellerBadges("u1");
    expect(db.argsOf("rpc:award_seller_badges", "args")[0][0]).toEqual({ p_user: "u1", p_ladder: LADDER });
  });
  it("notifies once per new badge and creates the reward only where there is one", async () => {
    const db = use({ data: [1, 100] });
    expect(await awardSellerBadges("u1")).toEqual([1, 100]);
    expect(db.argsOf("notifications", "insert")).toHaveLength(2);
    const rewards = db.argsOf("seller_rewards", "upsert");
    expect(rewards).toHaveLength(1);
    expect(rewards[0][0]).toMatchObject({ user_id: "u1", milestone: 100, ships: false });
  });
  it("creates a posted reward for the 10,000 package", async () => {
    const db = use({ data: [10000] });
    await awardSellerBadges("u1");
    expect(db.argsOf("seller_rewards", "upsert")[0][0]).toMatchObject({ milestone: 10000, ships: true });
  });
  it("does nothing when nothing is new (repeat calls are harmless)", async () => {
    const db = use({ data: [] });
    expect(await awardSellerBadges("u1")).toEqual([]);
    expect(db.did("notifications", "insert")).toBe(false);
    expect(db.did("seller_rewards", "upsert")).toBe(false);
  });
  it("ignores a milestone the app doesn't know about", async () => {
    const db = use({ data: [7] });
    expect(await awardSellerBadges("u1")).toEqual([]);
    expect(db.did("notifications", "insert")).toBe(false);
  });
  it("never throws: a database error returns no badges so a sale isn't affected", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    use({ error: { message: "down" } });
    await expect(awardSellerBadges("u1")).resolves.toEqual([]);
  });
});

describe("saveRewardAddress", () => {
  const fd = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ milestone: "10000", recipient_name: "Ada L", phone: "+234 801 234 5678", address: "1 Marina", city: "Lagos", state: "Lagos", country: "Nigeria", ...o })) f.set(k, v);
    return f;
  };
  const use = (result: Result) => {
    const db = fakeClient({ seller_rewards: [result] });
    vi.mocked(createAdminClient).mockReturnValue(db as never);
    return db;
  };
  beforeEach(() => vi.mocked(getCurrentUser).mockResolvedValue({ id: "u1" } as never));

  it("saves the address on the seller's own posted reward and marks it ready", async () => {
    const db = use({ data: [{ id: "r1" }] });
    expect((await saveRewardAddress(null, fd({})))?.ok).toBeDefined();
    expect(db.argsOf("seller_rewards", "update")[0][0]).toMatchObject({ recipient_name: "Ada L", city: "Lagos", status: "ready" });
    expect(db.argsOf("seller_rewards", "eq")).toEqual([["user_id", "u1"], ["milestone", 10000], ["ships", true]]);
  });
  it("can't change a reward that was already sent or isn't theirs (no rows match)", async () => {
    use({ data: [] });
    expect((await saveRewardAddress(null, fd({})))?.error).toMatch(/can't be changed/);
  });
  it.each([[{ recipient_name: "" }], [{ address: "  " }], [{ city: "" }], [{ country: "" }]])("asks for the missing part %j", async (o) => {
    const db = use({ data: [{ id: "r1" }] });
    expect((await saveRewardAddress(null, fd(o)))?.error).toMatch(/Fill in/);
    expect(db.did("seller_rewards", "update")).toBe(false);
  });
  it.each([["abc"], ["12"], ["<script>"]])("rejects the phone number %j", async (phone) => {
    use({ data: [{ id: "r1" }] });
    expect((await saveRewardAddress(null, fd({ phone })))?.error).toMatch(/phone/);
  });
  it.each([["0"], ["-1"], ["1.5"], ["x"]])("rejects the milestone %j", async (milestone) => {
    const db = use({ data: [{ id: "r1" }] });
    expect((await saveRewardAddress(null, fd({ milestone })))?.error).toMatch(/wasn't found/);
    expect(db.did("seller_rewards", "update")).toBe(false);
  });
  it("trims very long input to the column limits", async () => {
    const db = use({ data: [{ id: "r1" }] });
    await saveRewardAddress(null, fd({ address: "a".repeat(2000) }));
    expect((db.argsOf("seller_rewards", "update")[0][0] as { address: string }).address).toHaveLength(400);
  });
});

describe("markRewardSent", () => {
  const run = async (result: Result, form: Record<string, string> = { id: "r1" }) => {
    const db = fakeClient({ seller_rewards: [result], notifications: [{}] });
    vi.mocked(requireAdmin).mockResolvedValue({ admin: { id: "admin-1" }, db } as never);
    const f = new FormData();
    for (const [k, v] of Object.entries(form)) f.set(k, v);
    await markRewardSent(f);
    return db;
  };
  it("marks it sent, tells the seller and records who did it", async () => {
    const db = await run({ data: { user_id: "u1", reward: "Legend package" } }, { id: "r1", note: "DHL 123" });
    expect(db.argsOf("seller_rewards", "update")[0][0]).toMatchObject({ status: "shipped", note: "DHL 123" });
    expect(db.argsOf("notifications", "insert")[0][0]).toMatchObject({ user_id: "u1", kind: "seller_reward" });
    expect(audit).toHaveBeenCalled();
  });
  it("does nothing when the reward isn't ready (no address yet) or is already sent", async () => {
    const db = await run({ data: null });
    expect(db.did("notifications", "insert")).toBe(false);
  });
  it("does nothing without an id", async () => {
    const db = await run({ data: { user_id: "u1", reward: "x" } }, {});
    expect(db.did("seller_rewards", "update")).toBe(false);
  });
});
