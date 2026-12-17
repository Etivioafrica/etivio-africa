"use client";
import { useState } from "react";
import type { CampusPost } from "@/lib/data/campus";
import { PostCard, type CampusViewer } from "@/app/(app)/highway/PostCard";

// A profile's posts as full Highway cards (like, repost, reply), for signed-in visitors.
export function ProfileFeed({ posts, viewer }: { posts: CampusPost[]; viewer: CampusViewer }) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  return (
    <div className="et-pub-feed">
      {posts.filter((p) => !gone.has(p.id)).map((p) => (
        <PostCard key={p.id} post={p} viewer={viewer} onDeleted={() => setGone((g) => new Set(g).add(p.id))} />
      ))}
    </div>
  );
}

// Copies the profile link (or opens the phone's share sheet).
export function ShareProfile({ username }: { username: string | null }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="et-btn et-btn-ghost"
      onClick={async () => {
        const url = `${location.origin}/u/${username ?? ""}`;
        if (navigator.share) await navigator.share({ url }).catch(() => {});
        else {
          await navigator.clipboard.writeText(url).catch(() => {});
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        }
      }}
    >
      {done ? "Link copied" : "Share profile"}
    </button>
  );
}
