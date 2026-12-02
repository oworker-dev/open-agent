import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const read = (name) => fs.readFileSync(path.resolve(root, name), "utf8");
export const json = (name) => JSON.parse(read(name));
export function walk(directory) {
  return fs.readdirSync(path.resolve(root, directory), { withFileTypes: true })
    .filter((entry) => !["node_modules", "dist", ".next", ".output", ".git"].includes(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .flatMap((entry) => entry.isDirectory()
      ? walk(`${directory}/${entry.name}`)
      : [`${directory}/${entry.name}`]);
}
const header = (title, description) => `---\ntitle: ${title}\ndescription: ${description}\n---\n\n# ${title}\n\n> 本页由当前源码自动生成。修改实现后运行 \`npm run docs:generate\`，不要手工编辑生成内容。\n\n`;
const code = (text) => `\`\`\`ts\n${text.trim()}\n\`\`\`\n\n`;
const cell = (text) => String(text).replaceAll("|", "\\|").replaceAll("\n", " ");

export function generateSdkReferences() {
  const pages = new Map();
  for (const suffix of ["contracts", "client", "host", "ui", "mcp-adapter"]) {
    const directory = `packages/agent-${suffix}`;
    const pkg = json(`${directory}/package.json`);
    const declarations = JSON.parse(execFileSync(process.execPath, [
      "--max-old-space-size=768", "scripts/docs/emit-declarations.mjs", directory,
    ], { cwd: root, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }));
    const entrypoints = new Map();
    const entries = [];
    for (const [key, target] of Object.entries(pkg.exports)) {
      if (!target || typeof target !== "object" || !target.types) continue;
      const output = target.types.replace(/^\.\/dist\//, "");
      const candidates = output.includes("*")
        ? Object.keys(declarations).filter((file) => file.startsWith(output.split("*")[0]) && file.endsWith(output.split("*")[1]))
        : [output];
      for (const filename of candidates.sort()) {
        if (!declarations[filename]) throw new Error(`Missing declaration: ${directory}/${filename}`);
        const wildcard = output.includes("*") ? filename.slice(output.split("*")[0].length, -output.split("*")[1].length) : "";
        const specifier = pkg.name + (key === "." ? "" : key.slice(1).replace("*", wildcard));
        const aliases = entrypoints.get(filename) ?? [];
        aliases.push(specifier); entrypoints.set(filename, aliases);
        entries.push([specifier, filename]);
      }
    }
    // Include private declaration modules only when needed to explain a public type.
    const reachable = new Set();
    const visit = (filename) => {
      if (reachable.has(filename) || !declarations[filename]) return;
      reachable.add(filename);
      for (const match of declarations[filename].matchAll(/(?:from\s*|import\s*\()\s*["'](\.[^"']+)["']/g)) {
        const dep = path.posix.normalize(path.posix.join(path.posix.dirname(filename), match[1])).replace(/\.js$/, ".d.ts");
        visit(dep);
      }
    };
    for (const filename of entrypoints.keys()) visit(filename);
    const title = suffix === "ui" ? "UI SDK 类型" : `${suffix === "contracts" ? "Contracts" : suffix === "client" ? "Client" : suffix === "host" ? "Host" : "MCP Adapter"} SDK 类型`;
    let page = header(title, "公开包入口和 TypeScript 声明，以当前源码编译结果为准。");
    page += `包：\`${pkg.name}\`，工作区版本：\`${pkg.version}\`。以 package exports 为导入边界。下方相对 import 仅说明声明模块之间的引用，不是额外的宿主导入入口。\n\n`;
    page += "## 公开入口\n\n| Import | 声明模块 |\n| --- | --- |\n";
    const coreEntries = entries.filter(([, filename]) => suffix !== "ui" || filename === "index.d.ts" || filename.startsWith("agent-workspace/"));
    page += coreEntries.map(([specifier, filename]) => `| \`${specifier}\` | \`${filename}\` |`).join("\n") + "\n\n";
    if (pkg.peerDependencies) page += "## Peer Dependencies\n\n" + Object.entries(pkg.peerDependencies).map(([name, version]) => `- \`${name}\`: \`${version}\``).join("\n") + "\n\n";
    if (suffix === "ui") page += "CSS 入口：`@oworker/open-agent-ui/styles.css`。底层组件见 [UI 组件类型](sdk-ui-components.md)。辅助 AgentWorkspaceConfig 不覆盖组件全部 Props，请使用 `Parameters<typeof AgentWorkspace>[0]` 获取组件精确参数。\n\n";
    let components = header("UI 组件类型", "公开 ui 与 assistant-ui 子路径的源码声明。");
    components += "下方 Import 列只列公开入口；辅助模块为声明依赖，不建议宿主直接引用内部路径。工作区接口见 [UI SDK](sdk-ui.md)。\n\n";
    for (const filename of [...reachable].sort()) {
      const isComponent = suffix === "ui" && filename !== "index.d.ts" && !filename.startsWith("agent-workspace/");
      const aliases = entrypoints.get(filename);
      const section = `## ${filename.replace(/\.d\.ts$/, "")}\n\n${aliases ? aliases.map((alias) => `Import：\`${alias}\``).join("；") : "辅助声明：通过对应公开入口使用；该模块不保证可直接导入。"}\n\n` + code(declarations[filename].replace(/\/\/# sourceMappingURL=.*$/gm, ""));
      if (isComponent) components += section; else page += section;
    }
    pages.set(`docs/public/reference/sdk-${suffix}.md`, `${page.trimEnd()}\n`);
    if (suffix === "ui") pages.set("docs/public/reference/sdk-ui-components.md", `${components.trimEnd()}\n`);
  }
  return pages;
}

// Explicit ownership classification makes newly added route families require review.
const domains = [
  ["/api/agent/runs", "Host JWT · agent:runs", "Headless Run"],
  ["/api/agent/sessions", "Host JWT · 按读/写/配置/删除/批准/子代理 scope", "交互会话与子代理"],
  ["/api/agent/subagents", "Host JWT · agent:subagents:read/write", "子代理生命周期"],
  ["/api/agent/mailbox", "Host JWT · agent:mailbox:read/write", "耐久投递"],
  ["/api/agent/thread-collections", "Host JWT owner；repair 另需 sessions:write", "UI 投影，ETag/revision"],
  ["/api/agent/extensions", "Host JWT · agent.extensions.manage", "租户扩展状态"],
  ["/api/agent/skills", "Host JWT · agent.extensions.manage + hostId/tenantId", "标准 Skill 源发布与检查"],
  ["/api/agent/runtime-configs", "Host JWT · agent:runtime-configs:write + hostId/tenantId", "注册不可变运行配置"],
  ["/api/assets", "Host JWT asset:read/write 或 standalone owner；下载可用授权", "附件与上传"],
  ["/api/deliverables", "asset:read + owner", "交付列表"],
  ["/api/artifacts", "限期签名 token", "交付文件"],
  ["/api/previews", "限期签名 token", "静态预览"],
  ["/api/standalone", "独立应用 owner cookie；不用于宿主绕过 JWT", "standalone 适配层"],
  ["/api/internal/agent-mailbox/dispatch", "独立 worker secret；内部使用", "队列调度"],
  ["/api/internal/metrics", "独立 metrics secret；内部使用", "运维指标"],
];
export function generateRouteReference() {
  let page = header("产品 HTTP 路由清单", "从 app/api 自动提取方法，明确公开、独立应用和内部边界。");
  page += "此表枚举源码中的全部产品路由，不是都对浏览器开放。参数和错误处理见 [HTTP 接口](http.md)。原生 `/eve/v1` 由框架挂载，另见同页协议说明。\n\n| 方法 | 路径 | 身份边界 | 用途 |\n| --- | --- | --- | --- |\n";
  for (const file of walk("app/api").filter((file) => file.endsWith("/route.ts"))) {
    const route = "/" + file.replace(/^app\//, "").replace(/\/route\.ts$/, "")
      .replace(/\[\[\.\.\.([^\]]+)\]\]/g, ":$1*").replace(/\[([^\]]+)\]/g, ":$1");
    const methods = [...read(file).matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((match) => match[1]);
    if (!methods.length) throw new Error(`Route methods need explicit extraction support: ${file}`);
    const domain = domains.find(([prefix]) => route === prefix || route.startsWith(`${prefix}/`));
    if (!domain) throw new Error(`Unclassified route: ${route}`);
    page += `| ${methods.join(" / ")} | \`${route}\` | ${domain[1]} | ${domain[2]} |\n`;
  }
  return page;
}

export function generateEnvironmentReference() {
  let page = header("环境变量参考", "从示例配置和运行源码提取变量，绝不读取本地环境凭据。");
  page += "配置优先级、生产约束与启动方式见 [配置](../operations/configuration.md)。示例值不代表生产推荐值；空白表示需要自行配置或按具体功能启用。敏感项只显示占位提示。测试/容量变量仅在隔离环境使用。\n\n## .env.example 变量\n\n| 变量 | 示例值 | 紧邻配置说明 |\n| --- | --- | --- |\n";
  const known = new Set();
  let comments = [];
  for (const line of read(".env.example").split("\n")) {
    if (line.startsWith("#")) { comments.push(line.replace(/^#\s?/, "")); continue; }
    const match = /^([A-Z][A-Z0-9_]+)=(.*)$/.exec(line);
    if (!match) { if (!line.trim()) comments = []; continue; }
    known.add(match[1]);
    const sensitive = /(?:SECRET|TOKEN|PASSWORD|API_KEY|ACCESS_KEY|OTLP_HEADERS)/.test(match[1]);
    page += `| \`${match[1]}\` | ${sensitive ? "服务端敏感配置" : match[2] ? `\`${cell(match[2])}\`` : "空"} | ${cell(comments.join(" ")) || "同组配置；见功能指南"} |\n`;
    comments = [];
  }
  const sources = [...["agent", "app", "lib", "server", "scripts"].flatMap(walk), "instrumentation.ts", "next.config.ts"]
    .filter((file) => /\.(?:ts|tsx|mjs)$/.test(file) && !file.startsWith("scripts/docs/") && fs.existsSync(path.join(root, file)));
  const found = new Map();
  for (const source of sources) {
    // Keep this a static environment-access index, not a prefix search that
    // mistakes exported constants and error codes for configurable variables.
    const content = read(source);
    const accesses = [
      ...content.matchAll(/\b(?:process\.env|environment|env)(?:\?\.|\.)([A-Z][A-Z0-9_]+)\b/g),
      ...content.matchAll(/\b(?:process\.env|environment|env)\[\s*["']([A-Z][A-Z0-9_]+)["']\s*\]/g),
      ...content.matchAll(/\brequireValue\(\s*environment\s*,\s*["']([A-Z][A-Z0-9_]+)["']/g),
      ...content.matchAll(/\brequired\(\s*["']([A-Z][A-Z0-9_]+)["']\s*\)/g),
    ];
    for (const match of accesses) {
      const key = match[1]; if (known.has(key)) continue;
      const files = found.get(key) ?? new Set(); files.add(source); found.set(key, files);
    }
  }
  page += "\n## 源码补充索引\n\n以下静态环境访问在示例文件中未列出，包含实验、测试与运维开关，不能整表照抄到生产。索引提取 process.env、environment、env 的具名访问和显式环境读取辅助函数；动态拼接名称不在自动覆盖范围，新增正式配置仍应同步 .env.example 和配置指南。\n\n| 名称 | 引用位置（最多三个） |\n| --- | --- |\n";
  for (const [key, files] of [...found].sort(([a], [b]) => a.localeCompare(b, "en"))) page += `| \`${key}\` | ${[...files].slice(0, 3).map((file) => `\`${file}\``).join("、")} |\n`;
  return page;
}

export function generateCommandReference() {
  let page = header("命令参考", "从根 package.json 提取命令，区分开发、构建、检查与运维动作。");
  page += "运行目录为仓库根，Node 24。命令不会自动为你创建正确凭据或隔离环境。build 会覆盖产物；infra、reap、archive、restore、验证脚本可能创建/删除自己的数据或调用真实 provider，先阅读相应部署/维护指南。不能在在线构建目录随意运行整套 verify。\n\n| npm run | 实际脚本 |\n| --- | --- |\n";
  for (const [name, command] of Object.entries(json("package.json").scripts)) page += `| \`${name}\` | \`${cell(command)}\` |\n`;
  page += "\nSDK 构建顺序为 Contracts → Client → Host → UI → MCP Adapter。完整 CI 与资源预算见维护者测试说明；外部部署验收见 [部署](../operations/deployment.md)。\n";
  return page;
}

export function examplePages() {
  const pages = new Map();
  for (const filename of walk("docs/public").filter((file) => /\.mdx?$/.test(file))) {
    const content = read(filename);
    if (!content.includes("<!-- example:")) continue;
    const replaced = content.replace(/<!-- example: ([\w.-]+) -->(?:\n```(?:tsx?|json)\n[\s\S]*?\n```\n<!-- \/example -->)?/g, (_, source) => {
      const language = source.endsWith(".tsx") ? "tsx" : source.endsWith(".json") ? "json" : "ts";
      return `<!-- example: ${source} -->\n\`\`\`${language}\n${read(`docs/examples/${source}`).trimEnd()}\n\`\`\`\n<!-- /example -->`;
    });
    pages.set(filename, replaced);
  }
  return pages;
}
