import { Suspense } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import "@/app/(app)/app.css";
import "./[role]/onboarding.css";

// Onboarding is its own full-screen flow: no dashboard sidebar, just the logo and a way out.
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="et-app is-light et-ob-shell">
      <header className="et-ob-top">
        {/* eslint-disable-next-line @next/next/no-img-element -- static logo */}
        <img src="/etiviologo.svg" alt="Etivio" className="et-ob-logo" />
        <Link href="/learn" className="et-btn et-btn-ghost et-btn-sm">
          <X size={14} /> Save and exit
        </Link>
      </header>
      <main className="et-ob-body">
        <Suspense fallback={<div className="et-skel" style={{ height: 480 }} />}>{children}</Suspense>
      </main>
    </div>
  );
}
