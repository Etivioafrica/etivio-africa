import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { adminOutcomes } from "@/lib/data/course-outcomes";
import { OutcomeGrid } from "@/components/outcomes/OutcomeGrid";
import { adminRemoveOutcome, adminSetOutcomeHidden } from "@/app/(app)/teach/courses/outcomes-actions";

export const metadata = { title: "Student work" };

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Waiting for student" },
  { id: "hidden", label: "Hidden" },
] as const;
type Show = (typeof FILTERS)[number]["id"];

export default function AdminOutcomesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <h1>Student work</h1>
          <p>What coaches added to their course pages. Hide anything that shouldn&apos;t be public, or remove it.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAdmin("content");
  await connection();
  const sp = await searchParams;
  const show: Show = FILTERS.some((f) => f.id === sp.show) ? (sp.show as Show) : "all";
  const items = await adminOutcomes(show);
  return (
    <>
      <nav className="et-cm-seg" style={{ marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <Link key={f.id} href={f.id === "all" ? "?" : `?show=${f.id}`} className={show === f.id ? "is-on" : undefined}>
            {f.label}
          </Link>
        ))}
      </nav>
      {items.length ? (
        <OutcomeGrid
          items={items}
          showCourse
          actions={(o) => (
            <div className="et-oc-actions">
              <span className={`et-oc-state ${o.hidden ? "hidden" : o.consent}`}>{o.hidden ? "Hidden" : o.consent === "given" ? "Showing" : o.consent === "pending" ? "Waiting for student" : "Student said no"}</span>
              <form action={adminSetOutcomeHidden}>
                <input type="hidden" name="outcome_id" value={o.id} />
                <input type="hidden" name="hidden" value={o.hidden ? "0" : "1"} />
                <button type="submit" className="et-btn et-btn-ghost et-btn-sm">{o.hidden ? "Show" : "Hide"}</button>
              </form>
              <form action={adminRemoveOutcome}>
                <input type="hidden" name="outcome_id" value={o.id} />
                <button type="submit" className="et-btn et-btn-ghost et-btn-sm">Remove</button>
              </form>
            </div>
          )}
        />
      ) : (
        <p className="et-muted">Nothing here.</p>
      )}
    </>
  );
}
