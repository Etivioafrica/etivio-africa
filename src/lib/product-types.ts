// What a marketplace product can be, and the extra details each type has. Safe for client and server.
//
// Every type belongs to one of the four product kinds the shop already runs on (template, ebook, resource_pack, bundle),
// so Explore, checkout, bundles and download access keep working. The type is the finer label sellers pick, and it
// decides which detail fields the form shows. Details are checked here before they are saved.

import type { ProductKind } from "./marketplace";

export type ProductGroupId = "books" | "tools" | "toolkits" | "media" | "bundle";

export const PRODUCT_GROUPS: { id: ProductGroupId; label: string; hint: string }[] = [
  { id: "books", label: "Books and guides", hint: "E-books, workbooks, playbooks, reports, case studies" },
  { id: "tools", label: "Quick tools", hint: "Checklists, cheat sheets, swipe files, prompt libraries" },
  { id: "toolkits", label: "Business toolkits", hint: "Templates, decks, plans, brand kits" },
  { id: "media", label: "Audio and interactive", hint: "Audio lessons, fillable PDFs, mind maps" },
  { id: "bundle", label: "Bundles", hint: "Courses and products sold together" },
];

export type DetailField = "pages" | "slides" | "items" | "minutes";

export type ProductTypeSpec = {
  label: string;
  group: ProductGroupId;
  kind: ProductKind;
  hint: string;
  // Which counts make sense for this type.
  fields: DetailField[];
  // Buyers can't judge these without seeing them, so at least one preview image is needed to publish.
  previewRequired?: boolean;
};

export const PRODUCT_TYPES = {
  ebook: { label: "E-book", group: "books", kind: "ebook", hint: "A full-length book or written guide", fields: ["pages"] },
  mini_book: { label: "Mini-book", group: "books", kind: "ebook", hint: "A short book of 20 to 40 pages", fields: ["pages"] },
  workbook: { label: "Workbook or guided journal", group: "books", kind: "ebook", hint: "Fill-in exercises, 30-day challenges", fields: ["pages"] },
  playbook: { label: "Playbook", group: "books", kind: "ebook", hint: "Step-by-step plan for one outcome", fields: ["pages"] },
  country_guide: { label: "Country or sector guide", group: "books", kind: "ebook", hint: "For example, starting a business in Nigeria", fields: ["pages"] },
  case_study: { label: "Case study", group: "books", kind: "ebook", hint: "How a real company or project worked", fields: ["pages"] },
  report: { label: "Industry report or research brief", group: "books", kind: "ebook", hint: "Market research and data", fields: ["pages"] },
  whitepaper: { label: "Whitepaper or policy brief", group: "books", kind: "ebook", hint: "A researched argument or recommendation", fields: ["pages"] },
  teardown: { label: "Teardown", group: "books", kind: "ebook", hint: "A breakdown of how a company or product works", fields: ["pages"] },
  interviews: { label: "Interview collection or expert Q&A", group: "books", kind: "ebook", hint: "Conversations with people who know", fields: ["pages"] },
  reading_list: { label: "Reading list or book summaries", group: "books", kind: "ebook", hint: "Curated reading with short summaries", fields: ["items"] },
  glossary: { label: "Glossary or jargon guide", group: "books", kind: "ebook", hint: "Terms explained in plain words", fields: ["items"] },
  newsletter: { label: "Newsletter or issue archive", group: "books", kind: "ebook", hint: "A back catalogue of issues", fields: ["items"] },

  checklist: { label: "Checklist or SOP", group: "tools", kind: "template", hint: "Standard operating procedures and step lists", fields: ["pages", "items"] },
  cheat_sheet: { label: "Cheat sheet or quick-reference card", group: "tools", kind: "template", hint: "One page people keep open", fields: ["pages"] },
  framework: { label: "Framework or mental-model deck", group: "tools", kind: "template", hint: "A way of thinking, ready to use", fields: ["pages", "slides"] },
  swipe_file: { label: "Swipe file", group: "tools", kind: "resource_pack", hint: "Proven emails, ad copy, scripts and pitches to adapt", fields: ["items"] },
  prompt_library: { label: "Prompt library", group: "tools", kind: "resource_pack", hint: "Prompts for AI tools, organised by job", fields: ["items"] },
  flashcards: { label: "Flashcard or quiz set", group: "tools", kind: "resource_pack", hint: "Cards and questions for revision", fields: ["items"] },

  sheet_template: { label: "Notion, Airtable or spreadsheet template", group: "toolkits", kind: "template", hint: "Budgets, trackers, CRMs", fields: ["items"], previewRequired: true },
  document_template: { label: "Contract, proposal or invoice template", group: "toolkits", kind: "template", hint: "Documents people fill in and send", fields: ["pages", "items"], previewRequired: true },
  pitch_deck: { label: "Pitch deck or slide template", group: "toolkits", kind: "template", hint: "Slides people edit and present", fields: ["slides"], previewRequired: true },
  business_plan: { label: "Business plan or financial model", group: "toolkits", kind: "template", hint: "Plans and models with the formulas built in", fields: ["pages", "items"], previewRequired: true },
  rate_card: { label: "Pricing or rate-card template", group: "toolkits", kind: "template", hint: "Price lists and rate cards", fields: ["pages"], previewRequired: true },
  brand_kit: { label: "Brand kit or design asset pack", group: "toolkits", kind: "resource_pack", hint: "Logos, fonts, icons, mockups, photos", fields: ["items"], previewRequired: true },

  audio: { label: "Audiobook or audio lesson", group: "media", kind: "resource_pack", hint: "Listen on the go", fields: ["minutes"] },
  video_companion: { label: "Video course companion", group: "media", kind: "resource_pack", hint: "Notes and materials that go with a video course", fields: ["pages", "minutes"] },
  webinar_replay: { label: "Webinar replay", group: "media", kind: "resource_pack", hint: "A recording of a live session, to watch online or download", fields: ["minutes"], previewRequired: true },
  fillable_pdf: { label: "Interactive or fillable PDF", group: "media", kind: "ebook", hint: "A PDF people type into", fields: ["pages"] },
  mind_map: { label: "Mind map or infographic", group: "media", kind: "resource_pack", hint: "A picture that explains a topic", fields: ["items"], previewRequired: true },

  bundle: { label: "Bundle", group: "bundle", kind: "bundle", hint: "Courses and products sold together", fields: [] },
} as const satisfies Record<string, ProductTypeSpec>;

export type ProductTypeId = keyof typeof PRODUCT_TYPES;

export const isProductType = (v: unknown): v is ProductTypeId => typeof v === "string" && Object.hasOwn(PRODUCT_TYPES, v);

// Buyers can't judge these types without seeing them.
export const needsPreview = (type: string | null | undefined) => isProductType(type) && "previewRequired" in PRODUCT_TYPES[type];

// Books and guides are the bookstore: authors there get the book rates. Listings from before types existed count by kind.
export const isBook = (kind: string | null | undefined, productType: string | null | undefined) => (isProductType(productType) ? PRODUCT_TYPES[productType].group === "books" : kind === "ebook");

export const typesInGroup = (group: ProductGroupId) => (Object.keys(PRODUCT_TYPES) as ProductTypeId[]).filter((t) => PRODUCT_TYPES[t].group === group);

// What to call a product: its type, or its broader kind for products listed before types existed.
export function typeLabel(kind: ProductKind, productType: string | null | undefined, kindLabel: string) {
  return isProductType(productType) ? PRODUCT_TYPES[productType].label : kindLabel;
}

// ---------------------------------------------------------------------------------------------------------------------
// Details

export const LEVELS = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
] as const;

export type ProductDetails = {
  pages?: number;
  slides?: number;
  items?: number;
  minutes?: number;
  level?: (typeof LEVELS)[number]["value"];
  language?: string;
  audience?: string;
  highlights?: string[];
};

// What the form holds: everything as text, highlights one per line.
export type ProductDetailsInput = { pages: string; slides: string; items: string; minutes: string; level: string; language: string; audience: string; highlights: string };

export const emptyDetails = (): ProductDetailsInput => ({ pages: "", slides: "", items: "", minutes: "", level: "", language: "", audience: "", highlights: "" });

export const LIMITS: Record<DetailField, { max: number; noun: string }> = {
  pages: { max: 2000, noun: "Pages" },
  slides: { max: 300, noun: "Slides" },
  items: { max: 10000, noun: "Items" },
  minutes: { max: 3000, noun: "Minutes" },
};
export const MAX_HIGHLIGHTS = 8;

// Turns what the form sent into what gets saved. Counts the type doesn't use are dropped; bad numbers are an error.
export function cleanDetails(type: ProductTypeId, raw: Partial<ProductDetailsInput> | null | undefined): { details: ProductDetails; error?: string } {
  const input = raw ?? {};
  const details: ProductDetails = {};
  for (const field of PRODUCT_TYPES[type].fields) {
    const text = String(input[field] ?? "").trim();
    if (!text) continue;
    const n = Number(text);
    const { max, noun } = LIMITS[field];
    if (!/^\d+$/.test(text) || !Number.isSafeInteger(n) || n < 1 || n > max) return { details, error: `${noun} must be a whole number from 1 to ${max.toLocaleString("en")}.` };
    details[field] = n;
  }
  const level = String(input.level ?? "").trim();
  if (level) {
    if (!LEVELS.some((l) => l.value === level)) return { details, error: "Pick a level from the list." };
    details.level = level as ProductDetails["level"];
  }
  const language = String(input.language ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
  if (language) details.language = language;
  const audience = String(input.audience ?? "").trim().replace(/\s+/g, " ").slice(0, 160);
  if (audience) details.audience = audience;
  const seen = new Set<string>();
  const highlights: string[] = [];
  for (const line of String(input.highlights ?? "").split(/\r?\n/)) {
    const h = line.replace(/^[\s\-•*\d.)]+/, "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!h || seen.has(h.toLowerCase())) continue;
    seen.add(h.toLowerCase());
    highlights.push(h);
    if (highlights.length === MAX_HIGHLIGHTS) break;
  }
  if (highlights.length) details.highlights = highlights;
  return { details };
}

// Saved details (anything could be in the column) back into form text.
export function detailsToInput(raw: unknown): ProductDetailsInput {
  const d = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const text = (v: unknown) => (typeof v === "number" || typeof v === "string" ? String(v) : "");
  return {
    pages: text(d.pages),
    slides: text(d.slides),
    items: text(d.items),
    minutes: text(d.minutes),
    level: text(d.level),
    language: text(d.language),
    audience: text(d.audience),
    highlights: Array.isArray(d.highlights) ? d.highlights.filter((h): h is string => typeof h === "string").join("\n") : "",
  };
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

// Short facts for a product page: "120 pages", "Beginner", "English".
export function detailChips(raw: unknown): string[] {
  const d = detailsToInput(raw);
  const n = (s: string) => (/^\d+$/.test(s) ? Number(s) : 0);
  const chips: string[] = [];
  if (n(d.pages)) chips.push(count(n(d.pages), "page", "pages"));
  if (n(d.slides)) chips.push(count(n(d.slides), "slide", "slides"));
  if (n(d.items)) chips.push(count(n(d.items), "item", "items"));
  if (n(d.minutes)) chips.push(count(n(d.minutes), "minute", "minutes"));
  const level = LEVELS.find((l) => l.value === d.level);
  if (level) chips.push(level.label);
  if (d.language) chips.push(d.language);
  return chips;
}
