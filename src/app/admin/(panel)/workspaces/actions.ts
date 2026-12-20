"use server";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { isPlan } from "@/lib/data/campus-teams-shared";
import { applyPlanCaps } from "@/lib/data/workspaces";

type Result = { ok?: string; error?: string };
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

// Approve or turn down a student request made without a school email.
export async function decideStudent(fd: FormData) {
  const { admin, db } = await requireAdmin("users");
  const userId = str(fd, "user_id", 40);
  const approve = fd.get("approve") === "1";
  const now = new Date().toISOString();
  const { data: row } = await db.from("project_plans").select("plan").eq("user_id", userId).eq("student_status", "pending").maybeSingle();
  if (!row) return;
  const plan = approve && row.plan === "free" ? "student" : row.plan;
  await db.from("project_plans").update({ plan, student_status: approve ? "verified" : "rejected", verified_at: approve ? now : null, verified_by: admin.id, updated_at: now }).eq("user_id", userId);
  if (approve && isPlan(plan)) await applyPlanCaps(userId, plan);
  await db.from("notifications").insert({
    user_id: userId,
    kind: "campus",
    title: approve ? "You're on the Student plan" : "We couldn't confirm you as a student",
    body: approve ? "Unlimited projects, up to 50 people in each, free." : "Try again with your school email address.",
    href: "/workspace#plan",
  });
  await audit(admin.id, approve ? "student_plan_approved" : "student_plan_rejected", { type: "user", id: userId });
  refresh();
}

// Put someone on a plan by their email, e.g. a company that has paid for Pro.
export async function setUserPlan(_prev: Result | null, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin("users");
  const email = str(fd, "email", 254).toLowerCase();
  const plan = str(fd, "plan", 10);
  if (!isPlan(plan)) return { error: "Pick a plan." };
  const { data: userId } = await db.rpc("user_id_by_email", { p_email: email });
  if (!userId) return { error: "No account has that email." };
  const now = new Date().toISOString();
  await db.from("project_plans").upsert({ user_id: userId as string, plan, updated_at: now, ...(plan === "student" ? { student_status: "verified", verified_at: now, verified_by: admin.id } : {}) });
  await applyPlanCaps(userId as string, plan);
  await audit(admin.id, "project_plan_set", { type: "user", id: userId as string }, { plan });
  refresh();
  return { ok: `${email} is now on ${plan}.` };
}
