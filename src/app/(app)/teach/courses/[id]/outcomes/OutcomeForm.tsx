"use client";
import { useState } from "react";
import { ImagePlus, Loader2, Upload, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { Select } from "@/components/dash/Select";
import { uploadFile } from "@/lib/upload-client";
import { addOutcome } from "@/app/(app)/teach/courses/outcomes-actions";

type Kind = "images" | "link" | "video" | "testimonial";
const KINDS: { value: Kind; label: string }[] = [
  { value: "images", label: "Images" },
  { value: "video", label: "Video" },
  { value: "link", label: "Link" },
  { value: "testimonial", label: "Testimonial" },
];

export function OutcomeForm({ courseId, students }: { courseId: string; students: { id: string; name: string }[] }) {
  const [kind, setKind] = useState<Kind>("images");
  const [images, setImages] = useState<string[]>([]);
  const [video, setVideo] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  async function addImages(files: FileList | null) {
    if (!files?.length) return;
    setErr("");
    const room = 6 - images.length;
    const picked = [...files].slice(0, room);
    for (const [i, f] of picked.entries()) {
      setBusy(`Uploading ${i + 1} of ${picked.length}…`);
      try {
        const up = await uploadFile("work", f, f.name);
        setImages((prev) => [...prev, up.url].slice(0, 6));
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Upload failed.");
      }
    }
    setBusy("");
  }

  async function addVideo(file: File | undefined) {
    if (!file) return;
    setErr("");
    setBusy("Uploading video…");
    try {
      const up = await uploadFile("video", file, file.name, { onProgress: (p) => setBusy(`Uploading video… ${Math.round(p)}%`) });
      setVideo(up.url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed.");
    }
    setBusy("");
  }

  return (
    <ActionForm action={addOutcome} className="et-form et-oc-form">
      <input type="hidden" name="course_id" value={courseId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="et-cm-types" role="radiogroup" aria-label="Kind of work">
        {KINDS.map((k) => (
          <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} className={kind === k.value ? "is-on" : undefined} onClick={() => setKind(k.value)}>
            {k.label}
          </button>
        ))}
      </div>
      <label>
        Title
        <input name="title" required minLength={2} maxLength={140} placeholder="A budgeting app built in week 3" />
      </label>
      <label>
        What they did <span className="et-muted">(optional)</span>
        <textarea name="description" rows={3} maxLength={1000} placeholder="A sentence or two on the work and what it shows." />
      </label>

      {kind === "images" && (
        <div>
          <input type="hidden" name="images" value={images.join("\n")} />
          <div className="et-oc-thumbs">
            {images.map((src) => (
              <span key={src}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" />
                <button type="button" aria-label="Remove image" onClick={() => setImages((p) => p.filter((s) => s !== src))}>
                  <X size={12} />
                </button>
              </span>
            ))}
            {images.length < 6 && (
              <label className="et-oc-add">
                <ImagePlus size={18} />
                Add images
                <input type="file" accept="image/*" multiple hidden onChange={(e) => addImages(e.target.files)} />
              </label>
            )}
          </div>
          <p className="et-muted">Up to 6 images.</p>
        </div>
      )}

      {kind === "video" && (
        <div>
          <label>
            Video link
            <input name="url" value={video} onChange={(e) => setVideo(e.target.value)} placeholder="YouTube, Vimeo or Loom link" />
          </label>
          <label className="et-btn et-btn-ghost et-oc-upload">
            <Upload size={15} />
            Or upload a video
            <input type="file" accept="video/*" hidden onChange={(e) => addVideo(e.target.files?.[0])} />
          </label>
        </div>
      )}

      {kind === "link" && (
        <label>
          Link to the work
          <input name="url" type="url" placeholder="https://" />
        </label>
      )}

      {kind === "testimonial" && (
        <label>
          In the student&apos;s words
          <textarea name="quote" rows={4} maxLength={1500} placeholder="What the course changed for them." />
        </label>
      )}

      <label>
        Credit a student <span className="et-muted">(optional, they are asked first)</span>
        <Select name="student_id" defaultValue="">
          <option value="">No one</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </label>

      {busy && (
        <p className="et-muted">
          <Loader2 size={14} className="et-spin" /> {busy}
        </p>
      )}
      {err && <p className="et-flash et-flash-err">{err}</p>}
      <div>
        <SubmitButton pendingLabel="Adding…">Add student work</SubmitButton>
      </div>
    </ActionForm>
  );
}
