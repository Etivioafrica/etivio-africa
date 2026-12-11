import { createAdminClient } from "@/lib/supabase/admin";

const MAX_PRODUCTS_PER_RUN = 20;
const MAX_PEOPLE_PER_PRODUCT = 5000;

// Tells people their pre-order is ready. Runs from the same scheduled job as the checkout reminders.
//
// A product is only announced once its release date has passed AND it has files to download, so nobody is told
// "ready" and then finds nothing. Each product is claimed first (release_notified_at is set only if it was still
// empty), so two overlapping runs can't both notify the same people. Returns how many notices were sent.
export async function sendPreorderReleases(): Promise<number> {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const { data: due } = await db
    .from("products")
    .select("id, title, slug, creator_id, video_url, product_files(id)")
    .not("release_at", "is", null)
    .lte("release_at", now)
    .is("release_notified_at", null)
    .limit(MAX_PRODUCTS_PER_RUN);

  let sent = 0;
  for (const product of due ?? []) {
    if (!product.product_files?.length && !product.video_url) continue; // not announced until there is something to download
    const { data: claimed } = await db.from("products").update({ release_notified_at: now }).eq("id", product.id).is("release_notified_at", null).select("id");
    if (!claimed?.length) continue;

    const { data: owners } = await db.from("product_access").select("user_id").eq("product_id", product.id).limit(MAX_PEOPLE_PER_PRODUCT);
    const rows = (owners ?? [])
      .filter((o) => o.user_id !== product.creator_id)
      .map((o) => ({ user_id: o.user_id, kind: "preorder_ready", title: "Your pre-order is ready", body: `${product.title} is now available to download.`.slice(0, 200), href: "/learn/library" }));
    if (!rows.length) continue;
    const { error } = await db.from("notifications").insert(rows);
    if (error) {
      // Let the next run try again rather than losing the announcement.
      await db.from("products").update({ release_notified_at: null }).eq("id", product.id);
      continue;
    }
    sent += rows.length;
  }
  return sent;
}
