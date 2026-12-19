"use client";
import { LanguagePicker, useT } from "@/lib/i18n/client";
import { SetRow } from "./SetRow";

// Interface language (whitepaper roadmap step 9). A client component so its own labels follow the language picked.
export function LanguageSetting() {
  const t = useT();
  return (
    <SetRow
      title={t("Language")}
      sub={t("The language Etivio's menus and buttons are shown in. French is new: some pages are still in English while we translate them. Saved on this device.")}
    >
      <LanguagePicker className="et-input et-lang-pick" />
    </SetRow>
  );
}
