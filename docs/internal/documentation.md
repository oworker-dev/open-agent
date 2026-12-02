---
title: 文档工程与治理
description: 维护公开与内部内容、可编译示例、自动参考和可发布文档站。
---

# 文档工程与治理

文档是公开契约的交付部分。每个新增字段、能力、限制、错误码和部署依赖都应有读者可以找到的解释与可验证示例。

## 信息架构

- docs/public：独立可用的外部开发者文档，不能依赖内部页解释基本行为。
- docs/internal：架构、不变量、开发、测试、运维、发布与支持。
- docs/shared：项目和长期目标，供 APCC 引用。
- docs 根旧文档与 internal/history：历史证据，保留链接并标明时效。
- .apcc：项目/目标/计划/任务/owner 等结构化控制面，不作为外部文档发布。

中文为主语言，保留 API 标识与类型原文。每页有 title/description、明确目的、前提、步骤、错误/边界和下一步。索引按读者任务排列，参考页用于查字段，不替代教程。

## 生成与检查

```bash
npm run docs:generate
npm run docs:check
npm run docs:build
apcc doctor check
```

[scripts/docs.mjs](../../scripts/docs.mjs) 从源码在独立子进程逐包编译声明，不改 SDK dist；生成包入口/类型、路由方法、环境和命令。参考由源码生成，不能直接改输出掩盖漂移。

[docs/examples](../examples) 保存可编译的公开示例。页面使用 `<!-- example: filename.ts -->` 标记，generate 将源码同步为 fenced snippet；check 比较正文，防止维护两份。示例不执行真实请求，TypeScript 编译通过不代表真实渠道可用。

check 校验生成漂移、本地链接/锚点、meta 导航、公开页不链接内部路径、frontmatter、JSON/Runtime Config 示例和所有文档 TS 示例。CI 的 verify:ci 接入该门禁。外链不在离线门禁中访问，目标域名/官方行为变更仍需人工审核。

## APCC 站点

维护站使用 `apcc site start`，当前偏好端口 4331；UI 包含工作区与 APCC 控制台，只在可信本地环境使用。更新源 Markdown 会同步，无需每改一页重建应用。不要以结束任务为由停站。

公开站使用 VitePress，依赖固定在 package.json/lockfile，不使用 APCC 的工作区构建导出。原因是 APCC 0.5 的公开裁剪产物仍会把首页导向控制台。APCC 保留项目管理与内部维护站职责；两套站共用 authored Markdown，不复制正文，也不需要修改 APCC 的预编译资源。

当前固定 VitePress 1.6.4、Vue 3.5.45，并仅对 VitePress 的 Vite 依赖覆写为 6.4.6，避开旧 Vite 5 开发服务器已知漏洞；对应 plugin-vue 接受 Vite 6。本轮通过实际构建和浏览器验收验证该组合。覆写不升级宿主示例或 Agent 的其他 bundler。升级时重新检查依赖审计、锁文件差异和站点验收，不能盲目执行全仓库 audit fix。

公开站配置和样式在 [docs/public/.vitepress](../public/.vitepress)，从 meta.json 生成导航。仅 docs/public 是编译内容源，内部文档、控制面、原始示例与源码都不作为站点内容导出。站点提供本地中文分词搜索、代码高亮/复制、深浅主题、面包屑/页内目录和窄屏导航，搜索不需要第三方服务或凭据。Mermaid 在浏览器按需加载，以 strict 安全模式渲染。

开发、构建与本地预览：

```bash
npm run docs:dev
# 或完成构建后预览；同一端口不要同时启动 dev/preview
npm run docs:build
npm run docs:preview
```

默认预览 http://127.0.0.1:4332。产物 `dist/public-docs-site/` 是**纯静态 HTML/CSS/JS**，可交给对象存储/CDN、GitHub Pages 或 Web server。发布任务 [.github/workflows/docs.yml](../../.github/workflows/docs.yml) 仅上传站点 artifact，不自动选择公网域名或推送 Pages。

根路径部署默认 DOCS_BASE=/。子路径发布时构建前设置如 `DOCS_BASE=/open-agent/ npm run docs:build`，路径必须以前后斜杠包围。cleanUrls 已启用，Web server 需支持扩展名省略和目录索引。例如 Nginx 根域部署：

```nginx
server {
  listen 80;
  server_name docs.example.invalid;
  root /srv/open-agent-docs;
  location / { try_files $uri $uri.html $uri/index.html =404; }
}
```

TLS、CDN 缓存和发布切换由站点部署系统处理。404 保持真实 404，不把所有缺失文件回退到首页。不能直接发布默认 `apcc site build` 的整个工作区产物。

[build-public-docs.mjs](../../scripts/build-public-docs.mjs) 限定构建堆内存、核对每个公开 Markdown 对应 HTML 并拒绝内部/控制面文件。升级文档框架时验收首页、相对链接、中文/英文标识搜索、长类型代码块、Mermaid、复制按钮和窄屏，无须构建或重启 Agent 服务。

APCC 0.5 的 doctor 即使文字结果 fail 也会返回退出码 0；CI 显式解析 `apcc doctor check --json` 的失败项，不能只看命令是否退出。共享概览/目标保留 name 与 description，普通文档使用 title/description。

## 变更检查表

接口变更更新参数/响应/错误/权限/幂等；工具变更更新策略、批准、取消、副作用和渲染；运维变更更新环境、进程、迁移、回滚和真实验收。版本差异不能靠“latest”掩盖，写清源码 revision 与发布包状态。

不要写虚构成功、未实现管理后台、无限容量、自动 MCP 注册或保证撤销外部副作用。历史修复证据加日期和适用版本。发现实现与类型不一致时如实标注限制并登记支持项，不能只美化示例。
