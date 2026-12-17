import Link from "next/link";
import { PageHead } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { EventForm } from "../EventForm";

export const metadata = { title: "New event" };

export default async function NewEvent() {
  const { db } = await requireAdmin("events");
  const { data: communities } = await db.from("communities").select("id, name").eq("status", "active").order("name");
  return (
    <div className="et-page">
      <PageHead title="New event">
        <Link href="/admin/events" className="et-btn et-btn-ghost">
          All events
        </Link>
      </PageHead>
      <section className="et-card et-card-pad">
        <EventForm
          communities={communities ?? []}
          values={{ title: "", description: "", startsAt: "", endsAt: "", mode: "online", joinUrl: "", venue: "", city: "", country: "", coverUrl: null, communityId: "", capacity: "", status: "published" }}
        />
      </section>
    </div>
  );
}
