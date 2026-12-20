"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTeam } from "@/lib/data/campus-teams";
import { ABOUT_SECTIONS, isVaultKind, type VaultKind } from "@/lib/data/project-extras-shared";
import { deleteObject, keyFromUrl, objectSize, signedDownloadUrl } from "@/lib/r2";
import { openSecret, sealSecret, vaultReady } from "@/lib/vault-crypto";
import { moderate } from "@/lib/moderation";

// About, Notes and Vault (migration 0096). Every write comes through here with the service role, after checking who
// is asking. Owners and admins edit About. Members (not guests) write notes and use the vault.

type Result = { ok?: string; error?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

async function member(teamId: string) {
  if (!UUID.test(teamId)) return null;
  const user = await getCurrentUser();
  const team = await getTeam(teamId, user.id);
  if (!team || !team.isMember || !team.role) return null;
  return { user, team, db: createAdminClient(), insider: team.role !== "guest" };
}

// ---------------------------------------------------------------------------------------------------------------------
// About

export async function saveAbout(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await member(str(fd, "team_id", 40));
  if (!a || !a.team.canManage) return { error: "Only owners and admins can edit About." };
  const goal = str(fd, "goal", 2000);
  if (goal.length < 10) return { error: "Say what the project is in a sentence or two." };
  const about: Record<string, string> = {};
  for (const s of ABOUT_SECTIONS) {
    const v = str(fd, s.key, 3000);
    if (v) about[s.key] = v;
  }
  const mod = await moderate("campus_team", a.user.id, [goal, ...Object.values(about)], `/workspace/${a.team.id}?tab=about`);
  if (mod.error) return { error: mod.error };
  await a.db.from("campus_teams").update({ goal, about, about_updated_at: new Date().toISOString(), about_updated_by: a.user.id }).eq("id", a.team.id);
  await mod.record(a.team.id);
  refresh();
  return { ok: "Saved." };
}

// ---------------------------------------------------------------------------------------------------------------------
// Notes

type NoteInput = { teamId: string; id?: string; title: string; body: string; private?: boolean; milestoneId?: string | null };

async function noteAccess(id: string) {
  if (!UUID.test(id)) return null;
  const { data: n } = await createAdminClient().from("project_notes").select("id, team_id, author_id, private").eq("id", id).maybeSingle();
  if (!n) return null;
  const a = await member(n.team_id);
  if (!a || !a.insider) return null;
  // Private notes belong to their author alone. Shared notes: anyone in the team edits them.
  if (n.private && n.author_id !== a.user.id) return null;
  return { ...a, note: n };
}

async function milestoneOf(teamId: string, id: string | null | undefined) {
  if (!id || !UUID.test(id)) return null;
  const { data } = await createAdminClient().from("campus_team_milestones").select("id").eq("id", id).eq("team_id", teamId).maybeSingle();
  return data?.id ?? null;
}

export async function saveNote(input: NoteInput): Promise<Result & { id?: string }> {
  const title = clip(input.title, 200);
  const body = String(input.body ?? "").slice(0, 50000);
  if (!title && !body.trim()) return { error: "Give the note a title or some text." };
  let a: NonNullable<Awaited<ReturnType<typeof member>>>;
  let authorIsMe = true;
  if (input.id) {
    const n = await noteAccess(String(input.id));
    if (!n || n.note.team_id !== input.teamId) return { error: "You can't edit this note." };
    a = n;
    authorIsMe = n.note.author_id === n.user.id;
  } else {
    const m = await member(String(input.teamId));
    if (!m || !m.insider) return { error: "Guests can read notes but not write them." };
    a = m;
  }
  const mod = await moderate("campus_team_post", a.user.id, [title, body], `/workspace/${a.team.id}?tab=notes`);
  if (mod.error) return { error: mod.error };
  const milestone_id = await milestoneOf(a.team.id, input.milestoneId);
  const now = new Date().toISOString();
  if (input.id) {
    // Only the author can change whether a note is private.
    const priv = authorIsMe ? !!input.private : undefined;
    await a.db
      .from("project_notes")
      .update({ title, body, milestone_id, hidden: mod.hold, updated_by: a.user.id, updated_at: now, ...(priv === undefined ? {} : { private: priv }) })
      .eq("id", input.id);
    await mod.record(input.id);
    refresh();
    return { ok: "Saved.", id: input.id };
  }
  const { data, error } = await a.db
    .from("project_notes")
    .insert({ team_id: a.team.id, author_id: a.user.id, title, body, private: !!input.private, milestone_id, hidden: mod.hold, updated_by: a.user.id })
    .select("id")
    .single();
  if (error || !data) return { error: "Couldn't save the note. Try again." };
  await mod.record(data.id);
  refresh();
  return { ok: mod.hold ? "Saved. Others see it once it has been checked." : "Saved.", id: data.id };
}

export async function toggleNotePin(id: string): Promise<Result> {
  const a = await noteAccess(String(id));
  if (!a) return { error: "Note not found." };
  const { data } = await a.db.from("project_notes").select("pinned").eq("id", a.note.id).single();
  await a.db.from("project_notes").update({ pinned: !data?.pinned }).eq("id", a.note.id);
  refresh();
  return {};
}

// The author, or a project owner or admin, can delete a note.
export async function deleteNote(id: string): Promise<Result> {
  const a = await noteAccess(String(id));
  if (!a || (a.note.author_id !== a.user.id && !a.team.canManage)) return { error: "Only the author or an owner or admin can delete this note." };
  await a.db.from("project_notes").delete().eq("id", a.note.id);
  refresh();
  return { ok: "Deleted." };
}

// ---------------------------------------------------------------------------------------------------------------------
// Vault

async function vaultAccess(teamId: string) {
  const a = await member(teamId);
  return a && a.insider ? a : null;
}

async function itemAccess(id: string) {
  if (!UUID.test(id)) return null;
  const { data: item } = await createAdminClient().from("project_vault_items").select("id, team_id, label, kind, secret_enc, file_key, file_name, created_by").eq("id", id).maybeSingle();
  if (!item) return null;
  const a = await vaultAccess(item.team_id);
  return a ? { ...a, item, canEdit: a.team.canManage || item.created_by === a.user.id } : null;
}

async function log(db: ReturnType<typeof createAdminClient>, teamId: string, userId: string, action: string, item: { id: string | null; label: string }) {
  await db.from("project_vault_log").insert({ team_id: teamId, item_id: item.id, item_label: item.label, user_id: userId, action });
}

type VaultInput = {
  teamId: string;
  id?: string;
  kind: VaultKind;
  label: string;
  url?: string;
  username?: string;
  secret?: string;
  note?: string;
  file?: { url: string; name: string } | null;
};

export async function saveVaultItem(input: VaultInput): Promise<Result> {
  if (!vaultReady()) return { error: "The vault isn't set up on this server yet (VAULT_KEY is missing)." };
  const label = clip(input.label, 120);
  if (!label) return { error: "Give it a name, like \"Stripe dashboard\"." };
  const fields = { label, url: clip(input.url, 500), username: clip(input.username, 300), note: clip(input.note, 2000) };
  const secret = String(input.secret ?? "").slice(0, 20000);

  if (input.id) {
    const a = await itemAccess(String(input.id));
    if (!a || a.item.team_id !== input.teamId) return { error: "Item not found." };
    if (!a.canEdit) return { error: "Only owners, admins and whoever added it can change this." };
    await a.db
      .from("project_vault_items")
      .update({ ...fields, ...(secret ? { secret_enc: sealSecret(secret) } : {}), updated_by: a.user.id, updated_at: new Date().toISOString() })
      .eq("id", a.item.id);
    await log(a.db, a.team.id, a.user.id, "update", { id: a.item.id, label });
    refresh();
    return { ok: "Saved." };
  }

  const a = await vaultAccess(String(input.teamId));
  if (!a) return { error: "Only members of the project can use the vault." };
  const kind = isVaultKind(String(input.kind)) ? input.kind : "login";
  let file: { file_key: string; file_name: string; file_size: number } | null = null;
  if (kind === "file") {
    const key = keyFromUrl(String(input.file?.url ?? ""));
    if (!key || !key.startsWith("vault/")) return { error: "Upload the file first." };
    file = { file_key: key, file_name: clip(input.file?.name, 200) || "file", file_size: (await objectSize(key)) ?? 0 };
  } else if (!secret && !fields.username) return { error: "Add the secret (or at least a username) to keep." };
  const { data, error } = await a.db
    .from("project_vault_items")
    .insert({ team_id: a.team.id, kind, ...fields, secret_enc: kind === "file" ? "" : sealSecret(secret), ...(file ?? {}), created_by: a.user.id, updated_by: a.user.id })
    .select("id")
    .single();
  if (error || !data) return { error: "Couldn't save it. Try again." };
  await log(a.db, a.team.id, a.user.id, "create", { id: data.id, label });
  refresh();
  return { ok: "Added to the vault." };
}

export async function deleteVaultItem(id: string): Promise<Result> {
  const a = await itemAccess(String(id));
  if (!a || !a.canEdit) return { error: "Only owners, admins and whoever added it can delete this." };
  await a.db.from("project_vault_items").delete().eq("id", a.item.id);
  if (a.item.file_key) await deleteObject(a.item.file_key);
  await log(a.db, a.team.id, a.user.id, "delete", { id: null, label: a.item.label });
  refresh();
  return { ok: "Deleted." };
}

// Decrypts a secret for someone in the project, and logs that they viewed or copied it.
export async function revealSecret(id: string, purpose: "reveal" | "copy"): Promise<{ secret?: string; error?: string }> {
  const a = await itemAccess(String(id));
  if (!a || !a.item.secret_enc) return { error: "Nothing to show." };
  let secret: string;
  try {
    secret = openSecret(a.item.secret_enc);
  } catch {
    return { error: "This secret can't be opened with this server's key." };
  }
  await log(a.db, a.team.id, a.user.id, purpose === "copy" ? "copy" : "reveal", { id: a.item.id, label: a.item.label });
  return { secret };
}

// A five-minute download link for a vault file, logged.
export async function vaultDownload(id: string): Promise<{ url?: string; error?: string }> {
  const a = await itemAccess(String(id));
  if (!a || !a.item.file_key) return { error: "File not found." };
  await log(a.db, a.team.id, a.user.id, "download", { id: a.item.id, label: a.item.label });
  return { url: await signedDownloadUrl(a.item.file_key, a.item.file_name || "file") };
}
