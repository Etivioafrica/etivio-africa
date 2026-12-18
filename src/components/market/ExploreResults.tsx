import type { ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { MarketCard } from "@/components/market/MarketCard";
import { ExploreCard } from "@/components/market/ExploreCard";
import { ITEM_TYPES, type ExploreItem, type ItemType } from "@/lib/marketplace";
import { SortSelect } from "./ExploreFilters";

// type and level hold comma-separated lists, so several boxes can be ticked at once.
export type ExploreSearch = { q?: string; type?: string; level?: string; category?: string; price?: string; sort?: string };

const TYPES = Object.keys(ITEM_TYPES) as ItemType[];
const LEVELS = ["beginner", "intermediate", "advanced"];
const list = (v?: string) => (v ? v.split(",").filter(Boolean) : []);

function applyFilters(items: ExploreItem[], s: ExploreSearch) {
  const q = s.q?.trim().toLowerCase();
  const types = list(s.type);
  const levels = list(s.level);
  const out = items.filter(
    (i) =>
      (!types.length || types.includes(i.type)) &&
      (!levels.length || (i.level !== null && levels.includes(i.level))) &&
      (!s.category || i.categoryId === s.category) &&
      (s.price !== "free" || i.priceMinor === 0) &&
      (s.price !== "paid" || i.priceMinor > 0) &&
      (!q || [i.title, i.summary ?? "", i.creator, i.category ?? "", ...i.tags, ...i.formats].join(" ").toLowerCase().includes(q)),
  );
  const by = {
    newest: (a: ExploreItem, b: ExploreItem) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""),
    rating: (a: ExploreItem, b: ExploreItem) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviews - a.reviews,
    price_low: (a: ExploreItem, b: ExploreItem) => a.priceMinor - b.priceMinor,
    price_high: (a: ExploreItem, b: ExploreItem) => b.priceMinor - a.priceMinor,
    popular: (a: ExploreItem, b: ExploreItem) => Number(b.featured) - Number(a.featured) || b.popularity - a.popularity || (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""),
  };
  return [...out].sort(by[(s.sort as keyof typeof by) in by ? (s.sort as keyof typeof by) : "popular"]);
}

// The filter sidebar (type, level), result count, sort and grid. Shared by /explore and the in-app /learn/explore;
// `base` keeps every link on the page it's shown on, `controls` sits beside Sort.
// `v2`: the public /explore look (plain sidebar with price, white cards).
export function ExploreResults({
  items,
  s,
  base,
  controls,
  v2 = false,
  owned,
}: {
  items: ExploreItem[];
  s: ExploreSearch;
  base: string;
  controls?: ReactNode;
  v2?: boolean;
  // Items the viewer already has (signed-in Explore): shown as "Go to course" instead of a price.
  owned?: { courses: string[]; products: string[] };
}) {
  const has = (i: ExploreItem) => !!owned && (i.type === "course" ? owned.courses.includes(i.id) : owned.products.includes(i.id));
  const shown = applyFilters(items, s);
  const filtered = !!(s.q || s.type || s.level || s.category || s.price);
  // Ticks or unticks one value in a comma-separated filter, keeping everything else in the URL.
  const priceHref = (value: string) => {
    const p = new URLSearchParams(Object.entries({ ...s, price: s.price === value ? "" : value }).filter(([, v]) => v) as [string, string][]);
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const priceBox = (value: "free" | "paid", label: string) => {
    const on = s.price === value;
    return (
      <li key={value}>
        <Link href={priceHref(value)} rel="nofollow" className={`et-mk-check${on ? " is-on" : ""}`} role="checkbox" aria-checked={on} scroll={false}>
          <span>{on && <Check size={12} strokeWidth={3} />}</span>
          {label}
          <small>{items.filter((i) => (value === "free" ? i.priceMinor === 0 : i.priceMinor > 0)).length}</small>
        </Link>
      </li>
    );
  };
  const levelCount = (l: string) => items.filter((i) => i.level === l).length;
  const toggle = (key: "type" | "level", value: string) => {
    const current = list(s[key]);
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    const p = new URLSearchParams(Object.entries({ ...s, [key]: next.join(",") }).filter(([, v]) => v) as [string, string][]);
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  // "All" clears type, price and level but keeps the search, category and sort.
  const allQuery = new URLSearchParams(Object.entries({ ...s, type: "", level: "", price: "" }).filter(([, v]) => v) as [string, string][]);
  const allHref = `${base}${allQuery.size ? `?${allQuery}` : ""}`;
  const box = (key: "type" | "level", value: string, label: string, count?: number) => {
    const on = list(s[key]).includes(value);
    return (
      <li key={value}>
        <Link href={toggle(key, value)} rel="nofollow" className={`et-mk-check${on ? " is-on" : ""}`} role="checkbox" aria-checked={on} scroll={false}>
          <span>{on && <Check size={12} strokeWidth={3} />}</span>
          {label}
          {count !== undefined && <small>{count}</small>}
        </Link>
      </li>
    );
  };

  return (
    <div className="et-mk-layout">
      {v2 ? (
        <aside className="et-mk-side et-xp-side">
          <details className="et-mk-side-filters" open>
            <summary>Filters</summary>
            <div className="et-xp-side-head">
              <h4>Type</h4>
              {filtered && (
                <Link href={base} className="et-xp-clear" scroll={false}>
                  Clear all
                </Link>
              )}
            </div>
            <ul>{TYPES.map((t) => box("type", t, ITEM_TYPES[t].plural, items.filter((i) => i.type === t).length))}</ul>
            <h4>Price</h4>
            <ul>
              {priceBox("free", "Free")}
              {priceBox("paid", "Paid")}
            </ul>
            <h4>Level</h4>
            <ul>{LEVELS.map((l) => box("level", l, l.charAt(0).toUpperCase() + l.slice(1), levelCount(l)))}</ul>
          </details>
        </aside>
      ) : (
      <aside className="et-mk-side">
        <details className="et-mk-side-filters" open>
          <summary>Filters</summary>
          <h4>Type</h4>
          <ul>{TYPES.map((t) => box("type", t, ITEM_TYPES[t].plural, items.filter((i) => i.type === t).length))}</ul>
          <h4>Level</h4>
          <ul>{LEVELS.map((l) => box("level", l, l.charAt(0).toUpperCase() + l.slice(1)))}</ul>
          {filtered && (
            <Link href={base} className="et-mk-clear">
              Clear all filters
            </Link>
          )}
        </details>
      </aside>
      )}

      <div className="et-mk-main">
        {/* Phone app only (see mobile-app.css): the sidebar filters become one row of chips. */}
        <nav className="et-mx-chips et-mk-phone-chips" aria-label="Filter">
          <Link href={allHref} className={s.type || s.level || s.price ? "" : "is-on"} scroll={false}>
            All
          </Link>
          {TYPES.filter((t) => items.some((i) => i.type === t)).map((t) => (
            <Link key={t} href={toggle("type", t)} rel="nofollow" className={list(s.type).includes(t) ? "is-on" : ""} scroll={false}>
              {ITEM_TYPES[t].plural}
            </Link>
          ))}
          {(["free", "paid"] as const).map((p) => (
            <Link key={p} href={priceHref(p)} rel="nofollow" className={s.price === p ? "is-on" : ""} scroll={false}>
              {p === "free" ? "Free" : "Paid"}
            </Link>
          ))}
          {LEVELS.map((l) => (
            <Link key={l} href={toggle("level", l)} rel="nofollow" className={list(s.level).includes(l) ? "is-on" : ""} scroll={false}>
              {l.charAt(0).toUpperCase() + l.slice(1)}
            </Link>
          ))}
          </nav>
        <div className="et-mk-head">
          <div className="et-mk-title">
            {v2 ? <h2>{s.q ? `Results for "${s.q}"` : "Recommended for you"}</h2> : <h1>{s.q ? `Results for "${s.q}"` : "Explore Etivio"}</h1>}
            <p>
              {shown.length} {shown.length === 1 ? "result" : "results"}
              {filtered ? " with your filters" : " across courses, templates, e-books and more"}
            </p>
          </div>
          <div className="et-mk-controls">
            {controls}
            <SortSelect base={base} />
          </div>
        </div>
        {shown.length ? (
          <div className={v2 ? "et-mk-grid et-xp-grid" : "et-mk-grid"}>
            {shown.map((i) => (v2 ? <ExploreCard key={`${i.type}-${i.id}`} item={i} owned={has(i)} /> : <MarketCard key={`${i.type}-${i.id}`} item={i} inApp={base.startsWith("/learn/")} />))}
          </div>
        ) : (
          <div className="et-mk-empty">
            <b>Nothing here yet</b>
            <p>{filtered ? "Try a different search or fewer filters." : "New courses and products are on the way."}</p>
            {filtered && (
              <Link href={base} className="et-btn et-btn-ghost">
                See everything
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
