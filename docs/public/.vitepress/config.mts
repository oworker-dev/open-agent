import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type DefaultTheme } from "vitepress";

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const title = (file: string) => fs.readFileSync(file, "utf8").match(/^title: (.+)$/m)?.[1]?.replace(/^"|"$/g, "") ?? path.basename(file, ".md");
function sidebar(directory = ""): DefaultTheme.SidebarItem[] {
  const absolute = path.join(source, directory);
  const meta = JSON.parse(fs.readFileSync(path.join(absolute, "meta.json"), "utf8"));
  return meta.pages.map((entry: string) => {
    const relative = path.posix.join(directory, entry);
    const target = path.join(source, relative);
    if (fs.existsSync(`${target}.md`)) {
      return { text: title(`${target}.md`), link: `/${relative.replace(/(^|\/)index$/, "$1")}` };
    }
    const child = JSON.parse(fs.readFileSync(path.join(target, "meta.json"), "utf8"));
    return { text: child.title, collapsed: false, items: sidebar(relative) };
  });
}
const escapeAttribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const base = process.env.DOCS_BASE || "/";
if (!/^\/(?:[\w-]+\/)*$/.test(base)) throw new Error("DOCS_BASE must be / or a slash-delimited subpath such as /open-agent/");

export default defineConfig({
  lang: "zh-CN",
  title: "Open Agent",
  description: "Open Agent 开发者文档：构建、集成、扩展和部署持久智能体。",
  base,
  outDir: path.resolve(source, "../../dist/public-docs-site"),
  cacheDir: path.resolve(source, ".vitepress/cache"),
  cleanUrls: true,
  lastUpdated: false,
  head: [["meta", { name: "theme-color", content: "#2563eb" }]],
  markdown: {
    config(md) {
      const fence = md.renderer.rules.fence!;
      md.renderer.rules.fence = (tokens, index, options, env, renderer) => {
        if (tokens[index].info.trim() === "mermaid") return `<MermaidDiagram :code="${escapeAttribute(JSON.stringify(tokens[index].content))}" />`;
        return fence(tokens, index, options, env, renderer);
      };
    },
  },
  vite: { build: { chunkSizeWarningLimit: 1500 } },
  themeConfig: {
    siteTitle: "Open Agent",
    socialLinks: [{ icon: "github", link: "https://github.com/oworker-dev/open-agent" }],
    nav: [
      { text: "指南", link: "/introduction" },
      { text: "宿主集成", link: "/integrations/" },
      { text: "API 与类型", link: "/reference/" },
      { text: "部署", link: "/operations/deployment" },
    ],
    sidebar: sidebar(),
    outline: { level: [2, 3], label: "本页内容" },
    docFooter: { prev: "上一篇", next: "下一篇" },
    returnToTopLabel: "回到顶部",
    sidebarMenuLabel: "文档目录",
    darkModeSwitchLabel: "主题",
    lightModeSwitchTitle: "切换浅色主题",
    darkModeSwitchTitle: "切换深色主题",
    skipToContentLabel: "跳到正文",
    search: {
      provider: "local",
      options: {
        miniSearch: {
          options: {
            tokenize(text) {
              return Array.from(new Intl.Segmenter("zh-CN", { granularity: "word" }).segment(text.toLowerCase()))
                .filter((part) => part.isWordLike).map((part) => part.segment);
            },
          },
        },
        translations: {
          button: { buttonText: "搜索文档", buttonAriaLabel: "搜索文档" },
          modal: {
            displayDetails: "显示详细结果",
            resetButtonTitle: "清除搜索",
            backButtonTitle: "关闭搜索",
            noResultsText: "没有找到相关文档",
            footer: { selectText: "选择", selectKeyAriaLabel: "回车", navigateText: "切换", navigateUpKeyAriaLabel: "向上", navigateDownKeyAriaLabel: "向下", closeText: "关闭", closeKeyAriaLabel: "Esc" },
          },
        },
      },
    },
  },
});
