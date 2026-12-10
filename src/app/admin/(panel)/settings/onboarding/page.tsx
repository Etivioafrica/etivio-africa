import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { requireAdmin } from "@/lib/admin";
import { DEFAULT_AGREEMENT } from "@/lib/onboarding";
import { saveOnboardingSettings } from "../actions";

export const metadata = { title: "Onboarding settings" };

export default async function OnboardingSettings() {
  const { admin, db } = await requireAdmin("settings");
  if (!admin.isSuper) redirect("/admin/settings");
  const { data: s } = await db
    .from("platform_settings")
    .select("auto_approve_creators, tutor_agreement, tutor_agreement_version, coach_agreement, coach_agreement_version, tutor_onboarding_video, coach_onboarding_video")
    .single();

  return (
    <ActionForm action={saveOnboardingSettings} toast className="et-page">
      <section className="et-card">
        <div className="et-card-head">
          <h2>Applications</h2>
          <Link href="/admin/users/onboarding">See who has onboarded</Link>
        </div>
        <label className="et-set-box-row" style={{ cursor: "pointer" }}>
          <span>
            <b>Approve tutor and coach applications automatically</b>
            <small>
              When on, people who apply are approved the moment they send it and go straight into onboarding. They still can&apos;t publish until their course or coach page passes
              review. When off, you get an email and a notification for every new application and approve them in Users → Applications.
            </small>
          </span>
          <input type="checkbox" role="switch" className="et-toggle" name="auto_approve_creators" defaultChecked={s?.auto_approve_creators ?? false} />
        </label>
      </section>

      {(["tutor", "coach"] as const).map((role) => (
        <section className="et-card" key={role}>
          <div className="et-card-head">
            <h2 style={{ textTransform: "capitalize" }}>{role} agreement</h2>
            <span className="et-muted" style={{ fontSize: 12.5 }}>
              Version {role === "tutor" ? s?.tutor_agreement_version : s?.coach_agreement_version}
            </span>
          </div>
          <div className="et-card-pad et-form-grid">
            <div className="et-field et-field-wide">
              <label htmlFor={`${role}_agreement`}>Agreement text</label>
              <textarea
                id={`${role}_agreement`}
                name={`${role}_agreement`}
                rows={16}
                maxLength={60000}
                defaultValue={(role === "tutor" ? s?.tutor_agreement : s?.coach_agreement) ?? ""}
                placeholder={DEFAULT_AGREEMENT[role]}
                style={{ fontFamily: "inherit", lineHeight: 1.6 }}
              />
              <small>
                Leave empty to use the built-in agreement shown as the placeholder. Write <code>{"{commission}"}</code> where the commission percentage should go. Changing the text
                creates a new version, and {role}s are asked to sign it again.
              </small>
            </div>
            <div className="et-field et-field-wide">
              <label htmlFor={`${role}_onboarding_video`}>Walkthrough video (YouTube)</label>
              <input
                id={`${role}_onboarding_video`}
                name={`${role}_onboarding_video`}
                defaultValue={(role === "tutor" ? s?.tutor_onboarding_video : s?.coach_onboarding_video) ?? ""}
                placeholder="https://www.youtube.com/watch?v=..."
              />
              <small>Shown at the top of the &quot;How Etivio works&quot; step. Unlisted videos work.</small>
            </div>
          </div>
        </section>
      ))}

      <div className="et-form-foot">
        <SubmitButton>Save onboarding settings</SubmitButton>
      </div>
    </ActionForm>
  );
}
