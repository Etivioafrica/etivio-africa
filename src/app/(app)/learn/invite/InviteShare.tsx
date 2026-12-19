"use client";
import { useState } from "react";
import { Check, Copy, Download, Image as ImageIcon, Mail, Share2 } from "lucide-react";

// The invite link with copy and share buttons, ready-made messages to pick from, and a square image for Instagram
// and WhatsApp status. On phones the share buttons open the system share sheet (which also reaches Instagram).
export function InviteShare({ url, messages, cardUrl }: { url: string; messages: string[]; cardUrl?: string }) {
  const [copied, setCopied] = useState<"" | "link" | "text">("");
  const [pick, setPick] = useState(0);
  const message = messages[pick] ?? messages[0] ?? "Join me on Etivio:";
  const text = `${message} ${url}`;
  const copy = async (what: "link" | "text") => {
    try {
      await navigator.clipboard.writeText(what === "link" ? url : text);
      setCopied(what);
      setTimeout(() => setCopied(""), 1800);
    } catch {}
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join me on Etivio", text: message, url });
      } catch {}
    } else copy("link");
  };
  // Instagram has no web share link: share the image through the phone's share sheet, or download it and post it.
  const shareImage = async () => {
    if (!cardUrl) return;
    try {
      const blob = await (await fetch(cardUrl)).blob();
      const file = new File([blob], "etivio-invite.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.clipboard.writeText(text).catch(() => {});
        await navigator.share({ files: [file], text });
        return;
      }
    } catch {}
    window.open(cardUrl, "_blank", "noopener");
  };
  const links = [
    { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(text)}` },
    { label: "X", href: `https://x.com/intent/post?text=${encodeURIComponent(text)}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
  ];
  return (
    <div className="et-inv-share">
      <div className="et-inv-link">
        <input value={url} readOnly aria-label="Your invite link" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" onClick={() => copy("link")}>
          {copied === "link" ? <Check size={15} /> : <Copy size={15} />}
          {copied === "link" ? "Copied" : "Copy"}
        </button>
      </div>
      {messages.length > 1 && (
        <div className="et-inv-msgs" role="radiogroup" aria-label="Message to send">
          {messages.map((m, i) => (
            <button key={m} type="button" role="radio" aria-checked={pick === i} className={pick === i ? "is-on" : undefined} onClick={() => setPick(i)}>
              {m}
            </button>
          ))}
        </div>
      )}
      <div className="et-inv-apps">
        {links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer">
            {l.label}
          </a>
        ))}
        {cardUrl && (
          <button type="button" onClick={shareImage} aria-label="Share on Instagram">
            <ImageIcon size={15} />
            Instagram
          </button>
        )}
        <a href={`mailto:?subject=${encodeURIComponent("Join me on Etivio")}&body=${encodeURIComponent(text)}`} aria-label="Email">
          <Mail size={15} />
        </a>
        <button type="button" onClick={share} aria-label="More ways to share">
          <Share2 size={15} />
        </button>
      </div>
      <div className="et-inv-extra">
        <button type="button" onClick={() => copy("text")}>
          {copied === "text" ? <Check size={14} /> : <Copy size={14} />}
          {copied === "text" ? "Message copied" : "Copy message"}
        </button>
        {cardUrl && (
          <a href={cardUrl} download="etivio-invite.png">
            <Download size={14} />
            Download image
          </a>
        )}
      </div>
    </div>
  );
}
