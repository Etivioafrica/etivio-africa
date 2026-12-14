"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toggleSaved } from "@/app/(app)/learn/actions";
import { mySavedCourses } from "@/app/(public)/explore/actions";

// One request per page view, shared by every card.
let loaded: ReturnType<typeof mySavedCourses> | null = null;
const load = () => (loaded ??= mySavedCourses().catch(() => ({ signedIn: false, ids: [] })));

// Heart on explore course cards: adds the course to the learner's Saved list (their wishlist).
export function ExploreHeart({ courseId, title }: { courseId: string; title: string }) {
  const [saved, setSaved] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    let live = true;
    load().then((r) => {
      if (!live) return;
      setSignedIn(r.signedIn);
      setSaved(r.ids.includes(courseId));
    });
    return () => {
      live = false;
    };
  }, [courseId]);

  function click() {
    if (signedIn === false) {
      router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    const was = saved;
    setSaved(!was);
    loaded = null;
    const fd = new FormData();
    fd.set("courseId", courseId);
    fd.set("saved", was ? "1" : "0");
    start(async () => {
      try {
        await toggleSaved(fd);
      } catch {
        setSaved(was);
      }
    });
  }

  return (
    <button type="button" className={`et-xp-heart${saved ? " is-on" : ""}`} aria-pressed={saved} aria-label={saved ? `Remove ${title} from your wishlist` : `Add ${title} to your wishlist`} title={saved ? "In your wishlist" : "Add to wishlist"} disabled={pending || signedIn === null} onClick={click}>
      <Heart size={16} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
