import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead, Status } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { profileNames } from "@/lib/data/admin";
import { SENDING_NOTE } from "@/lib/data/payouts";
import { formatDate, formatMoney } from "@/lib/format";
import { PayoutActions } from "../../PayoutActions";
import { payoutState } from "../PayoutList";

export const metadata = { title: "Payout" };

const ACTIONS: Record<string, string> = {
  "payout.create": "Payout created",
  "payout.send": "Approved and sent through Paystack",
  "payout.paid": "Marked paid by hand",
  "payout.cancelled": "Cancelled",
};

export default async function PayoutDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { db } = await requireAdmin("financials");
  const { data: p } = await db.from("payouts").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: log } = await db.from("admin_audit_log").select("id, actor_id, action, created_at").eq("target_type", "payout").eq("target_id", id).order("created_at");
  const names = await profileNames(db, [p.instructor_id, p.created_by, p.approved_by, ...(log ?? []).map((l) => l.actor_id)].filter((x): x is string => !!x));
  const state = payoutState(p);
  const who = (uid: string | null) => (uid ? (names.get(uid) ?? "Admin") : "System");

  // History: what the payout itself records, plus every admin action on it.
  const events = [
    { at: p.created_at, text: p.requested_by_tutor ? "Withdrawal requested by the tutor" : `Scheduled by ${who(p.created_by)}` },
    ...(log ?? []).map((l) => ({ at: l.created_at, text: `${ACTIONS[l.action] ?? l.action} by ${who(l.actor_id)}` })),
    ...(p.failed_at ? [{ at: p.failed_at, text: `Failed: ${p.failure_reason ?? "no reason given"}` }] : []),
    ...(p.paid_at && p.status === "paid" ? [{ at: p.paid_at, text: "Paid" }] : []),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const facts: [string, React.ReactNode][] = [
    ["Tutor", <Link key="t" href={`/admin/users/${p.instructor_id}`}>{names.get(p.instructor_id) ?? "Instructor"}</Link>],
    ["Amount", <b key="a" className="et-money">{formatMoney(p.amount_minor, p.currency)}</b>],
    ["Status", <Status key="s" value={state.value} label={state.label} />],
    ["Source", p.requested_by_tutor ? "Tutor request" : `Admin (${who(p.created_by)})`],
    ["Method", p.method === "paystack" ? "Paystack" : p.method === "manual" ? "Bank transfer" : "Not sent yet"],
    ["Paid to", p.paid_to ?? p.bank_details ?? "Not set"],
    ["Approved by", p.approved_by ? `${who(p.approved_by)}${p.approved_at ? `, ${formatDate(p.approved_at)}` : ""}` : "Not approved"],
    ["Reference", p.reference ?? "None"],
    ...(p.failure_reason ? ([["Why it failed", p.failure_reason]] as [string, React.ReactNode][]) : []),
    ...(p.note && p.note !== p.failure_reason ? ([["Note", p.note]] as [string, React.ReactNode][]) : []),
  ];

  return (
    <div className="et-page">
      <PageHead title={`Payout to ${names.get(p.instructor_id) ?? "instructor"}`} sub={`Created ${formatDate(p.created_at)}`}>
        <Link href="/admin/financials/payouts/all" className="et-btn et-btn-ghost">
          All payouts
        </Link>
      </PageHead>
      <div className="et-grid-2">
        <section className="et-card">
          <div className="et-card-head">
            <h2>Details</h2>
          </div>
          <table className="et-table">
            <tbody>
              {facts.map(([k, v]) => (
                <tr key={k}>
                  <td className="et-muted" style={{ width: 140 }}>{k}</td>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {p.status === "pending" && <PayoutActions id={p.id} sending={p.note === SENDING_NOTE} failed={!!p.failed_at} />}
        </section>
        <section className="et-card">
          <div className="et-card-head">
            <h2>History</h2>
          </div>
          <table className="et-table">
            <tbody>
              {events.map((e, i) => (
                <tr key={i}>
                  <td className="et-muted" style={{ width: 140 }}>{formatDate(e.at)}</td>
                  <td>{e.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
