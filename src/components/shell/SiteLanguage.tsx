"use client";
import { useSyncExternalStore } from "react";
import { Languages } from "lucide-react";
import { DEFAULT_LOCALE, LANG_COOKIE, LOCALES, isLocale, langCookie } from "@/lib/i18n/config";

// The language picker on the public website. The website is cached for everyone, so this reads and saves the
// choice in the browser only; the app (and, as they are translated, the website pages) follow it.
const read = () => {
  const v = document.cookie.match(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([a-z]{2})`))?.[1];
  return isLocale(v) ? v : DEFAULT_LOCALE;
};
const noop = () => () => {};

export function SiteLanguage() {
  const locale = useSyncExternalStore(noop, read, () => DEFAULT_LOCALE);
  return (
    <label className="et-ft-lang">
      <Languages size={14} />
      <select
        aria-label="Language"
        value={locale}
        onChange={(e) => {
          document.cookie = langCookie(e.target.value);
          location.reload();
        }}
      >
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}
