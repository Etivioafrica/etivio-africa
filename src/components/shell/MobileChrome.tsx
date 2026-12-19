"use client";
import { useEffect, useState } from "react";
import { OPEN_AI } from "./AiWidget";
import { useT } from "@/lib/i18n/client";
import { AiAvatar } from "@/components/learn/AiAvatar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Search, PenLine, Plus, BookOpen, ChevronLeft, Compass, House, Inbox, LayoutDashboard, Library, Route, UserRound, Users, Wallet, type LucideIcon } from "lucide-react";
import { Avatar as PhotoAvatar } from "@/components/dash/Avatar";
import type { FeatureMap } from "@/lib/features";
import "./mobile-app.css";

// The phone app (under 860px): a slim top bar, a big title with section switches on the main screens, and five tabs
// at the bottom. No sidebar. Desktop keeps the sidebar layout; Shell renders both and CSS shows the right one.

type Tab = { label: string; href: string; icon: LucideIcon; match: (p: string) => boolean };
type Segment = { label: string; href: string; match: (p: string) => boolean };
type Section = { title: string; match: (p: string) => boolean; segments?: Segment[] };

// True while the on-screen keyboard is up: a text field has focus AND the visible area has shrunk. The tab bar and +
// button step aside then, instead of riding up above the keyboard. Focus alone isn't enough: iOS keeps a field focused
// after its keyboard or a dropdown's picker is dismissed, which used to leave the tabs hidden until another tap.
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const field = (el: Element | null) =>
      !!el && (el.matches("textarea,[contenteditable='true']") || (el.matches("input") && !/^(checkbox|radio|button|submit|reset|range|file|color|image)$/i.test((el as HTMLInputElement).type)));
    const vv = window.visualViewport;
    const keyboard = () => !vv || window.innerHeight - vv.height > 120;
    const sync = () => setTyping(field(document.activeElement) && keyboard());
    const later = () => setTimeout(sync, 60);
    document.addEventListener("focusin", later);
    document.addEventListener("focusout", later);
    vv?.addEventListener("resize", sync);
    return () => {
      document.removeEventListener("focusin", later);
      document.removeEventListener("focusout", later);
      vv?.removeEventListener("resize", sync);
    };
  }, []);
  return typing;
}

const starts = (p: string, ...prefixes: string[]) => prefixes.some((x) => p === x || p.startsWith(`${x}/`));

// Highway takes the fourth tab; Messages and Announcements then live on the Me screen. With Highway off, it's Inbox again.
const learnTabs = (inbox: string, campus: boolean): Tab[] => [
  { label: "Home", href: "/learn", icon: House, match: (p) => p === "/learn" },
  { label: "Learn", href: "/learn/courses", icon: BookOpen, match: (p) => starts(p, "/learn/courses", "/learn/browse", "/learn/library", "/learn/saved") },
  { label: "Explore", href: "/learn/explore", icon: Compass, match: (p) => starts(p, "/learn/explore") },
  campus
    ? { label: "Highway", href: "/highway", icon: Route, match: (p) => starts(p, "/highway") }
    : { label: "Inbox", href: inbox, icon: Inbox, match: (p) => starts(p, "/learn/messages", "/learn/announcements") },
  {
    label: "Me",
    href: "/me",
    icon: UserRound,
    match: (p) => (starts(p, "/me", "/profile", "/settings", "/support", "/learn/wallet", "/learn/invite", "/learn/sessions", "/communities") || (campus && starts(p, "/learn/messages", "/learn/announcements"))),
  },
];

const teachTabs = (canTeach: boolean, coach: boolean, messages: boolean): Tab[] => [
  { label: "Home", href: "/teach", icon: LayoutDashboard, match: (p) => p === "/teach" },
  ...(canTeach
    ? [
        { label: "Courses", href: "/teach/courses", icon: BookOpen, match: (p: string) => starts(p, "/teach/courses", "/teach/products") },
        { label: "Students", href: "/teach/students", icon: Users, match: (p: string) => starts(p, "/teach/students") },
      ]
    : []),
  ...(coach ? [{ label: "Coaching", href: "/teach/coaching", icon: Library, match: (p: string) => starts(p, "/teach/coaching") }] : []),
  ...(messages && canTeach ? [{ label: "Inbox", href: "/teach/messages", icon: Inbox, match: (p: string) => starts(p, "/teach/messages") }] : [{ label: "Earnings", href: "/teach/earnings", icon: Wallet, match: (p: string) => starts(p, "/teach/earnings") }]),
  { label: "Me", href: "/me", icon: UserRound, match: (p) => starts(p, "/me", "/profile", "/settings", "/support") },
];

const sections = (messages: boolean): Section[] => [
  {
    title: "Learn",
    match: (p) => ["/learn/courses", "/learn/browse", "/learn/library", "/learn/saved"].includes(p),
    segments: [
      { label: "My courses", href: "/learn/courses", match: (p) => p === "/learn/courses" },
      { label: "Browse", href: "/learn/browse", match: (p) => p === "/learn/browse" },
      { label: "Library", href: "/learn/library", match: (p) => p === "/learn/library" },
      { label: "Saved", href: "/learn/saved", match: (p) => p === "/learn/saved" },
    ],
  },
  { title: "Explore", match: (p) => p === "/learn/explore" },
  { title: "Highway", match: (p) => p === "/highway" },
  {
    title: "Inbox",
    match: (p) => p === "/learn/messages" || p === "/learn/announcements",
    segments: messages
      ? [
          { label: "Messages", href: "/learn/messages", match: (p) => p === "/learn/messages" },
          { label: "Announcements", href: "/learn/announcements", match: (p) => p === "/learn/announcements" },
        ]
      : undefined,
  },
  {
    title: "Courses",
    match: (p) => p === "/teach/courses" || p === "/teach/products",
    segments: [
      { label: "Courses", href: "/teach/courses", match: (p) => p === "/teach/courses" },
      { label: "Products", href: "/teach/products", match: (p) => p === "/teach/products" },
    ],
  },
];

// Screens a tab opens (no back arrow). Everything else is a pushed screen with a back arrow.
const rootPaths = ["/learn", "/teach", "/me", "/highway", "/learn/explore", "/learn/courses", "/learn/browse", "/learn/library", "/learn/saved", "/learn/messages", "/learn/announcements", "/teach/courses", "/teach/products", "/teach/students", "/teach/messages", "/teach/coaching", "/teach/earnings"];

export function mobileTabs({ teach, canTeach, coach, features }: { teach: boolean; canTeach: boolean; coach: boolean; features: Partial<FeatureMap> }) {
  const messages = features.messages !== false;
  return teach ? teachTabs(canTeach, coach, messages) : learnTabs(messages ? "/learn/messages" : "/learn/announcements", features.campus !== false);
}

// Highway listens for this to open its composer (see campus/Composer.tsx, OPEN_EVENT).
const CAMPUS_COMPOSE = "et-campus-compose";

// The phone's floating + button, above the tab bar like X's post button. Tapping it fans out the two things you
// start from anywhere: a Highway post and a chat with Etivio AI.
export function MobileFab({ pathname, features }: { pathname: string; features: Partial<FeatureMap> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const typing = useTyping();
  const ai = features.ai_assistant !== false;
  const campus = features.campus !== false;
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  // Not on chat or support screens: the button would sit on top of the message box, its fields and its Send button.
  if ((!ai && !campus) || /\/(messages|support)(\/|$)/.test(pathname)) return null;

  const post = () => {
    setOpen(false);
    if (pathname === "/highway") window.dispatchEvent(new CustomEvent(CAMPUS_COMPOSE, { detail: { text: "" } }));
    else router.push("/highway?compose=1");
  };
  const askAi = () => {
    setOpen(false);
    window.dispatchEvent(new Event(OPEN_AI));
  };

  return (
    <>
      {open && <div className="et-mfab-scrim" onClick={() => setOpen(false)} aria-hidden />}
      <div className={`et-mfab${open ? " is-open" : ""}${typing ? " is-hidden" : ""}`}>
        {open && (
          <div className="et-mfab-menu" role="menu">
            {campus && (
              <button type="button" role="menuitem" onClick={post}>
                <span>New post</span>
                <i className="is-post">
                  <PenLine size={19} />
                </i>
              </button>
            )}
            {ai && (
              <button type="button" role="menuitem" onClick={askAi}>
                <span>Ask Etivio AI</span>
                <i className="is-ai">
                  <AiAvatar size={30} />
                </i>
              </button>
            )}
          </div>
        )}
        <button type="button" className="et-mfab-btn" onClick={() => setOpen(!open)} aria-label={open ? "Close" : "Create"} aria-expanded={open}>
          <Plus size={26} strokeWidth={2.4} />
        </button>
      </div>
    </>
  );
}

export function MobileTabBar({ pathname, tabs }: { pathname: string; tabs: Tab[] }) {
  const t = useT();
  const typing = useTyping();
  // Inside one conversation the message box is the bottom of the screen, as in other chat apps; the top bar's arrow is the way out.
  const chat = /^\/(learn|teach)\/messages\/[^/]+/.test(pathname);
  // The tapped tab lights up at once instead of waiting for the next screen to load. It clears as soon as the route changes.
  const [tapped, setTapped] = useState<{ label: string; from: string } | null>(null);
  if (tapped && tapped.from !== pathname) setTapped(null);
  return (
    <div className={`et-mdock${typing || chat ? " is-hidden" : ""}${chat ? " is-conv" : ""}`}>
    <nav className="et-mtabs" aria-label="Main" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
      {tabs.map(({ label, href, icon: Icon, match }) => {
        const on = tapped ? tapped.label === label : match(pathname);
        return (
          <Link
            key={label}
            href={href}
            className={on ? "is-active" : undefined}
            aria-current={on ? "page" : undefined}
            data-tour={href}
            onClick={() => !match(pathname) && setTapped({ label, from: pathname })}
          >
            <Icon size={23} strokeWidth={on ? 2.2 : 1.7} />
            <span>{t(label)}</span>
          </Link>
        );
      })}
    </nav>
    </div>
  );
}

// Top bar: back arrow on pushed screens, a small title that fades in once the big title scrolls away, and on Home the
// logo with Inbox and your photo.
export function MobileTopBar({
  pathname,
  tabs,
  user,
  features,
}: {
  pathname: string;
  tabs: Tab[];
  user: { name: string; avatarUrl: string | null; initial: string };
  features: Partial<FeatureMap>;
}) {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [title, setTitle] = useState("");
  const home = pathname === "/learn" || pathname === "/teach";
  const root = rootPaths.includes(pathname);
  const section = sections(features.messages !== false).find((s) => s.match(pathname));

  // Lets the CSS know Home is the open screen (blue page, no top bar); see globals.css and mobile-app.css.
  useEffect(() => {
    if (!home) return;
    document.documentElement.dataset.phoneHome = "";
    return () => {
      delete document.documentElement.dataset.phoneHome;
    };
  }, [home]);

  useEffect(() => {
    const main = document.querySelector(".et-main");
    if (!main) return;
    const onScroll = () => setScrolled(main.scrollTop > 56);
    onScroll();
    main.addEventListener("scroll", onScroll, { passive: true });
    // The screen's own heading becomes the small title. Watched, because the new page can render after this runs.
    const read = () => {
      setTitle(section?.title ?? main.querySelector(":is(.et-page-head,.et-tab-head) h1")?.textContent ?? "");
      // A tab strip wider than the screen scrolls; bring the open tab into view so the strip shows where you are.
      // Only the strip moves sideways; the page itself stays put.
      const on = main.querySelector<HTMLElement>(":is(.et-seg,.et-mseg) .is-on");
      const strip = on?.parentElement;
      if (on && strip) strip.scrollLeft += on.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - on.offsetWidth) / 2;
    };
    read();
    // Many DOM changes land per navigation; read the screen once per frame, not once per change.
    let frame = 0;
    const watch = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), read()));
    });
    watch.observe(main, { childList: true, subtree: true });
    const stop = setTimeout(() => watch.disconnect(), 4000);
    return () => {
      main.removeEventListener("scroll", onScroll);
      watch.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(stop);
    };
  }, [pathname, section?.title]);

  const back = () => {
    if (window.history.length > 1) router.back();
    else router.push(tabs.find((t) => t.match(pathname))?.href ?? tabs[0].href);
  };

  return (
    <header className={`et-mtop${scrolled ? " is-scrolled" : ""}${root && !home ? " is-root" : ""}`}>
      <div className="et-mtop-side">
        {home ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/etiviologo.svg" alt="Etivio" className="et-mtop-logo" />
        ) : !root ? (
          <button type="button" className="et-mtop-back" onClick={back} aria-label="Back">
            <ChevronLeft size={26} strokeWidth={2.2} />
          </button>
        ) : null}
      </div>
      <b className={`et-mtop-title${scrolled || (!root && !home) ? " is-on" : ""}`}>{home ? "" : title}</b>
      <div className="et-mtop-side is-right">
        {home && (
          <>
            <Link href="/search" className="et-mtop-icon" aria-label="Search">
              <Search size={21} />
            </Link>
            <Link href={tabs.find((t) => t.label === "Inbox")?.href ?? "/learn/announcements"} className="et-mtop-icon" aria-label="Inbox">
              <Bell size={21} />
            </Link>
            <Link href="/me" className="et-mtop-me" aria-label="Me">
              <PhotoAvatar src={user.avatarUrl} initial={user.initial} seed={user.name} className="et-mtop-avatar" />
            </Link>
          </>
        )}
      </div>
    </header>
  );
}

// Big title and section switches at the top of a tab's main screens.
export function MobileSection({ pathname, features }: { pathname: string; features: Partial<FeatureMap> }) {
  const t = useT();
  const section = sections(features.messages !== false).find((s) => s.match(pathname));
  if (!section) return null;
  return (
    <div className="et-msection">
      <h1>{section.title}</h1>
      {section.segments && (
        <nav className="et-mseg" aria-label={section.title}>
          {section.segments.map((s) => (
            <Link key={s.href} href={s.href} className={s.match(pathname) ? "is-on" : undefined} replace>
              {t(s.label)}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
