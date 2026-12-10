import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getOnboarding, startOnboarding, stepDone } from "@/lib/data/onboarding";
import { STEPS, isOnboardRole, isStep, type StepKey } from "@/lib/onboarding";
import { Wizard } from "./Wizard";

export const metadata = { title: "Onboarding" };

export default async function OnboardingPage({ params, searchParams }: { params: Promise<{ role: string }>; searchParams: Promise<{ step?: string }> }) {
  const [{ role }, { step: asked }] = await Promise.all([params, searchParams]);
  if (!isOnboardRole(role)) notFound();
  const user = await getCurrentUser();
  if (!user.roles.includes(role)) redirect(role === "coach" ? "/coaches/apply" : "/become-a-creator");

  let o = await getOnboarding(user.id, role);
  if (!o) {
    await startOnboarding(user.id, role, false);
    o = await getOnboarding(user.id, role);
  }

  const firstOpen = STEPS.find((s) => !stepDone(o, s.key))?.key;
  const step: StepKey | "done" = asked === "done" && o?.completed_at ? "done" : asked && isStep(asked) ? asked : (firstOpen ?? (o?.completed_at ? "done" : "learn"));
  return <Wizard role={role} step={step} o={o} user={user} />;
}

