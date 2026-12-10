"use client";
import { useEffect, useRef, useState } from "react";
import { Eraser, PenLine, Upload } from "lucide-react";

const W = 900;
const H = 300;

// Draw a signature with a mouse, finger or pen, or upload a photo of one. Either way the result is a PNG data URL
// in a hidden "signature" field. Uploaded photos are redrawn on the canvas at a sensible size, so the form never
// sends a huge camera image.
export function SignaturePad() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [mode, setMode] = useState<"draw" | "upload">("draw");
  const [value, setValue] = useState("");
  const [uploadName, setUploadName] = useState("");

  const ctx = () => canvas.current?.getContext("2d") ?? null;

  function clear() {
    const c = ctx();
    if (c) c.clearRect(0, 0, W, H);
    setValue("");
    setUploadName("");
  }

  useEffect(() => {
    const c = ctx();
    if (!c) return;
    c.lineWidth = 4;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "#0b1020";
  }, []);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    if (mode !== "draw") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const c = ctx();
    const p = point(e);
    c?.beginPath();
    c?.moveTo(p.x, p.y);
    c?.lineTo(p.x + 0.1, p.y + 0.1);
    c?.stroke();
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const c = ctx();
    const p = point(e);
    c?.lineTo(p.x, p.y);
    c?.stroke();
  }

  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    setValue(canvas.current?.toDataURL("image/png") ?? "");
  }

  function upload(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|heic|heif)$/.test(file.type)) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = ctx();
      if (!c) return;
      c.clearRect(0, 0, W, H);
      const scale = Math.min(W / img.width, H / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      URL.revokeObjectURL(url);
      setValue(canvas.current?.toDataURL("image/png") ?? "");
      setUploadName(file.name);
    };
    img.src = url;
  }

  return (
    <div className="et-ob-sig">
      <div className="et-seg" role="tablist" aria-label="How to add your signature">
        <button type="button" role="tab" aria-selected={mode === "draw"} className={mode === "draw" ? "is-on" : ""} onClick={() => (setMode("draw"), clear())}>
          <PenLine size={14} /> Draw
        </button>
        <button type="button" role="tab" aria-selected={mode === "upload"} className={mode === "upload" ? "is-on" : ""} onClick={() => (setMode("upload"), clear())}>
          <Upload size={14} /> Upload a photo
        </button>
      </div>

      <div className={`et-ob-sig-box${mode === "draw" ? " is-draw" : ""}`}>
        <canvas ref={canvas} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Signature" />
        {!value && (
          <span className="et-ob-sig-hint">
            {mode === "draw" ? (
              "Sign here with your mouse or finger"
            ) : (
              <label className="et-btn et-btn-ghost et-btn-sm">
                <Upload size={14} /> Choose a photo of your signature
                <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
              </label>
            )}
          </span>
        )}
        <span className="et-ob-sig-line" aria-hidden="true" />
      </div>

      <div className="et-ob-sig-foot">
        <small className="et-muted">{mode === "upload" ? (uploadName ? `Using ${uploadName}. Sign on white paper for the clearest result.` : "Sign on white paper and take a clear photo.") : "Use your usual signature."}</small>
        {value && (
          <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={clear}>
            <Eraser size={14} /> Clear
          </button>
        )}
      </div>
      <input type="hidden" name="signature" value={value} />
    </div>
  );
}
