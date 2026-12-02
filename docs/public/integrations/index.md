---
title: 选择接入方式
description: 在独立应用、React 组件、交互会话、Headless 和 iframe 之间选择。
---

# 选择接入方式

先确定谁负责界面、身份、持久化和业务动作。所有路径连接同一个独立 Open Agent 服务；宿主不需要把 Eve 工作流嵌入自己的业务进程。

| 路径 | 适合 | 宿主负责 | 从哪里开始 |
| --- | --- | --- | --- |
| 独立 Web | 自部署、内部使用 | 部署与入口保护 | [快速上手](../quickstart.md) |
| React Workspace | 原生集成完整聊天、工具与工作台 | 登录、短期令牌、服务地址、配置目录 | [React](react.md) |
| Session SDK | 自有 UI、交互式机器人 | 渲染、游标、问答、重连 | [会话 SDK](sessions.md) |
| Headless AgentRun | 后台自动化、服务间调用 | 幂等键、轮询、人工输入和业务采用 | [Headless](headless.md) |
| iframe | 快速接入隔离界面 | Origin、配置握手、令牌刷新 | [iframe](embed.md) |

## 推荐接入顺序

1. 部署方提供服务地址、revision、Runtime Config 与权限范围。
2. 宿主服务端验证用户与租户，签发短期 JWT。
3. 先完成一次文本往返，再接入工具交互。
4. 接入耐久历史和 mailbox，测试刷新、断网、停止后立即再发。
5. 接入资产、Host Capability 或 MCP，并验证越权拒绝。

先阅读[鉴权](authentication.md)。将 provider key、JWT secret、Host Capability secret 或 MCP token 放进浏览器都不是接入方式。不同租户/账号切换必须切换 UI 与存储作用域。

## 责任边界

Open Agent 提供通用会话、工具执行、运行状态、隔离与结果交付。宿主决定成员权限、业务数据、模型权益和计费。模型生成的建议只有经过宿主明确采用或调用受控写入能力，才成为业务数据；见[宿主能力](../capabilities/host-capabilities.md)。
