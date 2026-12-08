import { beforeEach, describe, expect, it, vi } from "vitest";
import { json, post } from "../helpers/request";
import { makeZip } from "../helpers/zip";

// An in-memory stand-in for the bucket, so the route is tested end to end on real bytes.
const store = new Map<string, Uint8Array>();
const calls = { copies: [] as [string, string][], afterFirstRead: null as null | (() => void), failCopyTo: null as null | string };
const bytes = (s: string | Uint8Array) => (typeof s === "string" ? new TextEncoder().encode(s) : s);

vi.mock("@/lib/upload-server", () => ({ uploader: vi.fn(), screenImage: vi.fn(async () => null), cleanImage: vi.fn(async (b: Buffer) => b) }));
vi.mock("@/lib/r2", () => ({
  INCOMING: "incoming",
  QUARANTINE: "quarantine",
  UPLOAD_KINDS: { avatar: { folder: "avatars", maxMb: 5 }, product: { folder: "products", maxMb: 500 }, document: { folder: "documents", maxMb: 200 } },
  objectKey: (kind: string, name: string) => `${kind}s/final-${name}`,
  objectSize: async (key: string) => store.get(key)?.length ?? null,
  readObject: async (key: string, n?: number) => {
    const data = Buffer.from(n ? store.get(key)!.subarray(0, n) : store.get(key)!);
    // The moment an attacker would pick: right after the file was first looked at.
    const hook = calls.afterFirstRead;
    calls.afterFirstRead = null;
    hook?.();
    return data;
  },
  readRange: async (key: string, start: number, end: number) => store.get(key)!.subarray(start, end),
  putObject: async (key: string, body: Uint8Array) => (store.set(key, body), `https://cdn.test/${key}`),
  deleteObject: async (key: string | null) => void (key && store.delete(key)),
  copyObject: async (from: string, to: string) => {
    if (calls.failCopyTo && to.startsWith(calls.failCopyTo)) throw new Error("copy failed");
    if (!store.has(from)) throw new Error("NoSuchKey");
    store.set(to, store.get(from)!);
    calls.copies.push([from, to]);
    return `https://cdn.test/${to}`;
  },
}));

import { uploader } from "@/lib/upload-server";
import { POST } from "@/app/api/upload/finish/route";

const ID = "123e4567-e89b-42d3-a456-426614174000";
const incoming = (user = "user-1") => `incoming/${user}/${ID}`;
const as = (kind: string, userId = "user-1") => vi.mocked(uploader).mockResolvedValue({ userId, kind } as never);
const finish = (kind: string, name: string, key = incoming()) => POST(post("/api/upload/finish", { body: { kind, key, name } }));
const keys = () => [...store.keys()];
const finals = () => keys().filter((k) => !k.startsWith("incoming/") && !k.startsWith("quarantine/"));

const PDF_OK = "%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF";
const PDF_JS = "%PDF-1.7\n1 0 obj << /S /JavaScript /JS (app.alert(1)) >> endobj\n%%EOF";

beforeEach(() => {
  store.clear();
  calls.copies = [];
  calls.afterFirstRead = null;
  calls.failCopyTo = null;
  as("product");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("POST /api/upload/finish: product and document files", () => {
  it("keeps a clean PDF, and leaves nothing behind in incoming or quarantine", async () => {
    store.set(incoming(), bytes(PDF_OK));
    const res = await finish("product", "guide.pdf");
    expect(res.status).toBe(200);
    expect((await json(res)).type).toBe("application/pdf");
    expect(finals()).toHaveLength(1);
    expect(keys().filter((k) => k.startsWith("incoming/") || k.startsWith("quarantine/"))).toEqual([]);
  });

  it("checks a private copy: the file is moved to quarantine first, then on to its folder", async () => {
    store.set(incoming(), bytes(PDF_OK));
    await finish("product", "guide.pdf");
    expect(calls.copies[0]).toEqual([incoming(), `quarantine/user-1/${ID}`]);
    expect(calls.copies[1][0]).toBe(`quarantine/user-1/${ID}`);
  });

  it("refuses a PDF with scripts, deletes it and keeps nothing", async () => {
    store.set(incoming(), bytes(PDF_JS));
    const res = await finish("product", "guide.pdf");
    expect(res.status).toBe(422);
    expect(String((await json(res)).error)).toMatch(/scripts/);
    expect(keys()).toEqual([]);
  });

  it("refuses a zip holding a program, deletes it, and logs the attempt", async () => {
    store.set(incoming(), makeZip([{ name: "kit/readme.txt", data: "hi" }, { name: "kit/setup.exe", data: "MZ" }]));
    const res = await finish("document", "kit.zip");
    expect(res.status).toBe(422);
    expect(keys()).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith("[upload-blocked]", expect.stringContaining('"code":"zip_program"'));
  });

  it("keeps a clean zip", async () => {
    store.set(incoming(), makeZip([{ name: "icons/a.svg", data: "<svg/>" }, { name: "readme.txt", data: "hi" }]));
    expect((await finish("product", "icons.zip")).status).toBe(200);
    expect(finals()).toHaveLength(1);
  });

  it("can't be fooled by swapping the file after it was checked", async () => {
    // The attacker still holds the signed upload link, and PUTs a different file right after the route first looked at
    // the original. What is kept must be the file that was checked, never the swapped one.
    store.set(incoming(), bytes(PDF_OK));
    calls.afterFirstRead = () => store.set(incoming(), bytes(PDF_JS));
    const res = await finish("product", "guide.pdf");
    expect(res.status).toBe(200);
    expect(finals()).toHaveLength(1);
    expect(new TextDecoder().decode(store.get(finals()[0]))).toBe(PDF_OK);
  });

  it("refuses a file that isn't what its name says, and one with a blocked name", async () => {
    store.set(incoming(), bytes(PDF_OK));
    expect((await finish("product", "guide.png")).status).toBe(415);
    store.set(incoming(), bytes(PDF_OK));
    expect((await finish("product", "setup.exe")).status).toBe(415);
    expect(keys()).toEqual([]);
  });

  it("fails cleanly when the file can't be copied for checking", async () => {
    store.set(incoming(), bytes(PDF_OK));
    calls.failCopyTo = "quarantine/";
    const res = await finish("product", "guide.pdf");
    expect(res.status).toBe(502);
    expect(keys()).toEqual([]);
  });

  it("says so when the upload never arrived", async () => {
    expect((await finish("product", "guide.pdf")).status).toBe(400);
  });

  it("only accepts the signed-in person's own incoming key", async () => {
    store.set(incoming("someone-else"), bytes(PDF_OK));
    expect((await finish("product", "guide.pdf", incoming("someone-else"))).status).toBe(400);
    expect(store.has(incoming("someone-else"))).toBe(true);
    expect((await finish("product", "guide.pdf", "quarantine/user-1/" + ID)).status).toBe(400);
  });

  it("refuses an empty file", async () => {
    store.set(incoming(), new Uint8Array(0));
    expect((await finish("product", "guide.pdf")).status).toBe(400);
    expect(keys()).toEqual([]);
  });
});

describe("POST /api/upload/finish: other kinds", () => {
  it("doesn't use quarantine for pictures, which are re-saved instead", async () => {
    as("avatar");
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    store.set(incoming(), png);
    const res = await finish("avatar", "me.png");
    expect(res.status).toBe(200);
    expect(calls.copies).toEqual([]);
    expect(keys().some((k) => k.startsWith("quarantine/"))).toBe(false);
  });
});
