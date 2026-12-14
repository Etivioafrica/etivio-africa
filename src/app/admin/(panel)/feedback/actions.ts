"use server";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/feedback";

export async function setFeedbackStatus(id: string, status: FeedbackStatus): Promise<{ error?: string }> {
  const { admin, db } = await requireAdmin("feedback");
  if (!FEEDBACK_STATUSES.includes(status)) return { error: "Unknown status." };
  const { error } = await db.from("feedback").update({ status }).eq("id", id);
  if (error) return { error: "Couldn't update that." };
  await audit(admin.id, "feedback.status", { type: "feedback", id }, { status });
  refresh();
  return {};
}
