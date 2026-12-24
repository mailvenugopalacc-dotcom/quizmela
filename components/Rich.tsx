import katex from "katex";
import "katex/dist/katex.min.css";

/*
 * A small, safe subset of Markdown for questions: **bold**, *italic*, "- " and "1. " lists, $maths$.
 * Text becomes React elements; the only HTML injected is KaTeX's own output (trust is off).
 * A marker only counts when it hugs its content, so "7 * 8" and "$5 and $10" stay as typed.
 */
const INLINE = /\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)|\*\*(?!\s)([^\n]+?)(?<!\s)\*\*|\*(?![\s*])([^*\n]+?)(?<![\s*])\*/g;

function inline(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(last, m.index));
    const [all, math, bold, italic] = m;
    if (math !== undefined) out.push(<span key={m.index} dangerouslySetInnerHTML={{ __html: katex.renderToString(math, { throwOnError: false }) }} />);
    else if (bold !== undefined) out.push(<strong key={m.index} className="font-extrabold">{inline(bold)}</strong>);
    else out.push(<em key={m.index}>{inline(italic)}</em>);
    last = m.index + all.length;
  }
  out.push(text.slice(last));
  return out;
}

export default function Rich({ text }: { text: string }) {
  const blocks: { list: "ul" | "ol" | null; lines: string[] }[] = [];
  for (const line of text.split("\n")) {
    const list = /^- /.test(line) ? "ul" : /^\d+\. /.test(line) ? "ol" : null;
    const value = list ? line.replace(/^(- |\d+\. )/, "") : line;
    const last = blocks.at(-1);
    if (last && last.list === list) last.lines.push(value);
    else blocks.push({ list, lines: [value] });
  }
  return (
    <>
      {blocks.map((b, i) => {
        if (!b.list) return <span key={i} className={blocks.length > 1 ? "block" : undefined}>{b.lines.map((l, n) => <span key={n}>{n > 0 && <br />}{inline(l)}</span>)}</span>;
        const Tag = b.list;
        return <Tag key={i} className={`mx-auto w-fit pl-6 text-left ${b.list === "ul" ? "list-disc" : "list-decimal"}`}>{b.lines.map((l, n) => <li key={n}>{inline(l)}</li>)}</Tag>;
      })}
    </>
  );
}

/** For places that need one plain line: lists, titles, screen-reader labels. */
export const plain = (text: string) => text.replace(/\*\*|(?<!\s)\*|\*(?!\s)|\$/g, "").replace(/^(- |\d+\. )/gm, "").replace(/\s+/g, " ").trim();
