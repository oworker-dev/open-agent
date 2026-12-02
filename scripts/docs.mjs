import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parseAgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";
import {
  root, read, walk, generateSdkReferences, generateRouteReference,
  generateEnvironmentReference, generateCommandReference, examplePages,
} from "./docs/content.mjs";

const command = process.argv[2];
if (command !== "generate" && command !== "check") throw new Error("Usage: node scripts/docs.mjs generate|check");
const generated = generateSdkReferences();
generated.set("docs/public/reference/routes.md", generateRouteReference());
generated.set("docs/public/reference/environment.md", generateEnvironmentReference());
generated.set("docs/public/reference/commands.md", generateCommandReference());
for (const [filename, content] of examplePages()) generated.set(filename, content);
let changed = 0;
const failures = [];
for (const [filename, expected] of generated) {
  const absolute = path.join(root, filename);
  if (fs.existsSync(absolute) && read(filename) === expected) continue;
  if (command === "check") failures.push(`${filename}: generated content drift; run npm run docs:generate`);
  else { fs.mkdirSync(path.dirname(absolute), { recursive: true }); fs.writeFileSync(absolute, expected); changed++; }
}
if (command === "generate") {
  console.log(`Generated ${changed} documentation files (source declarations + routes + environment + commands + examples).`);
  process.exit(0);
}

const markdownFiles = [
  ...walk("docs").filter((file) => /\.mdx?$/.test(file)), "README.md", "CONTRIBUTING.md",
  ...walk("packages").filter((file) => /\/README\.md$/.test(file) && !file.includes("/node_modules/")),
].filter((file) => fs.existsSync(path.join(root, file)));
const cleanMarkdown = (body) => body.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
const headingSlug = (value) => value.normalize("NFKC").replace(/[^\p{Letter}\p{Number}\s-]/gu, "").trim().replace(/\s+/g, "-").toLowerCase();
let links = 0;
let jsonExamples = 0;
for (const file of markdownFiles) {
  const original = read(file);
  const body = cleanMarkdown(original);
  const canonical = file.startsWith("docs/public/") || (file.startsWith("docs/internal/") && !file.startsWith("docs/internal/history/"));
  if (canonical && (!/^---\n(?:name|title): /m.test(original) || !/^description: .+/m.test(original))) failures.push(`${file}: missing title/description frontmatter`);
  for (const match of body.matchAll(/!?\[[^\]\n]*\]\((<?[^\s)>]+>?)(?:\s+"[^"]*")?\)/g)) {
    const destination = match[1].replace(/^<|>$/g, "");
    if (/^(?:https?:|mailto:|data:)/.test(destination)) continue;
    links++;
    const [rawPath, anchor] = destination.split("#");
    const target = rawPath ? path.resolve(root, path.dirname(file), decodeURIComponent(rawPath.split("?")[0])) : path.join(root, file);
    if (!fs.existsSync(target)) { failures.push(`${file}: broken link ${destination}`); continue; }
    if (file.startsWith("docs/public/") && !target.startsWith(path.join(root, "docs/public/"))) failures.push(`${file}: public page links outside public docs: ${destination}`);
    if (anchor && fs.statSync(target).isFile() && /\.mdx?$/.test(target)) {
      const headings = [...cleanMarkdown(fs.readFileSync(target, "utf8")).matchAll(/^#{1,6}\s+(.+)$/gm)].map((heading) => headingSlug(heading[1]));
      if (!headings.includes(decodeURIComponent(anchor))) failures.push(`${file}: missing anchor ${destination}`);
    }
  }
  if (canonical) {
    for (const match of original.matchAll(/^```json\s*\n([\s\S]*?)^```/gm)) {
      try {
        const value = JSON.parse(match[1]); jsonExamples++;
        if (value.contractVersion === "0.1.0" && value.models && value.profile) parseAgentRuntimeConfigSnapshot(value);
      } catch (error) { failures.push(`${file}: invalid JSON/config example: ${error.message}`); }
    }
    if (/\bTODO\b|\bTBD\b|待补充/.test(body)) failures.push(`${file}: unfinished documentation marker`);
  }
}
let navigation = 0;
for (const file of walk("docs").filter((file) => file.endsWith("/meta.json"))) {
  const metadata = JSON.parse(read(file));
  for (const entry of metadata.pages ?? []) {
    if (entry.startsWith("---") || entry === "...") continue;
    const base = path.join(root, path.dirname(file), entry);
    if (![base, `${base}.md`, `${base}.mdx`].some((candidate) => fs.existsSync(candidate))) failures.push(`${file}: missing navigation entry ${entry}`);
    navigation++;
  }
}
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
execFileSync(process.execPath, ["--max-old-space-size=768", "node_modules/typescript/bin/tsc", "-p", "docs/examples/tsconfig.json"], { cwd: root, stdio: "inherit" });
console.log(`Documentation verified: ${markdownFiles.length} pages/readmes, ${links} local links, ${navigation} navigation entries, ${jsonExamples} JSON examples; source drift and TypeScript examples passed.`);
