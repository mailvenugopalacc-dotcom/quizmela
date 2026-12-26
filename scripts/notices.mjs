// Writes public/third-party-notices.txt: the licence of every package the running app is built from.
// Run `npm run notices` after changing dependencies.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dirs = execFileSync("npm", ["ls", "--omit=dev", "--all", "--parseable"], { encoding: "utf8" }).trim().split("\n").slice(1);
const entries = new Map();
for (const dir of dirs) {
  // other systems' optional binaries are listed but not installed
  if (!existsSync(join(dir, "package.json"))) continue;
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const texts = readdirSync(dir).filter((f) => /^(licen[cs]e|notice|copying)/i.test(f)).sort().map((f) => readFileSync(join(dir, f), "utf8").trim());
  const home = pkg.homepage ?? pkg.repository?.url ?? pkg.repository ?? "";
  entries.set(`${pkg.name}@${pkg.version}`, `${pkg.name} ${pkg.version} (${pkg.license ?? "licence not stated"})\n${home}\n\n${texts.join("\n\n") || "No licence file in the package."}`);
}
const body = [...entries.keys()].sort().map((k) => entries.get(k));
writeFileSync("public/third-party-notices.txt", `QuizMela uses the open-source software and fonts listed below.\n\n${body.join(`\n\n${"-".repeat(72)}\n\n`)}\n`);
console.log(`${body.length} packages`);
