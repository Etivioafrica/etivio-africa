import { deflateRawSync } from "node:zlib";
import type { Reader } from "@/lib/upload-inspect";

// Builds small real zip files in memory, so the inspector is tested on actual archive bytes.

export type ZipEntry = { name: string; data?: Uint8Array | string; deflate?: boolean; flags?: number; attr?: number; madeBy?: number; method?: number; size?: number; compSize?: number };

const bytes = (d: Uint8Array | string | undefined) => (typeof d === "string" ? new TextEncoder().encode(d) : (d ?? new Uint8Array(0)));
const le16 = (n: number) => [n & 255, (n >> 8) & 255];
const le32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];

export function makeZip(entries: ZipEntry[], { comment = "" }: { comment?: string } = {}): Uint8Array {
  const out: number[] = [];
  const central: number[] = [];
  for (const e of entries) {
    const raw = bytes(e.data);
    const deflate = e.deflate ?? true;
    const body = deflate && raw.length ? new Uint8Array(deflateRawSync(raw)) : raw;
    const method = e.method ?? (deflate && raw.length ? 8 : 0);
    const name = [...new TextEncoder().encode(e.name)];
    const offset = out.length;
    const compSize = e.compSize ?? body.length;
    const size = e.size ?? raw.length;
    out.push(...le32(0x04034b50), ...le16(20), ...le16(e.flags ?? 0), ...le16(method), ...le16(0), ...le16(0), ...le32(0), ...le32(compSize), ...le32(size), ...le16(name.length), ...le16(0), ...name, ...body);
    central.push(...le32(0x02014b50), ...le16(((e.madeBy ?? 0) << 8) | 20), ...le16(20), ...le16(e.flags ?? 0), ...le16(method), ...le16(0), ...le16(0), ...le32(0), ...le32(compSize), ...le32(size), ...le16(name.length), ...le16(0), ...le16(0), ...le16(0), ...le16(0), ...le32(e.attr ?? 0), ...le32(offset), ...name);
  }
  const cdOffset = out.length;
  const note = [...new TextEncoder().encode(comment)];
  out.push(...central, ...le32(0x06054b50), ...le16(0), ...le16(0), ...le16(entries.length), ...le16(entries.length), ...le32(central.length), ...le32(cdOffset), ...le16(note.length), ...note);
  return Uint8Array.from(out);
}

export const readerOf = (data: Uint8Array | string): Reader => {
  const b = bytes(data);
  return { size: b.length, read: async (start, end) => b.subarray(start, end) };
};

// The files an Office document needs to be a real one.
export const officeParts = (extra: ZipEntry[] = [], contentTypes = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'): ZipEntry[] => [
  { name: "[Content_Types].xml", data: contentTypes },
  { name: "_rels/.rels", data: '<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
  { name: "word/document.xml", data: "<w:document/>" },
  ...extra,
];
