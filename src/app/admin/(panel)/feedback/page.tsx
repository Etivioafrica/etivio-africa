import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, CircleCheck, Inbox as InboxIcon, Star } from "lucide-react";
import { Empty, PageHead, StatStrip } from "@/components/dash/ui";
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
  // Counts for the strip and the tabs, across all feedback (not just the open tab).
  const { data: all } = await db.from("feedback").select("status, rating, created_at").limit(5000);
  const count = (s?: string) => (all ?? []).filter((f) => !s || f.status === s).length;
  const rated = (all ?? []).filter((f) => f.rating);
  const avg = rated.length ? (rated.reduce((n, f) => n + (f.rating ?? 0), 0) / rated.length).toFixed(1) : null;
  const weekAgo = Date.now() - 7 * 864e5;
  const thisWeek = (all ?? []).filter((f) => new Date(f.created_at).getTime() > weekAgo).length;
  const label = (s?: string) => (s ? s[0].toUpperCase() + s.slice(1) : "All");

  return (
    <div className="et-page">
      <PageHead title="Feedback" sub="What learners and visitors tell us from the feedback page and the help chat." />

      <StatStrip
        items={[
          { label: "New", value: count("new"), icon: InboxIcon, href: "/admin/feedback?status=new" },
          { label: "This week", value: thisWeek, icon: CalendarDays },
          { label: "Done", value: count("done"), icon: CircleCheck, href: "/admin/feedback?status=done" },
          { label: "Average rating", value: avg ? `${avg} / 5` : "No ratings", icon: Star },
        ]}
      />

      <section className="et-card">
        <div className="et-filters">
          <div className="et-tabs">
            {[undefined, ...FEEDBACK_STATUSES].map((s) => (
              <Link key={s ?? "all"} href={s ? `/admin/feedback?status=${s}` : "/admin/feedback"} className={s === status ? "is-on" : ""}>
                {label(s)} <span className="et-muted">{count(s)}</span>
              </Link>
            ))}
          </div>
        </div>

        {!data.length ? (
          <Empty title={status ? `No ${status} feedback` : "No feedback yet"}>
            <p className="et-muted">When someone sends feedback from the feedback page or the help chat, it shows up here.</p>
          </Empty>
        ) : (
          <ul className="et-fb-list">
            {data.map((f) => (
              <li key={f.id} className="et-fb-item">
                <div className="et-fb-top">
                  <span className={`et-fb-kind is-${f.kind}`}>{kindLabel(f.kind)}</span>
                  <span className="et-tag">{f.source === "chat" ? "Help chat" : "Feedback page"}</span>
                  {f.rating ? <span className="et-fb-stars" aria-label={`${f.rating} out of 5`}>{"★".repeat(f.rating)}<span className="et-muted">{"★".repeat(5 - f.rating)}</span></span> : null}
                  <span className="et-muted et-fb-date">{new Date(f.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</span>
                </div>
                <p className="et-fb-msg">{f.message}</p>
                <div className="et-fb-foot">
                  <small className="et-muted">
                    <b className="et-fb-who">{f.user?.full_name ?? "Visitor"}</b>
                    {f.email ? ` · ${f.email}` : ""}
                    {f.page ? ` · ${f.page}` : ""}
                  </small>
                  <StatusButtons id={f.id} status={f.status as FeedbackStatus} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
