/**
 * Turns an uploaded file into sections that keep their page, slide or heading reference.
 * Nothing is dropped silently: whatever can't be read is listed in `warnings`.
 * PDFs need poppler-utils and tesseract on the server.
 */
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { unzipSync } from "fflate";

export class ExtractError extends Error {}

export type Picture = { bytes: Uint8Array; ext: "png" | "jpg" | "gif" | "webp" };
export type Section = { ref: string; title: string; text: string; images: string[] };
export type Extracted = { sections: Section[]; pictures: Map<string, Picture>; warnings: string[] };

export const KINDS = ["pdf", "docx", "pptx", "txt", "csv"] as const;
export type Kind = (typeof KINDS)[number];
export const MAX_FILE = 25 * 1024 * 1024;
export const MAX_PAGES = 500;
export const MAX_OCR_PAGES = 100;
export const MAX_PICTURES = 40;
const MAX_UNZIPPED = 150 * 1024 * 1024;

export const OCR_LANGUAGES = { English: "eng", Hindi: "hin", Kannada: "kan", Telugu: "tel", Tamil: "tam", Malayalam: "mal" } as const;

export function kindOf(name: string, bytes: Uint8Array): Kind {
  const ext = name.toLowerCase().split(".").pop() as Kind;
  if (!KINDS.includes(ext)) throw new ExtractError("Upload a PDF, DOCX, PPTX, TXT or CSV file");
  if (!bytes.length) throw new ExtractError("The file is empty");
  if (bytes.length > MAX_FILE) throw new ExtractError("Files must be 25 MB or smaller");
  const starts = (s: string) => Buffer.from(bytes.subarray(0, s.length)).toString("latin1") === s;
  if (ext === "pdf" && !starts("%PDF")) throw new ExtractError("This isn't a real PDF file");
  if ((ext === "docx" || ext === "pptx") && !starts("PK")) throw new ExtractError(`This isn't a real ${ext.toUpperCase()} file (old .doc and .ppt files need saving in the new format)`);
  return ext;
}

const tidy = (s: string) => s.normalize("NFC").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b\u000e-\u001f]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

export function decodeText(bytes: Uint8Array): string {
  const enc = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  let text: string;
  try { text = new TextDecoder(enc, { fatal: true }).decode(bytes); }
  catch { throw new ExtractError("Save the file as UTF-8 text and upload it again"); }
  if (/\u0000/.test(text)) throw new ExtractError("This doesn't look like a text file");
  return text;
}

/** Long plain text is split at headings or paragraphs so each part can be referred to. */
export function textSections(text: string, size = 4000): Section[] {
  const out: Section[] = [];
  let title = "", buf = "";
  const push = () => { if (buf.trim()) out.push({ ref: `part ${out.length + 1}`, title: title || buf.trim().split("\n")[0].slice(0, 80), text: tidy(buf), images: [] }); buf = ""; };
  for (const para of tidy(text).split(/\n\n/)) {
    const heading = /^#{1,4}\s+(.+)$/m.exec(para)?.[1];
    if (heading) { push(); title = heading.slice(0, 80); }
    if (buf.length + para.length > size) push();
    // a single enormous paragraph is split on line or sentence ends, never truncated
    let rest = para;
    while (rest.length > size) {
      const cut = Math.max(rest.lastIndexOf("\n", size), rest.lastIndexOf(". ", size), rest.lastIndexOf("। ", size));
      const at = cut > size / 2 ? cut + 1 : size;
      buf += rest.slice(0, at); push(); rest = rest.slice(at);
    }
    buf += rest + "\n\n";
  }
  push();
  return out;
}

const run = promisify(execFile);
async function tool(cmd: string, args: string[]) {
  try {
    return (await run(cmd, args, { maxBuffer: 80 * 1024 * 1024, timeout: 120_000 })).stdout;
  } catch (e: any) {
    if (e.code === "ENOENT") throw new ExtractError(`The server is missing "${cmd}". Install poppler-utils and tesseract-ocr.`);
    if (/password/i.test(e.stderr ?? "")) throw new ExtractError("This PDF is password protected");
    throw new ExtractError("This file is damaged and couldn't be read");
  }
}

/** Runs of lines with three or more columns are kept as a table, which plain reading order would scramble. */
export function tablesIn(layout: string): string[] {
  const out: string[] = [];
  let rows: string[][] = [];
  const flush = () => { if (rows.length >= 3) out.push(rows.map((r) => r.join(" | ")).join("\n")); rows = []; };
  for (const line of layout.split("\n")) {
    const cells = line.trim().split(/\s{2,}/);
    if (cells.length >= 3 && cells.every((c) => c.length < 60)) rows.push(cells);
    else flush();
  }
  flush();
  return out;
}

/** Two columns of prose side by side: reading-order mode can interleave them, content order usually doesn't. */
export function twoColumns(layout: string): boolean {
  const lines = layout.split("\n").filter((l) => l.trim());
  const split = lines.filter((l) => { const c = l.trim().split(/\s{3,}/); return c.length === 2 && c.every((x) => x.length > 15); });
  return split.length >= 3 && split.length > lines.length / 2;
}

async function pdf(bytes: Uint8Array, language: keyof typeof OCR_LANGUAGES): Promise<Extracted> {
  const dir = await mkdtemp(path.join(tmpdir(), "qm-pdf-"));
  const warnings: string[] = [];
  const pictures = new Map<string, Picture>();
  try {
    const file = path.join(dir, "in.pdf");
    await writeFile(file, bytes);
    const pages = Number(/^Pages:\s+(\d+)/m.exec(await tool("pdfinfo", [file]))?.[1] ?? 0);
    if (!pages) throw new ExtractError("This PDF has no readable pages");
    if (pages > MAX_PAGES) throw new ExtractError(`This PDF has ${pages} pages. Split it into parts of up to ${MAX_PAGES}.`);
    const flow = (await tool("pdftotext", ["-enc", "UTF-8", file, "-"])).split("\f");
    const layout = (await tool("pdftotext", ["-enc", "UTF-8", "-layout", file, "-"])).split("\f");
    const raw = (await tool("pdftotext", ["-enc", "UTF-8", "-raw", file, "-"])).split("\f");
    const sections: Section[] = [];
    let ocr = 0;
    const unread: number[] = [];
    for (let p = 1; p <= pages; p++) {
      let text = tidy((twoColumns(layout[p - 1] ?? "") ? raw : flow)[p - 1] ?? "");
      if (text.replace(/\s/g, "").length < 25) {
        if (ocr < MAX_OCR_PAGES) {
          ocr++;
          const stem = path.join(dir, `ocr${p}`);
          await tool("pdftoppm", ["-r", "200", "-png", "-singlefile", "-f", String(p), "-l", String(p), file, stem]);
          const lang = language === "English" ? "eng" : `${OCR_LANGUAGES[language]}+eng`;
          const read = tidy(await tool("tesseract", [`${stem}.png`, "-", "-l", lang]));
          if (read.length > text.length) text = read;
        } else unread.push(p);
      }
      const tables = tablesIn(layout[p - 1] ?? "");
      if (tables.length) text += `\n\n${tables.map((t) => `[Table]\n${t}`).join("\n\n")}`;
      sections.push({ ref: `p. ${p}`, title: text.split("\n")[0]?.slice(0, 80) ?? "", text, images: [] });
    }
    if (ocr) warnings.push(`${ocr} scanned page${ocr > 1 ? "s were" : " was"} read by OCR. Check names and numbers against the original.`);
    if (unread.length) warnings.push(`Pages ${unread.join(", ")} are scanned and were not read (OCR limit ${MAX_OCR_PAGES}). Upload them separately.`);

    await tool("pdfimages", ["-png", "-p", file, path.join(dir, "img")]);
    let skipped = 0;
    for (const name of (await readdir(dir)).filter((n) => n.startsWith("img-")).sort()) {
      const png = await readFile(path.join(dir, name));
      const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
      const page = Number(name.split("-")[1]);
      // icons, rules and the scan of a whole page are not diagrams
      if (w < 150 || h < 120 || png.length > 4 * 1024 * 1024 || (flow[page - 1] ?? "").trim().length < 25) continue;
      if (pictures.size >= MAX_PICTURES) { skipped++; continue; }
      const id = `img${pictures.size + 1}`;
      pictures.set(id, { bytes: png, ext: "png" });
      sections[page - 1]?.images.push(id);
    }
    if (skipped) warnings.push(`${skipped} more pictures were left out (limit ${MAX_PICTURES}).`);
    return { sections, pictures, warnings };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function unzip(bytes: Uint8Array): Record<string, Uint8Array> {
  let total = 0;
  try {
    return unzipSync(bytes, {
      filter: (f) => {
        if (!/\.(xml|rels|png|jpe?g|gif|webp)$/i.test(f.name)) return false;
        total += f.originalSize;
        if (total > MAX_UNZIPPED) throw new ExtractError("This file unpacks to more than 150 MB");
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ExtractError) throw e;
    throw new ExtractError("This file is damaged and couldn't be read");
  }
}

const xmlText = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
/** The text runs of one paragraph, for Word (w:) and PowerPoint (a:). */
const runs = (xml: string) => xmlText([...xml.matchAll(/<(?:w|a):(t|tab|br)\b[^>]*?(?:\/>|>([^<]*)<\/(?:w|a):t>)/g)].map((m) => (m[1] === "t" ? m[2] ?? "" : m[1] === "tab" ? "\t" : "\n")).join(""));
const paragraphs = (xml: string, p: "w" | "a") => [...xml.matchAll(new RegExp(`<${p}:p[ >][\\s\\S]*?</${p}:p>`, "g"))].map((m) => m[0]);

const rels = (files: Record<string, Uint8Array>, part: string) => {
  const dir = path.posix.dirname(part);
  const xml = files[`${dir}/_rels/${path.posix.basename(part)}.rels`];
  const out = new Map<string, string>();
  if (xml) for (const m of decodeText(xml).matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[0])?.[1], target = /\bTarget="([^"]+)"/.exec(m[0])?.[1];
    if (id && target) out.set(id, target.startsWith("/") ? target.slice(1) : path.posix.normalize(`${dir}/${target}`));
  }
  return out;
};

function takePicture(files: Record<string, Uint8Array>, name: string, pictures: Map<string, Picture>, seen: Map<string, string>): string | null {
  const bytes = files[name];
  const ext = /\.(png|jpe?g|gif|webp)$/i.exec(name)?.[1].toLowerCase().replace("jpeg", "jpg") as Picture["ext"] | undefined;
  // tiny files are bullets and logos
  if (!bytes || !ext || bytes.length < 4000 || bytes.length > 4 * 1024 * 1024) return null;
  if (seen.has(name)) return seen.get(name)!;
  if (pictures.size >= MAX_PICTURES) return null;
  const id = `img${pictures.size + 1}`;
  pictures.set(id, { bytes, ext });
  seen.set(name, id);
  return id;
}

function docx(bytes: Uint8Array): Extracted {
  const files = unzip(bytes);
  const main = files["word/document.xml"];
  if (!main) throw new ExtractError("This DOCX has no document inside");
  const xml = decodeText(main);
  const link = rels(files, "word/document.xml");
  const pictures = new Map<string, Picture>(), seen = new Map<string, string>();
  const sections: Section[] = [];
  let cur: Section = { ref: "", title: "", text: "", images: [] };
  const push = () => {
    if (!cur.text.trim() && !cur.images.length) return;
    const parts = textSections(cur.text);
    parts.forEach((p, i) => sections.push({ ...cur, ref: `section ${sections.length + 1}`, title: cur.title || p.title, text: p.text, images: i ? [] : cur.images }));
    if (!parts.length) sections.push({ ...cur, ref: `section ${sections.length + 1}` });
  };
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? xml;
  for (const block of body.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g)) {
    const b = block[0];
    for (const m of b.matchAll(/r:embed="([^"]+)"/g)) {
      const id = takePicture(files, link.get(m[1]) ?? "", pictures, seen);
      if (id) cur.images.push(id);
    }
    if (b.startsWith("<w:tbl>")) {
      const rows = [...b.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map((r) => [...r[0].matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((c) => paragraphs(c[0], "w").map(runs).join(" ").trim()).join(" | "));
      cur.text += `\n[Table]\n${rows.join("\n")}\n\n`;
      continue;
    }
    const text = runs(b).trim();
    if (!text) continue;
    if (/<w:pStyle w:val="(Heading\d|Title)"/i.test(b)) {
      push();
      cur = { ref: "", title: text.slice(0, 80), text: `${text}\n\n`, images: [] };
    } else cur.text += /<w:numPr>|<w:pStyle w:val="List/.test(b) ? `- ${text}\n` : `${text}\n\n`;
  }
  push();
  return { sections, pictures, warnings: [] };
}

function pptx(bytes: Uint8Array): Extracted {
  const files = unzip(bytes);
  const deck = files["ppt/presentation.xml"];
  if (!deck) throw new ExtractError("This PPTX has no slides inside");
  const link = rels(files, "ppt/presentation.xml");
  const slides = [...decodeText(deck).matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map((m) => link.get(m[1])!).filter((n) => files[n]);
  if (slides.length > MAX_PAGES) throw new ExtractError(`This deck has ${slides.length} slides. Split it into parts of up to ${MAX_PAGES}.`);
  const pictures = new Map<string, Picture>(), seen = new Map<string, string>();
  const sections = slides.map((name, i): Section => {
    const xml = decodeText(files[name]);
    const links = rels(files, name);
    const lines = paragraphs(xml, "a").map((p) => runs(p).trim()).filter(Boolean);
    const notes = [...links.values()].find((t) => /notesSlide\d+\.xml$/.test(t));
    // the notes page repeats the slide number as a lone field
    const spoken = notes && files[notes] ? paragraphs(decodeText(files[notes]).replace(/<a:fld\b[\s\S]*?<\/a:fld>/g, ""), "a").map((p) => runs(p).trim()).filter(Boolean) : [];
    const images = [...xml.matchAll(/r:embed="([^"]+)"/g)].map((m) => takePicture(files, links.get(m[1]) ?? "", pictures, seen)).filter((x): x is string => !!x);
    return { ref: `slide ${i + 1}`, title: (lines[0] ?? "").slice(0, 80), text: tidy(lines.join("\n") + (spoken.length ? `\n\n[Speaker notes]\n${spoken.join("\n")}` : "")), images };
  });
  return { sections, pictures, warnings: [] };
}

export async function extract(kind: Kind, bytes: Uint8Array, language: keyof typeof OCR_LANGUAGES = "English"): Promise<Extracted> {
  const out = kind === "pdf" ? await pdf(bytes, language) : kind === "docx" ? docx(bytes) : kind === "pptx" ? pptx(bytes)
    : { sections: textSections(decodeText(bytes)), pictures: new Map<string, Picture>(), warnings: [] };
  const empty = out.sections.filter((s) => !s.text && !s.images.length).map((s) => s.ref);
  if (empty.length) out.warnings.push(`No text found on: ${empty.join(", ")}.`);
  out.sections = out.sections.filter((s) => s.text || s.images.length);
  if (!out.sections.some((s) => s.text.length > 20)) throw new ExtractError("No readable text was found in this file");
  return out;
}
