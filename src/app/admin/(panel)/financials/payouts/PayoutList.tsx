import Link from "next/link";
import { Status } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { profileNames } from "@/lib/data/admin";
import { SENDING_NOTE } from "@/lib/data/payouts";
import { formatDate, formatMoney } from "@/lib/format";
import { PayoutActions } from "../PayoutActions";

export type PayoutView = "requests" | "failed" | "paid" | "all";
export type PayoutFilters = { status?: string; method?: string; source?: string; tutor?: string; from?: string; to?: string };

const SELECT =
  "id, instructor_id, amount_minor, currency, status, reference, note, created_at, paid_at, created_by, requested_by_tutor, bank_details, approved_by, approved_at, method, paid_to, failed_at, failure_reason";

type Row = {
  status: string;
  note: string | null;
  failed_at: string | null;
};

// One label for every state a payout can be in. "Failed" and "Sending" are waiting payouts with extra facts.
export function payoutState(p: Row): { value: string; label: string } {
  if (p.status === "paid") return { value: "paid", label: "Paid" };
  if (p.status === "cancelled") return { value: "cancelled", label: "Cancelled" };
  if (p.failed_at) return { value: "failed", label: "Failed" };
  if (p.note === SENDING_NOTE) return { value: "processing", label: "Sending" };
  return { value: "pending", label: "Waiting" };
}

// The shared payouts table behind Requests, Failed, Paid and All payouts.
export async function PayoutList({ view, filters = {} }: { view: PayoutView; filters?: PayoutFilters }) {
  const { db } = await requireAdmin("financials");
  let q = db.from("payouts").select(SELECT);
  const status = view === "all" ? filters.status : view;
  if (status === "requests") q = q.eq("status", "pending").is("failed_at", null);
  else if (status === "failed") q = q.eq("status", "pending").not("failed_at", "is", null);
  else if (status === "paid") q = q.eq("status", "paid");
  else if (status === "cancelled") q = q.eq("status", "cancelled");
  if (filters.method === "paystack" || filters.method === "manual") q = q.eq("method", filters.method);
  if (filters.source === "tutor") q = q.eq("requested_by_tutor", true);
  if (filters.source === "admin") q = q.eq("requested_by_tutor", false);
  if (filters.tutor && /^[0-9a-f-]{36}$/.test(filters.tutor)) q = q.eq("instructor_id", filters.tutor);
  if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) q = q.gte("created_at", filters.from);
  if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) q = q.lte("created_at", `${filters.to}T23:59:59`);
  const order = view === "paid" ? "paid_at" : view === "failed" ? "failed_at" : "created_at";
  const { data: payouts } = await q.order(order, { ascending: false, nullsFirst: false }).limit(200);
  const rows = payouts ?? [];
  const names = await profileNames(db, rows.flatMap((p) => [p.instructor_id, p.created_by, p.approved_by].filter((x): x is string => !!x)));
  const total = rows.reduce((n, p) => n + p.amount_minor, 0);

  if (!rows.length) {
    const empty = { requests: "No payouts waiting.", failed: "No failed payouts.", paid: "No payouts paid yet.", all: "No payouts match these filters." }[view];
    return <p className="et-empty">{empty}</p>;
  }

  return (
    <>
      <p className="et-muted" style={{ fontSize: 12.5, margin: "0 0 10px" }}>
        {rows.length} {rows.length === 1 ? "payout" : "payouts"} · {formatMoney(total)}
        {rows.length === 200 ? " · showing the latest 200" : ""}
      </p>
      <div className="et-table-wrap">
        <table className="et-table">
          <thead>
            <tr>
              <th>Tutor</th>
              <th className="et-th-right">Amount</th>
              <th>Status</th>
              <th>Source</th>
              <th>Method</th>
              <th>Paid to</th>
              <th>Approved by</th>
              <th>{view === "failed" ? "Why it failed" : "Reference"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const state = payoutState(p);
              return (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/financials/payouts/${p.id}`}>
                      <b>{names.get(p.instructor_id) ?? "Instructor"}</b>
                    </Link>
                    <small>{formatDate(p.created_at)}</small>
                  </td>
                  <td className="et-td-right et-money">{formatMoney(p.amount_minor, p.currency)}</td>
                  <td>
                    <Status value={state.value} label={state.label} />
                  </td>
                  <td>
                    {p.requested_by_tutor ? "Tutor request" : "Admin"}
                    {!p.requested_by_tutor && p.created_by && <small>{names.get(p.created_by) ?? "Admin"}</small>}
                  </td>
                  <td>{p.method === "paystack" ? "Paystack" : p.method === "manual" ? "Bank transfer" : <span className="et-muted">Not sent</span>}</td>
                  <td>{p.paid_to ? <small>{p.paid_to}</small> : p.bank_details ? <small>{p.bank_details}</small> : <span className="et-muted">Not set</span>}</td>
                  <td>
                    {p.approved_by ? (
                      <>
                        {names.get(p.approved_by) ?? "Admin"}
                        {p.approved_at && <small>{formatDate(p.approved_at)}</small>}
                      </>
                    ) : (
                      <span className="et-muted">Not approved</span>
                    )}
                  </td>
                  <td>
                    {view === "failed" ? (
                      <small>{p.failure_reason ?? p.note}</small>
                    ) : p.reference && !p.reference.startsWith("etvpo_") ? (
                      <small>{p.reference}</small>
                    ) : (
                      <span className="et-muted">None</span>
                    )}
                    {p.status === "pending" && <PayoutActions id={p.id} sending={p.note === SENDING_NOTE} failed={!!p.failed_at} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
