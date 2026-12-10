import Link from "next/link";
import { ArrowRight, FileSignature } from "lucide-react";
import { currentAgreement, getOnboarding, stepDone } from "@/lib/data/onboarding";
import { ROLE_WORD, STEPS, type OnboardRole } from "@/lib/onboarding";

// Top of Teach and Coaching. New creators must finish onboarding before they submit or publish; creators approved
// before onboarding existed get a gentler nudge to sign the agreement.
export async function OnboardingBanner({ userId, role }: { userId: string; role: OnboardRole }) {
  const o = await getOnboarding(userId, role);
  if (o?.completed_at) {
    const { version } = await currentAgreement(role);
    if ((o.agreement_version ?? 0) >= version) return null;
    return (
      <section className="et-ob-banner">
        <span className="et-ob-banner-icon">
          <FileSignature size={20} />
        </span>
        <span className="et-ob-banner-text">
          <b>We updated the {ROLE_WORD[role]} agreement</b>
          <small>Please read the new version and sign it.</small>
        </span>
        <Link href={`/onboarding/${role}?step=agreement`} className="et-btn et-btn-primary">
          Review and sign <ArrowRight size={15} />
        </Link>
      </section>
    );
  }
  const done = STEPS.filter((s) => stepDone(o, s.key)).length;
  const must = !!o?.required;
  return (
    <section className={`et-ob-banner${must ? " is-must" : ""}`}>
      <span className="et-ob-banner-icon">
        <FileSignature size={20} />
      </span>
      <span className="et-ob-banner-text">
        <b>{must ? `Finish setting up your ${ROLE_WORD[role]} account` : `Sign the Etivio ${ROLE_WORD[role]} agreement`}</b>
        <small>
          {must
            ? `${done} of ${STEPS.length} steps done. You can build drafts now, but you need to finish before you ${role === "coach" ? "publish your coach page" : "submit anything for review"}.`
            : "Add your professional details and sign the agreement. It takes a few minutes."}
        </small>
      </span>
      <Link href={`/onboarding/${role}`} className="et-btn et-btn-primary">
        {done ? "Continue" : "Start"} <ArrowRight size={15} />
      </Link>
    </section>
  );
}
