import type { Locale } from "./config";
import { fr } from "./fr";

export type Dict = Record<string, string>;
export const DICTS: Record<Locale, Dict> = { en: {}, fr };

// t("Hello {name}", { name }) -> the dictionary's version, else the English, with {placeholders} filled.
export type T = (s: string, vars?: Record<string, string | number>) => string;
export function makeT(dict: Dict): T {
  return (s, vars) => {
    const out = dict[s] ?? s;
    return vars ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : out;
  };
}
