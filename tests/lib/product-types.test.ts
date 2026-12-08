import { describe, expect, it } from "vitest";
import { PRODUCT_GROUPS, PRODUCT_TYPES, cleanDetails, detailChips, detailsToInput, emptyDetails, isProductType, needsPreview, typeLabel, typesInGroup, type ProductTypeId } from "@/lib/product-types";
import { PRODUCT_KINDS } from "@/lib/marketplace";

const ids = Object.keys(PRODUCT_TYPES) as ProductTypeId[];

describe("product types", () => {
  it("every type has a real kind, a real group and a label", () => {
    const groups = PRODUCT_GROUPS.map((g) => g.id);
    for (const id of ids) {
      expect(PRODUCT_KINDS).toContain(PRODUCT_TYPES[id].kind);
      expect(groups).toContain(PRODUCT_TYPES[id].group);
      expect(PRODUCT_TYPES[id].label.length).toBeGreaterThan(2);
      expect(id).toMatch(/^[a-z_]{2,40}$/);
    }
  });

  it("every group has at least one type, and only bundles are bundles", () => {
    for (const g of PRODUCT_GROUPS) expect(typesInGroup(g.id).length).toBeGreaterThan(0);
    expect(ids.filter((id) => PRODUCT_TYPES[id].kind === "bundle")).toEqual(["bundle"]);
  });

  it("recognises only real types (not inherited object keys)", () => {
    expect(isProductType("pitch_deck")).toBe(true);
    expect(isProductType("constructor")).toBe(false);
    expect(isProductType("toString")).toBe(false);
    expect(isProductType(undefined)).toBe(false);
    expect(isProductType("")).toBe(false);
  });

  it("asks for previews only on types buyers can't judge unseen", () => {
    expect(needsPreview("pitch_deck")).toBe(true);
    expect(needsPreview("ebook")).toBe(false);
    expect(needsPreview("")).toBe(false);
    expect(needsPreview(null)).toBe(false);
  });

  it("labels a product by its type, or by its kind for older listings", () => {
    expect(typeLabel("ebook", "workbook", "E-book")).toBe("Workbook or guided journal");
    expect(typeLabel("ebook", null, "E-book")).toBe("E-book");
    expect(typeLabel("ebook", "nonsense", "E-book")).toBe("E-book");
  });
});

describe("cleanDetails", () => {
  const base = { ...emptyDetails() };

  it("keeps only the counts the type uses", () => {
    const { details, error } = cleanDetails("pitch_deck", { ...base, slides: "24", pages: "300", minutes: "10" });
    expect(error).toBeUndefined();
    expect(details).toEqual({ slides: 24 });
  });

  it("rejects counts that aren't whole numbers in range", () => {
    for (const bad of ["0", "-3", "2.5", "1e3", "abc", "2001", "99999999999999999999"]) {
      expect(cleanDetails("ebook", { ...base, pages: bad }).error).toMatch(/Pages must be a whole number/);
    }
    expect(cleanDetails("ebook", { ...base, pages: "2000" }).details.pages).toBe(2000);
    expect(cleanDetails("ebook", { ...base, pages: "1" }).details.pages).toBe(1);
  });

  it("treats blank counts as left out", () => {
    expect(cleanDetails("ebook", { ...base, pages: "  " })).toEqual({ details: {} });
  });

  it("accepts a known level only", () => {
    expect(cleanDetails("ebook", { ...base, level: "beginner" }).details.level).toBe("beginner");
    expect(cleanDetails("ebook", { ...base, level: "expert" }).error).toMatch(/level/i);
  });

  it("trims and limits language and audience", () => {
    const { details } = cleanDetails("ebook", { ...base, language: "  English   (UK) ", audience: "x".repeat(300) });
    expect(details.language).toBe("English (UK)");
    expect(details.audience).toHaveLength(160);
  });

  it("cleans highlights: bullets removed, repeats dropped, at most 8 of 120 characters", () => {
    const lines = ["- Ten slides", "• ten slides", "1) Investor FAQ", "", "   ", "* " + "y".repeat(200), ...Array.from({ length: 12 }, (_, i) => `Point ${i}`)].join("\n");
    const { details } = cleanDetails("ebook", { ...base, highlights: lines });
    expect(details.highlights).toHaveLength(8);
    expect(details.highlights?.[0]).toBe("Ten slides");
    expect(details.highlights?.[1]).toBe("Investor FAQ");
    expect(details.highlights?.[2]).toHaveLength(120);
  });

  it("handles missing input", () => {
    expect(cleanDetails("ebook", null)).toEqual({ details: {} });
    expect(cleanDetails("bundle", undefined)).toEqual({ details: {} });
  });

  it("never lets a bundle carry counts", () => {
    expect(cleanDetails("bundle", { ...base, pages: "10", slides: "4" }).details).toEqual({});
  });
});

describe("saved details", () => {
  it("round-trips through the form", () => {
    const { details } = cleanDetails("workbook", { ...emptyDetails(), pages: "80", level: "beginner", language: "English", audience: "Founders", highlights: "A\nB" });
    expect(detailsToInput(details)).toEqual({ ...emptyDetails(), pages: "80", level: "beginner", language: "English", audience: "Founders", highlights: "A\nB" });
  });

  it("survives anything in the column", () => {
    for (const junk of [null, undefined, "text", 5, [], [1, 2], { pages: { a: 1 }, highlights: [1, "ok"] }]) {
      expect(() => detailsToInput(junk)).not.toThrow();
      expect(() => detailChips(junk)).not.toThrow();
    }
    expect(detailsToInput({ highlights: [1, "ok"] }).highlights).toBe("ok");
  });

  it("makes short facts for the product page", () => {
    expect(detailChips({ pages: 1, slides: 12, level: "advanced", language: "English" })).toEqual(["1 page", "12 slides", "Advanced", "English"]);
    expect(detailChips({})).toEqual([]);
    expect(detailChips({ pages: "abc", level: "wizard" })).toEqual([]);
  });
});
