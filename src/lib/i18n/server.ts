import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LANG_COOKIE, isLocale, type Locale } from "./config";
import { DICTS, makeT } from "./translate";

// The visitor's interface language. Reads a cookie, so call it inside a Suspense boundary (dynamic data).
export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLocale(v) ? v : DEFAULT_LOCALE;
}

export async function getT() {
  return makeT(DICTS[await getLocale()]);
}

export const dictFor = (locale: Locale) => DICTS[locale];
