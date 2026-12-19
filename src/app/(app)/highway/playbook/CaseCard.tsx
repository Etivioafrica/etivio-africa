import Link from "next/link";
import { MapPin } from "lucide-react";
import { costRange, sectorLabel, stageLabel } from "@/lib/data/case-studies-shared";
import type { CaseStudy } from "@/lib/data/case-studies";

export function CaseCard({ c }: { c: CaseStudy }) {
  const cost = costRange(c.costMin, c.costMax, c.currency);
  return (
    <Link href={`/highway/playbook/${c.id}`} className="et-pb-card">
      <div className="et-pb-tags">
        <span className="et-pb-tag">{sectorLabel(c.sector)}</span>
        <span className="et-pb-tag alt">{stageLabel(c.stage)}</span>
        {c.sponsored && <span className="et-pb-tag sponsored">Sponsored</span>}
        {c.hidden && <span className="et-pb-tag held">Hidden</span>}
      </div>
      <h3>{c.title}</h3>
      {c.summary && <p>{c.summary}</p>}
      <div className="et-pb-meta">
        <span>
          <MapPin size={12} />
          {[c.city, c.country].filter(Boolean).join(", ")}
        </span>
        {cost && <span>{cost}</span>}
        <span>{c.author ? c.author.name : "Anonymous"}</span>
      </div>
    </Link>
  );
}
