import { describe, expect, it } from "vitest";
import { applyFilters, list } from "@/lib/explore-filter";
import type { ExploreItem } from "@/lib/marketplace";

const item = (id: string, over: Partial<ExploreItem> = {}): ExploreItem => ({
  type: "ebook", id, slug: id, title: id, summary: null, coverUrl: null, priceMinor: 500_000, compareAtMinor: null, currency: "NGN", creator: "Ada", creatorAvatar: null,
  category: null, categoryId: null, level: null, rating: null, reviews: 0, popularity: 0, count: 1, seconds: 0, formats: [], tags: [], featured: false, publishedAt: null,
  productType: null, payWhatYouWant: false, startsAt: null, ...over,
});
const ids = (items: ExploreItem[], s = {}) => applyFilters(items, s).map((i) => i.id);

describe("list", () => {
  it("splits a comma list and drops empties", () => expect(list("a,,b")).toEqual(["a", "b"]));
  it("is empty for nothing", () => expect(list(undefined)).toEqual([]));
});

describe("applyFilters: format", () => {
  const items = [item("w", { productType: "workbook" }), item("p", { productType: "playbook" }), item("c", { type: "course" }), item("t", { type: "template", productType: "checklist" })];
  it("shows everything when no format is picked", () => expect(ids(items).sort()).toEqual(["c", "p", "t", "w"]));
  it("keeps only the picked format", () => expect(ids(items, { format: "workbook" })).toEqual(["w"]));
  it("accepts several formats at once", () => expect(ids(items, { format: "workbook,checklist" }).sort()).toEqual(["t", "w"]));
  it("drops courses, which have no format, when a format is picked", () => expect(ids(items, { format: "playbook" })).not.toContain("c"));
  it("combines with the kind filter", () => expect(ids(items, { type: "template", format: "workbook,checklist" })).toEqual(["t"]));
  it("an unknown format matches nothing", () => expect(ids(items, { format: "nope" })).toEqual([]));
});

describe("applyFilters: the rest still works", () => {
  const items = [item("free", { priceMinor: 0 }), item("paid"), item("beg", { level: "beginner" })];
  it("filters by price", () => {
    expect(ids(items, { price: "free" })).toEqual(["free"]);
    expect(ids(items, { price: "paid" }).sort()).toEqual(["beg", "paid"]);
  });
  it("filters by level", () => expect(ids(items, { level: "beginner" })).toEqual(["beg"]));
  it("searches the title", () => expect(ids([item("alpha"), item("beta")], { q: "alp" })).toEqual(["alpha"]));
});
