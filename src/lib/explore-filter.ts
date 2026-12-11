import type { ExploreItem } from "@/lib/marketplace";

// type and level hold comma-separated lists, so several boxes can be ticked at once.
export type ExploreSearch = { q?: string; type?: string; format?: string; level?: string; category?: string; price?: string; sort?: string };

export const list = (v?: string) => (v ? v.split(",").filter(Boolean) : []);

export function applyFilters(items: ExploreItem[], s: ExploreSearch) {
  const q = s.q?.trim().toLowerCase();
  const types = list(s.type);
  const formats = list(s.format);
  const levels = list(s.level);
  const out = items.filter(
    (i) =>
      (!types.length || types.includes(i.type)) &&
      (!formats.length || (i.productType !== null && formats.includes(i.productType))) &&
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
