/** Processes several large documents at once while a game is being played:  npx tsx tests/load-docs.ts <url> <folder> */
import { readFile } from "node:fs/promises";

const [url, dir] = process.argv.slice(2);
const res = await fetch(`${url}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: `docs${Date.now()}@example.com`, password: "load test pass", name: "Docs" }) });
const cookie = res.headers.get("set-cookie")!.split(";")[0];

const files = ["text-500-pages.pdf", "scanned-40-pages.pdf", "large.docx", "bomb.docx"];
const started = Date.now();
await Promise.all(files.map(async (name) => {
  const form = new FormData();
  const bytes = await readFile(`${dir}/${name}`);
  form.set("file", new File([bytes], name));
  const r = await fetch(`${url}/api/ai-gen/sources`, { method: "POST", headers: { cookie }, body: form });
  if (!r.ok) console.log(name, `${(bytes.length / 1048576).toFixed(1)} MB refused: ${r.status} ${await r.text()}`);
}));
for (;;) {
  const list: any[] = await (await fetch(`${url}/api/ai-gen/sources`, { headers: { cookie } })).json();
  if (list.every((s) => s.status !== "processing")) {
    for (const s of list) console.log(s.name, s.status, s.error || `${s.size} chars`);
    break;
  }
  if (Date.now() - started > 8 * 60_000) throw new Error("still processing after 8 minutes");
  await new Promise((r) => setTimeout(r, 1000));
}
console.log(`all processed in ${Math.round((Date.now() - started) / 1000)} s`);
