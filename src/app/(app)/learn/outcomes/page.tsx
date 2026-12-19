import { Suspense } from "react";
import { Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { EmptyMini, PageHead } from "@/components/dash/ui";
import { outcomesCrediting } from "@/lib/data/course-outcomes";
import { OutcomeGrid } from "@/components/outcomes/OutcomeGrid";
import { setOutcomeConsent } from "@/app/(app)/teach/courses/outcomes-actions";

export const metadata = { title: "Your work on courses" };

// Work a coach credited to this student. Nothing shows publicly until they say yes, and they can change it any time.
export default function MyOutcomesPage() {
  return (
    <div className="et-page">
      <PageHead title="Your work on courses" sub="Coaches can show what you made on their course. It only goes on the course page if you say yes." />
      <Suspense fallback={<div className="et-skel" style={{ height: 240 }} />}>
        <Mine />
      </Suspense>
    </div>
  );
}

async function Mine() {
  const user = await getCurrentUser();
  const items = await outcomesCrediting(user.id);
  if (!items.length)
    return (
      <section className="et-card">
        <EmptyMini icon={Sparkles} title="Nothing credited to you yet">
          When a coach adds your work to their course, you&apos;ll see it here first.
        </EmptyMini>
      </section>
    );
  return (
    <OutcomeGrid
      items={items}
      showCourse
      actions={(o) => (
        <div className="et-oc-actions">
          <span className={`et-oc-state ${o.consent}`}>{o.consent === "given" ? "Showing on the course" : o.consent === "declined" ? "Not shown" : "Waiting for you"}</span>
          <form action={setOutcomeConsent} className="et-oc-consent">
            <input type="hidden" name="outcome_id" value={o.id} />
            {o.consent !== "given" && (
              <button type="submit" name="consent" value="given" className="et-btn et-btn-primary et-btn-sm">
                Yes, show it
              </button>
            )}
            {o.consent !== "declined" && (
              <button type="submit" name="consent" value="declined" className="et-btn et-btn-ghost et-btn-sm">
                {o.consent === "given" ? "Take it down" : "No thanks"}
              </button>
            )}
          </form>
        </div>
      )}
    />
  );
}
