---
title: 2026-11-17 文档体系交付与验收
description: 本轮文档范围、源码依据、实际检查、发布边界和后续维护项。
---

# 文档体系交付与验收

本轮在工作区基础 revision `6cd010b` 上补齐文档，没有发布 GitHub 或部署 Agent 服务。进入本轮前已有的 welcome、reset 确认、runtime doctor 和上传错误关联改动保留，不能把它们误计为文档任务新改动。

## 交付范围

| 读者 | 内容 |
| --- | --- |
| 首次使用者 | 产品/能力边界、安装与版本、快速上手、默认工作区、智能体构建和核心概念 |
| 宿主开发者 | 鉴权、React、交互 Session、Headless、iframe、Host Capability 与 MCP |
| 能力开发者 | 统一工具策略、问答多选、部署工具、Skills、子代理、上下文与资产交付 |
| 部署者 | 配置分层、双数据库、沙箱/网络、worker、监控、安全、诊断、上线与回退 |
| 维护者 | 架构、状态不变量、开发、测试、运维、发布、支持与文档治理 |

公开站 36 页；源码生成参考覆盖五个 SDK、全部产品 route 方法、环境和 npm scripts。八个 TypeScript/TSX 示例覆盖签发、React、Session、Headless、iframe、Host gateway、MCP 和工具 renderer，另有部署自定义工具示例。正文从示例文件同步，防止两份漂移。

原 README 完整归档，旧专题保留路径并标记时效，根 README、各包 README 与 CONTRIBUTING 指向新入口。当前包号 alpha.13 与已发布归档能力的区别、缺少开源许可、Eve 补丁和已知契约限制均如实说明。

APCC 管理项目长期目标、三条文档计划、六个专项任务和站点分离决策。内部维护站保留在 4331；公开 VitePress 静态站预览为 4332，两者内容源和发布用途分离。

## 实际检查

- `npm run docs:generate`：源码编译声明与示例同步完成，不改 SDK dist。
- `npm run docs:check`：73 份 Markdown/README、292 个本地链接、59 个导航项、11 个 JSON 示例通过；公开 TS 示例与站点配置编译通过。
- 根 `tsc --noEmit -p tsconfig.json`：通过，没有重建 Next/Eve 在线产物。
- VitePress config 的单独 TypeScript 检查：通过。
- `npm run docs:build`：36 个公开 HTML 对应页；无内部/控制面文件。
- Chromium：桌面首页、中文“令牌”和英文 API 名搜索、代码复制、Mermaid SVG、77 个代码块的长组件类型页、390px 窄屏目录及页面跳转通过；检查期间无 pageerror。
- 生成站全图：36 个页面、1,964 处站内链接和锚点均有效；内部路径访问返回 404。
- `apcc doctor check --json`：通过；`git diff --check`：通过。

浏览器截图位于本机 `.tmp/docs-public-*.png`，不作为可移植源码证据提交。检查使用现有依赖与浏览器，未重跑完整应用单测、真实模型、负载或生产部署矩阵。

## 限制与后续

文档构建和类型检查不能证明上游模型/对象存储/生产容量可用。CI 工作流已配置，GitHub 上的真实执行状态要等推送后验证；本轮不宣称远端 CI 已通过。

盘点确认 Session control client 的 steer helper 与 mailbox wire shape 不一致，登记 `align-session-steer-wire`。文档交付后经用户授权单独修复：补齐必填契约与 operationKind，正确解析嵌套回执并映射不确定状态，增加穿透真实 parser 的回归。详见[支持说明](support.md)。该后续修复未改服务端投递状态机，也未上线或发布新归档。

后续 SDK 修复验证：Contracts/Client 构建、60 项相关回归（真实 HTTP parser/enqueue service 配合内存 store，不依赖线上模型或数据库）、根 TypeScript 检查通过。更新后的文档检查覆盖 73 份 Markdown/README、297 个本地链接、59 个导航项、12 个 JSON 示例和可编译 Session control 示例；公开静态站 36 页构建通过。未运行完整应用构建或真实 provider 端到端测试。

新增文档依赖固定并复验，最终审计没有报告新增依赖路径告警；安装导致共享的 @types/estree 与 source-map-js 仅更新补丁，其余原有包版本保留。既有运行时依赖的 npm audit 告警登记 `assess-existing-dependency-alerts`，需要独立按实际可达路径评估与升级，审计严重级别不等于已确认可利用性。本轮没有执行全仓库 audit fix 或升级 Eve。

后续每次契约变更同步 authored guide、示例与生成参考，运行文档门禁；公开托管按[文档工程](documentation.md)选择域名/路径和发布系统。
