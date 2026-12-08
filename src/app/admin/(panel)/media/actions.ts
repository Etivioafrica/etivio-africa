"use server";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { deleteObject, publicUrl } from "@/lib/r2";
import { imageUsage } from "./usage";
import { MEDIA_FOLDERS } from "./folders";

// Deletes an image from storage for good, only if nothing on Etivio uses it.
export async function deleteMedia(key: string): Promise<{ ok?: string; error?: string }> {
  const { admin, db } = await requireAdmin("courses");
  const folder = MEDIA_FOLDERS.find((f) => key.startsWith(`${f.id}/`) && f.deletable);
  if (!folder || key.includes("..")) return { error: "That file can't be deleted here." };
  const used = (await imageUsage(db, folder.id)).get(publicUrl(key));
  if (used?.length) return { error: `It's still used by ${used.join(", ")}.` };
  await deleteObject(key);
  await audit(admin.id, "media.delete", undefined, { key });
  refresh();
  return { ok: "Image deleted." };
}
