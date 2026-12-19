"use client";
import { createContext, useContext, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_LOCALE, LOCALES, langCookie, type Locale } from "./config";
import { makeT, type Dict, type T } from "./translate";

const Ctx = createContext<{ locale: Locale; t: T }>({ locale: DEFAULT_LOCALE, t: makeT({}) });

// Given the language and its dictionary by the server (only the one in use is sent to the browser).
export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: makeT(dict) }), [locale, dict]);
  // The root layout is static, so the page's lang attribute is set here (screen readers, browser translation).
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx).t;
export const useLocale = () => useContext(Ctx).locale;

// The language picker (Settings, website footer). Saves on this device and reloads in the new language.
export function LanguagePicker({ className }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  return (
    <select
      className={className ?? "et-input"}
      aria-label="Language"
      value={locale}
      onChange={(e) => {
        document.cookie = langCookie(e.target.value);
        router.refresh();
      }}
    >
      {LOCALES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.name}
        </option>
      ))}
    </select>
  );
}
