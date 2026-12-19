"use client";

import { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, PlayCircle } from "lucide-react";

// Data saver (roadmap step 9). The choice is a cookie the server reads (AppShell), so pictures and videos in feeds
// are not even requested until someone taps them. Off by default.

export const LOW_DATA_COOKIE = "et-lowdata";

const LowDataContext = createContext(false);

export function LowDataProvider({ on, children }: { on: boolean; children: React.ReactNode }) {
  return <LowDataContext.Provider value={on}>{children}</LowDataContext.Provider>;
}

export const useLowData = () => useContext(LowDataContext);

// Shows a tap-to-load placeholder instead of the media while data saver is on.
export function Deferred({ kind = "image", children }: { kind?: "image" | "video"; children: React.ReactNode }) {
  const low = useLowData();
  const [shown, setShown] = useState(false);
  if (!low || shown) return <>{children}</>;
  return (
    <button
      type="button"
      className="et-deferred"
      onClick={(e) => {
        // Inside a link card or a post that opens on click: only reveal the media.
        e.preventDefault();
        e.stopPropagation();
        setShown(true);
      }}
    >
      {kind === "video" ? <PlayCircle size={18} /> : <ImageIcon size={18} />}
      {kind === "video" ? "Load video" : "Show image"}
      <small>Data saver is on</small>
    </button>
  );
}

// The Settings switch. Writes the cookie for a year and refreshes so the server renders the lighter pages.
export function DataSaverToggle({ on }: { on: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(on);
  return (
    <label className="et-inline" style={{ gap: 10 }}>
      <input
        type="checkbox"
        role="switch"
        className="et-toggle"
        checked={value}
        onChange={(e) => {
          const next = e.target.checked;
          setValue(next);
          document.cookie = `${LOW_DATA_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
      />
      <span>{value ? "On" : "Off"}</span>
    </label>
  );
}
