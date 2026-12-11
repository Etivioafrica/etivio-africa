import "server-only";
import { isUpcoming, showRelease } from "@/lib/preorder";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseVideo, type PostVideo } from "@/lib/video-link";

export type Replay = {
  id: string;
  title: string;
  creator: string;
  video: PostVideo;
  files: { id: string; name: string; size: number | null }[];
};
export type ReplayResult = { replay: Replay; error?: undefined } | { replay?: undefined; error: "missing" | "not-owned" | "not-released" | "no-video"; releaseAt?: string };

// The recording a person may watch. Owners can; so can the product's seller and staff (to check what they sell). A
// pre-order can't be watched before its release date, the same rule as downloading it. The link is read here, on the
// server, and only returned when every check passes: it never goes to the public product page.
export async function getReplay(user: { id: string; staff: boolean }, productId: string, now = Date.now()): Promise<ReplayResult> {
  const db = createAdminClient();
  const { data: p } = await db
    .from("products")
    .select("id, title, creator_id, release_at, video_url, creator:profiles!products_creator_id_fkey(full_name), product_files(id, file_name, file_size)")
    .eq("id", productId)
    .maybeSingle();
  if (!p) return { error: "missing" };
  const privileged = user.staff || p.creator_id === user.id;
  if (!privileged) {
    const { data: access } = await db.from("product_access").select("product_id").eq("user_id", user.id).eq("product_id", productId).maybeSingle();
    if (!access) return { error: "not-owned" };
    if (isUpcoming(p.release_at, now)) return { error: "not-released", releaseAt: showRelease(p.release_at!) };
  }
  const video = p.video_url ? parseVideo(p.video_url) : null;
  if (!video) return { error: "no-video" };
  return { replay: { id: p.id, title: p.title, creator: p.creator?.full_name || "Etivio", video, files: (p.product_files ?? []).map((f) => ({ id: f.id, name: f.file_name, size: f.file_size })) } };
}
