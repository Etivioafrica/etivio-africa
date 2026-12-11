"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Briefcase, Headphones, ImagePlus, Layers, Paperclip, Plus, Sparkles, Trash2, Wrench, X } from "lucide-react";
import { aiCover, aiProductCopy, aiProductDescription } from "@/app/(app)/teach/ai-actions";
import { CropUpload, type CropUploadHandle } from "@/components/dash/CropUpload";
import { RichTextEditor } from "@/components/dash/RichTextEditor";
import { Uploader } from "@/components/dash/Uploader";
import { useToast } from "@/components/dash/useToast";
import { formatBytes, formatPrice, nairaToMinor } from "@/lib/format";
import { VIDEO_SITES, parseVideo } from "@/lib/video-link";
import { ITEM_TYPES, type ProductKind } from "@/lib/marketplace";
import { MAX_PREORDER_DAYS, lagosDate } from "@/lib/preorder";
import { LEVELS, LIMITS, MAX_HIGHLIGHTS, PRODUCT_GROUPS, PRODUCT_TYPES, emptyDetails, isProductType, needsPreview, typesInGroup, type ProductGroupId, type ProductTypeId } from "@/lib/product-types";
import type { ProductFileInput, ProductInput } from "@/lib/data/products-admin";
import { Select } from "@/components/dash/Select";

type BundleOption = { type: "course" | "product"; id: string; title: string; priceMinor: number; kind: string };
type Result = { ok?: string; error?: string; id?: string; slug?: string };

const GROUP_ICON: Record<ProductGroupId, typeof Layers> = { books: BookOpen, tools: Wrench, toolkits: Briefcase, media: Headphones, bundle: Layers };
// Products listed before types existed only have a kind. This picks the group to show for them.
const KIND_GROUP: Record<ProductKind, ProductGroupId> = { ebook: "books", template: "toolkits", resource_pack: "toolkits", bundle: "bundle" };

// Create or edit a marketplace product. Admins publish directly; tutors submit for review.
export function ProductEditor({
  mode,
  initial,
  status,
  reviewNote,
  categories,
  bundleOptions,
  backHref,
  onSave,
  ai = true,
  contentEditor = false,
  owners,
}: {
  mode: "admin" | "tutor";
  initial?: Omit<ProductInput, "intent"> & { id: string };
  status?: string;
  reviewNote?: string | null;
  categories: { id: string; name: string }[];
  bundleOptions: BundleOption[];
  backHref: string;
  onSave: (input: ProductInput) => Promise<Result>;
  // AI writing and cover tools (Settings → Features).
  ai?: boolean;
  // Content editors add on the admin's behalf: they submit for approval and cannot feature or re-link a product.
  contentEditor?: boolean;
  // Who can own a new product (admin and content-editor uploads). Etivio accounts are labelled as such.
  owners?: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [toast, show] = useToast();
  const [busy, start] = useTransition();
  const cover = useRef<CropUploadHandle>(null);
  const [f, setF] = useState<Omit<ProductInput, "intent">>(
    initial ?? { kind: "ebook", productType: "", details: emptyDetails(), title: "", slug: "", summary: "", description: "", coverUrl: "", gallery: [], priceNaira: "", compareAtNaira: "", payWhatYouWant: false, suggestedNaira: "", categoryId: "", formats: "", tags: "", featured: false, releaseDate: "", downloadLimit: "", files: [], bundle: [] },
  );
  const [group, setGroup] = useState<ProductGroupId>(isProductType(f.productType) ? PRODUCT_TYPES[f.productType].group : KIND_GROUP[f.kind]);
  const type = isProductType(f.productType) ? PRODUCT_TYPES[f.productType] : null;
  const pickType = (id: ProductTypeId) => set({ productType: id, kind: PRODUCT_TYPES[id].kind });
  const setDetail = (patch: Partial<typeof f.details>) => setF((x) => ({ ...x, details: { ...x.details, ...patch } }));
  // Pre-order dates run from tomorrow to six months out, in Nigerian time.
  const [{ tomorrow, latest }] = useState(() => ({ tomorrow: lagosDate(new Date(Date.now() + 86_400_000)), latest: lagosDate(new Date(Date.now() + MAX_PREORDER_DAYS * 86_400_000)) }));
  const [fileKey, setFileKey] = useState(0);
  const [galleryKey, setGalleryKey] = useState(0);
  const [pick, setPick] = useState("");
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const live = status === "published";

  const optionKey = (o: { type: string; id: string }) => `${o.type}:${o.id}`;
  const inBundle = new Set(f.bundle.map(optionKey));
  const bundleRows = f.bundle.map((b) => bundleOptions.find((o) => optionKey(o) === optionKey(b))).filter(Boolean) as BundleOption[];
  const bundleValue = bundleRows.reduce((n, b) => n + b.priceMinor, 0);

  const [aiBusy, setAiBusy] = useState<"copy" | "description" | "cover" | null>(null);
  const canAi = !aiBusy && f.title.trim().length >= 4;

  async function aiWrite() {
    setAiBusy("copy");
    const res = await aiProductCopy({ kind: ITEM_TYPES[f.kind].label, title: f.title, formats: f.formats, notes: f.description, items: bundleRows.map((b) => b.title) });
    setAiBusy(null);
    if (!res.ok) return show({ error: res.error });
    set({
      ...(res.data.summary ? { summary: res.data.summary } : {}),
      ...(res.data.description ? { description: res.data.description } : {}),
      ...(res.data.tags.length ? { tags: res.data.tags.join(", ") } : {}),
      ...(!f.formats.trim() && res.data.formats.length ? { formats: res.data.formats.join(", ") } : {}),
    });
    show({ ok: "Details written. Read them through and edit anything that isn't right." });
  }

  async function aiDescribe() {
    setAiBusy("description");
    const res = await aiProductDescription({ kind: ITEM_TYPES[f.kind].label, title: f.title, summary: f.summary, formats: f.formats, existing: f.description, items: bundleRows.map((b) => b.title) });
    setAiBusy(null);
    if (!res.ok) return show({ error: res.error });
    set({ description: res.data });
    show({ ok: "Description written. Read it through and edit anything that isn't right." });
  }

  async function aiMakeCover() {
    setAiBusy("cover");
    const res = await aiCover({ title: f.title, summary: f.summary });
    setAiBusy(null);
    if (!res.ok) return show({ error: res.error });
    set({ coverUrl: res.data });
    show({ ok: `Cover created. ${res.left} AI cover${res.left === 1 ? "" : "s"} left today.` });
  }

  function save(intent: ProductInput["intent"]) {
    start(async () => {
      const res = await onSave({ ...f, intent });
      show(res);
      if (res.error) return;
      if (!initial && res.id) router.push(`${backHref}/${res.id}`);
      else router.refresh();
    });
  }

  return (
    <div className="et-page et-pe">
      {toast}
      <p className="et-set-crumb">
        <Link href={backHref}>{mode === "admin" ? "Marketplace" : "Products"}</Link> <span>/</span> {initial ? f.title || "Edit" : "New product"}
      </p>
      <div className="et-page-head">
        <div>
          <h1>{initial ? "Edit product" : "New product"}</h1>
          <p>{mode === "admin" ? "Publish templates, e-books, resource packs and bundles to the marketplace." : "Add a product. The Etivio team reviews it before it goes live."}</p>
        </div>
        {initial && live && (
          <Link href={`/products/${f.slug}`} className="et-btn et-btn-ghost" target="_blank">
            View live page
          </Link>
        )}
      </div>

      {status === "rejected" && reviewNote && (
        <p className="et-flash et-flash-warn">
          <b>Changes requested:</b> {reviewNote}
        </p>
      )}
      {status === "pending" && <p className="et-flash">This product is waiting for review.</p>}

      <div className="et-pe-grid">
        <div className="et-pe-main">
          <section className="et-card et-card-pad et-form">
            <span className="et-pe-label">What are you selling?</span>
            <div className="et-pe-kinds">
              {PRODUCT_GROUPS.map((g) => {
                const Icon = GROUP_ICON[g.id];
                // Once saved, a bundle stays a bundle and a product that holds files stays one.
                const locked = !!initial && (g.id === "bundle") !== (f.kind === "bundle");
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={group === g.id ? "is-on" : ""}
                    disabled={locked}
                    onClick={() => {
                      setGroup(g.id);
                      if (g.id === "bundle") pickType("bundle");
                      else if (type?.group !== g.id) set({ productType: "" });
                    }}
                  >
                    <Icon size={18} />
                    <b>{g.label}</b>
                    <small>{g.hint}</small>
                  </button>
                );
              })}
            </div>
            {group !== "bundle" && (
              <div className="et-field">
                <label htmlFor="pe-type">Type</label>
                <Select id="pe-type" className="et-select" value={f.productType} onChange={(e) => e.target.value && isProductType(e.target.value) && pickType(e.target.value)}>
                  <option value="">{initial && !f.productType ? "Choose a type (optional for older listings)" : "Choose a type…"}</option>
                  {typesInGroup(group).map((t) => (
                    <option key={t} value={t}>
                      {PRODUCT_TYPES[t].label}
                    </option>
                  ))}
                </Select>
                {type && <small>{type.hint}</small>}
              </div>
            )}
            <div className="et-field">
              <label htmlFor="pe-title">Title</label>
              <input id="pe-title" className="et-input" value={f.title} onChange={(e) => set({ title: e.target.value })} maxLength={140} placeholder="e.g. Startup Pitch Deck Template" aria-describedby="pe-title-count" />
              <small id="pe-title-count" className={`et-count-hint${f.title.length >= 140 ? " is-full" : f.title.length >= 130 ? " is-near" : ""}`} aria-live="polite">
                {f.title.length >= 140 ? "Limit reached: 140 characters" : `${f.title.length} / 140 characters`}
              </small>
            </div>
            {ai && (
            <button type="button" className="et-btn et-btn-ghost et-btn-sm et-ai-inline" disabled={!canAi} onClick={aiWrite}>
              <Sparkles size={13} /> {aiBusy === "copy" ? "Writing…" : "Write the summary, description and tags with AI"}
            </button>
            )}
            <div className="et-field">
              <label htmlFor="pe-summary">Short summary</label>
              <textarea id="pe-summary" className="et-input" rows={2} value={f.summary} onChange={(e) => set({ summary: e.target.value })} maxLength={300} placeholder="One or two lines shown on cards and at the top of the page." />
              <small>{f.summary.length}/300</small>
            </div>
            <div className="et-field">
              <div className="et-pe-labelrow">
                <label>Description</label>
                {ai && (
                <button type="button" className="et-btn et-btn-ghost et-btn-sm et-ai-inline" disabled={!canAi} onClick={aiDescribe}>
                  <Sparkles size={13} /> {aiBusy === "description" ? "Writing…" : f.description.replace(/<[^>]+>/g, "").trim() ? "Improve with AI" : "Write with AI"}
                </button>
                )}
              </div>
              <RichTextEditor value={f.description} onChange={(html) => set({ description: html })} />
            </div>
          </section>

          {type && (
            <section className="et-card et-card-pad et-form">
              <div className="et-pe-head">
                <h2>Details buyers look for</h2>
                <small>Shown on the product page. Leave out what doesn&apos;t apply.</small>
              </div>
              <div className="et-form-grid">
                {type.fields.map((field) => (
                  <div className="et-field" key={field}>
                    <label htmlFor={`pe-${field}`}>{LIMITS[field].noun}</label>
                    <input id={`pe-${field}`} className="et-input" inputMode="numeric" value={f.details[field]} onChange={(e) => setDetail({ [field]: e.target.value.replace(/\D/g, "").slice(0, 5) })} placeholder={`Up to ${LIMITS[field].max.toLocaleString("en")}`} />
                  </div>
                ))}
                <div className="et-field">
                  <label htmlFor="pe-level">Level</label>
                  <Select id="pe-level" className="et-select" value={f.details.level} onChange={(e) => setDetail({ level: e.target.value })}>
                    <option value="">Any</option>
                    {LEVELS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="et-field">
                  <label htmlFor="pe-lang">Language</label>
                  <input id="pe-lang" className="et-input" value={f.details.language} maxLength={30} onChange={(e) => setDetail({ language: e.target.value })} placeholder="English" />
                </div>
              </div>
              <div className="et-field">
                <label htmlFor="pe-audience">Who it&apos;s for</label>
                <input id="pe-audience" className="et-input" value={f.details.audience} maxLength={160} onChange={(e) => setDetail({ audience: e.target.value })} placeholder="e.g. First-time founders in Nigeria" />
              </div>
              <div className="et-field">
                <label htmlFor="pe-highlights">What&apos;s inside</label>
                <textarea id="pe-highlights" className="et-input" rows={4} value={f.details.highlights} onChange={(e) => setDetail({ highlights: e.target.value })} placeholder={"One point per line, up to " + MAX_HIGHLIGHTS + "\n12 ready-to-edit slides\nInvestor FAQ answers"} />
              </div>
            </section>
          )}

          {f.kind === "bundle" ? (
            <section className="et-card et-card-pad">
              <div className="et-pe-head">
                <h2>What&apos;s in the bundle</h2>
                {bundleValue > 0 && <small>Worth {formatPrice(bundleValue)} separately</small>}
              </div>
              <ul className="et-pe-list">
                {bundleRows.map((b) => (
                  <li key={optionKey(b)}>
                    <span className="et-tag">{ITEM_TYPES[(b.kind in ITEM_TYPES ? b.kind : "course") as keyof typeof ITEM_TYPES].label}</span>
                    <b>{b.title}</b>
                    <small>{b.priceMinor ? formatPrice(b.priceMinor) : "Free"}</small>
                    <button type="button" className="et-icon-btn" onClick={() => set({ bundle: f.bundle.filter((x) => optionKey(x) !== optionKey(b)) })} aria-label={`Remove ${b.title}`}>
                      <X size={14} />
                    </button>
                  </li>
                ))}
                {!bundleRows.length && <li className="et-muted">Add at least two courses or products.</li>}
              </ul>
              <div className="et-inline" style={{ marginTop: 12 }}>
                <Select className="et-select" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Add to bundle" style={{ flex: 1 }}>
                  <option value="">Choose a course or product…</option>
                  {bundleOptions
                    .filter((o) => !inBundle.has(optionKey(o)))
                    .map((o) => (
                      <option key={optionKey(o)} value={optionKey(o)}>
                        {o.type === "course" ? "Course" : ITEM_TYPES[o.kind as ProductKind]?.label ?? "Product"}: {o.title}
                      </option>
                    ))}
                </Select>
                <button
                  type="button"
                  className="et-btn et-btn-ghost"
                  disabled={!pick}
                  onClick={() => {
                    const [type, id] = pick.split(":");
                    set({ bundle: [...f.bundle, { type: type as "course" | "product", id }] });
                    setPick("");
                  }}
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </section>
          ) : (
            <>
            {f.productType === "webinar_replay" && (
              <section className="et-card et-card-pad">
                <div className="et-pe-head">
                  <h2>Recording link</h2>
                  <small>Buyers watch it in their library. Paste a link, upload a file below, or both.</small>
                </div>
                <div className="et-field">
                  <label htmlFor="pe-video">Link to the recording</label>
                  <input id="pe-video" className="et-input" inputMode="url" value={f.videoUrl ?? ""} onChange={(e) => set({ videoUrl: e.target.value })} placeholder="https://" maxLength={500} aria-invalid={!!f.videoUrl?.trim() && !parseVideo(f.videoUrl)} />
                  <small className={f.videoUrl?.trim() && !parseVideo(f.videoUrl) ? "et-gb-error" : "et-muted"}>
                    {f.videoUrl?.trim() ? (parseVideo(f.videoUrl) ? `Plays from ${parseVideo(f.videoUrl)!.site}.` : `That link can't be played. Use ${VIDEO_SITES}.`) : `Works with ${VIDEO_SITES}. For paid replays, prefer Vimeo with domain privacy or an unlisted video: anyone who gets the link can watch.`}
                  </small>
                </div>
              </section>
            )}
            <section className="et-card et-card-pad">
              <div className="et-pe-head">
                <h2>{f.productType === "webinar_replay" ? "Files to download (optional)" : "Files buyers download"}</h2>
                <small>Up to 500 MB each. Only owners can download them.</small>
              </div>
              <ul className="et-pe-list">
                {f.files.map((file: ProductFileInput) => (
                  <li key={file.url}>
                    <Paperclip size={15} />
                    <b>{file.name}</b>
                    {file.size ? <small>{formatBytes(file.size)}</small> : null}
                    <button type="button" className="et-icon-btn" onClick={() => set({ files: f.files.filter((x) => x.url !== file.url) })} aria-label={`Remove ${file.name}`}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
              <Uploader
                key={fileKey}
                name="product-file"
                kind="product"
                label={f.files.length ? "Add another file" : "Click or drop a file to upload"}
                onUploaded={(u) => {
                  setF((x) => ({ ...x, files: [...x.files, u] }));
                  setFileKey((k) => k + 1);
                }}
              />
            </section>
            </>
          )}

          <section className="et-card et-card-pad">
            <div className="et-pe-head">
              <h2>Preview images</h2>
              <small>{needsPreview(f.productType) ? "Required for this type. Show what buyers get: pages, screens, samples." : "Optional. Show what's inside: pages, screens, samples."}</small>
            </div>
            {f.gallery.length > 0 && (
              <div className="et-pe-gallery">
                {f.gallery.map((src) => (
                  <div key={src}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" />
                    <button type="button" onClick={() => set({ gallery: f.gallery.filter((g) => g !== src) })} aria-label="Remove image">
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {f.gallery.length < 12 && (
              <Uploader
                key={galleryKey}
                name="gallery-image"
                kind="blog"
                label="Add a preview image"
                onUploaded={(u) => {
                  setF((x) => ({ ...x, gallery: [...x.gallery, u.url] }));
                  setGalleryKey((k) => k + 1);
                }}
              />
            )}
          </section>
        </div>

        <aside className="et-pe-side">
          <section className="et-card et-card-pad et-form">
            <span className="et-pe-label">Cover image</span>
            {f.coverUrl ? (
              <div className="et-pe-cover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.coverUrl} alt="" />
                <div>
                  <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => cover.current?.open()}>
                    Replace
                  </button>
                  {ai && (
                  <button type="button" className="et-btn et-btn-ghost et-btn-sm et-ai-inline" disabled={!canAi} onClick={aiMakeCover}>
                    <Sparkles size={13} /> {aiBusy === "cover" ? "Creating…" : "New AI cover"}
                  </button>
                  )}
                  <button type="button" className="et-icon-btn" onClick={() => set({ coverUrl: "" })} aria-label="Remove cover">
                    <X size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="et-be-drop et-wiz-drop" onClick={() => cover.current?.open()}>
                <ImagePlus size={22} strokeWidth={1.5} />
                <b>Add a cover</b>
                <small>16:9 · shown on cards and the product page</small>
              </button>
            )}
            {!f.coverUrl && ai && (
              <button type="button" className="et-btn et-btn-ghost et-btn-sm et-ai-inline" disabled={!canAi} onClick={aiMakeCover}>
                <Sparkles size={13} /> {aiBusy === "cover" ? "Creating a cover…" : "Or generate a cover with AI"}
              </button>
            )}
            <div className="et-form-grid">
              <div className="et-field">
                <label htmlFor="pe-price">{f.payWhatYouWant ? "Minimum price (₦)" : "Price (₦)"}</label>
                <input id="pe-price" className="et-input" inputMode="decimal" value={f.priceNaira} onChange={(e) => set({ priceNaira: e.target.value })} placeholder={f.payWhatYouWant ? "At least 100" : "0 for free"} />
                {f.kind === "bundle" && bundleValue > 0 && (
                  <small>
                    {nairaToMinor(f.priceNaira || "0") > 0 && nairaToMinor(f.priceNaira) < bundleValue
                      ? `Buyers save ${formatPrice(bundleValue - nairaToMinor(f.priceNaira))} (${Math.round((1 - nairaToMinor(f.priceNaira) / bundleValue) * 100)}%) compared with buying the items separately.`
                      : `The items are worth ${formatPrice(bundleValue)} separately. Price the kit below that so buyers see a saving.`}
                  </small>
                )}
              </div>
              <div className="et-field">
                <label htmlFor="pe-was">&quot;Was&quot; price (₦)</label>
                <input id="pe-was" className="et-input" inputMode="decimal" value={f.compareAtNaira} onChange={(e) => set({ compareAtNaira: e.target.value })} placeholder="Optional" />
              </div>
            </div>
            {f.kind !== "bundle" && (
              <div className="et-field">
                <label className="et-check">
                  <input type="checkbox" checked={f.payWhatYouWant} onChange={(e) => set({ payWhatYouWant: e.target.checked, ...(e.target.checked ? { compareAtNaira: "" } : { suggestedNaira: "" }) })} />
                  Let buyers choose the price
                </label>
                <small>The price above becomes the minimum. Buyers can pay that or more.</small>
                {f.payWhatYouWant && (
                  <>
                    <label htmlFor="pe-suggested">Suggested price (₦)</label>
                    <input id="pe-suggested" className="et-input" inputMode="decimal" value={f.suggestedNaira} onChange={(e) => set({ suggestedNaira: e.target.value })} placeholder="Optional, at or above the minimum" />
                  </>
                )}
              </div>
            )}
            <div className="et-field">
              <label htmlFor="pe-cat">Category</label>
              <Select id="pe-cat" className="et-select" value={f.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            {f.kind !== "bundle" && (
              <div className="et-field">
                <label htmlFor="pe-formats">Formats</label>
                <input id="pe-formats" className="et-input" value={f.formats} onChange={(e) => set({ formats: e.target.value })} placeholder="Figma, PDF, Canva" />
                <small>What the files open in. Separate with commas.</small>
              </div>
            )}
            <div className="et-field">
              <label htmlFor="pe-tags">Tags</label>
              <input id="pe-tags" className="et-input" value={f.tags} onChange={(e) => set({ tags: e.target.value })} placeholder="pitch deck, startup, investors" />
              <small>Help people find it in search. Separate with commas.</small>
            </div>
            {mode === "admin" && !contentEditor && initial && (
              <div className="et-field">
                <label htmlFor="pe-slug">Link</label>
                <input id="pe-slug" className="et-input" value={f.slug} onChange={(e) => set({ slug: e.target.value })} />
                <small>etivio.co/products/{f.slug || "…"}</small>
              </div>
            )}
            {owners && !initial && (
              <div className="et-field">
                <label htmlFor="pe-owner">Owner</label>
                <Select id="pe-owner" className="et-select" value={f.ownerId ?? ""} onChange={(e) => set({ ownerId: e.target.value })}>
                  <option value="">Choose the owner…</option>
                  {owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </Select>
                <small>Whoever owns it earns from its sales as usual. Pick an Etivio account to keep it as Etivio&apos;s.</small>
              </div>
            )}
            {mode === "admin" && !contentEditor && (
              <label className="et-check">
                <input type="checkbox" checked={f.featured} onChange={(e) => set({ featured: e.target.checked })} /> Feature on the marketplace
              </label>
            )}
          </section>

          <section className="et-card et-card-pad et-form">
            <span className="et-pe-label">Selling rules</span>
            {f.kind !== "bundle" && (
              <div className="et-field">
                <label htmlFor="pe-release">Pre-order until (optional)</label>
                <input id="pe-release" className="et-input" type="date" value={f.releaseDate} min={tomorrow} max={latest} onChange={(e) => set({ releaseDate: e.target.value })} />
                <small>
                  {f.releaseDate
                    ? "People can buy now and download from this day. You can list it before your files are ready, but the money from these sales is held until the day arrives and the files are added."
                    : "Leave empty to sell it as soon as it is published."}
                </small>
              </div>
            )}
            {f.kind !== "bundle" && (
              <div className="et-field">
                <label htmlFor="pe-limit">Downloads allowed per file (optional)</label>
                <input id="pe-limit" className="et-input" inputMode="numeric" value={f.downloadLimit} onChange={(e) => set({ downloadLimit: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="No limit" />
                <small>{f.downloadLimit ? "Each buyer can download each file this many times, 1 to 50." : "Buyers can download as often as they like."}</small>
              </div>
            )}
            {f.kind === "bundle" && <small className="et-muted">Bundles open as soon as they are published, and follow the rules of the items inside.</small>}
          </section>

          <section className="et-card et-card-pad et-pe-actions">
            {status && <p className="et-muted">Status: <b className="et-cap">{status}</b></p>}
            {mode === "admin" && !contentEditor ? (
              <>
                <button type="button" className="et-btn et-btn-success" disabled={busy} onClick={() => save("publish")}>
                  {busy ? "Saving…" : live ? "Save changes" : "Publish"}
                </button>
                {!live && (
                  <button type="button" className="et-btn et-btn-ghost" disabled={busy} onClick={() => save("draft")}>
                    Save as draft
                  </button>
                )}
              </>
            ) : (
              <>
                <button type="button" className="et-btn et-btn-primary" disabled={busy} onClick={() => save("submit")}>
                  {busy ? "Saving…" : contentEditor ? "Save" : live ? "Submit changes for review" : "Submit for review"}
                </button>
                <button type="button" className="et-btn et-btn-ghost" disabled={busy} onClick={() => save("draft")}>
                  Save as draft
                </button>
                {live && <small className="et-muted">Editing a live product sends it back for a quick review.</small>}
                {contentEditor && <small className="et-muted">Owned by a tutor: kept as a draft for them to publish. Owned by Etivio: sent to the admin for approval.</small>}
              </>
            )}
          </section>
        </aside>
      </div>

      <CropUpload
        ref={cover}
        title="Product cover"
        hint="Shown on marketplace cards and the product page. 16:9 works best."
        out={{ width: 1600, height: 900 }}
        kind="cover"
        confirmLabel="Use this image"
        onUploaded={async (url) => {
          set({ coverUrl: url });
          return undefined;
        }}
      />
    </div>
  );
}
