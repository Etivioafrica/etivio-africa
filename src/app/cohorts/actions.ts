"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { closeCohort, saveCohort, type CohortInput, type CohortResult } from "@/lib/data/cohorts-admin";
import { joinWaitlist, leaveWaitlist } from "@/lib/cohorts";

// Sellers manage the intakes of their own courses and products; a super admin can manage any. The data layer checks
// ownership again, so this only has to say who is asking.
async function actor() {
  const user = await getCurrentUser();
  return { id: user.id, isAdmin: user.roles.includes("super_admin") };
}

export async function saveCohortAction(input: CohortInput): Promise<CohortResult> {
  const res = await saveCohort(await actor(), input);
  if (res.ok) refresh();
  return res;
}

export async function closeCohortAction(id: string): Promise<CohortResult> {
  const res = await closeCohort(await actor(), id);
  if (res.ok) refresh();
  return res;
}

// Buyers: join or leave the waitlist of a full intake.
export async function joinWaitlistAction(cohortId: string): Promise<CohortResult> {
  const user = await getCurrentUser();
  const res = await joinWaitlist(cohortId, { id: user.id, email: user.email });
  if (res.ok) refresh();
  return res;
}

export async function leaveWaitlistAction(cohortId: string): Promise<CohortResult> {
  const user = await getCurrentUser();
  const res = await leaveWaitlist(cohortId, user.id);
  if (res.ok) refresh();
  return res;
}
