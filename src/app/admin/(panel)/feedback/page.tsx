import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/feedback";
import { StatusButtons } from "./StatusButtons";

export const metadata = { title: "Feedback" };

export default function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return (
    <Suspense fallback={<div className="et-skel" style={{ height: 320 }} />}>
      <Inbox searchParams={searchParams} />
    </Suspense>
  );
}

async function Inbox({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { db } = await requireAdmin("feedback");
  const sp = await searchParams;
  const status = FEEDBACK_STATUSES.find((s) => s === sp.status);
  let q = db.from("feedback").select("id, created_at, kind, message, rating, email, page, source, status, user_id").order("created_at", { ascending: false }).limit(200);
  if (status) q = q.eq("status", status);
  const { data: rows } = await q;
  // feedback.user_id points at auth.users, not profiles, so names are looked up separately.
  const ids = [...new Set((rows ?? []).map((f) => f.user_id).filter((id): id is string => !!id))];
  const { data: people } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const data = (rows ?? []).map((f) => ({ ...f, user: f.user_id ? { full_name: names.get(f.user_id) ?? null } : null }));
  const kindLabel = (k: string) => FEEDBACK_KINDS.find((x) => x.id === k)?.label ?? k;
  return (
    <div>
      <div className="et-page-head"><h1>Feedback</h1></div>
      <div style={{ display: "flex", gap: 8, margin: "0 0 14px" }}>
        {[undefined, ...FEEDBACK_STATUSES].map((s) => (
          <Link key={s ?? "all"} href={s ? `/admin/feedback?status=${s}` : "/admin/feedback"} className={`et-btn ${s === status ? "et-btn-primary" : ""}`}>
            {s ? s[0].toUpperCase() + s.slice(1) : "All"}
          </Link>
        ))}
      </div>
      {!data?.length && <p className="et-empty">Nothing here yet.</p>}
      <div style={{ display: "grid", gap: 12 }}>
        {(data ?? []).map((f) => (
          <section key={f.id} className="et-card et-card-pad">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", color: "#5f6b80", fontSize: 13 }}>
              <span>
                <b>{kindLabel(f.kind)}</b> · {f.source === "chat" ? "from chat" : "feedback page"}
                {f.rating ? ` · ${"★".repeat(f.rating)}` : ""}
              </span>
              <span>{new Date(f.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</span>
            </div>
            <p style={{ whiteSpace: "pre-wrap", margin: "10px 0" }}>{f.message}</p>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <small style={{ color: "#5f6b80" }}>
                {f.user?.full_name ?? "Visitor"}
                {f.email ? ` · ${f.email}` : ""}
                {f.page ? ` · ${f.page}` : ""}
              </small>
              <StatusButtons id={f.id} status={f.status as FeedbackStatus} />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
