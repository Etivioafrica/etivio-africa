import "../(app)/app.css";
import "./home2.css";
import { Home2Nav } from "./Home2Nav";
import { SiteFooter } from "./SiteFooter";
import { hand, serif } from "./fonts";
import { Suspense } from "react";
import { ChatGate } from "@/components/feedback/ChatGate";

// Homepage header and footer around pages built from the dashboard card styles
// (marketplace, profiles, blog, help, legal, 404). Fixed to light to match the homepage.
export function SiteChrome({ children, bodyClass = "" }: { children: React.ReactNode; bodyClass?: string }) {
  return (
    <div className={`et-h2 ${hand.variable} ${serif.variable}`}>
      <Home2Nav />
      <div className={`et-app et-public is-light et-site-body ${bodyClass}`}>
        <main className="et-public-main">{children}</main>
      </div>
      <SiteFooter />
      <Suspense fallback={null}>
        <ChatGate />
      </Suspense>
    </div>
  );
}
