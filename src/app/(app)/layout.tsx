import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/shell/AppShell";
import "./app.css";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s | Etivio" },
  robots: { index: false, follow: false },
};

// The signed-in app behaves like a phone app: no pinch zoom (fields are 16px on phones, so iOS doesn't zoom on focus).
export const viewport: Viewport = { themeColor: "#2563eb", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
