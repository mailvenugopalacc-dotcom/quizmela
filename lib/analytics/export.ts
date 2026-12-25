/** Excel and CSV versions of a report. PDF is the print view in the browser, which shapes Indian scripts correctly. */
import { strToU8, zipSync } from "fflate";
import type { Report, Table } from "./report";

type Cell = string | number | null;
const tablesOf = (r: Report): Table[] => [
  { title: "Summary", columns: ["Measure", "Value"], rows: [["Report", r.title], ["Period", r.period], ...r.summary, ...r.observations.map((o): Cell[] => ["Observation", o]), ...r.recommendations.map((o): Cell[] => ["Recommendation", o])] },
  ...r.charts.map((c) => ({ title: c.title, columns: ["Label", c.unit ? `Value (${c.unit})` : "Value"], rows: c.data.map((d): Cell[] => [d.label, d.value]) })),
  ...r.tables,
];

// a leading =, +, -, @ would run as a formula when the file is opened in a spreadsheet
const safe = (v: Cell) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
export function reportCsv(r: Report) {
  const cell = (v: Cell) => `"${String(safe(v) ?? "").replace(/"/g, '""')}"`;
  return "\ufeff" + tablesOf(r).map((t) => [[t.title], t.columns, ...t.rows].map((row) => row.map(cell).join(",")).join("\r\n")).join("\r\n\r\n") + "\r\n";
}

const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const col = (i: number): string => (i < 26 ? "" : col(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

function sheet(t: Table) {
  const rows = [t.columns as Cell[], ...t.rows];
  const widths = t.columns.map((_, i) => Math.min(60, Math.max(10, ...rows.slice(0, 200).map((r) => String(r[i] ?? "").length + 2))));
  const body = rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => {
    const at = `r="${col(x)}${y + 1}"${y === 0 ? ' s="1"' : ""}`;
    if (typeof v === "number" && Number.isFinite(v)) return `<c ${at}><v>${v}</v></c>`;
    // inline strings are never treated as formulas
    return v === null || v === "" ? "" : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xml(String(v).slice(0, 32000))}</t></is></c>`;
  }).join("")}</row>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData></worksheet>`;
}

export function reportXlsx(r: Report): Uint8Array {
  const tables = tablesOf(r);
  const used = new Set<string>();
  const names = tables.map((t) => {
    const base = t.title.replace(/[\[\]:*?/\\']/g, " ").slice(0, 28).trim() || "Sheet";
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} ${n}`;
    used.add(name.toLowerCase());
    return name;
  });
  const ns = "http://schemas.openxmlformats.org";
  const head = '<?xml version="1.0" encoding="UTF-8"?>';
  const files: Record<string, string> = {
    "[Content_Types].xml": `${head}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tables.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${head}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${head}<Relationships xmlns="${ns}/package/2006/relationships">${tables.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${tables.length + 1}" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${head}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  tables.forEach((t, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = sheet(t)));
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}
