# Open Agent

可独立部署的智能体服务与宿主集成 SDK。基于 Eve 提供耐久会话、工具执行、人工交互、沙箱与结果交付，宿主通过 React、Session SDK、Headless API 或 iframe 构建自己的智能体体验。

A standalone agent service and host SDKs, with durable sessions, tools, sandboxes, and reusable chat UI.

**[开发者文档](docs/public/index.md) · [快速上手](docs/public/quickstart.md) · [宿主集成](docs/public/integrations/index.md) · [API / 类型](docs/public/reference/index.md) · [维护者手册](docs/internal/index.md)**

## 可以构建什么

- 带工具、问答单选/多选、批准和附件的交互助手。
- 可追加、取消、刷新恢复的耐久任务会话。
- 使用幂等键提交和观察的后台 AgentRun。
- 通过宿主受控能力或已审核 MCP 连接读取/修改业务数据的智能体。
- 带文件、静态站点交付和右侧子代理视图的工作区。

底座不依赖 Muses、探量或任何宿主的数据模型。登录与成员权限、业务存储、模型权益和计费由宿主负责。默认不会根据任意运行元数据注册网络工具。

## 从哪里开始

| 目标 | 文档 |
| --- | --- |
| 先使用界面 | [工作区使用指南](docs/public/usage.md) |
| 自部署并运行首个任务 | [快速上手](docs/public/quickstart.md) |
| 定义模型、角色、指令和能力 | [构建智能体](docs/public/build-agent.md) |
| 将完整 UI 加进宿主 | [React](docs/public/integrations/react.md) |
| 用自有 UI 做流式交互 | [Session SDK](docs/public/integrations/sessions.md) |
| 后台自动化 | [Headless AgentRun](docs/public/integrations/headless.md) |
| 快速嵌入独立界面 | [iframe](docs/public/integrations/embed.md) |
| 连接业务动作 | [Host Capability](docs/public/capabilities/host-capabilities.md) / [MCP](docs/public/capabilities/mcp.md) |
| 正式部署与排障 | [部署](docs/public/operations/deployment.md) / [故障处理](docs/public/operations/troubleshooting.md) |

## 本地开发

需要 Node.js 24、npm、Docker，以及支持目标模型的 Responses provider。在独立开发目录运行：

```bash
npm ci
cp .env.example .env.local
# 编辑 .env.local，设置服务端 OPENAI_API_KEY 等必要配置
npm run dev
```

默认 Web 为 http://127.0.0.1:3000，默认模型目录选择 gpt-6.1-sol，渠道必须实际支持。默认沙箱 isolated 禁网，不能访问外部依赖不代表工具损坏。生产还需要独立产品/Workflow 数据库、对象存储、扫描器、鉴权和后台 worker，见部署指南。

## SDK 与版本

| 包 | 职责 |
| --- | --- |
| @oworker/open-agent-contracts | 公开契约与 parser |
| @oworker/open-agent-client | Headless 与交互 Session 适配 |
| @oworker/open-agent-host | 服务端能力签名与 registry |
| @oworker/open-agent-ui | React 工作区与组件 |
| @oworker/open-agent-mcp-adapter | 经审核 MCP 工厂 |

当前五包与根版本为 **0.1.0-alpha.20**，Eve **0.85.0**，使用 lockfile 和仓库补丁。SDK 通过 GitHub prerelease tarball 分发，当前没有 npm 发布。新源码特性不能推定存在于旧同号归档；使用前核对 revision，见[版本说明](docs/public/installation.md)。

## 验证与文档站

```bash
npm run docs:generate
npm run docs:check
npm run typecheck
npm run test:unit
```

根据变更选择测试，完整发布另需 CI、浏览器与真实部署验收。资源紧张时串行运行，避免并发多套构建/负载。维护流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。

使用 APCC 管理项目；本地维护站通过 `apcc site start` 启动。公开站只从 docs/public 构建：

```bash
npm run docs:build
npm run docs:preview
```

公开预览在 http://127.0.0.1:4332。产物 `dist/public-docs-site/` 是可独立托管的静态站，提供中文全文搜索、代码复制和窄屏目录。APCC 维护站含内部和控制面，不直接公开发布。文档治理与部署配置见[文档工程](docs/internal/documentation.md)。

当前为 alpha 集成预览；多租户隔离、第三方 OAuth、容量与可观测性必须在目标拓扑验证。不要把历史报告或 health=ready 当完整生产保证。历史资料保留在[历史索引](docs/internal/history/index.md)。
