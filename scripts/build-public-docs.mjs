import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { root, walk } from "./docs/content.mjs";

// Build only the public content tree. APCC's workspace/console, internal docs,
// examples' source files, and repository metadata never enter the site source.
const output = path.join(root, "dist/public-docs-site");
await fs.rm(output, { recursive: true, force: true });
execFileSync(process.execPath, [
  "--max-old-space-size=1536", "node_modules/vitepress/bin/vitepress.js",
  "build", "docs/public",
], { cwd: root, stdio: "inherit" });

const authored = walk("docs/public").filter((file) => /\.md$/.test(file));
for (const file of authored) {
  const relative = file.slice("docs/public/".length).replace(/\.md$/, ".html");
  const html = await fs.readFile(path.join(output, relative), "utf8");
  if (!html.includes('<html lang="zh-CN"')) throw new Error(`Invalid public document output: ${relative}`);
}
const files = walk("dist/public-docs-site");
for (const file of files) {
  const relative = file.slice("dist/public-docs-site/".length);
  if (/(?:^|\/)(?:internal|shared|\.apcc|runtime-data|console)(?:\/|\.|$)/.test(relative)) {
    throw new Error(`Private document or control-plane file in public artifact: ${relative}`);
  }
}
console.log(`Public static site verified: ${authored.length} HTML pages; source limited to docs/public, no internal/control-plane files.`);
