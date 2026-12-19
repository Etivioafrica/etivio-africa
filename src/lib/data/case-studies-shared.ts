// Case studies (migration 0092): lists shared by the form, the filters and the server.

export const SECTORS = [
  { value: "agriculture", label: "Agriculture and food" },
  { value: "retail", label: "Retail and trading" },
  { value: "fashion", label: "Fashion and beauty" },
  { value: "tech", label: "Tech and software" },
  { value: "services", label: "Services and consulting" },
  { value: "creative", label: "Creative and media" },
  { value: "education", label: "Education" },
  { value: "health", label: "Health" },
  { value: "manufacturing", label: "Manufacturing" },
  { value: "logistics", label: "Logistics and transport" },
  { value: "hospitality", label: "Hospitality and events" },
  { value: "finance", label: "Finance" },
  { value: "other", label: "Other" },
] as const;
export type Sector = (typeof SECTORS)[number]["value"];
export const isSector = (v: unknown): v is Sector => SECTORS.some((s) => s.value === v);
export const sectorLabel = (v: string) => SECTORS.find((s) => s.value === v)?.label ?? "Other";

export const STAGES = [
  { value: "idea", label: "Idea" },
  { value: "early", label: "Just started" },
  { value: "growing", label: "Growing" },
  { value: "established", label: "Established" },
  { value: "closed", label: "Closed down" },
] as const;
export type Stage = (typeof STAGES)[number]["value"];
export const isStage = (v: unknown): v is Stage => STAGES.some((s) => s.value === v);
export const stageLabel = (v: string) => STAGES.find((s) => s.value === v)?.label ?? "";

export const CASE_CURRENCIES = ["NGN", "GHS", "KES", "ZAR", "USD", "GBP", "EUR", "XOF", "XAF"] as const;
export const isCaseCurrency = (v: unknown): v is (typeof CASE_CURRENCIES)[number] => (CASE_CURRENCIES as readonly string[]).includes(String(v));

// The written sections of a case study, in the order they are asked and shown.
export const CASE_SECTIONS = [
  { key: "assumptions", label: "What I assumed going in", hint: "Prices, demand, how long things would take." },
  { key: "suppliers", label: "Suppliers", hint: "Who you bought from and how you found them." },
  { key: "tools", label: "Tools", hint: "Apps, equipment, services." },
  { key: "channels", label: "How I found customers", hint: "Instagram, WhatsApp, markets, referrals..." },
  { key: "failures", label: "What went wrong", hint: "Be specific. This is the part people learn most from." },
  { key: "lessons", label: "Lessons", hint: "What you would tell someone starting the same thing." },
] as const;
export type CaseSection = (typeof CASE_SECTIONS)[number]["key"];

export function costRange(min: number | null, max: number | null, currency: string) {
  const f = (n: number) => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  if (min == null && max == null) return "";
  if (min != null && max != null) return min === max ? f(min) : `${f(min)} to ${f(max)}`;
  return min != null ? `From ${f(min)}` : `Up to ${f(max!)}`;
}
