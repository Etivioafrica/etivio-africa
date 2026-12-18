import { Suspense } from "react";
import { JsonLd, organization, website } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { sessionUser } from "@/lib/supabase/session";
import { AppShell, ShellSkeleton } from "@/components/shell/AppShell";
import { SiteChrome } from "../(home2)/SiteChrome";

// Marketplace and info pages (courses, products, cart, checkout, blog, help...). Signed-in people see them inside the
// app, like the rest of Etivio, so opening a course from Explore never drops them onto the website. Visitors get the
// homepage header and footer.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  const signedIn = !!(await sessionUser(await createClient()));
  if (signedIn) return <AppShell><div className="et-page et-public-in-app">{children}</div></AppShell>;
  return (
    <SiteChrome>
      <JsonLd data={[organization(), website()]} />
      {children}
    </SiteChrome>
  );
}
