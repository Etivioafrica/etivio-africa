import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// What each stored image is used by, keyed by its public URL. Covers every column that holds an uploaded picture
// (course, product, blog, community and profile covers, announcement images, the homepage hero).
export async function imageUsage(db: SupabaseClient<Database>, folder: string): Promise<Map<string, string[]>> {
  const like = `%/${folder}/%`;
  const [courses, products, posts, communities, profiles, announcements, settings] = await Promise.all([
    db.from("courses").select("title, cover_url, deleted_at").like("cover_url", like),
    db.from("products").select("title, cover_url").like("cover_url", like),
    db.from("blog_posts").select("title, cover_url").like("cover_url", like),
    db.from("communities").select("name, cover_url").like("cover_url", like),
    db.from("profiles").select("full_name, cover_url").like("cover_url", like),
    db.from("announcements").select("title, cover_image_url").like("cover_image_url", like),
    db.from("platform_settings").select("hero_bg_url").like("hero_bg_url", like),
  ]);
  const map = new Map<string, string[]>();
  const add = (url: string | null, label: string) => {
    if (!url) return;
    map.set(url, [...(map.get(url) ?? []), label]);
  };
  for (const c of courses.data ?? []) add(c.cover_url, `Course: ${c.title}${c.deleted_at ? " (in trash)" : ""}`);
  for (const p of products.data ?? []) add(p.cover_url, `Product: ${p.title}`);
  for (const p of posts.data ?? []) add(p.cover_url, `Blog: ${p.title}`);
  for (const c of communities.data ?? []) add(c.cover_url, `Community: ${c.name}`);
  for (const p of profiles.data ?? []) add(p.cover_url, `Profile: ${p.full_name || "a member"}`);
  for (const a of announcements.data ?? []) add(a.cover_image_url, `Announcement: ${a.title}`);
  for (const s of settings.data ?? []) add(s.hero_bg_url, "Homepage hero");
  return map;
}
