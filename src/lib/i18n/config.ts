// Interface languages (whitepaper roadmap step 9). English is written in the code as it always was; other languages
// are dictionaries keyed by that English text, so a screen not yet translated simply stays in English.
// No server-only imports: the client, the proxy and server components all use this.

export const LOCALES = [
  { code: "en", name: "English" },
  { code: "fr", name: "Français" },
] as const;
export type Locale = (typeof LOCALES)[number]["code"];
export const DEFAULT_LOCALE: Locale = "en";
export const isLocale = (v: unknown): v is Locale => LOCALES.some((l) => l.code === v);

// Same cookie the Translate link reads, so translating posts follows the language picked here.
export const LANG_COOKIE = "et_lang";
export const langCookie = (code: string) => `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;

// Where French is widely used, for suggesting it when the phone or browser language doesn't say.
const FRANCOPHONE = new Set(["BJ", "BF", "BI", "CM", "CF", "TD", "KM", "CG", "CD", "CI", "DJ", "GQ", "GA", "GN", "MG", "ML", "NE", "RW", "SN", "SC", "TG", "FR", "BE", "LU", "MC", "CH", "DZ", "MA", "TN", "MR", "HT"]);

// The language to suggest to a visitor who hasn't picked one: the first of their phone or browser languages we
// support, else French where it's widely spoken, else nothing.
export function suggestLocale(acceptLanguage: string | null, country: string | null): Locale | null {
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (code === "en") return null;
    if (isLocale(code)) return code;
  }
  return country && FRANCOPHONE.has(country.toUpperCase()) ? "fr" : null;
}

// Whether to offer the "View in Français?" prompt yet. Off until the main screens are translated (step 9, part 3).
export const SUGGEST_LOCALES: Locale[] = [];
