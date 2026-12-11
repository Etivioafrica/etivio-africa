import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { canAccess } from "@/lib/roles";
import { listObjects } from "@/lib/r2";
import { imageUsage } from "./usage";
import { MEDIA_FOLDERS } from "./folders";
import { MediaGrid } from "./MediaGrid";

export const metadata = { title: "Media" };

type Props = { searchParams: Promise<{ folder?: string; show?: string }> };

export default function MediaPage({ searchParams }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 480 }} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Props) {
  const { admin, db } = await requireAdmin(["courses", "content"]);
  const sp = await searchParams;
  const folder = MEDIA_FOLDERS.find((f) => f.id === sp.folder) ?? MEDIA_FOLDERS[0];
  const unusedOnly = sp.show === "unused";
  const [files, usage] = await Promise.all([listObjects(`${folder.id}/`), imageUsage(db, folder.id)]);
  const items = files
    .filter((f) => /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(f.key))
    .map((f) => ({ ...f, usedBy: usage.get(f.url) ?? [] }))
    .filter((f) => !unusedOnly || !f.usedBy.length);
  const href = (q: Record<string, string>) => `/admin/media?${new URLSearchParams({ folder: folder.id, ...(unusedOnly ? { show: "unused" } : {}), ...q })}`;

  return (
    <>
      <div className="et-page-head">
        <div>
          <h1>Media</h1>
          <p>Every picture uploaded to Etivio. Images from deleted courses stay here, so you can copy a link and reuse them.</p>
        </div>
      </div>
      <section className="et-card">
        <div className="et-blog-bar">
          <nav className="et-blog-filter" aria-label="Folder">
            {MEDIA_FOLDERS.map((f) => (
              <Link key={f.id} href={`/admin/media?folder=${f.id}${unusedOnly ? "&show=unused" : ""}`} className={f.id === folder.id ? "is-on" : ""}>
                {f.label}
              </Link>
            ))}
          </nav>
          <nav className="et-blog-filter" aria-label="Show">
            <Link href={href({ show: "all" })} className={!unusedOnly ? "is-on" : ""}>
              All
            </Link>
            <Link href={href({ show: "unused" })} className={unusedOnly ? "is-on" : ""}>
              Not in use
            </Link>
          </nav>
        </div>
        {items.length ? (
          <MediaGrid items={items} deletable={folder.deletable && canAccess(admin.roles, "courses")} />
        ) : (
          <p className="et-empty">{unusedOnly ? "Every image in this folder is in use." : "No images in this folder yet."}</p>
        )}
      </section>
    </>
  );
}
