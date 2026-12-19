"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages, X } from "lucide-react";
import { LOCALES, langCookie, type Locale } from "@/lib/i18n/config";

// Offers a supported language to a visitor who hasn't picked one, based on their phone or browser language (then
// their country). Shown once: either answer is saved on this device.
const ASK: Record<string, { q: string; yes: string; no: string }> = {
  fr: { q: "Etivio est disponible en français.", yes: "Voir en français", no: "Rester en anglais" },
};

export function LanguagePrompt({ suggest }: { suggest: Locale }) {
  const router = useRouter();
  const [gone, setGone] = useState(false);
  const ask = ASK[suggest];
  if (gone || !ask) return null;
  const choose = (code: string) => {
    document.cookie = langCookie(code);
    setGone(true);
    if (code !== "en") router.refresh();
  };
  return (
    <div className="et-lang-prompt" role="region" aria-label={LOCALES.find((l) => l.code === suggest)?.name}>
      <Languages size={16} />
      <span>{ask.q}</span>
      <button type="button" className="et-btn et-btn-primary et-btn-sm" onClick={() => choose(suggest)}>
        {ask.yes}
      </button>
      <button type="button" className="et-lang-prompt-no" onClick={() => choose("en")} aria-label={ask.no}>
        <X size={14} />
        {ask.no}
      </button>
    </div>
  );
}
