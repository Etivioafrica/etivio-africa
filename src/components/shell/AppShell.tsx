import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import Shell from "@/components/shell/Shell";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { showsTeach } from "@/lib/roles";
import { featuresFor } from "@/lib/data/features";
import { getGuideState } from "@/lib/data/guide";
import { I18nProvider } from "@/lib/i18n/client";
import { DEFAULT_LOCALE, LANG_COOKIE, SUGGEST_LOCALES, isLocale, suggestLocale } from "@/lib/i18n/config";
import { LanguagePrompt } from "@/components/shell/LanguagePrompt";
import { dictFor } from "@/lib/i18n/server";
import "@/app/(app)/app.css";

// The signed-in app frame (sidebar + top bar). Used by the app and by shared pages (public profiles) when the
// visitor is signed in, so they stay inside the app instead of getting the website header and footer.
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthedShell>{children}</AuthedShell>
    </Suspense>
  );
}

async function AuthedShell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  // Re-read whenever the layout re-renders (full loads and refresh() after actions), so a badge earned
  // without a navigation still triggers the celebration.
  const supabase = await createClient();
  const [{ data: unseen }, jar, features, guide] = await Promise.all([
    supabase
      .from("user_badges")
      .select("badge_id")
      .eq("user_id", user.id)
      .is("seen_at", null),
    cookies(),
    featuresFor(user.roles),
    getGuideState(user.id),
  ]);
  const lang = jar.get(LANG_COOKIE)?.value;
  const locale = isLocale(lang) ? lang : DEFAULT_LOCALE;
  // No language picked yet: maybe offer one (only languages whose main screens are translated).
  let suggest = null;
  if (!lang) {
    const h = await headers();
    const s = suggestLocale(h.get("accept-language"), h.get("x-vercel-ip-country"));
    suggest = s && SUGGEST_LOCALES.includes(s) ? s : null;
  }
  return (
    <I18nProvider locale={locale} dict={dictFor(locale)}>
      <Shell
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          roles: user.roles,
          avatarUrl: user.avatarUrl,
          showTeach: showsTeach(user.roles, user.tutorApplication),
        }}
        needsOnboarding={user.needsOnboarding}
        needsUsername={!user.username}
        lastSide={jar.get("et-side")?.value === "teach" ? "teach" : "learn"}
        lowData={jar.get("et-lowdata")?.value === "1"}
        features={features}
        unseenBadges={(unseen ?? []).map((b) => b.badge_id).join(",")}
        guide={guide}
      >
        {children}
      </Shell>
    </I18nProvider>
  );
}

export function ShellSkeleton() {
  return (
    <div className="et-app is-light">
      <aside className="et-sidebar et-hide-sm">
        <div className="et-sidebar-top">
          <img src="/etiviologo.svg" alt="Etivio" className="et-brand-logo" />
        </div>
        <div className="et-nav">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="et-skel"
              style={{ height: 34, marginBottom: 6 }}
            />
          ))}
        </div>
      </aside>
      <div className="et-body">
        <header className="et-header" />
        <main className="et-main">
          <div className="et-page">
            <div className="et-skel" style={{ height: 44, width: 260 }} />
            <div className="et-stats">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="et-skel" style={{ height: 96 }} />
              ))}
            </div>
            <div className="et-skel" style={{ height: 280 }} />
          </div>
        </main>
      </div>
    </div>
  );
}
