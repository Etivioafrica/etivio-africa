"use client";
import { useState, useSyncExternalStore } from "react";
import { Languages, Loader2 } from "lucide-react";

// Free translation for what people write (posts, comments, course descriptions, case studies). Nothing is sent to a
// paid service: where the browser has a built-in translator (Chrome on desktop) the text is translated on the
// visitor's own device, in place. Anywhere else, or for a language the device can't do, it opens Google Translate's
// free website (about 240 languages) in a new tab.

export const TRANSLATE_LANGS = [
  { code: "en", name: "English" },
  { code: "fr", name: "Français" },
  { code: "sw", name: "Kiswahili" },
  { code: "ha", name: "Hausa" },
  { code: "yo", name: "Yorùbá" },
  { code: "ig", name: "Igbo" },
  { code: "ar", name: "العربية" },
  { code: "pt", name: "Português" },
  { code: "am", name: "አማርኛ" },
  { code: "zu", name: "isiZulu" },
  { code: "so", name: "Soomaali" },
  { code: "rw", name: "Kinyarwanda" },
  { code: "wo", name: "Wolof" },
  { code: "ak", name: "Twi" },
  { code: "es", name: "Español" },
  { code: "zh", name: "中文" },
] as const;

const nameOf = (code: string) => TRANSLATE_LANGS.find((l) => l.code === code)?.name ?? new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;

// The language to translate into: the one picked on Etivio (et_lang cookie), else the browser's.
function preferred() {
  const picked = document.cookie.match(/(?:^|;\s*)et_lang=([a-z]{2})/)?.[1];
  return picked || (navigator.language || "en").slice(0, 2).toLowerCase();
}

type Api = {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string }): Promise<{ translate(t: string): Promise<string> }>;
};
type Detector = { create(): Promise<{ detect(t: string): Promise<{ detectedLanguage: string; confidence: number }[]> }> };

// "same" when the text is already in that language, null when the device can't do it.
async function onDevice(text: string, target: string): Promise<string | "same" | null> {
  const g = globalThis as unknown as { Translator?: Api; LanguageDetector?: Detector };
  if (!g.Translator || !g.LanguageDetector) return null;
  try {
    const detector = await g.LanguageDetector.create();
    const [best] = await detector.detect(text.slice(0, 2000));
    const source = best?.detectedLanguage?.slice(0, 2);
    if (!source || source === "un") return null;
    if (source === target) return "same";
    if ((await g.Translator.availability({ sourceLanguage: source, targetLanguage: target })) === "unavailable") return null;
    const t = await g.Translator.create({ sourceLanguage: source, targetLanguage: target });
    return await t.translate(text);
  } catch {
    return null;
  }
}

// A quick check for English text, so English readers don't get a Translate link under every English post.
const EN = new Set("the and to of a in is it you that for on with this are be was i my your have not but at we can they what so if do just from all how about will".split(" "));
function looksEnglish(text: string) {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length < 4) return true;
  const hits = words.filter((w) => EN.has(w)).length;
  return hits / words.length >= 0.12;
}

const noop = () => () => {};

const google = (text: string, target: string) =>
  window.open(`https://translate.google.com/?sl=auto&tl=${target}&op=translate&text=${encodeURIComponent(text.slice(0, 4500))}`, "_blank", "noopener,noreferrer");

// Shows `children` (the original) until translated, then the translation as plain text with a way back.
export function Translatable({ text, children, className }: { text: string; children: React.ReactNode; className?: string }) {
  const [out, setOut] = useState<{ text: string; lang: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [pick, setPick] = useState(false);

  async function run(target: string) {
    setNote("");
    setPick(false);
    setBusy(true);
    const r = await onDevice(text, target);
    setBusy(false);
    if (r === "same") {
      setNote(`Already in ${nameOf(target)}.`);
      setPick(true);
    } else if (r) setOut({ text: r, lang: target });
    else google(text, target);
  }

  // Known only in the browser; on the server (and the first paint) the link stays hidden.
  const lang = useSyncExternalStore(noop, preferred, () => null);
  if (!text.trim() || !lang || (lang === "en" && looksEnglish(text) && !out && !pick)) return <div className={className}>{children}</div>;
  return (
    <div className={className}>
      {out ? <p className="et-tr-out">{out.text}</p> : children}
      <div className="et-tr-bar">
        {out ? (
          <>
            <span>
              <Languages size={13} /> Translated to {nameOf(out.lang)} on your device
            </span>
            <button type="button" onClick={() => setOut(null)}>
              Show original
            </button>
            <button type="button" onClick={() => setPick(true)}>
              Other language
            </button>
          </>
        ) : (
          <button type="button" onClick={() => run(preferred())} disabled={busy}>
            {busy ? <Loader2 size={13} className="et-tr-spin" /> : <Languages size={13} />}
            Translate
          </button>
        )}
        {note && <span>{note}</span>}
        {pick && (
          <select
            className="et-tr-pick"
            aria-label="Translate to"
            defaultValue=""
            onChange={(e) => {
              const v = e.target.value;
              if (v === "more") google(text, preferred());
              else if (v) run(v);
            }}
          >
            <option value="" disabled>
              Translate to…
            </option>
            {TRANSLATE_LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
            <option value="more">All languages (Google Translate)</option>
          </select>
        )}
      </div>
    </div>
  );
}
