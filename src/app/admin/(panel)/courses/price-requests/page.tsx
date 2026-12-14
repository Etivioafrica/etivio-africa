import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { Empty, PageHead, Status } from "@/components/dash/ui";
import { formatDate, formatPrice } from "@/lib/format";
import { decidePriceRequest } from "./actions";

export const metadata = { title: "Price requests" };

export default function PriceRequests() {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const { db } = await requireAdmin("courses");
  const { data: rows } = await db
    .from("course_price_requests")
    .select("id, current_minor, requested_minor, reason, status, decision_note, created_at, decided_at, course:courses(id, title, currency), author:profiles!course_price_requests_requested_by_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(100);
  const open = (rows ?? []).filter((r) => r.status === "pending");
  const done = (rows ?? []).filter((r) => r.status !== "pending");

  return (
    <>
      <PageHead title="Price requests" sub="Authors can't change the price of a live course. They ask here, and an approved price applies to future sales straight away." />
      <section className="et-card">
        <div className="et-card-head">
          <h2>Waiting</h2>
          <span className="et-muted">{open.length}</span>
        </div>
        {open.length ? (
          <div className="et-price-req-list">
            {open.map((r) => (
              <div key={r.id} className="et-price-req">
                <div className="et-price-req-main">
                  <Link href={`/admin/courses/${r.course?.id}`}>
                    <b>{r.course?.title ?? "Deleted course"}</b>
                  </Link>
                  <small>
                    {r.author?.full_name || "Author"} · {formatDate(r.created_at)}
                  </small>
                  <p className="et-price-req-prices">
                    {formatPrice(r.current_minor, r.course?.currency)} → <b>{formatPrice(r.requested_minor, r.course?.currency)}</b>
                  </p>
                  {r.reason && <p className="et-muted">{r.reason}</p>}
                </div>
                <form action={decidePriceRequest} className="et-price-req-form">
                  <input type="hidden" name="id" value={r.id} />
                  <input className="et-input" name="note" placeholder="Note to the author (optional)" maxLength={1000} aria-label="Note to the author" />
                  <div className="et-author-new-actions">
                    <button name="decision" value="approve" className="et-btn et-btn-primary et-btn-sm">
                      Approve
                    </button>
                    <button name="decision" value="decline" className="et-btn et-btn-ghost et-btn-sm">
                      Decline
                    </button>
                  </div>
                </form>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="No price requests waiting">When an author asks to change a live course&apos;s price, it shows up here.</Empty>
        )}
      </section>

      {done.length > 0 && (
        <section className="et-card">
          <div className="et-card-head">
            <h2>Decided</h2>
          </div>
          <table className="et-table">
            <tbody>
              {done.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.course?.title ?? "Deleted course"}</b>
                    <small>
                      {r.author?.full_name || "Author"} · {formatPrice(r.current_minor, r.course?.currency)} → {formatPrice(r.requested_minor, r.course?.currency)}
                      {r.decision_note ? ` · ${r.decision_note}` : ""}
                    </small>
                  </td>
                  <td>
                    <Status value={r.status === "approved" ? "success" : "cancelled"} label={r.status === "approved" ? "Approved" : "Declined"} />
                  </td>
                  <td className="et-td-right">{r.decided_at ? formatDate(r.decided_at) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
