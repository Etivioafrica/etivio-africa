import { constants, inflateRawSync } from "node:zlib";
import type { Family } from "./upload-safety";

// Looks inside files that can carry something harmful, before they are kept. upload-safety.ts already identifies a
// file from its first bytes and refuses programs and scripts by name; this goes further for the formats that hold
// other things:
//
//   zip, Office, e-book  every name in the archive is checked (programs, scripts, macros, nested archives, paths that
//                        escape the folder, links, encryption, zip bombs), Office files must really be Office files
//                        with no macros or remote templates, and documents named .docx/.xlsx/.pptx inside a zip must
//                        really be zips (Word opens old macro files named .docx).
//   PDF                  no JavaScript, launch actions, attached files, rich media or encryption.
//   CSV                  no spreadsheet formulas that start a program (DDE).
//
// It works on a "reader" (size plus a way to read a byte range), so large files are never loaded whole. Nothing here
// opens or runs a file's content. Limits are honest ones: it can't see inside compressed PDF object streams, inside
// other archives, or find malware that only an antivirus engine knows; it stops the usual ways files are weaponised.

export type Reader = { size: number; read: (start: number, end: number) => Promise<Uint8Array> };
export type Inspection = { ok: true } | { ok: false; error: string; code: string };

class Reject extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const LIMITS = {
  entries: 2000,
  directoryBytes: 4 * 1024 * 1024,
  totalUncompressed: 4 * 1024 ** 3,
  bombRatio: 200,
  bombMinBytes: 50 * 1024 * 1024,
  smallEntry: 256 * 1024,
  relsFiles: 300,
  nestedDocuments: 100,
  pdfBytes: 100 * 1024 * 1024,
  csvBytes: 50 * 1024 * 1024,
  chunk: 8 * 1024 * 1024,
};

const BROKEN = "This file looks damaged or isn't a proper zip. Save it again and try once more.";

// Programs, scripts, installers and macro documents. Web files that are plain data (html, svg, xml, css) are fine
// inside a pack: icon sets and website kits are normal products, and nothing here runs them.
const PROGRAMS = new Set(
  "exe dll com bat cmd msi msp scr cpl pif lnk reg hta wsf vbs vbe js mjs cjs jse ps1 psm1 sh bash zsh csh command jar apk aab ipa dmg pkg app deb rpm iso img vhd php phtml asp aspx jsp py rb pl cgi docm dotm xlsm xltm xlam pptm potm ppsm ppam sldm doc dot xls xlt ppt pps".split(" "),
);
const ARCHIVES = new Set("zip rar 7z gz tgz tar bz2 xz zst cab".split(" "));
const DOCUMENTS = new Set(["docx", "xlsx", "pptx"]);

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const latin1 = (b: Uint8Array) => Buffer.from(b).toString("latin1");

// ---------------------------------------------------------------------------------------------------------------------
// Zip

type Entry = { name: string; flags: number; method: number; compSize: number; size: number; offset: number; attr: number; madeBy: number };

async function zipEntries(r: Reader): Promise<Entry[]> {
  if (r.size < 22) throw new Reject("zip_broken", BROKEN);
  const tailStart = Math.max(0, r.size - 65557);
  const tail = await r.read(tailStart, r.size);
  // The end-of-directory record is the last one whose comment runs exactly to the end of the file, so a fake record
  // hidden in a comment can't stand in for it.
  let at = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (u32(tail, i) === 0x06054b50 && i + 22 + u16(tail, i + 20) === tail.length) {
      at = i;
      break;
    }
  }
  if (at < 0) throw new Reject("zip_broken", BROKEN);
  const count = u16(tail, at + 10);
  const cdSize = u32(tail, at + 12);
  const cdOffset = u32(tail, at + 16);
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new Reject("zip_big", "This zip is too large or has too many files to check. Split it into smaller zips.");
  if (count === 0) throw new Reject("zip_empty", "This zip is empty.");
  if (count > LIMITS.entries) throw new Reject("zip_many", `This zip holds more than ${LIMITS.entries.toLocaleString("en")} files. Split it into smaller zips.`);
  const eocd = tailStart + at;
  if (cdSize > LIMITS.directoryBytes || cdOffset + cdSize > eocd) throw new Reject("zip_broken", BROKEN);

  const cd = await r.read(cdOffset, cdOffset + cdSize);
  const entries: Entry[] = [];
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > cd.length || u32(cd, p) !== 0x02014b50) throw new Reject("zip_broken", BROKEN);
    const nameLen = u16(cd, p + 28);
    const next = p + 46 + nameLen + u16(cd, p + 30) + u16(cd, p + 32);
    if (next > cd.length) throw new Reject("zip_broken", BROKEN);
    const flags = u16(cd, p + 8);
    const raw = cd.subarray(p + 46, p + 46 + nameLen);
    const entry: Entry = {
      name: new TextDecoder(flags & 0x800 ? "utf-8" : "latin1").decode(raw),
      flags,
      method: u16(cd, p + 10),
      compSize: u32(cd, p + 20),
      size: u32(cd, p + 24),
      offset: u32(cd, p + 42),
      attr: u32(cd, p + 38),
      madeBy: u16(cd, p + 4),
    };
    if (entry.offset >= cdOffset) throw new Reject("zip_broken", BROKEN);
    entries.push(entry);
    p = next;
  }
  return entries;
}

const lastPart = (name: string) => name.replace(/\/+$/, "").split("/").pop() ?? "";
// Windows ignores trailing dots and spaces, so "setup.exe " is still setup.exe.
const extOfEntry = (name: string) => {
  const part = lastPart(name).replace(/[ .]+$/, "");
  const dot = part.lastIndexOf(".");
  return dot > 0 ? part.slice(dot + 1).toLowerCase() : "";
};

// What every entry has to satisfy, whatever the zip is for.
function checkEntries(entries: Entry[]) {
  let total = 0;
  for (const e of entries) {
    const name = e.name.replace(/\\/g, "/");
    if (name.includes("\0") || name.includes(":") || name.startsWith("/") || name.split("/").includes("..") || name.length > 300) throw new Reject("zip_path", `This zip has a file with an unsafe name ("${name.slice(0, 60)}"). Re-create the zip from the folder.`);
    if (e.flags & 1) throw new Reject("zip_encrypted", "This zip is password protected, so it can't be checked. Upload it without a password.");
    if (e.method !== 0 && e.method !== 8) throw new Reject("zip_method", "This zip uses an unusual compression. Re-create it as a standard zip.");
    if (e.madeBy >> 8 === 3 && ((e.attr >>> 16) & 0xf000) === 0xa000) throw new Reject("zip_link", "This zip contains shortcuts (symbolic links), which aren't allowed.");
    if (name.endsWith("/")) continue;
    const ext = extOfEntry(name);
    if (PROGRAMS.has(ext)) throw new Reject("zip_program", `This zip contains ".${ext}" files (programs, scripts or macro documents), which can't be uploaded. Remove "${lastPart(name).slice(0, 60)}" and try again.`);
    if (ARCHIVES.has(ext)) throw new Reject("zip_nested", `This zip contains another archive ("${lastPart(name).slice(0, 60)}"), which can't be checked. Put the files in the zip directly.`);
    if (e.size > LIMITS.bombMinBytes && e.compSize > 0 && e.size / e.compSize > LIMITS.bombRatio) throw new Reject("zip_bomb", "This zip expands to far more than its size (a \"zip bomb\"), so it can't be uploaded.");
    total += e.size;
    if (total > LIMITS.totalUncompressed) throw new Reject("zip_bomb", "This zip expands to more than 4 GB, which isn't allowed. Split it into smaller zips.");
  }
}

// The start of an entry's content, `limit` bytes at most (after decompression).
async function entryBytes(r: Reader, e: Entry, limit: number): Promise<Uint8Array> {
  const header = await r.read(e.offset, Math.min(e.offset + 30, r.size));
  if (header.length < 30 || u32(header, 0) !== 0x04034b50) throw new Reject("zip_broken", BROKEN);
  const start = e.offset + 30 + u16(header, 26) + u16(header, 28);
  const take = Math.min(e.compSize || e.size, limit + 1024);
  const data = await r.read(start, Math.min(start + take, r.size));
  if (e.method === 0) return data.subarray(0, limit);
  try {
    // A cut-off stream is fine here: only the beginning is wanted.
    return inflateRawSync(data, { finishFlush: constants.Z_SYNC_FLUSH, maxOutputLength: limit * 4 + 1024 * 1024 }).subarray(0, limit);
  } catch {
    throw new Reject("zip_broken", BROKEN);
  }
}

const smallText = async (r: Reader, e: Entry) => {
  if (e.size > LIMITS.smallEntry) throw new Reject("office_odd", "This Office file has unusually large internal settings, so it can't be checked.");
  return latin1(await entryBytes(r, e, LIMITS.smallEntry));
};

// Documents named .docx/.xlsx/.pptx inside a zip must really be zips: Word and Excel open old macro files by content,
// not by name.
async function checkNestedDocuments(r: Reader, entries: Entry[]) {
  const docs = entries.filter((e) => !e.name.endsWith("/") && DOCUMENTS.has(extOfEntry(e.name)));
  if (docs.length > LIMITS.nestedDocuments) throw new Reject("zip_many_docs", `This zip holds more than ${LIMITS.nestedDocuments} Office files, which can't all be checked. Split it into smaller zips.`);
  for (const e of docs) {
    const head = await entryBytes(r, e, 8);
    if (!(head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04)) throw new Reject("zip_fake_doc", `"${lastPart(e.name).slice(0, 60)}" is named like a Word, Excel or PowerPoint file but isn't one, so it can't be uploaded.`);
  }
}

// A real .docx/.xlsx/.pptx: it has its content list, and no macros, ActiveX controls, embedded programs or remote templates.
async function checkOffice(r: Reader, entries: Entry[]) {
  const names = entries.map((e) => e.name.replace(/\\/g, "/"));
  const lower = names.map((n) => n.toLowerCase());
  const types = entries[names.indexOf("[Content_Types].xml")];
  if (!types) throw new Reject("office_fake", "This isn't a real Word, Excel or PowerPoint file. Open it in the app and save it again.");
  if (lower.some((n) => /(^|\/)vbaproject\.bin$/.test(n) || /(^|\/)vbadata\.xml$/.test(n) || /(^|\/)activex\//.test(n) || /(^|\/)embeddings\/[^/]*\.(bin|ole)$/.test(n))) {
    throw new Reject("office_macro", "This Office file contains macros, ActiveX controls or embedded objects, which aren't allowed. Save a copy without them (a plain .docx, .xlsx or .pptx) and upload that.");
  }
  if (/macroEnabled|vbaProject/i.test(await smallText(r, types))) throw new Reject("office_macro", "This Office file allows macros, which isn't allowed. Save it as a plain .docx, .xlsx or .pptx.");
  const rels = entries.filter((e) => e.name.toLowerCase().endsWith(".rels"));
  if (rels.length > LIMITS.relsFiles) throw new Reject("office_odd", "This Office file has an unusual structure, so it can't be checked.");
  for (const e of rels) {
    for (const tag of (await smallText(r, e)).match(/<Relationship\b[^>]*>/gi) ?? []) {
      const type = /\bType="([^"]*)"/i.exec(tag)?.[1] ?? "";
      const external = /\bTargetMode="External"/i.test(tag);
      if (/vbaProject/i.test(type) || (external && /(attachedTemplate|oleObject|subDocument|frame|package)/i.test(type))) {
        throw new Reject("office_remote", "This Office file pulls in a remote template or object, or a macro project, which isn't allowed.");
      }
    }
  }
}

async function inspectZip(family: "zip" | "office" | "epub", r: Reader): Promise<void> {
  const entries = await zipEntries(r);
  checkEntries(entries);
  if (family === "office") return checkOffice(r, entries);
  if (family === "epub") {
    if (!entries.some((e) => e.name === "META-INF/container.xml")) throw new Reject("epub_fake", "This isn't a real e-book (EPUB) file.");
    return;
  }
  await checkNestedDocuments(r, entries);
}

// ---------------------------------------------------------------------------------------------------------------------
// Whole-file scans (PDF, CSV)

// A PDF name such as /JavaScript, also written with hex escapes (/Java#53cript) which viewers read the same way.
const hexClass = (code: number) =>
  code
    .toString(16)
    .toUpperCase()
    .replace(/[A-F]/g, (d) => `[${d}${d.toLowerCase()}]`);
const pdfName = (name: string, after = "(?![A-Za-z0-9#_.\\-])") => new RegExp(`/${[...name].map((c) => `(?:${c}|#${hexClass(c.charCodeAt(0))})`).join("")}${after}`);

const PDF_RULES: { code: string; re: RegExp; error: string }[] = [
  { code: "pdf_script", re: pdfName("JavaScript"), error: "This PDF contains scripts (JavaScript). Export a plain copy (for example, Print to PDF) and upload that." },
  // "/JS" is only a script when it has a value after it; a bare three-byte match would also appear by chance in image data.
  { code: "pdf_script", re: pdfName("JS", "(?=\\s*(?:\\(|<|\\d+\\s+\\d+\\s+R))"), error: "This PDF contains scripts (JavaScript). Export a plain copy (for example, Print to PDF) and upload that." },
  { code: "pdf_launch", re: pdfName("Launch"), error: "This PDF can open other programs (a launch action), which isn't allowed. Export a plain copy and upload that." },
  { code: "pdf_attached", re: pdfName("EmbeddedFiles"), error: "This PDF has files attached inside it, which isn't allowed. Export a plain copy and upload that." },
  { code: "pdf_attached", re: pdfName("EmbeddedFile"), error: "This PDF has files attached inside it, which isn't allowed. Export a plain copy and upload that." },
  { code: "pdf_attached", re: pdfName("RichMedia"), error: "This PDF has embedded media or Flash content, which isn't allowed. Export a plain copy and upload that." },
  { code: "pdf_encrypted", re: pdfName("Encrypt"), error: "This PDF is encrypted, so it can't be checked. Upload it without a password." },
];

// CSV cells that start a program when opened in Excel (DDE): a program name, a pipe, then the arguments in quotes, as in
// =cmd|' /C calc'!A0. The program often comes after other formula characters, so only that shape is matched.
const CSV_DDE = /\b(?:cmd|powershell|mshta|msexcel|rundll32|wscript|cscript|regsvr32|certutil|bitsadmin)(?:\.exe)?\s*\|\s*['"]/i;

// Reads the whole file in chunks, a little overlapping so nothing is missed at the joins.
async function scan(r: Reader, test: (text: string) => Inspection | null): Promise<Inspection> {
  const overlap = 256;
  for (let start = 0; start < r.size; start += LIMITS.chunk - overlap) {
    const end = Math.min(r.size, start + LIMITS.chunk);
    const found = test(latin1(await r.read(start, end)));
    if (found) return found;
    if (end >= r.size) break;
  }
  return { ok: true };
}

const bad = (code: string, error: string): Inspection => ({ ok: false, code, error });

export async function inspectFile(family: Family, ext: string, r: Reader): Promise<Inspection> {
  try {
    if (family === "zip" || family === "office" || family === "epub") {
      await inspectZip(family, r);
      return { ok: true };
    }
    if (family === "pdf") {
      if (r.size > LIMITS.pdfBytes) return bad("pdf_big", `PDFs up to ${LIMITS.pdfBytes / 1024 / 1024} MB can be checked. Compress this one (or split it) and try again.`);
      return await scan(r, (text) => {
        for (const rule of PDF_RULES) if (rule.re.test(text)) return bad(rule.code, rule.error);
        return null;
      });
    }
    if (family === "text" && ext === "csv") {
      if (r.size > LIMITS.csvBytes) return bad("csv_big", `CSV files up to ${LIMITS.csvBytes / 1024 / 1024} MB can be checked. Split it into smaller files.`);
      return await scan(r, (text) => (CSV_DDE.test(text) ? bad("csv_formula", "This CSV has a formula that could run a program when opened in Excel, so it can't be uploaded.") : null));
    }
    return { ok: true };
  } catch (e) {
    if (e instanceof Reject) return bad(e.code, e.message);
    // Anything unexpected means the file couldn't be checked, and a file that can't be checked isn't kept.
    return bad("unreadable", "We couldn't check this file. Save it again and try once more.");
  }
}
