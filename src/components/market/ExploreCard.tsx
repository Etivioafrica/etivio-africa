import Link from "next/link";
import {
  BookOpen,
  Clock,
  FileText,
  Layers,
  LayoutTemplate,
  Package,
  Star,
  Users,
} from "lucide-react";
import {
  ITEM_TYPES,
  itemHref,
  type ExploreItem,
  type ItemType,
} from "@/lib/marketplace";
import { formatDuration, formatPrice } from "@/lib/format";
import { ExploreHeart } from "./ExploreHeart";

const ICONS: Record<ItemType, typeof BookOpen> = {
  course: BookOpen,
  template: LayoutTemplate,
  ebook: FileText,
  resource_pack: Package,
  bundle: Layers,
};

// Enough learners to call it a bestseller on the card.
const BESTSELLER = 20;

function length(i: ExploreItem) {
  if (i.type === "course")
    return i.seconds
      ? formatDuration(i.seconds)
      : `${i.count} ${i.count === 1 ? "lesson" : "lessons"}`;
  if (i.type === "bundle")
    return `${i.count} ${i.count === 1 ? "item" : "items"}`;
  return i.formats.length
    ? i.formats.slice(0, 2).join(", ")
    : `${i.count} ${i.count === 1 ? "file" : "files"}`;
}

// The public /explore card: big cover with a badge and wishlist heart, title, creator, a perk tag, summary, stats and an enrol button.
export function ExploreCard({
  item,
  owned = false,
}: {
  item: ExploreItem;
  owned?: boolean;
}) {
  const Icon = ICONS[item.type];
  const course = item.type === "course";
  const badge = item.featured
    ? { label: "Featured", cls: "is-featured" }
    : item.popularity >= BESTSELLER
      ? { label: "Bestseller", cls: "is-best" }
      : null;
  const price = formatPrice(item.priceMinor, item.currency);
  const people = `${item.popularity.toLocaleString()} ${course ? (item.popularity === 1 ? "student" : "students") : item.popularity === 1 ? "owner" : "owners"}`;
  return (
    <article className="et-xp-card">
      <Link
        href={
          owned
            ? course
              ? `/learn/course/${item.id}`
              : "/learn/library"
            : itemHref(item.type, item.slug)
        }
        className="et-mk-link"
        aria-label={item.title}
      />
      <div className="et-xp-cover">
        {item.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.coverUrl} alt="" loading="lazy" />
        ) : (
          <Icon size={34} />
        )}
        {badge && (
          <span className={`et-xp-badge ${badge.cls}`}>{badge.label}</span>
        )}
        {course && <ExploreHeart courseId={item.id} title={item.title} />}
      </div>
      <div className="et-xp-body">
        <h3>{item.title}</h3>
        <p className="et-xp-by">
          {item.creator}
          {item.rating !== null && (
            <span>
              <Star size={13} fill="currentColor" /> {item.rating.toFixed(1)}
            </span>
          )}
        </p>
        <span className="et-xp-perk">
          {course ? "Earn a certificate" : ITEM_TYPES[item.type].label}
        </span>
        <p className="et-xp-sum">
          {item.summary ||
            `${ITEM_TYPES[item.type].label}${item.category ? ` in ${item.category}` : ""} by ${item.creator}.`}
        </p>
        <div className="et-xp-stats">
          <span>
            <Users size={15} /> {people}
          </span>
          <span>
            <Clock size={15} /> {length(item)}
          </span>
        </div>
        {owned ? (
          <span className="et-xp-cta">
            {course ? "Go to course" : "Open in your library"}
          </span>
        ) : (
          <span className="et-xp-cta">
            {item.priceMinor === 0
              ? course
                ? "Enroll for free"
                : "Get it free"
              : `${course ? "Enroll" : "Buy"} ${price}`}
            {item.compareAtMinor && item.compareAtMinor > item.priceMinor ? (
              <s>{formatPrice(item.compareAtMinor, item.currency)}</s>
            ) : null}
          </span>
        )}
      </div>
    </article>
  );
}
