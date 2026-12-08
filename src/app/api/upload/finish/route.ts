import { NextResponse, type NextRequest } from "next/server";
import { INCOMING, QUARANTINE, UPLOAD_KINDS, copyObject, deleteObject, objectKey, objectSize, putObject, readObject, readRange } from "@/lib/r2";
import { checkUpload } from "@/lib/upload-safety";
import { inspectFile } from "@/lib/upload-inspect";
import { cleanImage, screenImage, uploader } from "@/lib/upload-server";

// POST /api/upload/finish { kind, key, name }: checks a file the browser just sent to R2 (size, then what it really
// is from its first bytes), checks images for nudity, cleans them, and moves it to its folder. Anything that fails is
// deleted.
//
// Files that people download (marketplace products and documents) get a closer look: the file is first copied to a
// private holding place, because the browser's upload link stays valid for 15 minutes and could be used to swap the
// file after it was checked. Everything is checked on the private copy, and only that copy is moved on. Zips, Office
// files and e-books are opened (see lib/upload-inspect.ts) and PDFs and CSVs are scanned.
export const maxDuration = 60;

const DEEP = new Set(["product", "document"]);

const HEAD_BYTES = 4100;

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { kind?: string; key?: string; name?: string };
  const who = await uploader(String(body.kind));
  if ("response" in who) return who.response;
  const incoming = String(body.key || "");
  if (!new RegExp(`^${INCOMING}/${who.userId}/[0-9a-f-]{36}$`).test(incoming)) return NextResponse.json({ error: "Upload not found." }, { status: 400 });

  const spec = UPLOAD_KINDS[who.kind];
  // Where the file is read from from here on: the upload itself, or its private copy.
  let source = incoming;
  const fail = async (error: string, status: number) => {
    await deleteObject(source);
    if (source !== incoming) await deleteObject(incoming);
    return NextResponse.json({ error }, { status });
  };
  if ((await objectSize(incoming)) === null) return NextResponse.json({ error: "The upload didn't arrive. Try again." }, { status: 400 });
  if (DEEP.has(who.kind)) {
    const held = `${QUARANTINE}/${who.userId}/${incoming.split("/").pop()}`;
    try {
      await copyObject(incoming, held, "application/octet-stream");
    } catch {
      return fail("Upload failed. Try again.", 502);
    }
    await deleteObject(incoming);
    source = held;
  }
  const size = await objectSize(source);
  if (size === null) return NextResponse.json({ error: "The upload didn't arrive. Try again." }, { status: 400 });
  if (size === 0) return fail("Empty upload.", 400);
  if (size > spec.maxMb * 1024 * 1024) return fail(`Files here can be up to ${spec.maxMb} MB.`, 413);

  const name = String(body.name || "file").slice(0, 200);
  const verdict = checkUpload(who.kind, name, await readObject(source, Math.min(HEAD_BYTES, size)));
  if (!verdict.ok) return fail(verdict.error, 415);

  if (DEEP.has(who.kind)) {
    const looked = await inspectFile(verdict.family, verdict.ext, { size, read: (start, end) => readRange(source, start, Math.min(end, size)) });
    if (!looked.ok) {
      // Kept in the logs so repeated attempts can be spotted.
      console.warn("[upload-blocked]", JSON.stringify({ user: who.userId, kind: who.kind, name, size, code: looked.code }));
      return fail(looked.error, 422);
    }
  }

  // Keep the person's file name, but with the extension that matches what's really inside.
  const base = name.includes(".") ? name.slice(0, name.lastIndexOf(".")) : name;
  const safeName = `${base || "file"}.${verdict.ext}`;
  const key = objectKey(who.kind, safeName);
  const inline = verdict.family === "image" || verdict.family === "video" || verdict.family === "audio" || verdict.family === "pdf";

  // Images up to 25 MB are checked for nudity and sexual content (bigger ones are product files, not pictures shown on the site).
  const original = verdict.family === "image" && size <= 25 * 1024 * 1024 ? await readObject(source) : null;
  if (original) {
    const problem = await screenImage(who.userId, original);
    if (problem) return fail(problem, 422);
  }

  try {
    if (verdict.family === "image" && who.kind !== "product" && who.kind !== "document") {
      let cleaned: Buffer;
      try {
        cleaned = await cleanImage(original ?? (await readObject(source)), verdict.type);
      } catch {
        return fail("We couldn't read this image. Try saving it again as JPG or PNG.", 415);
      }
      const url = await putObject(key, cleaned, verdict.type);
      await deleteObject(source);
      return NextResponse.json({ url, key, name: safeName, size: cleaned.length, type: verdict.type });
    }
    const url = await copyObject(source, key, verdict.type, inline ? undefined : safeName);
    await deleteObject(source);
    return NextResponse.json({ url, key, name: safeName, size, type: verdict.type });
  } catch {
    return fail("Upload failed. Try again.", 502);
  }
}
