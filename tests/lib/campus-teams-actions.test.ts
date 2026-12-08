import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/data/campus", () => ({ campusOn: vi.fn(async () => true) }));
vi.mock("@/lib/moderation", () => ({ moderate: vi.fn() }));
vi.mock("@/lib/access", () => ({ activeAccess: vi.fn(() => "") }));
vi.mock("@/lib/data/campus-teams", async (orig) => ({ ...(await orig<typeof import("@/lib/data/campus-teams")>()), getTeam: vi.fn(), ownedTeamCount: vi.fn(async () => 0) }));

import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { moderate } from "@/lib/moderation";
import { getTeam, ownedTeamCount, parseSkills } from "@/lib/data/campus-teams";
import { addLink, addTask, createTeam, decideRequest, deletePost, leaveTeam, removeMember, requestToJoin, setTeamStatus } from "@/app/(app)/campus/teams/actions";

const admin = vi.mocked(createAdminClient);
const ME = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";
const TEAM = "33333333-3333-3333-3333-333333333333";
const me = { id: ME, name: "Me", roles: [] as string[] };
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

type Who = "owner" | "member" | "pending" | "outsider";
const team = (who: Who, over: Record<string, unknown> = {}) =>
  ({
    id: TEAM,
    ownerId: who === "owner" ? ME : OTHER,
    ownerName: "Owner",
    title: "Team",
    members: 2,
    maxMembers: 6,
    status: "open",
    hidden: false,
    isOwner: who === "owner",
    isMember: who === "owner" || who === "member",
    full: false,
    mine: who === "outsider" ? null : { role: who === "owner" ? "owner" : "member", status: who === "pending" ? "pending" : "active" },
    ...over,
  }) as never;

const passed = () => ({ hold: false, record: vi.fn(async () => {}) });

beforeEach(() => {
  vi.mocked(getCurrentUser).mockResolvedValue(me as never);
  vi.mocked(moderate).mockResolvedValue(passed());
  vi.mocked(ownedTeamCount).mockResolvedValue(0);
});

describe("parseSkills", () => {
  it("trims, drops repeats and keeps at most 8", () => {
    expect(parseSkills("design, React ,  react,, writing")).toEqual(["design", "React", "writing"]);
    expect(parseSkills("a,b,c,d,e,f,g,h,i,j")).toHaveLength(8);
  });
});

describe("createTeam", () => {
  const good = { title: "Campus food app", goal: "Build an app for food vendors" };

  it("refuses a short name and a thin goal", async () => {
    admin.mockReturnValue(fakeClient() as never);
    expect(await createTeam(null, fd({ ...good, title: "abc" }))).toEqual({ error: expect.stringContaining("name") });
    expect(await createTeam(null, fd({ ...good, goal: "short" }))).toEqual({ error: expect.stringContaining("sentence") });
  });

  it("stops someone who already runs the most teams", async () => {
    admin.mockReturnValue(fakeClient() as never);
    vi.mocked(ownedTeamCount).mockResolvedValue(5);
    expect(await createTeam(null, fd(good))).toEqual({ error: expect.stringContaining("5 teams") });
  });

  it("keeps the size within 2 to 50, cleans the skills and holds what the check holds", async () => {
    const db = fakeClient({ campus_teams: [{ data: { id: TEAM } }] });
    admin.mockReturnValue(db as never);
    vi.mocked(moderate).mockResolvedValue({ hold: true, record: vi.fn(async () => {}) });
    await createTeam(null, fd({ ...good, max_members: "500", skills: "ux, UX, code", kind: "nonsense" }));
    expect(db.argsOf("campus_teams", "insert")[0][0]).toMatchObject({ owner_id: ME, max_members: 50, skills: ["ux", "code"], kind: "project", hidden: true, course_id: null });
  });

  it("only links a course the person is enrolled in", async () => {
    const db = fakeClient({ enrollments: [{ data: null }], campus_teams: [{ data: { id: TEAM } }] });
    admin.mockReturnValue(db as never);
    const res = await createTeam(null, fd({ ...good, course_id: "44444444-4444-4444-4444-444444444444" }));
    expect(res).toEqual({ error: expect.stringContaining("enrolled") });
    expect(db.did("campus_teams", "insert")).toBe(false);
  });
});

describe("requestToJoin", () => {
  it("sends a pending request", async () => {
    const db = fakeClient({ campus_team_members: [{ data: null }] });
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("outsider"));
    const res = await requestToJoin(null, fd({ team_id: TEAM, message: "I can design" }));
    expect(res.ok).toContain("Request sent");
    expect(db.argsOf("campus_team_members", "insert")[0][0]).toMatchObject({ team_id: TEAM, user_id: ME, role: "member", status: "pending", message: "I can design" });
  });

  it("refuses a full, closed or already-asked team", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("outsider", { full: true }));
    expect(await requestToJoin(null, fd({ team_id: TEAM }))).toEqual({ error: "This team is full." });
    vi.mocked(getTeam).mockResolvedValue(team("outsider", { status: "closed" }));
    expect(await requestToJoin(null, fd({ team_id: TEAM }))).toEqual({ error: "This team isn't taking new members." });
    vi.mocked(getTeam).mockResolvedValue(team("pending"));
    expect((await requestToJoin(null, fd({ team_id: TEAM }))).ok).toContain("already asked");
    expect(db.did("campus_team_members", "insert")).toBe(false);
  });

  it("says a held or missing team wasn't found", async () => {
    admin.mockReturnValue(fakeClient() as never);
    vi.mocked(getTeam).mockResolvedValue(null);
    expect(await requestToJoin(null, fd({ team_id: TEAM }))).toEqual({ error: "That team wasn't found." });
  });
});

describe("decideRequest", () => {
  it("lets the owner approve", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("owner"));
    await decideRequest(fd({ team_id: TEAM, user_id: OTHER, approve: "1" }));
    expect(db.argsOf("campus_team_members", "update")[0][0]).toMatchObject({ status: "active" });
  });

  it("lets the owner decline, which deletes the request", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("owner"));
    await decideRequest(fd({ team_id: TEAM, user_id: OTHER }));
    expect(db.did("campus_team_members", "delete")).toBe(true);
  });

  it("does nothing for a member, or when the team is full", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("member"));
    await decideRequest(fd({ team_id: TEAM, user_id: OTHER, approve: "1" }));
    vi.mocked(getTeam).mockResolvedValue(team("owner", { full: true }));
    await decideRequest(fd({ team_id: TEAM, user_id: OTHER, approve: "1" }));
    expect(db.did("campus_team_members", "update")).toBe(false);
  });
});

describe("removeMember and leaveTeam", () => {
  it("only the owner removes people, and never themself", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("member"));
    await removeMember(fd({ team_id: TEAM, user_id: OTHER }));
    expect(db.did("campus_team_members", "delete")).toBe(false);
    vi.mocked(getTeam).mockResolvedValue(team("owner", { ownerId: ME }));
    await removeMember(fd({ team_id: TEAM, user_id: ME }));
    expect(db.did("campus_team_members", "delete")).toBe(false);
    await removeMember(fd({ team_id: TEAM, user_id: OTHER }));
    expect(db.did("campus_team_members", "delete")).toBe(true);
  });

  it("a member can leave, an owner can't", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("owner"));
    await leaveTeam(fd({ team_id: TEAM }));
    expect(db.did("campus_team_members", "delete")).toBe(false);
    vi.mocked(getTeam).mockResolvedValue(team("member"));
    await leaveTeam(fd({ team_id: TEAM }));
    expect(db.did("campus_team_members", "delete")).toBe(true);
  });
});

describe("setTeamStatus", () => {
  it("is for the owner and accepts only known statuses", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("member"));
    await setTeamStatus(fd({ team_id: TEAM, status: "done" }));
    vi.mocked(getTeam).mockResolvedValue(team("owner"));
    await setTeamStatus(fd({ team_id: TEAM, status: "banana" }));
    expect(db.did("campus_teams", "update")).toBe(false);
    await setTeamStatus(fd({ team_id: TEAM, status: "done" }));
    expect(db.argsOf("campus_teams", "update")[0][0]).toMatchObject({ status: "done" });
  });
});

describe("workspace", () => {
  it("keeps tasks, links and the thread to active members", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    for (const who of ["outsider", "pending"] as Who[]) {
      vi.mocked(getTeam).mockResolvedValue(team(who));
      expect(await addTask(null, fd({ team_id: TEAM, title: "Do it" }))).toEqual({ error: "Join the team to add tasks." });
      expect(await addLink(null, fd({ team_id: TEAM, url: "https://x.test" }))).toEqual({ error: "Join the team to add links." });
    }
    expect(db.did("campus_team_tasks", "insert")).toBe(false);
    expect(db.did("campus_team_links", "insert")).toBe(false);
  });

  it("assigns a task only to someone in the team", async () => {
    const db = fakeClient({ campus_team_members: [{ data: null }] });
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("member"));
    expect(await addTask(null, fd({ team_id: TEAM, title: "Do it", assignee_id: OTHER }))).toEqual({ error: "Pick someone who is in the team." });
    expect(db.did("campus_team_tasks", "insert")).toBe(false);
  });

  it("accepts only web links", async () => {
    const db = fakeClient();
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("member"));
    expect(await addLink(null, fd({ team_id: TEAM, url: "javascript:alert(1)" }))).toEqual({ error: expect.stringContaining("https://") });
    expect(await addLink(null, fd({ team_id: TEAM, url: "not a link" }))).toEqual({ error: expect.stringContaining("https://") });
    expect(db.did("campus_team_links", "insert")).toBe(false);
    expect((await addLink(null, fd({ team_id: TEAM, url: "https://figma.com/file/1", title: "Design" }))).ok).toBe("Link added.");
    expect(db.argsOf("campus_team_links", "insert")[0][0]).toMatchObject({ team_id: TEAM, url: "https://figma.com/file/1", title: "Design", added_by: ME });
  });

  it("deletes a message only for its author or the owner", async () => {
    const POST = "55555555-5555-5555-5555-555555555555";
    const db = fakeClient({ campus_team_posts: [{ data: { id: POST, author_id: OTHER } }] });
    admin.mockReturnValue(db as never);
    vi.mocked(getTeam).mockResolvedValue(team("member"));
    await deletePost(fd({ team_id: TEAM, post_id: POST }));
    expect(db.did("campus_team_posts", "delete")).toBe(false);
    vi.mocked(getTeam).mockResolvedValue(team("owner"));
    await deletePost(fd({ team_id: TEAM, post_id: POST }));
    expect(db.did("campus_team_posts", "delete")).toBe(true);
  });
});
