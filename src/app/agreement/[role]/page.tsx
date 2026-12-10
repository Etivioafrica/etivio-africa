import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sessionUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { signedDownloadUrl } from "@/lib/r2";
import { agreementDate, etivioSigner, getOnboarding } from "@/lib/data/onboarding";
import { AgreementText } from "@/components/onboarding/AgreementText";
import { isOnboardRole, ROLE_WORD } from "@/lib/onboarding";
import { PrintButton } from "./PrintButton";
import "./agreement.css";

export const metadata = { title: "Signed agreement | Etivio", robots: { index: false } };

// A creator's signed agreement, laid out to print or save as PDF. The creator sees their own; super admins can open
// anyone's with ?user=<id>. Outside the dashboard shell so it prints cleanly.
export default function AgreementPage(props: { params: Promise<{ role: string }>; searchParams: Promise<{ user?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Agreement {...props} />
    </Suspense>
  );
}

async function Agreement({ params, searchParams }: { params: Promise<{ role: string }>; searchParams: Promise<{ user?: string }> }) {
  const [{ role }, { user: asked }] = await Promise.all([params, searchParams]);
  if (!isOnboardRole(role)) notFound();
  const viewer = await sessionUser(await createClient());
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/agreement/${role}`)}`);

  const db = createAdminClient();
  let userId = viewer.id;
  if (asked && asked !== viewer.id) {
    const { data: admin } = await db.from("user_roles").select("role").eq("user_id", viewer.id).eq("role", "super_admin").maybeSingle();
    if (!admin) notFound();
    userId = asked;
  }

  const [o, { data: p }, etivio] = await Promise.all([getOnboarding(userId, role), db.from("profiles").select("full_name").eq("id", userId).maybeSingle(), etivioSigner()]);
  if (!o?.signed_at || !o.agreement_text) notFound();
  const sig = o.signature_key ? await signedDownloadUrl(o.signature_key, "signature.png", 600) : null;
  const signedOn = new Date(o.signed_at).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });

  return (
    <main className="et-agr">
      <div className="et-agr-bar">
        <span>
          Etivio {ROLE_WORD[role]} agreement, version {o.agreement_version}
        </span>
        <PrintButton />
      </div>
      <article className="et-agr-sheet">
        <AgreementText text={o.agreement_text} />
        <h3 className="et-agr-sig-title">Signatures</h3>
        <footer className="et-agr-sig">
          <div>
            <small>Signed for and on behalf of ETIVIO.CO</small>
            <b>{etivio.name}</b>
            {etivio.title && <span>{etivio.title}</span>}
          </div>
          <div>
            <small>Etivio signature</small>
            <b>Signed electronically</b>
            <span>on {agreementDate(o.signed_at)}, under clause 19.8</span>
          </div>
        </footer>
        <footer className="et-agr-sig">
          <div>
            <small>Signed by the {ROLE_WORD[role]}</small>
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed R2 link */}
            {sig ? <img src={sig} alt={`Signature of ${o.signed_name}`} /> : <b>{o.signed_name}</b>}
          </div>
          <div>
            <small>Name</small>
            <b>{o.signed_name}</b>
            {p?.full_name && p.full_name !== o.signed_name && <span> (account: {p.full_name})</span>}
          </div>
          <div>
            <small>Signed</small>
            <b>{signedOn} WAT</b>
          </div>
          <div>
            <small>Agreement version</small>
            <b>{o.agreement_version}</b>
          </div>
        </footer>
      </article>
    </main>
  );
}
