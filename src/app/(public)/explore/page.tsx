import { Suspense } from "react";
import { Sparkle } from "lucide-react";
import type { Metadata } from "next";
import { ExploreResults } from "@/components/market/ExploreResults";
import { ExploreFiltersLive, ExploreResultsLive } from "@/components/market/ExploreLive";
import { getCategories, getExploreItems } from "@/lib/data/marketplace";

export const metadata: Metadata = {
  title: "Explore courses, templates and more | Etivio",
  description: "Practical courses, templates, e-books and resource packs from creators across Africa.",
  alternates: { canonical: "/explore" },
};

// Fully prerendered: the item list comes from a cache, and filtering happens in the browser from the URL, so
// visitors and crawlers trying filter combinations are served from the CDN instead of running a function each time.
export default function ExplorePage() {
  return (
    <div className="et-mk et-xp">
      <section className="et-mk-hero et-xp-hero">
        <div className="et-mk-hero-in et-xp-hero-in">
          <h1>
            Find your next skill here <Sparkle className="et-xp-spark" size={34} fill="currentColor" strokeWidth={0} aria-hidden />
          </h1>
          <Suspense fallback={<div className="et-xp-search" />}>
            <Bar />
          </Suspense>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="et-xp-burst" src="/home2/people-3.jpg" alt="" aria-hidden />
        </div>
      </section>
      <Suspense fallback={<div className="et-skel" style={{ height: 520 }} />}>
        <Results />
      </Suspense>
    </div>
  );
}

async function Bar() {
  const categories = await getCategories();
  return (
    <Suspense fallback={<div className="et-mk-bar" />}>
      <ExploreFiltersLive hero categories={categories.filter((c) => !c.parent_id)} />
    </Suspense>
  );
}

async function Results() {
  const items = await getExploreItems();
  // The unfiltered list is the prerendered HTML; the browser swaps in the filtered view from the URL.
  return (
    <Suspense fallback={<ExploreResults items={items} s={{}} base="/explore" v2 />}>
      <ExploreResultsLive items={items} base="/explore" v2 />
    </Suspense>
  );
}
