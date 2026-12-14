"use server";
import { redirect } from "next/navigation";
import { renewAccess } from "@/lib/data/access";
import { refresh } from "next/cache";
import { after } from "next/server";
import { emailApplicationDecision, emailEnrolled } from "@/lib/email/notify";
import { completeFreeOrder, createOrder, priceItems } from "@/lib/data/checkout";
import { walletBalance } from "@/lib/data/wallet";
import { formatMoney } from "@/lib/format";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isOwnerEmail, isOwnerId, OWNER_ONLY, OWNER_PROTECTED } from "@/lib/owner";
import { audit, requireAdmin } from "@/lib/admin";
import { notifyStaffChange } from "@/lib/email/staff";
import { startOnboarding } from "@/lib/data/onboarding";
import { ROLE_LABELS, type AppRole } from "@/lib/roles";
import type { Database } from "@/lib/database.types";
import type { FormState } from "@/app/(app)/teach/actions";

const ALL_ROLES = Object.keys(ROLE_LABELS) as AppRole[];
const PURGE_AFTER_DAYS = 30;
const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

// Loads the target. Nobody edits their own account from here.
async function guardTarget(targetId: string) {
  const ctx = await requireAdmin("users");
  if (targetId === ctx.admin.id) throw new Error("You can't change your own account here.");
  const { data: target } = await ctx.db.from("profiles").select("id, status, full_name, deleted_at").eq("id", targetId).single();
  if (!target) throw new Error("User not found.");
  // The owner's account is off limits to every other admin.
  const actorIsOwner = isOwnerEmail(ctx.admin.email);
  if (!actorIsOwner && (await isOwnerId(target.id))) throw new Error(OWNER_PROTECTED);
  return { ...ctx, target, actorIsOwner };
}

// Courses need an owner who can teach: their students message the instructor. Taking the last teaching role
// (Tutor or Super admin) from someone who still owns courses would leave those students writing to a plain learner,
// so it's refused until the courses have a new instructor.
async function stillTeaches(db: Awaited<ReturnType<typeof guardTarget>>["db"], userId: string, rolesAfter: Iterable<string>) {
  const after = new Set(rolesAfter);
  if (after.has("tutor") || after.has("super_admin")) return null;
  const { count } = await db.from("courses").select("id", { count: "exact", head: true }).eq("instructor_id", userId);
  if (!count) return null;
  return `They still own ${count} ${count === 1 ? "course" : "courses"}. Give ${count === 1 ? "it" : "them"} a new instructor first (Courses → edit → Instructor), then remove this role.`;
}

export async function setUserRoles(_prev: FormState, fd: FormData): Promise<FormState> {
  try {
    const { admin, db, target, actorIsOwner } = await guardTarget(str(fd, "id"));
    // Everyone stays a student.
    const wanted = new Set<AppRole>(["student", ...(fd.getAll("roles").map(String).filter((r) => ALL_ROLES.includes(r as AppRole)) as AppRole[])]);
    const { data: current } = await db.from("user_roles").select("role").eq("user_id", target.id);
    const have = new Set((current ?? []).map((r) => r.role));
    const add = [...wanted].filter((r) => !have.has(r));
    const remove = [...have].filter((r) => !wanted.has(r));
    const owns = remove.length ? await stillTeaches(db, target.id, wanted) : null;
    if (owns) return { error: owns };
    if (!actorIsOwner && (add.includes("super_admin") || remove.includes("super_admin"))) return { error: `${OWNER_ONLY} Giving or removing Super admin is limited to the owner.` };

    if (add.length) await db.from("user_roles").insert(add.map((role) => ({ user_id: target.id, role, granted_by: admin.id })));
    for (const role of add) await startOnboarding(target.id, role);
    if (remove.length) await db.from("user_roles").delete().eq("user_id", target.id).in("role", remove);
    // Approving by hand also settles any open application for that role.
    if (add.length)
      await db
        .from("role_applications")
        .update({ status: "approved", reviewed_by: admin.id, reviewed_at: new Date().toISOString() })
        .eq("user_id", target.id)
        .eq("status", "pending")
        .in("role", add);

    if (add.length || remove.length) {
      await audit(admin.id, "user.roles", { type: "user", id: target.id }, { added: add, removed: remove });
      after(() => notifyStaffChange({ targetId: target.id, added: add, removed: remove, actor: admin }));
    }

    // Trusted tutors skip the course review queue.
    const trusted = fd.get("trusted") === "1";
    const { data: before } = await db.from("profiles").select("trusted_tutor").eq("id", target.id).maybeSingle();
    const trustChanged = !!before && before.trusted_tutor !== trusted;
    if (trustChanged) {
      await db.from("profiles").update({ trusted_tutor: trusted }).eq("id", target.id);
      await audit(admin.id, trusted ? "user.trust" : "user.untrust", { type: "user", id: target.id });
    }
    refresh();
    return { ok: add.length || remove.length || trustChanged ? "Roles updated." : "No changes." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

// One role on or off, from the users list (after the admin approves it in a dialog). Leaves trusted_tutor alone.
export async function toggleUserRole(id: string, role: AppRole, on: boolean, note = ""): Promise<FormState> {
  try {
    const { admin, db, target, actorIsOwner } = await guardTarget(id);
    if (!ALL_ROLES.includes(role) || role === "student") return { error: "Everyone stays a student." };
    if (role === "super_admin" && !actorIsOwner) return { error: `${OWNER_ONLY} Giving or removing Super admin is limited to the owner.` };
    if (on) {
      const { error } = await db.from("user_roles").upsert({ user_id: target.id, role, granted_by: admin.id }, { onConflict: "user_id,role", ignoreDuplicates: true });
      if (error) return { error: error.message };
      await startOnboarding(target.id, role);
      await db
        .from("role_applications")
        .update({ status: "approved", reviewed_by: admin.id, reviewed_at: new Date().toISOString() })
        .eq("user_id", target.id)
        .eq("status", "pending")
        .eq("role", role);
    } else {
      const { data: current } = await db.from("user_roles").select("role").eq("user_id", target.id);
      const owns = await stillTeaches(
        db,
        target.id,
        (current ?? []).map((r) => r.role).filter((r) => r !== role),
      );
      if (owns) return { error: owns };
      const { error } = await db.from("user_roles").delete().eq("user_id", target.id).eq("role", role);
      if (error) return { error: error.message };
    }
    after(() => notifyStaffChange({ targetId: target.id, added: on ? [role] : [], removed: on ? [] : [role], actor: admin }));
    await audit(admin.id, "user.roles", { type: "user", id: target.id }, {
      added: on ? [role] : [],
      removed: on ? [] : [role],
      ...(note.trim() ? { note: note.trim().slice(0, 500) } : {}),
    });
    refresh();
    return { ok: `${ROLE_LABELS[role]} role ${on ? "given to" : "removed from"} ${target.full_name || "user"}.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function setUserStatus(fd: FormData) {
  const { admin, db, target } = await guardTarget(str(fd, "id"));
  const status = str(fd, "status") === "suspended" ? "suspended" : "active";
  await db.from("profiles").update({ status }).eq("id", target.id);
  // A ban also stops existing sessions from refreshing.
  await db.auth.admin.updateUserById(target.id, { ban_duration: status === "suspended" ? "876000h" : "none" });
  await audit(admin.id, `user.${status === "suspended" ? "suspend" : "reactivate"}`, { type: "user", id: target.id });
  refresh();
}

export async function sendPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("users");
  const id = str(fd, "id");
  const { data } = await db.auth.admin.getUserById(id);
  const email = data.user?.email;
  if (!email) return { error: "This user has no email address." };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3010";
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${site}/auth/callback?next=/settings` });
  if (error) return { error: error.message.includes("rate") ? "Email limit reached. Try again later." : "Could not send the reset email." };
  await audit(admin.id, "user.password_reset", { type: "user", id });
  return { ok: `Reset link sent to ${email}.` };
}

export async function grantCourseAccess(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("users");
  const userId = str(fd, "id");
  const courseId = str(fd, "course_id");
  if (!courseId) return { error: "Pick a course." };
  const { error } = await db.from("enrollments").insert({ user_id: userId, course_id: courseId });
  if (error?.code === "23505") {
    // Already enrolled: if their access had ended, this gives them a fresh period.
    const { data: row } = await db.from("enrollments").select("expires_at").eq("user_id", userId).eq("course_id", courseId).maybeSingle();
    if (!row?.expires_at || new Date(row.expires_at) > new Date()) return { error: "Already enrolled in that course." };
    await renewAccess(userId, [courseId]);
  } else if (error) return { error: "Could not enroll the user." };
  await audit(admin.id, "user.grant_course", { type: "user", id: userId }, { course_id: courseId });
  // Tell the student, unless the admin unticked the box.
  const notify = fd.get("notify") === "on";
  if (notify) after(() => emailEnrolled(userId, courseId));
  refresh();
  return { ok: notify ? "Course access granted. They've been emailed." : "Course access granted." };
}

// Enrols someone in a paid course and pays for it from their wallet. It goes through checkout like any purchase, so the
// author is credited at the Etivio rate, the student gets a receipt, and it shows in revenue.
export async function enrolWithWallet(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("users");
  const userId = str(fd, "id");
  const courseId = str(fd, "course_id");
  if (!courseId) return { error: "Pick a course." };
  const [{ data: profile }, { data: auth }] = await Promise.all([
    db.from("profiles").select("full_name, deleted_at").eq("id", userId).maybeSingle(),
    db.auth.admin.getUserById(userId),
  ]);
  if (!profile || profile.deleted_at || !auth.user?.email) return { error: "This account can't be charged." };

  const [item] = await priceItems([{ type: "course", id: courseId }], userId);
  if (!item || item.problem === "unavailable") return { error: "That course isn't on sale." };
  if (item.problem === "owned") return { error: "They already have this course." };
  if (item.problem === "free" || item.priceMinor <= 0) return { error: "That course is free. Use Grant access instead." };
  const balance = await walletBalance(userId);
  if (balance < item.priceMinor) return { error: `Their wallet has ${formatMoney(balance)}. The course costs ${formatMoney(item.priceMinor)}.` };

  const [firstName, ...rest] = (profile.full_name || auth.user.email.split("@")[0]).trim().split(/\s+/);
  const billing = { firstName, lastName: rest.join(" "), email: auth.user.email, phone: "", country: "", state: "" };
  const order = await createOrder(userId, billing, [item], { walletMinor: item.priceMinor, authorLinks: false });
  if (!order) return { error: "Could not start the order." };
  await db.from("orders").update({ note: `Enrolled by ${admin.name || "an admin"} from Admin, paid from wallet` }).eq("id", order.id);
  const done = await completeFreeOrder(order.id);
  if (!done.ok) return { error: "Their wallet couldn't cover it just now. Nothing was charged." };

  await audit(admin.id, "user.enrol_wallet", { type: "user", id: userId }, { course_id: courseId, amount: item.priceMinor, order: order.reference });
  refresh();
  return { ok: `Enrolled in ${item.title}. ${formatMoney(item.priceMinor)} taken from their wallet.` };
}

export async function revokeCourseAccess(fd: FormData) {
  const { admin, db } = await requireAdmin("users");
  const userId = str(fd, "id");
  const courseId = str(fd, "course_id");
  await db.from("enrollments").delete().eq("user_id", userId).eq("course_id", courseId);
  await audit(admin.id, "user.revoke_course", { type: "user", id: userId }, { course_id: courseId });
  refresh();
}

// Soft delete: hidden, signed out, and banned now; erased for good after PURGE_AFTER_DAYS.
export async function deleteUser(fd: FormData) {
  const { admin, db, target } = await guardTarget(str(fd, "id"));
  await db.from("profiles").update({ deleted_at: new Date().toISOString(), deleted_by: admin.id }).eq("id", target.id);
  await db.auth.admin.updateUserById(target.id, { ban_duration: "876000h" });
  await audit(admin.id, "user.delete", { type: "user", id: target.id }, { name: target.full_name ?? "" });
  redirect("/admin/users?deleted=1");
}

export async function restoreUser(fd: FormData) {
  const { admin, db, target } = await guardTarget(str(fd, "id"));
  await db.from("profiles").update({ deleted_at: null, deleted_by: null }).eq("id", target.id);
  if (target.status === "active") await db.auth.admin.updateUserById(target.id, { ban_duration: "none" });
  await audit(admin.id, "user.restore", { type: "user", id: target.id });
  refresh();
}

// The Etivio Africa account. An erased creator's courses and products move here and keep selling.
const ETIVIO_ACCOUNT_ID = process.env.ETIVIO_ACCOUNT_ID || "98b8e195-4f07-4c14-8e0e-80381b02013e";

// Permanent erase. Courses and products pass to Etivio; payments keep their amounts with the buyer link emptied.
// Payout history and coaching bookings are financial records we keep, so those accounts stay soft-deleted.
async function purge(db: SupabaseClient<Database>, id: string): Promise<string | null> {
  if (id === ETIVIO_ACCOUNT_ID) return "The Etivio account can't be erased.";
  const [{ count: payouts }, { count: bookings }] = await Promise.all([
    db.from("payouts").select("id", { count: "exact", head: true }).eq("instructor_id", id),
    db.from("coach_bookings").select("id", { count: "exact", head: true }).eq("coach_id", id),
  ]);
  if (payouts || bookings) return "They have payout history or coaching bookings, which we keep as financial records. They stay deleted and hidden, but can't be erased.";
  await db.from("courses").update({ instructor_id: ETIVIO_ACCOUNT_ID }).eq("instructor_id", id);
  await db.from("products").update({ creator_id: ETIVIO_ACCOUNT_ID }).eq("creator_id", id);
  const { error } = await db.auth.admin.deleteUser(id);
  return error ? "Could not erase this account. Try again." : null;
}

export async function purgeUser(fd: FormData) {
  const { admin, db, target } = await guardTarget(str(fd, "id"));
  if (!target.deleted_at) return;
  const problem = await purge(db, target.id);
  if (problem) throw new Error(problem);
  await audit(admin.id, "user.purge", { type: "user", id: target.id }, { name: target.full_name ?? "" });
  redirect("/admin/users?deleted=1");
}

// Called when the users list loads, so expired deletions don't need a scheduler.
export async function purgeExpiredUsers(db: SupabaseClient<Database>) {
  const cutoff = new Date(Date.now() - PURGE_AFTER_DAYS * 86_400_000).toISOString();
  const { data } = await db.from("profiles").select("id").not("deleted_at", "is", null).lt("deleted_at", cutoff).limit(20);
  for (const p of data ?? []) await purge(db, p.id);
}

export async function reviewApplication(fd: FormData) {
  const { admin, db } = await requireAdmin("users");
  const id = str(fd, "id");
  const approve = str(fd, "decision") === "approve";
  const { data: app } = await db.from("role_applications").select("user_id, role, status").eq("id", id).single();
  if (!app || app.status !== "pending") return;
  await db
    .from("role_applications")
    .update({ status: approve ? "approved" : "rejected", reviewed_by: admin.id, reviewed_at: new Date().toISOString(), review_note: str(fd, "note") || null })
    .eq("id", id);
  if (approve) {
    await db.from("user_roles").upsert({ user_id: app.user_id, role: app.role, granted_by: admin.id }, { onConflict: "user_id,role", ignoreDuplicates: true });
    await startOnboarding(app.user_id, app.role);
  }
  await audit(admin.id, `application.${approve ? "approve" : "reject"}`, { type: "user", id: app.user_id }, { role: app.role });
  const note = str(fd, "note") || null;
  after(() => emailApplicationDecision(app.user_id, app.role, approve, note));
  refresh();
}
