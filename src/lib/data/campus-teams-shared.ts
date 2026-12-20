// Highway team constants and pure helpers. No server-only code, so forms in the browser can use them too.

export type TeamKind = "project" | "study" | "other";
export type TeamStatus = "open" | "closed" | "done" | "published" | "archived";
export type JoinMode = "open" | "approval";
export type MilestoneStatus = "todo" | "doing" | "done";
export type Visibility = "public" | "private";
export type ProjectRole = "owner" | "admin" | "member" | "guest";
export type ProjectType = "personal" | "student" | "university" | "startup" | "company";
export type Plan = "free" | "student" | "pro";

export const PROJECT_TYPES: { value: ProjectType; label: string }[] = [
  { value: "personal", label: "Personal" },
  { value: "student", label: "Student" },
  { value: "university", label: "University" },
  { value: "startup", label: "Startup" },
  { value: "company", label: "Company" },
];
export const isProjectType = (v: string): v is ProjectType => PROJECT_TYPES.some((t) => t.value === v);

export const ROLE_LABEL: Record<ProjectRole, string> = { owner: "Owner", admin: "Admin", member: "Member", guest: "Guest" };
export const toRole = (v: string): ProjectRole => (v === "owner" || v === "admin" || v === "guest" ? v : "member");
// Roles someone can be invited as or moved to. Owner only changes hands through a transfer.
export const INVITE_ROLES: ProjectRole[] = ["admin", "member", "guest"];

// What each plan allows. Infinity means no limit; it is stored as 100000 in max_members.
export const PLAN_LIMITS: Record<Plan, { label: string; projects: number; members: number; storageGb: number }> = {
  free: { label: "Free", projects: 3, members: 10, storageGb: 1 },
  student: { label: "Student", projects: Infinity, members: 50, storageGb: 10 },
  pro: { label: "Pro", projects: Infinity, members: Infinity, storageGb: 100 },
};
export const NO_MEMBER_CAP = 100000;
export const memberCap = (plan: Plan) => (Number.isFinite(PLAN_LIMITS[plan].members) ? PLAN_LIMITS[plan].members : NO_MEMBER_CAP);
export const isPlan = (v: string): v is Plan => v === "free" || v === "student" || v === "pro";

// School addresses that confirm a student by themselves: .edu, .edu.xx, .ac.xx and sch.xx domains.
export function isSchoolEmail(email: string) {
  const domain = email.toLowerCase().split("@")[1] ?? "";
  return /(^|\.)(edu|ac|sch)(\.[a-z]{2})?$/.test(domain);
}

export const MILESTONE_STATUS: { value: MilestoneStatus; label: string }[] = [
  { value: "todo", label: "To do" },
  { value: "doing", label: "In progress" },
  { value: "done", label: "Done" },
];
export const isMilestoneStatus = (v: string): v is MilestoneStatus => MILESTONE_STATUS.some((m) => m.value === v);

// Finished projects: published with their output, or archived. Nobody joins either.
export const isEnded = (s: TeamStatus) => s === "done" || s === "published" || s === "archived";

export const TEAM_KINDS: { value: TeamKind; label: string; hint: string }[] = [
  { value: "project", label: "Project", hint: "Build something together" },
  { value: "study", label: "Study group", hint: "Learn and revise together" },
  { value: "other", label: "Something else", hint: "Anything else you want to do as a team" },
];

export const isTeamKind = (v: string): v is TeamKind => TEAM_KINDS.some((k) => k.value === v);

export const TEAM_MAX_DEFAULT = 6;
export const TEAM_MAX_LIMIT = 50;
// How many teams one student can own at once, so nobody fills Highway with empty teams.
export const TEAMS_PER_OWNER = 5;

// "design, React ,  react" -> ["design", "React"]. At most 8 skills of 30 characters, no repeats.
export function parseSkills(raw: string) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const skill = part.trim().replace(/\s+/g, " ").slice(0, 30);
    const key = skill.toLowerCase();
    if (!skill || seen.has(key)) continue;
    seen.add(key);
    out.push(skill);
    if (out.length === 8) break;
  }
  return out;
}
