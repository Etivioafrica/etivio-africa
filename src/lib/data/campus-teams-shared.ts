// Highway team constants and pure helpers. No server-only code, so forms in the browser can use them too.

export type TeamKind = "project" | "study" | "other";
export type TeamStatus = "open" | "closed" | "done" | "published" | "archived";
export type JoinMode = "open" | "approval";
export type MilestoneStatus = "todo" | "doing" | "done";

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
