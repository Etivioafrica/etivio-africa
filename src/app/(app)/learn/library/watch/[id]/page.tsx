import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { Empty, PageHead } from "@/components/dash/ui";
import { ReplayPlayer } from "@/components/market/ReplayPlayer";
import { getCurrentUser } from "@/lib/auth";
import { getReplay } from "@/lib/data/replay";
import { formatBytes } from "@/lib/format";
import { isStaff } from "@/lib/roles";

export const metadata = { title: "Watch" };

// A webinar replay the learner owns, played in the library. Owners, the seller and staff can open it; the link is only
// read on the server after those checks, and a pre-order can't be watched before its release date.
export default async function Watch({ params }: { params: Promise<{ id: string }> }) {
  const [user, { id }] = await Promise.all([getCurrentUser(), params]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const res = await getReplay({ id: user.id, staff: isStaff(user.roles) }, id);
  if (res.error === "missing" || res.error === "not-owned") notFound();

  return (
    <div className="et-page">
      <Link href="/learn/library" className="et-back">
        <ArrowLeft size={14} />
        Library
      </Link>
      {res.replay ? (
        <>
          <PageHead title={res.replay.title} sub={`By ${res.replay.creator}`} />
          <ReplayPlayer video={res.replay.video} title={res.replay.title} />
          {res.replay.files.length > 0 && (
            <section className="et-card et-card-pad" style={{ marginTop: 16 }}>
              <h2 style={{ marginTop: 0 }}>Files that come with it</h2>
              <ul className="et-lib-files">
                {res.replay.files.map((f) => (
                  <li key={f.id}>
                    <span>{f.name}</span>
                    {f.size ? <small>{formatBytes(f.size)}</small> : null}
                    <a href={`/api/download/${f.id}`} className="et-btn et-btn-ghost et-btn-sm">
                      <Download size={14} /> Download
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <section className="et-card">
          <Empty title={res.error === "not-released" ? `Opens ${res.releaseAt}` : "The recording isn't available yet"} action={{ href: "/learn/library", label: "Back to your library" }}>
            {res.error === "not-released" ? "This is a pre-order. You can watch it from its release date. We'll let you know when it's ready." : "The seller hasn't added the recording yet."}
          </Empty>
        </section>
      )}
    </div>
  );
}
