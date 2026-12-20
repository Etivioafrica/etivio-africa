import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ABOUT_SECTIONS, isVaultKind, type About, type Note, type VaultItem, type VaultLog } from "./project-extras-shared";

// About, Notes and Vault (migration 0096). Callers check first that the viewer is an active member of the project
// (and, for the vault, not a guest); these read with the service role.

async function names(ids: (string | null | undefined)[]) {
  const list = [...new Set(ids.filter(Boolean) as string[])];
  if (!list.length) return new Map<string, string>();
  const { data } = await createAdminClient().from("profiles").select("id, full_name").in("id", list);
  return new Map((data ?? []).map((p) => [p.id, p.full_name || "Etivio member"]));
}

export async function getAbout(teamId: string) {
  const { data } = await createAdminClient().from("campus_teams").select("about, about_updated_at, about_updated_by").eq("id", teamId).maybeSingle();
  const raw = data?.about && typeof data.about === "object" && !Array.isArray(data.about) ? (data.about as Record<string, unknown>) : {};
  const about: About = {};
  for (const s of ABOUT_SECTIONS) if (typeof raw[s.key] === "string" && raw[s.key]) about[s.key] = raw[s.key] as string;
  const who = await names([data?.about_updated_by]);
  return { about, updatedAt: data?.about_updated_at ?? null, updatedBy: data?.about_updated_by ? (who.get(data.about_updated_by) ?? null) : null };
}

export async function listNotes(teamId: string, viewerId: string): Promise<Note[]> {
  const db = createAdminClient();
  const { data } = await db
    .from("project_notes")
    .select("id, title, body, pinned, private, hidden, milestone_id, author_id, updated_by, created_at, updated_at")
    .eq("team_id", teamId)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(500);
  const rows = (data ?? []).filter((n) => n.author_id === viewerId || (!n.private && !n.hidden));
  const ms = [...new Set(rows.map((n) => n.milestone_id).filter(Boolean) as string[])];
  const [who, { data: milestones }] = await Promise.all([
    names(rows.flatMap((n) => [n.author_id, n.updated_by])),
    ms.length ? db.from("campus_team_milestones").select("id, title").in("id", ms) : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);
  const mt = new Map((milestones ?? []).map((m) => [m.id, m.title]));
  return rows.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    pinned: n.pinned,
    private: n.private,
    hidden: n.hidden,
    milestoneId: n.milestone_id,
    milestoneTitle: n.milestone_id ? (mt.get(n.milestone_id) ?? null) : null,
    authorId: n.author_id,
    authorName: (n.author_id && who.get(n.author_id)) || "Etivio member",
    editorName: n.updated_by && n.updated_by !== n.author_id ? (who.get(n.updated_by) ?? null) : null,
    updatedAt: n.updated_at,
    createdAt: n.created_at,
  }));
}

export async function listVault(teamId: string, withLog: boolean): Promise<{ items: VaultItem[]; log: VaultLog[] }> {
  const db = createAdminClient();
  const [{ data: rows }, { data: logRows }] = await Promise.all([
    db.from("project_vault_items").select("id, kind, label, url, username, note, secret_enc, file_name, file_size, created_by, updated_at").eq("team_id", teamId).order("label"),
    withLog ? db.from("project_vault_log").select("id, action, item_label, user_id, created_at").eq("team_id", teamId).order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
  ]);
  const who = await names([...(rows ?? []).map((r) => r.created_by), ...(logRows ?? []).map((l) => l.user_id)]);
  return {
    items: (rows ?? []).map((r) => ({
      id: r.id,
      kind: isVaultKind(r.kind) ? r.kind : "login",
      label: r.label,
      url: r.url,
      username: r.username,
      note: r.note,
      hasSecret: !!r.secret_enc,
      fileName: r.file_name,
      fileSize: r.file_size,
      createdBy: r.created_by,
      createdByName: (r.created_by && who.get(r.created_by)) || "Etivio member",
      updatedAt: r.updated_at,
    })),
    log: (logRows ?? []).map((l) => ({ id: l.id, action: l.action, itemLabel: l.item_label, userName: (l.user_id && who.get(l.user_id)) || "Someone", at: l.created_at })),
  };
}
