---
title: 开发者指南
description: 从运行第一个智能体到宿主集成、扩展与部署。
---

# 开发者指南

Open Agent 可以独立运行，也能为应用提供智能体工作区、对话和后台任务。建议先跑通最小场景，再加入业务工具、资料、权限和部署约束。

## 第一次使用

1. [认识 Open Agent](introduction.md)：能力与责任边界。
2. [快速上手](quickstart.md)：本地运行与首个验收。
3. [构建智能体](build-agent.md)：模型、指令和能力组合。
4. [核心概念](concepts.md)：会话、轮次、投递与任务。

## 集成方式

| 场景 | 路径 | 宿主负责 |
| --- | --- | --- |
| React，保留完整工作区 | [AgentWorkspace](integrations/react.md) | 身份、短期令牌、模型目录和业务工具 |
| 已有 UI 或非 React 客户端 | [会话 SDK](integrations/sessions.md) | 渲染、游标、重连与人机交互 |
| 工作流、定时任务或服务间调用 | [AgentRun](integrations/headless.md) | 幂等键、调度、批准和业务验收 |
| 不同技术栈或隔离 UI | [iframe](integrations/embed.md) | origin、握手、续期和存储作用域 |

所有方式都需要[服务端鉴权](integrations/authentication.md)，不是几套不同的权限模型。

## 按能力查阅

- 执行：[工具与策略](capabilities/tools.md)、[子代理](capabilities/subagents.md)。
- 知识：[Skills](capabilities/skills.md)、[上下文与状态](capabilities/state-and-context.md)。
- 业务系统：[宿主能力](capabilities/host-capabilities.md)、[MCP](capabilities/mcp.md)。
- 文件：[资产与视觉](capabilities/assets.md)、[结果交付](capabilities/results.md)。
- 上线：[配置](operations/configuration.md)、[部署](operations/deployment.md)、[安全](operations/security.md)、[排障](operations/troubleshooting.md)。
- 精确字段：[HTTP](reference/http.md)、[SDK 与类型](reference/index.md)、[环境变量](reference/environment.md)。

本指南针对当前源码和 Eve 0.85。项目为 alpha，npm 发布未启用。先按[安装与版本](installation.md)固定源码或归档，不要假设从 npm 能获得全部能力。
