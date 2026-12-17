import { Suspense } from "react";
import { JsonLd, organization, website } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { sessionUser } from "@/lib/supabase/session";
import { AppShell, ShellSkeleton } from "@/components/shell/AppShell";
import { SiteChrome } from "../(home2)/SiteChrome";

// Public profiles (/@username): signed-in people see them inside the app; visitors get the homepage header and footer.
export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  const signedIn = !!(await sessionUser(await createClient()));
  if (signedIn) return <AppShell><div className="et-page">{children}</div></AppShell>;
  return (
    <SiteChrome>
      <JsonLd data={[organization(), website()]} />
      {children}
    </SiteChrome>
  );
}
