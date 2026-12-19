import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, MapPin, Pencil, Trash2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { getCase } from "@/lib/data/case-studies";
import { CASE_SECTIONS, costRange, sectorLabel, stageLabel } from "@/lib/data/case-studies-shared";
import { formatDate } from "@/lib/format";
import { ReportButton } from "@/components/moderation/ReportButton";
import { Translatable } from "@/components/translate/Translate";
import { deleteCase, staffCase } from "../actions";
import "../playbook.css";

export const metadata = { title: "Case study" };

type Props = { params: Promise<{ id: string }> };

export default function CasePage({ params }: Props) {
  return (
    <div className="et-page">
      <Link href="/highway/playbook" className="et-back">
        <ArrowLeft size={14} />
        Business Playbook
      </Link>
      <Suspense fallback={<div className="et-skel" style={{ height: 520 }} />}>
        <Case params={params} />
      </Suspense>
    </div>
  );
}

async function Case({ params }: Props) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  const staff = isStaff(user.roles);
  const c = await getCase(id, { id: user.id, staff });
  if (!c) notFound();
  const own = c.authorId === user.id;
  const cost = costRange(c.costMin, c.costMax, c.currency);
  const sections = CASE_SECTIONS.filter((s) => c.sections[s.key]);

  return (
    <article className="et-pb-detail">
      {c.sponsored && (
        <p className="et-pb-sponsor">
          Sponsored by {c.sponsorName}. This is not independent experience.
        </p>
      )}
      {c.hidden && <p className="et-pb-sponsor held">Hidden from the Playbook. Only you and Etivio staff can see it.</p>}
      <div className="et-pb-tags">
        <span className="et-pb-tag">{sectorLabel(c.sector)}</span>
        <span className="et-pb-tag alt">{stageLabel(c.stage)}</span>
      </div>
      <h1>{c.title}</h1>
      {c.summary && <p className="et-pb-lede">{c.summary}</p>}
      <div className="et-pb-facts">
        <span>
          <MapPin size={14} />
          {[c.city, c.country].filter(Boolean).join(", ")}
        </span>
        {cost && (
          <span>
            <Banknote size={14} />
            Start-up cost: {cost}
          </span>
        )}
        <span>
          {c.author ? c.author.username ? <Link href={`/u/${c.author.username}`}>{c.author.name}</Link> : c.author.name : "Anonymous"}
          {c.anonymous && c.author && " (posted anonymously)"}
          {" · "}
          {formatDate(c.createdAt)}
        </span>
      </div>

      <Translatable text={[c.summary, ...sections.map((s) => `${s.label}\n${c.sections[s.key]}`)].filter(Boolean).join("\n\n")} className="et-pb-body">
        {sections.map((s) => (
          <section key={s.key} className="et-pb-section">
            <h2>{s.label}</h2>
            <p>{c.sections[s.key]}</p>
          </section>
        ))}
      </Translatable>

      <div className="et-pb-actions">
        {own && (
          <Link href={`/highway/playbook/${c.id}/edit`} className="et-btn et-btn-ghost et-btn-sm">
            <Pencil size={14} />
            Edit
          </Link>
        )}
        {(own || staff) && (
          <form action={deleteCase}>
            <input type="hidden" name="id" value={c.id} />
            <button type="submit" className="et-btn et-btn-ghost et-btn-sm">
              <Trash2 size={14} />
              Delete
            </button>
          </form>
        )}
        {staff && (
          <>
            <form action={staffCase}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="op" value={c.hidden ? "show" : "hide"} />
              <button type="submit" className="et-btn et-btn-ghost et-btn-sm">{c.hidden ? "Show in Playbook" : "Hide"}</button>
            </form>
            {!c.sponsored && (
              <form action={staffCase} className="et-pb-mark">
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="op" value="sponsored" />
                <input className="et-input" name="sponsor_name" placeholder="Sponsor name" aria-label="Sponsor name" required />
                <button type="submit" className="et-btn et-btn-ghost et-btn-sm">Label as sponsored</button>
              </form>
            )}
          </>
        )}
        {!own && <ReportButton type="case_study" id={c.id} small />}
      </div>
    </article>
  );
}
