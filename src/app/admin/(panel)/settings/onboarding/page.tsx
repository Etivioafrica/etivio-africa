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
    .select("auto_approve_creators, company_rc_number, company_address, agreement_signer_name, agreement_signer_title, tutor_agreement, tutor_agreement_version, coach_agreement, coach_agreement_version, tutor_onboarding_video, coach_onboarding_video")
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

      <section className="et-card">
        <div className="et-card-head">
          <h2>Etivio&apos;s details on the agreement</h2>
          <span className="et-muted" style={{ fontSize: 12.5 }}>
            Shown as the first party and in the signature block
          </span>
        </div>
        <div className="et-card-pad et-form-grid">
          <div className="et-field">
            <label htmlFor="company_rc_number">RC number</label>
            <input id="company_rc_number" name="company_rc_number" defaultValue={s?.company_rc_number ?? ""} maxLength={40} placeholder="RC 1234567" />
          </div>
          <div className="et-field">
            <label htmlFor="company_address">Registered address</label>
            <input id="company_address" name="company_address" defaultValue={s?.company_address ?? ""} maxLength={300} />
          </div>
          <div className="et-field">
            <label htmlFor="agreement_signer_name">Signs for Etivio</label>
            <input id="agreement_signer_name" name="agreement_signer_name" defaultValue={s?.agreement_signer_name ?? ""} maxLength={80} placeholder="Full name" />
          </div>
          <div className="et-field">
            <label htmlFor="agreement_signer_title">Their title</label>
            <input id="agreement_signer_title" name="agreement_signer_title" defaultValue={s?.agreement_signer_title ?? ""} maxLength={80} placeholder="Managing Director" />
          </div>
          <small className="et-field-wide et-muted" style={{ fontSize: 12 }}>
            These fill in automatically when a tutor reads and signs. Changing them doesn&apos;t change agreements already signed.
          </small>
        </div>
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
                Leave empty to use the built-in agreement shown as the placeholder. Placeholders like <code>{"{tutor_name}"}</code>, <code>{"{tutor_address}"}</code>, <code>{"{date}"}</code>, <code>{"{commission}"}</code> and <code>{"{tutor_share}"}</code> fill in for each person. Changing the text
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
