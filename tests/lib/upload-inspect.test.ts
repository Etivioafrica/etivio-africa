import { describe, expect, it } from "vitest";
import { LIMITS, inspectFile } from "@/lib/upload-inspect";
import { makeZip, officeParts, readerOf } from "../helpers/zip";

const fine = (r: Awaited<ReturnType<typeof inspectFile>>) => expect(r).toEqual({ ok: true });
const rejected = (r: Awaited<ReturnType<typeof inspectFile>>, code: string) => {
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.code).toBe(code);
};
const zip = (entries: Parameters<typeof makeZip>[0], opts?: Parameters<typeof makeZip>[1]) => inspectFile("zip", "zip", readerOf(makeZip(entries, opts)));
const office = (entries: Parameters<typeof makeZip>[0]) => inspectFile("office", "docx", readerOf(makeZip(entries)));

describe("zip files", () => {
  it("accepts an ordinary pack, including web data files and folders", async () => {
    fine(await zip([{ name: "icons/" }, { name: "icons/a.svg", data: "<svg/>" }, { name: "readme.txt", data: "hello" }, { name: "site/index.html", data: "<html/>" }, { name: "photo.png", data: "x" }]));
  });

  it.each(["setup.exe", "run.bat", "x.js", "x.ps1", "link.lnk", "tool.jar", "doc.docm", "old.doc", "page.php", "x.vbs"])("rejects a program or macro file inside: %s", async (name) => {
    rejected(await zip([{ name: "ok.txt", data: "a" }, { name: `stuff/${name}`, data: "x" }]), "zip_program");
  });

  it("sees through case, backslashes and trailing dots or spaces", async () => {
    for (const name of ["SETUP.EXE", "dir\\evil.Bat", "evil.exe.", "evil.exe ", "evil.exe . "]) rejected(await zip([{ name, data: "x" }]), "zip_program");
  });

  it("judges by the last extension, so a disguise like invoice.pdf.exe is caught", async () => {
    rejected(await zip([{ name: "invoice.pdf.exe", data: "x" }]), "zip_program");
  });

  it("rejects archives inside archives", async () => {
    for (const name of ["inner.zip", "x.rar", "x.7z", "x.tar.gz"]) rejected(await zip([{ name, data: "x" }]), "zip_nested");
  });

  it("rejects names that escape the folder, absolute paths, drive letters and streams", async () => {
    for (const name of ["../evil.txt", "a/../../b.txt", "/etc/passwd", "C:/x.txt", "a.txt:stream", "a\\..\\b.txt"]) rejected(await zip([{ name, data: "x" }]), "zip_path");
  });

  it("rejects password-protected zips, odd compression and symbolic links", async () => {
    rejected(await zip([{ name: "a.txt", data: "x", flags: 1 }]), "zip_encrypted");
    rejected(await zip([{ name: "a.txt", data: "x", method: 14 }]), "zip_method");
    rejected(await zip([{ name: "a.txt", data: "x", madeBy: 3, attr: 0xa1ff << 16 }]), "zip_link");
  });

  it("accepts a normal unix file, which has a file mode but is not a link", async () => {
    fine(await zip([{ name: "a.txt", data: "x", madeBy: 3, attr: 0x81a4 << 16 }]));
  });

  it("rejects zip bombs by ratio and by total size", async () => {
    rejected(await zip([{ name: "zeros.txt", data: "x", size: 200 * 1024 * 1024, compSize: 1000 }]), "zip_bomb");
    rejected(await zip([{ name: "a.dat", data: "x", size: 3 * 1024 ** 3, compSize: 2 * 1024 ** 3 }, { name: "b.dat", data: "x", size: 3 * 1024 ** 3, compSize: 2 * 1024 ** 3 }]), "zip_bomb");
  });

  it("rejects too many entries and empty zips", async () => {
    rejected(await zip(Array.from({ length: LIMITS.entries + 1 }, (_, i) => ({ name: `f${i}.txt`, data: "x" }))), "zip_many");
    rejected(await zip([]), "zip_empty");
  });

  it("rejects things that are not zips, or are cut off", async () => {
    rejected(await inspectFile("zip", "zip", readerOf("PK\x03\x04 not really a zip at all, just text")), "zip_broken");
    rejected(await inspectFile("zip", "zip", readerOf("PK")), "zip_broken");
    const whole = makeZip([{ name: "a.txt", data: "hello" }]);
    rejected(await inspectFile("zip", "zip", readerOf(whole.subarray(0, whole.length - 10))), "zip_broken");
  });

  it("isn't fooled by a second, innocent-looking zip hidden in the archive comment", async () => {
    // Different tools can pick different end records from such a file, so it is refused rather than guessed at.
    const fake = makeZip([{ name: "innocent.txt", data: "x" }]);
    const real = makeZip([{ name: "evil.exe", data: "x" }], { comment: String.fromCharCode(...fake) });
    const result = await inspectFile("zip", "zip", readerOf(real));
    expect(result.ok).toBe(false);
  });

  it("checks Word, Excel and PowerPoint files named inside a zip are real", async () => {
    fine(await zip([{ name: "a.docx", data: makeZip(officeParts()) }]));
    // An old binary Word file (which can hold macros) renamed .docx: Word opens it by content.
    const ole = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]);
    rejected(await zip([{ name: "report.docx", data: ole }]), "zip_fake_doc");
    rejected(await zip([{ name: "x.xlsx", data: "plain text" }]), "zip_fake_doc");
  });

  it("limits how many documents it will look at", async () => {
    const doc = makeZip(officeParts());
    rejected(await zip(Array.from({ length: LIMITS.nestedDocuments + 1 }, (_, i) => ({ name: `d${i}.docx`, data: doc }))), "zip_many_docs");
  });
});

describe("Office files", () => {
  it("accepts a plain document", async () => fine(await office(officeParts())));

  it("accepts charts that embed a workbook, and images", async () => {
    fine(await office(officeParts([{ name: "word/embeddings/Microsoft_Excel_Sheet1.xlsx", data: makeZip(officeParts()) }, { name: "word/media/image1.png", data: "x" }])));
  });

  it("rejects a zip that is only named like an Office file", async () => {
    rejected(await office([{ name: "readme.txt", data: "hi" }]), "office_fake");
  });

  it("rejects macros, ActiveX controls and embedded objects", async () => {
    for (const name of ["word/vbaProject.bin", "word/vbaData.xml", "word/activeX/activeX1.xml", "word/embeddings/oleObject1.bin"]) {
      rejected(await office(officeParts([{ name, data: "x" }])), "office_macro");
    }
  });

  it("rejects macro-enabled content types", async () => {
    rejected(await office(officeParts([], '<Types><Override PartName="/word/document.xml" ContentType="application/vnd.ms-word.document.macroEnabled.main+xml"/></Types>')), "office_macro");
  });

  it("rejects remote templates and linked objects, but allows ordinary web links", async () => {
    const rels = (type: string, mode = "External") => ({ name: "word/_rels/document.xml.rels", data: `<Relationships><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="https://evil.test/t.dotm" TargetMode="${mode}"/></Relationships>` });
    rejected(await office(officeParts([rels("attachedTemplate")])), "office_remote");
    rejected(await office(officeParts([rels("oleObject")])), "office_remote");
    fine(await office(officeParts([rels("hyperlink")])));
    fine(await office(officeParts([rels("attachedTemplate", "Internal")])));
  });

  it("still applies the zip rules to Office files", async () => {
    rejected(await office(officeParts([{ name: "word/payload.exe", data: "x" }])), "zip_program");
    rejected(await office(officeParts([{ name: "../x.xml", data: "x" }])), "zip_path");
  });
});

describe("e-books", () => {
  const epub = (extra: Parameters<typeof makeZip>[0] = []) => inspectFile("epub", "epub", readerOf(makeZip([{ name: "mimetype", data: "application/epub+zip" }, { name: "META-INF/container.xml", data: "<container/>" }, { name: "OEBPS/ch1.xhtml", data: "<html/>" }, ...extra])));
  it("accepts a real EPUB", async () => fine(await epub()));
  it("rejects scripts inside", async () => rejected(await epub([{ name: "OEBPS/run.js", data: "alert(1)" }]), "zip_program"));
  it("rejects a zip that isn't an EPUB", async () => rejected(await inspectFile("epub", "epub", readerOf(makeZip([{ name: "a.txt", data: "x" }]))), "epub_fake"));
});

describe("PDF files", () => {
  const pdf = (body: string) => inspectFile("pdf", "pdf", readerOf(`%PDF-1.7\n${body}\n%%EOF`));

  it("accepts an ordinary PDF, with links and a zoom action", async () => {
    fine(await pdf("1 0 obj << /Type /Catalog /OpenAction [3 0 R /Fit] /Pages 2 0 R >> endobj 4 0 obj << /S /URI /URI (https://etivio.co) >> endobj"));
  });

  it.each([
    ["/S /JavaScript /JS (app.alert(1))", "pdf_script"],
    ["/AA << /O << /JS (this.print()) >> >>", "pdf_script"],
    ["/JS 12 0 R", "pdf_script"],
    ["/S /Launch /F (cmd.exe)", "pdf_launch"],
    ["/Type /EmbeddedFile /Length 10", "pdf_attached"],
    ["/Names << /EmbeddedFiles 5 0 R >>", "pdf_attached"],
    ["/Subtype /RichMedia", "pdf_attached"],
    ["/Encrypt 9 0 R", "pdf_encrypted"],
  ])("rejects %s", async (body, code) => rejected(await pdf(body), code));

  it("sees through hex-escaped names", async () => {
    rejected(await pdf("/S /Java#53cript"), "pdf_script");
    rejected(await pdf("/S /#4aavaScript"), "pdf_script");
    rejected(await pdf("/S /#4Aava#53cript"), "pdf_script");
    rejected(await pdf("/S /L#61unch"), "pdf_launch");
  });

  it("doesn't flag words that merely start the same", async () => {
    fine(await pdf("/Type /Font /BaseFont /JSTypeface /Subtype /Type1 /EmbeddedFileFilter-not /LaunchDate"));
  });

  it("finds a marker that straddles two chunks", async () => {
    const filler = "a".repeat(LIMITS.chunk - 9 - 5);
    const result = await inspectFile("pdf", "pdf", readerOf(`%PDF-1.7\n${filler}/JavaScript\n%%EOF`));
    rejected(result, "pdf_script");
  });

  it("refuses PDFs too big to scan", async () => {
    rejected(await inspectFile("pdf", "pdf", { size: LIMITS.pdfBytes + 1, read: async () => new Uint8Array(0) }), "pdf_big");
  });
});

describe("CSV files", () => {
  const csv = (text: string, ext = "csv") => inspectFile("text", ext, readerOf(text));
  it("accepts normal data, including negatives and formulas", async () => {
    fine(await csv("name,amount\nAda,-50\nBola,=SUM(B2:B3)\n+234 801,@home"));
  });
  it.each(["=cmd|' /C calc'!A0", "+cmd|'/c calc'!A0", "@SUM(1+1)*cmd|' /c calc'!A0", '"=MSEXCEL|\'\\..\\..\\Windows\\System32\\cmd.exe /c calc\'!\'\'"', "=powershell|'-c calc'!A0"])("rejects a program-starting formula: %s", async (cell) => {
    rejected(await csv(`a,b\n1,${cell}`), "csv_formula");
  });
  it("only looks at CSV files", async () => fine(await csv("=cmd|' /C calc'!A0", "txt")));
});

describe("other files and failures", () => {
  it("passes families it has no rule for", async () => {
    fine(await inspectFile("image", "png", readerOf("x")));
    fine(await inspectFile("audio", "mp3", readerOf("x")));
  });
  it("rejects a file it can't read rather than keeping it", async () => {
    const broken = { size: 100, read: async () => Promise.reject(new Error("network")) };
    rejected(await inspectFile("zip", "zip", broken), "unreadable");
    rejected(await inspectFile("pdf", "pdf", broken), "unreadable");
  });
});
