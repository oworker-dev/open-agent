---
title: Open Agent 文档
description: 选择接入路径、理解能力边界，并找到开发与维护指南。
---

# Open Agent 文档

Open Agent 是可独立部署的智能体服务，以及把智能体接入宿主应用的 TypeScript / React SDK。它在 Eve 之上提供持久会话、消息工作区、工具策略、资产与结果交付、后台任务和部署基础设施。

| 目标 | 从这里开始 |
| --- | --- |
| 第一次了解产品 | [用户文档首页](public/index.md) → [产品介绍](public/introduction.md) |
| 本地运行智能体 | [快速上手](public/quickstart.md) |
| 为 React 应用添加聊天工作区 | [React 集成](public/integrations/react.md) |
| 使用自己的 UI | [会话 SDK](public/integrations/sessions.md) |
| 后台自动化任务 | [Headless AgentRun](public/integrations/headless.md) |
| 跨源 iframe | [iframe 接入](public/integrations/embed.md) |
| 业务工具和知识 | [工具](public/capabilities/tools.md)、[Skills](public/capabilities/skills.md)、[宿主能力](public/capabilities/host-capabilities.md)、[MCP](public/capabilities/mcp.md) |
| 查接口、类型和配置 | [参考手册](public/reference/index.md) |
| 部署与处理故障 | [部署](public/operations/deployment.md)、[排障](public/operations/troubleshooting.md) |
| 维护 Open Agent | [维护者入口](internal/index.md) |

## 版本与受众

文档随当前源码维护。当前包版本号是 `0.1.0-alpha.20`，Eve 固定为 `0.85.0`。未发布源码变化不能视为先前同号发布包的能力；先阅读[安装与版本](public/installation.md)。

`docs/public/` 可独立构建用户文档站；`docs/internal/` 是实现约束和维护流程。APCC 本地站同时展示文档和项目控制台，**不是可直接公开的裁剪版本**。公开发布见[文档维护](internal/documentation.md)。

项目定位与长期目标分别见[概览](shared/概览.md)和[目标](shared/目标.md)。任务进度以 APCC 控制台为准。
