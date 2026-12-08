import Link from "next/link";
import { BookOpen, Clock, FileText, Layers, LayoutTemplate, Package, Star } from "lucide-react";
import { ITEM_TYPES, itemHref, type ExploreItem, type ItemType } from "@/lib/marketplace";
import { formatPrice } from "@/lib/format";
import { ExploreHeart } from "./ExploreHeart";

const ICONS: Record<ItemType, typeof BookOpen> = { course: BookOpen, template: LayoutTemplate, ebook: FileText, resource_pack: Package, bundle: Layers };

function countLabel(i: ExploreItem) {
  if (i.type === "course") return `${i.count} ${i.count === 1 ? "lesson" : "lessons"}`;
  if (i.type === "bundle") return `${i.count} ${i.count === 1 ? "item" : "items"}`;
  return i.formats.length ? i.formats.slice(0, 2).join(", ") : `${i.count} ${i.count === 1 ? "file" : "files"}`;
}

// A fixed date, not "3 days ago": the page is prerendered and cached, so a relative age would go stale.
function added(iso: string | null) {
  if (!iso) return "Just added";
  return `Added ${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

// The public /explore card: cover thumbnail, title, creator and learners, coloured tags, summary, then price and age.
export function ExploreCard({ item }: { item: ExploreItem }) {
  const Icon = ICONS[item.type];
  const level = item.level ? item.level.charAt(0).toUpperCase() + item.level.slice(1) : null;
  const who = item.rating !== null ? null : item.popularity > 0 ? `${item.popularity.toLocaleString()} ${item.type === "course" ? (item.popularity === 1 ? "learner" : "learners") : "owners"}` : null;
  return (
    <article className="et-xp-card">
      <Link href={itemHref(item.type, item.slug)} className="et-mk-link" aria-label={item.title} />
      <div className="et-xp-card-top">
        <span className="et-xp-thumb">
          {item.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.coverUrl} alt="" loading="lazy" />
          ) : (
            <Icon size={18} />
          )}
        </span>
        <div className="et-xp-card-name">
          <h3>{item.title}</h3>
          <small>
            {item.creator}
            {item.rating !== null ? (
              <>
                {" · "}
                <Star size={11} fill="currentColor" className="et-mk-star" /> {item.rating.toFixed(1)}
              </>
            ) : who ? (
              ` · ${who}`
            ) : null}
          </small>
        </div>
        {item.type === "course" ? (
          <ExploreHeart courseId={item.id} title={item.title} />
        ) : (
          <span className="et-xp-kind" title={ITEM_TYPES[item.type].label}>
            <Icon size={15} />
          </span>
        )}
      </div>
      <ul className="et-xp-tags">
        {level && <li className="is-level">{level}</li>}
        <li className="is-type">{item.featured ? "Featured" : ITEM_TYPES[item.type].label}</li>
        <li className="is-count">{countLabel(item)}</li>
      </ul>
      <p className="et-xp-sum">{item.summary || `${ITEM_TYPES[item.type].label}${item.category ? ` in ${item.category}` : ""} by ${item.creator}.`}</p>
      <div className="et-xp-foot">
        <b>
          {item.priceMinor === 0 ? "Free" : formatPrice(item.priceMinor, item.currency)}
          {item.compareAtMinor && item.compareAtMinor > item.priceMinor ? <s>{formatPrice(item.compareAtMinor, item.currency)}</s> : null}
        </b>
        <small>
          <Clock size={13} /> {added(item.publishedAt)}
        </small>
      </div>
    </article>
  );
}
