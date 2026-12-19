"use client";
import { METRICS } from "@/lib/charts-metrics";
import { useT } from "@/lib/i18n/client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  ClipboardCheck,
  BookOpen,
  FileText,
  LifeBuoy,
  MessagesSquare,
  MessageCircle,
  Newspaper,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Wallet,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogOut,
  Megaphone,
  MessageSquareText,
  Menu,
  Moon,
  Presentation,
  Route,
  CalendarDays,
  Search,
  Settings,
  Sun,
  UserRound,
  Users,
  X,
  type LucideIcon,
  Heart,
  Mail,
  FolderDown,
  Store,
  CalendarClock,
  ShoppingBasket,
  ToggleRight,
  TrendingUp,
  ChartSpline,
  Hammer,
  BookOpenText,
  HandCoins,
  Receipt,
  UsersRound,
  Target,
  Gift,
  Sparkles,
} from "lucide-react";
import { useTheme, writeTheme } from "@/lib/theme";
import { signOut } from "@/app/(app)/actions";
import { adminSignOut } from "@/app/admin/actions";
import { createClient } from "@/lib/supabase/client";
import TipLayer from "./TipLayer";
import { LowDataProvider } from "./LowData";
import { AiButton, AiWidget } from "./AiWidget";
import type { FeatureKey, FeatureMap } from "@/lib/features";
import { BadgeCelebration } from "@/components/dash/BadgeCelebration";
import { Onboarding } from "@/components/dash/Onboarding";
import { GuideTour } from "@/components/dash/GuideTour";
import { HeaderInbox, INBOX_COUNTS } from "./HeaderInbox";
import { PageTip } from "@/components/dash/PageTip";
import { OPEN_LEARNING_PREFS, openLearningPrefs, startTour, type GuideState } from "@/lib/guide";
import { loadOnboarding, type OnboardingAnswers } from "@/app/(app)/actions";
import { ROLE_LABELS, canAccess, canTeach, isCoach, isStaff, primaryRole, type AdminArea, type AppRole } from "@/lib/roles";
import { Avatar as PhotoAvatar } from "@/components/dash/Avatar";
import { CartButton } from "@/components/market/CartButton";
import { MobileSection, MobileFab, MobileTabBar, MobileTopBar, mobileTabs } from "./MobileChrome";

export type ShellUser = { id: string; name: string; email: string; roles: AppRole[]; avatarUrl: string | null; showTeach?: boolean };
type SubItem = { label: string; href: string; badge?: number; area?: AdminArea };
type Item = { label: string; href: string; icon: LucideIcon; exact?: boolean; badge?: number; area?: AdminArea; children?: SubItem[]; feature?: FeatureKey; also?: string[] };
type Group = { label: string; items: Item[] };

const account: Group = {
  label: "Account",
  items: [
    { label: "Profile", href: "/profile", icon: UserRound },
    { label: "Support", href: "/support", icon: LifeBuoy },
    { label: "Settings", href: "/settings", icon: Settings },
  ],
};

const adminNav = (roles: AppRole[], badges: Record<string, number>): Group[] =>
  (
    [
      // Content editors work from one short section; super admins already have the full Courses and Marketplace menus below.
      ...(roles.includes("content_editor") && !roles.includes("super_admin")
        ? ([
            {
              label: "Content",
              items: [
                { label: "Courses", href: "/admin/courses", icon: BookOpen, area: "content", children: [{ label: "All courses", href: "/admin/courses" }, { label: "New course", href: "/admin/courses/new" }] },
                { label: "Books and products", href: "/admin/marketplace", icon: Store, area: "content", children: [{ label: "All products", href: "/admin/marketplace" }, { label: "New product", href: "/admin/marketplace/new" }] },
                { label: "Quizzes", href: "/admin/courses/quizzes", icon: ClipboardCheck, area: "content" },
                { label: "Media", href: "/admin/media", icon: FileText, area: "content" },
              ],
            },
          ] satisfies Group[])
        : []),
      {
        label: "Panel",
        items: [
          { label: "Dashboard", href: "/admin", icon: LayoutDashboard, exact: true, area: "dashboard" },
          { label: "Announcements", href: "/admin/announcements", icon: Megaphone, area: "announcements" },
          { label: "Feedback", href: "/admin/feedback", icon: MessageSquareText, area: "feedback", badge: badges.feedback },
          {
            label: "Blog",
            href: "/admin/blog",
            icon: Newspaper,
            area: "blog",
            badge: badges.comments,
            children: [
              { label: "All posts", href: "/admin/blog" },
              { label: "New post", href: "/admin/blog/new" },
              { label: "Categories", href: "/admin/blog/categories" },
              { label: "Archives", href: "/admin/blog/archives" },
              { label: "Post metrics", href: "/admin/blog/metrics" },
              { label: "Comments", href: "/admin/blog/comments", badge: badges.comments },
              { label: "Curated", href: "/admin/blog/curated" },
            ],
          },
        ],
      },
      {
        label: "Manage",
        items: [
          {
            label: "Courses",
            href: "/admin/courses",
            icon: BookOpen,
            area: "courses",
            badge: badges.reviews,
            children: [
              { label: "All courses", href: "/admin/courses" },
              { label: "New course", href: "/admin/courses/new" },
              { label: "Categories", href: "/admin/courses/categories" },
              { label: "Students", href: "/admin/courses/students" },
              { label: "Enrollment", href: "/admin/courses/enrollment", area: "users" },
              { label: "Course metrics", href: "/admin/courses/metrics" },
              { label: "Quizzes", href: "/admin/courses/quizzes" },
              { label: "Reviews", href: "/admin/courses/reviews", badge: badges.reviews },
              { label: "Price requests", href: "/admin/courses/price-requests" },
              { label: "Certificates", href: "/admin/courses/certificates" },
              { label: "Student work", href: "/admin/courses/outcomes" },
              { label: "Trash", href: "/admin/courses/trash" },
              { label: "Media", href: "/admin/media" },
            ],
          },
          {
            label: "Marketplace",
            href: "/admin/marketplace",
            icon: Store,
            area: "marketplace",
            badge: (badges.products ?? 0) + (badges.productReviews ?? 0),
            children: [
              { label: "All products", href: "/admin/marketplace" },
              { label: "New product", href: "/admin/marketplace/new" },
              { label: "Needs review", href: "/admin/marketplace?status=pending", badge: badges.products },
              { label: "Listed courses", href: "/admin/marketplace?status=courses" },
              { label: "Orders", href: "/admin/marketplace/orders" },
              { label: "Product reviews", href: "/admin/marketplace/reviews", badge: badges.productReviews },
              { label: "Seller rewards", href: "/admin/marketplace/rewards" },
            ],
          },
          { label: "Group buys", href: "/admin/group-buys", icon: ShoppingBasket, area: "marketplace" },
          { label: "Documents", href: "/admin/documents", icon: FileText, area: "documents" },
          { label: "Communities", href: "/admin/communities", icon: UsersRound, area: "communities" },
          { label: "Coaching", href: "/admin/coaching", icon: CalendarClock, area: "coaching" },
          { label: "Events", href: "/admin/events", icon: CalendarDays, area: "events" },
          { label: "Projects", href: "/admin/projects", icon: Hammer, area: "coaching" },
        ],
      },
      {
        label: "Support",
        items: [
          { label: "Review queue", href: "/admin/review", icon: ClipboardCheck, area: "review", badge: badges.queue },
          { label: "Moderation", href: "/admin/moderation", icon: ShieldAlert, area: "moderation", badge: badges.moderation },
          { label: "Chats", href: "/admin/chats", icon: MessagesSquare, area: "chats", badge: badges.chats },
          // Questions from students on courses this account teaches (answered on the Teach side).
          { label: "Course messages", href: "/admin/course-messages", icon: MessageCircle, area: "chats" },
          {
            label: "Emails",
            href: "/admin/emails",
            icon: Mail,
            area: "emails",
            children: [
              { label: "Overview", href: "/admin/emails" },
              { label: "Templates", href: "/admin/emails/templates" },
              { label: "From the CEO", href: "/admin/emails/templates/ceo_letter" },
            ],
          },
        ],
      },
      {
        label: "People",
        items: [
          { label: "Team", href: "/admin/team", icon: ShieldCheck, area: "team" },
          {
            label: "Users",
            href: "/admin/users",
            icon: Users,
            area: "users",
            badge: badges.applications,
            children: [
              { label: "All users", href: "/admin/users" },
              { label: "Activity", href: "/admin/users/activity" },
            ],
          },
          { label: "User analytics", href: "/admin/users/analytics", icon: UserRound, area: "users" },
          { label: "Referrals", href: "/admin/referrals", icon: Gift, area: "financials" },
        ],
      },
      {
        label: "Analytics",
        items: [
          {
            label: "Charts",
            href: "/admin/charts",
            icon: ChartSpline,
            area: "financials",
            children: METRICS.filter((m) => m.group !== "Money").map((m) => ({ label: m.label, href: `/admin/charts/${m.key}` })),
          },
          { label: "Useful outcomes", href: "/admin/outcomes", icon: Target, area: "tracking" },
          { label: "Tracking", href: "/admin/tracking", icon: BarChart3, area: "tracking" },
          { label: "AI usage", href: "/admin/ai", icon: Sparkles, area: "tracking" },
          { label: "Searches", href: "/admin/searches", icon: Search, area: "tracking" },
        ],
      },
      {
        label: "Finance",
        items: [
          { label: "Wallets", href: "/admin/wallets", icon: Wallet, area: "financials" },
          {
            label: "Payouts",
            href: "/admin/financials/payouts",
            icon: HandCoins,
            area: "financials",
            badge: badges.payouts,
            children: [
              { label: "Overview", href: "/admin/financials/payouts" },
              { label: "Requests", href: "/admin/financials/payouts/requests", badge: badges.payouts },
              { label: "Failed", href: "/admin/financials/payouts/failed", badge: badges.payoutsFailed },
              { label: "Paid", href: "/admin/financials/payouts/paid" },
              { label: "All payouts", href: "/admin/financials/payouts/all" },
            ],
          },
          { label: "All payments", href: "/admin/financials/payments", icon: Receipt, area: "financials" },
          {
            label: "Finance analytics",
            href: "/admin/financials",
            icon: TrendingUp,
            area: "financials",
            children: [
              { label: "Overview", href: "/admin/financials" },
              ...METRICS.filter((m) => m.group === "Money").map((m) => ({ label: m.label, href: `/admin/charts/${m.key}` })),
            ],
          },
          { label: "Coupons", href: "/admin/coupons", icon: Tag, area: "coupons" },
        ],
      },
      {
        label: "System",
        items: [
          { label: "Settings", href: "/admin/settings", icon: Settings, area: "settings" },
          { label: "Features", href: "/admin/settings/features", icon: ToggleRight, area: "platform" },
        ],
      },
    ] satisfies Group[]
  )
    .map((g) => ({ ...g, items: g.items.filter((i) => canAccess(roles, i.area)).map((i: Item) => (i.children ? { ...i, children: i.children.filter((c) => !c.area || canAccess(roles, c.area)) } : i)) }))
    .filter((g) => g.items.length);

const learnNav: Group[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/learn", icon: LayoutDashboard, exact: true },
      { label: "Highway", href: "/highway", icon: Route, feature: "campus" },
      { label: "Events", href: "/events", icon: CalendarDays, feature: "events" },
      { label: "Announcements", href: "/learn/announcements", icon: Megaphone },
    ],
  },
  {
    label: "Learning",
    items: [
      { label: "My courses", href: "/learn/courses", icon: Library },
      { label: "Browse courses", href: "/learn/browse", icon: Compass },
      { label: "Library", href: "/learn/library", icon: FolderDown },
      { label: "Projects", href: "/learn/projects", icon: Hammer, also: ["/highway/teams"] },
      { label: "Playbook", href: "/highway/playbook", icon: BookOpenText, feature: "campus" },
      { label: "Saved", href: "/learn/saved", icon: Heart },
      { label: "Marketplace", href: "/learn/explore", icon: Store },
      { label: "Wallet", href: "/learn/wallet", icon: Wallet, feature: "wallet" },
      { label: "Invite friends", href: "/learn/invite", icon: Gift, feature: "referrals" },
      { label: "Messages", href: "/learn/messages", icon: MessagesSquare, feature: "messages" },
      { label: "Communities", href: "/communities", icon: Users, feature: "communities" },
      { label: "Coaching", href: "/learn/sessions", icon: CalendarClock, feature: "coaching" },
    ],
  },
  account,
];

const teachNav = (canTeach: boolean, coach: boolean): Group[] => [
  { label: "Overview", items: [{ label: "Dashboard", href: "/teach", icon: LayoutDashboard, exact: true }] },
  ...(canTeach
    ? [
        {
          label: "Create",
          items: [
            {
              label: "Courses",
              href: "/teach/courses",
              icon: BookOpen,
              children: [
                { label: "All courses", href: "/teach/courses" },
                { label: "New course", href: "/teach/courses/new" },
              ],
            },
            {
              label: "Marketplace",
              href: "/teach/products",
              icon: Store,
              children: [
                { label: "My products", href: "/teach/products" },
                { label: "New product", href: "/teach/products/new" },
                { label: "View marketplace", href: "/learn/explore" },
              ],
            },
            {
              label: "Students",
              href: "/teach/students",
              icon: Users,
              children: [
                { label: "All students", href: "/teach/students" },
                { label: "Add students", href: "/teach/students/add" },
                { label: "Enroll students", href: "/teach/students/enroll" },
              ],
            },
            { label: "Coupons", href: "/teach/coupons", icon: Tag },
            { label: "Projects", href: "/teach/projects", icon: Hammer },
            { label: "Messages", href: "/teach/messages", icon: MessagesSquare, feature: "messages" as const },
          ],
        },
      ]
    : []),
  ...(coach
    ? [
        {
          label: "Coaching",
          items: [
            {
              label: "Coaching",
              href: "/teach/coaching",
              icon: CalendarClock,
              feature: "coaching" as const,
              children: [
                { label: "Sessions", href: "/teach/coaching" },
                { label: "Hours", href: "/teach/coaching/hours" },
                { label: "Coach profile", href: "/teach/coaching/profile" },
              ],
            },
          ],
        },
      ]
    : []),
  ...(canTeach || coach ? [{ label: "Money", items: [{ label: "Earnings", href: "/teach/earnings", icon: Wallet }] }] : []),
  account,
];

function useOutside<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, close]);
  return ref;
}

export default function Shell({
  user,
  mode = "app",
  badges = {},
  unseenBadges = "",
  needsOnboarding = false,
  needsUsername = false,
  lastSide = "learn",
  features = {},
  guide: guideState = {},
  lowData = false,
  children,
}: {
  user: ShellUser;
  mode?: "app" | "admin";
  badges?: Record<string, number>;
  // Comma-joined ids of earned-but-uncelebrated badges, from the server layout.
  unseenBadges?: string;
  // Show the welcome guide (new learners, until finished or skipped).
  needsOnboarding?: boolean;
  // No username yet: the guide opens on "Choose your username" (on its own for people who already did the guide).
  needsUsername?: boolean;
  // Learn or Teach, whichever the person used last (cookie). Shared pages like Settings keep that sidebar.
  lastSide?: "learn" | "teach";
  // Features this person can use (Settings → Features). Anything missing counts as on.
  features?: Partial<FeatureMap>;
  // Learner guides: tour done, dismissed page tips (profiles.guide_state).
  guide?: GuideState;
  // Data saver (cookie): feeds show tap-to-load placeholders instead of pictures and videos.
  lowData?: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const pathname = usePathname();
  const admin = mode === "admin";
  const { light } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  // Captured once: stays open through the guide's final screen even after the server marks it done.
  const [guide] = useState({ questions: needsOnboarding, username: needsUsername });
  const [guideOpen, setGuideOpen] = useState(needsOnboarding || needsUsername);
  // Reopened later to change goals, topics, level or time: holds their current answers.
  const [prefs, setPrefs] = useState<OnboardingAnswers | null>(null);
  useEffect(() => {
    const open = () => loadOnboarding().then(setPrefs, () => undefined);
    window.addEventListener(OPEN_LEARNING_PREFS, open);
    return () => window.removeEventListener(OPEN_LEARNING_PREFS, open);
  }, []);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState({ messages: 0, teach: 0, support: 0 });
  useEffect(() => {
    const on = (e: Event) => setUnread((e as CustomEvent<{ messages: number; teach: number; support: number }>).detail);
    window.addEventListener(INBOX_COUNTS, on);
    return () => window.removeEventListener(INBOX_COUNTS, on);
  }, []);
  const [search, setSearch] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const profileRef = useOutside<HTMLDivElement>(profileOpen, () => setProfileOpen(false));
  const userRef = useOutside<HTMLDivElement>(userOpen, () => setUserOpen(false));
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCollapsed(false);
        setTimeout(() => searchRef.current?.focus(), 0);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // Page views feed admin tracking. Admin pages aren't tracked, and the same page isn't sent again
  // within 10 minutes (the database skips those too) to keep the table small.
  useEffect(() => {
    if (admin) return;
    try {
      const seen = JSON.parse(sessionStorage.getItem("et-views") ?? "{}") as Record<string, number>;
      if (Date.now() - (seen[pathname] ?? 0) < 10 * 60_000) return;
      seen[pathname] = Date.now();
      sessionStorage.setItem("et-views", JSON.stringify(seen));
    } catch {}
    createClient()
      .from("activity_events")
      .insert({ user_id: user.id, type: "page_view", path: pathname })
      .then(() => {});
  }, [admin, pathname, user.id]);

  // /teach and /learn pages set the side; shared pages (Settings, Profile, Support) keep the one used last.
  // The marketplace (/learn/explore) is reached from both sides, so it keeps whichever side you came from.
  const sharedMarket = pathname === "/learn/explore" || pathname.startsWith("/learn/explore/");
  const routeSide = sharedMarket ? null : pathname.startsWith("/teach") ? "teach" : pathname.startsWith("/learn") ? "learn" : null;
  const [side, setSide] = useState(lastSide);
  if (routeSide && routeSide !== side) setSide(routeSide);
  useEffect(() => {
    if (routeSide) document.cookie = `et-side=${routeSide}; path=/; max-age=31536000; samesite=lax`;
  }, [routeSide]);
  const teachMode = routeSide === "teach" || (!routeSide && side === "teach" && !!user.showTeach);
  const groups = (admin ? adminNav(user.roles, badges) : teachMode ? teachNav(canTeach(user.roles), isCoach(user.roles)) : learnNav)
    .map((g) => ({
      ...g,
      items: g.items
        .filter((i) => !i.feature || features[i.feature] !== false)
        // Unread tutor chats on Messages, unread support replies on Support; kept live by the header's messages menu.
        .map((i) => {
          if (admin) return i.href === "/teach/messages" && unread.teach ? { ...i, badge: unread.teach } : i;
          const n = i.href === "/learn/messages" ? unread.messages : i.href === "/teach/messages" ? unread.teach : i.href === "/support" ? unread.support : 0;
          return n ? { ...i, badge: n } : i;
        }),
    }))
    .filter((g) => g.items.length);
  const under = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  const matches = (i: Item) => (i.exact ? pathname === i.href : under(i.href)) || !!i.also?.some(under);
  const flat = groups.flatMap((g) => g.items);
  // When two links match (one nested under the other), only the more specific one lights up.
  const isActive = (i: Item) => matches(i) && !flat.some((o) => o !== i && o.href.length > i.href.length && o.href.startsWith(`${i.href}/`) && matches(o));
  const results = search ? flat.filter((i) => t(i.label).toLowerCase().includes(search.toLowerCase())) : null;

  const tabs = mobileTabs({ teach: teachMode, canTeach: canTeach(user.roles), coach: isCoach(user.roles), features });
  const display = user.name || user.email;
  const first = display.split(/[\s@]/)[0];
  const initial = display.charAt(0).toUpperCase();

  return (
    <div className={`et-app${light ? " is-light" : ""}${collapsed ? " is-collapsed" : ""}${admin ? "" : " is-phone-app"}${lowData ? " is-lowdata" : ""}`}>
      {mobileOpen && <button className="et-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
      <aside
        className={`et-sidebar${mobileOpen ? " is-open" : ""}`}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setMobileOpen(false);
        }}
      >
        <div className="et-sidebar-top">
          <Link href={admin ? "/admin" : "/learn"} className="et-brand" title="Etivio">
            <img src="/etivio-mark.svg" alt="" className="et-brand-mark" />
            <span className="et-brand-text">
              <img src="/etiviologo.svg" alt="Etivio" className="et-brand-logo" />
              <small>{admin ? ROLE_LABELS[primaryRole(user.roles)] : teachMode ? t("Create") : t("Learn")}</small>
            </span>
          </Link>
          <button
            className="et-icon-btn et-collapse"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? t("Expand sidebar") : t("Collapse sidebar")}
          >
            {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
          </button>
          <button className="et-icon-btn et-mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <nav className="et-nav" aria-label="Dashboard navigation">
          {!admin && user.showTeach && <div className="et-switch" role="tablist" aria-label="Switch dashboard">
            <Link href="/learn" role="tab" aria-selected={!teachMode} className={teachMode ? "" : "is-on"}>
              <GraduationCap size={13} />
              Learn
            </Link>
            <Link href="/teach" role="tab" aria-selected={teachMode} className={teachMode ? "is-on" : ""}>
              <Presentation size={13} />
              Create
            </Link>
          </div>}
          <div className="et-search" data-tour="search">
            <Search size={14} />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search menu…")}
              aria-label={t("Search menu")}
            />
            <kbd>⌘K</kbd>
          </div>
          {results
            ? results.length
              ? results.map((i) => <NavLink key={i.href} item={i} active={isActive(i)} />)
              : <p className="et-nav-empty">No results</p>
            : groups.map((g, gi) => (
                <div key={g.label} className="et-nav-group">
                  {gi > 0 && <p className="et-nav-label">{t(g.label)}</p>}
                  {g.items.map((i) =>
                    i.children ? (
                      <NavGroup key={i.href} item={i} active={isActive(i)} pathname={pathname} />
                    ) : (
                      <NavLink key={i.href} item={i} active={isActive(i)} />
                    ),
                  )}
                </div>
              ))}
        </nav>

        <div className="et-sidebar-foot" ref={userRef}>
          <button className="et-user" onClick={() => setUserOpen((v) => !v)}>
            <Avatar user={user} initial={initial} />
            <span className="et-user-text">
              <strong>{user.name || t("Your account")}</strong>
              <small>{user.email}</small>
            </span>
            <ChevronDown size={13} className={`et-chev${userOpen ? " is-open" : ""}`} />
          </button>
          {userOpen && (
            <div className="et-menu et-menu-up">
              <MenuBody user={user} initial={initial} admin={admin} close={() => setUserOpen(false)} />
            </div>
          )}
        </div>
      </aside>

      <div className="et-body">
        {!admin && <MobileTopBar pathname={pathname} tabs={tabs} user={{ name: display, avatarUrl: user.avatarUrl, initial }} features={features} />}
        <header className="et-header">
          <div className="et-header-left">
            <button className="et-icon-btn et-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu size={18} />
            </button>
            <p>
              Welcome back, <span>{first}</span>
            </p>
            {!admin && (
              <form action="/search" className="et-header-search" role="search">
                <Search size={15} />
                <input type="search" name="q" placeholder={t("Search Etivio")} aria-label={t("Search Etivio")} />
              </form>
            )}
          </div>
          <div className="et-header-right">
            {!admin && <CartButton />}
            {!admin && features.ai_assistant !== false && <AiButton />}
            <HeaderInbox userId={user.id} messagesOn={admin || features.messages !== false} staff={admin} />
            <button
              className="et-icon-btn"
              onClick={() => writeTheme(!light)}
              aria-label={light ? t("Switch to dark mode") : t("Switch to light mode")}
              data-tip={light ? t("Dark mode") : t("Light mode")}
            >
              {light ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <span className="et-header-divider" />
            <div className="et-profile" ref={profileRef}>
              <button className="et-profile-btn" onClick={() => setProfileOpen((v) => !v)} aria-label="Account menu" data-tour="account">
                <Avatar user={user} initial={initial} />
                <ChevronDown size={13} className={`et-chev${profileOpen ? " is-open" : ""}`} />
              </button>
              {profileOpen && (
                <div className="et-menu et-menu-down">
                  <MenuBody user={user} initial={initial} admin={admin} close={() => setProfileOpen(false)} />
                </div>
              )}
            </div>
          </div>
        </header>
        <main className={`et-main${admin ? "" : " has-bottom-nav"}`}>
          {!admin && <MobileSection pathname={pathname} features={features} />}
          {!admin && !teachMode && !guideOpen && guideState.tour && <PageTip key={pathname} pathname={pathname} dismissed={guideState.tips ?? []} />}
          <LowDataProvider on={lowData}>{children}</LowDataProvider>
        </main>
        {!admin && <MobileTabBar pathname={pathname} tabs={tabs} />}
        {!admin && <MobileFab pathname={pathname} features={features} />}
        <TipLayer />
        {!admin && features.ai_assistant !== false && <AiWidget name={display} />}
        {!admin && guideOpen && <Onboarding name={user.name || user.email} askUsername={guide.username} askQuestions={guide.questions} onClosed={() => setGuideOpen(false)} />}
        {!admin && !guideOpen && prefs && <Onboarding name={user.name || user.email} askUsername={false} askQuestions initial={prefs} onClosed={() => setPrefs(null)} />}
        {/* Badge celebrations wait until the welcome guide is out of the way. */}
        {!admin && !guideOpen && <BadgeCelebration trigger={unseenBadges} />}
        {/* The tour starts once the welcome guide is closed, the first time only; replays come from the account menu. */}
        {!admin && !guideOpen && <GuideTour autoStart={!guideState.tour && !teachMode} features={features} />}
      </div>
    </div>
  );
}

function NavLink({ item, active }: { item: Item; active: boolean }) {
  const t = useT();
  const Icon = item.icon;
  return (
    <Link href={item.href} title={t(item.label)} className={`et-nav-item${active ? " is-active" : ""}`} data-tour={item.href}>
      <Icon size={17} strokeWidth={1.8} />
      <span className="et-nav-text">{t(item.label)}</span>
      {item.badge ? <span className="et-count">{item.badge}</span> : null}
    </Link>
  );
}

// A nav item with a dropdown of sub-pages (Blog). Opens by itself while you're inside that section.
function NavGroup({ item, active, pathname }: { item: Item; active: boolean; pathname: string }) {
  const t = useT();
  const [open, setOpen] = useState(active);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setOpen(true);
  }
  const Icon = item.icon;
  return (
    <div className="et-nav-tree">
      <button type="button" title={t(item.label)} className={`et-nav-item${active ? " is-open" : ""}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon size={17} strokeWidth={1.8} />
        <span className="et-nav-text">{t(item.label)}</span>
        {item.badge && !open ? <span className="et-count">{item.badge}</span> : null}
        <ChevronDown size={13} className={`et-nav-chev${open ? " is-open" : ""}`} />
      </button>
      {open && (
        <Suspense fallback={null}>
          <NavSub item={item} pathname={pathname} />
        </Suspense>
      )}
    </div>
  );
}

// Sub-links can point at a filtered view of the same page ("/admin/marketplace?status=pending"), so the query string
// decides which one is lit: the filtered link when its filter is on, the plain link only when no sibling's filter is.
function NavSub({ item, pathname }: { item: Item; pathname: string }) {
  const t = useT();
  const params = useSearchParams();
  const kids = item.children!.map((c) => {
    const [path, query = ""] = c.href.split("?");
    const want = [...new URLSearchParams(query)];
    return { c, path, filtered: want.length > 0, hit: pathname === path && want.every(([k, v]) => params.get(k) === v) };
  });
  return (
    <div className="et-nav-sub">
      {kids.map(({ c, path, filtered, hit }) => {
        const on = filtered
          ? hit
          : (pathname === path && !kids.some((o) => o.filtered && o.path === path && o.hit)) ||
            (path !== item.href && pathname.startsWith(`${path}/`) && !kids.some((o) => o.path.length > path.length && (pathname === o.path || pathname.startsWith(`${o.path}/`)))) ||
            (path === item.href && new RegExp(`^${item.href}/[0-9a-f-]{36}(/|$)`).test(pathname));
        return (
          <Link key={c.href} href={c.href} className={on ? "is-active" : ""} aria-current={on ? "page" : undefined}>
            {t(c.label)}
            {c.badge ? <span className="et-count">{c.badge}</span> : null}
          </Link>
        );
      })}
    </div>
  );
}

function Avatar({ user, initial, size }: { user: ShellUser; initial: string; size?: "lg" }) {
  return <PhotoAvatar src={user.avatarUrl} initial={initial} seed={user.name || user.email} className={`et-avatar${size ? ` et-avatar-${size}` : ""}`} />;
}

function MenuBody({ user, initial, admin, close }: { user: ShellUser; initial: string; admin: boolean; close: () => void }) {
  const t = useT();
  return (
    <>
      <div className="et-menu-head">
        <Avatar user={user} initial={initial} size="lg" />
        <div>
          <strong>{user.name || t("Your account")}</strong>
          <small>{user.email}</small>
          {user.roles.some((r) => r !== "student") && <em>{user.roles.filter((r) => r !== "student").map((r) => ROLE_LABELS[r]).join(" · ")}</em>}
        </div>
      </div>
      {!admin && (
        <Link href="/profile" onClick={close} className="et-menu-item">
          <UserRound size={16} />
          {t("Your profile")}
        </Link>
      )}
      {!admin && (
        <button
          type="button"
          className="et-menu-item"
          onClick={() => {
            close();
            startTour();
          }}
        >
          <Compass size={16} />
          {t("Take the tour")}
        </button>
      )}
      {!admin && (
        <button
          type="button"
          className="et-menu-item"
          onClick={() => {
            close();
            openLearningPrefs();
          }}
        >
          <Target size={16} />
          {t("Update learning goals")}
        </button>
      )}
      <Link href={admin ? "/admin/settings" : "/settings"} onClick={close} className="et-menu-item">
        <Settings size={16} />
        {t("Settings")}
      </Link>
      {admin ? (
        <Link href="/learn" onClick={close} className="et-menu-item">
          <GraduationCap size={16} />
          {t("Open learner app")}
        </Link>
      ) : (
        isStaff(user.roles) && (
          <Link href="/admin" onClick={close} className="et-menu-item">
            <ShieldCheck size={16} />
            {t("Admin dashboard")}
          </Link>
        )
      )}
      <div className="et-menu-sep" />
      <form action={admin ? adminSignOut : signOut}>
        <button type="submit" className="et-menu-item et-menu-danger">
          <LogOut size={16} />
          {t("Sign out")}
        </button>
      </form>
    </>
  );
}
