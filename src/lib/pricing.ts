// Pay-what-you-want rules. Pure, so the editor, the server and the tests all use the same ones.
//
// A pay-what-you-want product has a minimum (stored as its price). The buyer picks any amount from the minimum up to a
// ceiling; checkout always works the amount out again on the server, so a changed cart can never pay less.

export const PWYW_MIN_MINOR = 10_000; // ₦100
export const PWYW_MAX_MINOR = 100_000_000; // ₦1,000,000

// What the seller sent from the form: the minimum is already a number (minor units); suggested is text, "" for none.
export function checkPwyw(input: { enabled: boolean; kind: string; priceMinor: number; suggested: string }): { suggestedMinor: number | null; error?: string } {
  const text = input.suggested.trim();
  if (!input.enabled) return { suggestedMinor: null };
  if (input.kind === "bundle") return { suggestedMinor: null, error: "A bundle can't be pay what you want." };
  if (input.priceMinor < PWYW_MIN_MINOR) return { suggestedMinor: null, error: "With pay what you want, the minimum must be at least ₦100." };
  if (input.priceMinor > PWYW_MAX_MINOR) return { suggestedMinor: null, error: "The minimum is too high for pay what you want." };
  if (!text) return { suggestedMinor: null };
  const n = Math.round(Number(text.replace(/[,\s]/g, "")) * 100);
  if (!Number.isFinite(n) || n <= 0) return { suggestedMinor: null, error: "Enter the suggested price as a number." };
  if (n < input.priceMinor) return { suggestedMinor: null, error: "The suggested price can't be below the minimum." };
  if (n > PWYW_MAX_MINOR) return { suggestedMinor: null, error: "The suggested price is too high." };
  return { suggestedMinor: n };
}

// What a buyer pays for a pay-what-you-want product, given what the cart asked for. Missing or odd values fall back to
// the suggested price (or the minimum); anything below the minimum is raised to it; anything above the ceiling is cut.
export function chooseAmount({ minMinor, suggestedMinor, requested }: { minMinor: number; suggestedMinor: number | null; requested: unknown }): number {
  const fallback = Math.max(minMinor, suggestedMinor ?? minMinor);
  const n = typeof requested === "number" && Number.isFinite(requested) ? Math.floor(requested) : NaN;
  if (!Number.isFinite(n)) return Math.min(fallback, Math.max(PWYW_MAX_MINOR, minMinor));
  return Math.min(Math.max(n, minMinor), Math.max(PWYW_MAX_MINOR, minMinor));
}
