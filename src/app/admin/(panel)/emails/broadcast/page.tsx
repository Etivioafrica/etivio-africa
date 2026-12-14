import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { emailConfigured } from "@/lib/email/send";
import { formatDateTime } from "@/lib/format";
import { BroadcastForm } from "./BroadcastForm";

export const metadata = { title: "Send to a group" };
// A big group is sent in batches after the response; give it room to finish.
export const maxDuration = 300;

export default function BroadcastPage() {
  return (
    <div className="et-page">
      <Link href="/admin/emails" className="et-back">
        <ArrowLeft size={15} /> Emails
      </Link>
      <div className="et-page-head">
        <div>
          <h1>Send to a group</h1>
          <p>Email everyone, your tutors, one course&apos;s students, people invited who haven&apos;t joined, or a list you paste.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 620 }} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const { db } = await requireAdmin("emails");
  const [{ data: courses }, { data: past }] = await Promise.all([
    db.from("courses").select("id, title").neq("status", "archived").order("title"),
    db.from("email_broadcasts").select("id, audience_label, subject, recipients, created_at, sender:profiles(full_name)").order("created_at", { ascending: false }).limit(30),
  ]);
  return (
    <>
      {!emailConfigured() && <p className="et-flash et-flash-err">Email isn&apos;t set up on this server (RESEND_API_KEY is missing), so nothing will actually be delivered.</p>}
      <BroadcastForm courses={courses ?? []} />
      <section className="et-card" style={{ marginTop: 20 }}>
        <div className="et-card-head">
          <h2>Sent to groups</h2>
        </div>
        {past?.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>To</th>
                  <th>People</th>
                  <th className="et-hide-sm">By</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {past.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <b>{b.subject}</b>
                    </td>
                    <td>{b.audience_label}</td>
                    <td>{b.recipients}</td>
                    <td className="et-hide-sm">{b.sender?.full_name ?? ""}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(b.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-card-pad et-muted">Nothing sent to a group yet.</p>
        )}
      </section>
    </>
  );
}
