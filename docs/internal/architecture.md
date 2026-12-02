---
title: 架构与模块边界
description: 按状态所有权定位代码，避免宿主业务、UI 投影和耐久执行互相侵入。
---

# 架构与模块边界

Open Agent 是独立服务。Eve 负责耐久 agent 执行，产品层负责 owner、投递、Run 与交付，React UI 消费并恢复执行投影。宿主拥有身份来源和业务真相。

## 状态所有权

| 状态 | 权威来源 | 不应做什么 |
| --- | --- | --- |
| 模型上下文与工具事实 | Eve Workflow World / v27 stream | 从 UI compact events 反建完整执行历史 |
| 用户投递与 FIFO | 产品 PG mailbox | 依赖浏览器 timer 保证持久投递 |
| ownership、扩展启用、删除授权 | 产品 PG | 接受浏览器自报租户/资源 owner |
| UI thread 索引与偏好 | Thread Collection + revision | 用摘要 upsert 清空完整 transcript |
| 乐观消息、展开状态、滚动 | 浏览器局部投影 | 当作独立的耐久 user turn 再提交 |
| 业务项目、成员权限、计费 | 宿主 | 为某个宿主写默认核心行为 |
| 文件字节 | AssetStore / 发布存储 / sandbox | 在每个消息或流事件里复制大 base64 |

## 目录地图

| 目录 / 文件 | 责任 |
| --- | --- |
| [agent/agent.ts](../../agent/agent.ts) | 动态模型、预算、压缩、provider 边界 |
| [agent/channels/eve.ts](../../agent/channels/eve.ts) | 原生 channel 的身份与会话授权 |
| [agent/hooks](../../agent/hooks) | policy、快照、ownership、mailbox commit、subagent、trace |
| [agent/lib](../../agent/lib) | sandbox provider、资产导入、网关、mailbox 运行边界 |
| [server/agent-mailbox](../../server/agent-mailbox) | 接纳、lease、admission、状态结算 |
| [server/agent-runs](../../server/agent-runs) | Headless 幂等与 Eve 适配、事件投影、reconcile |
| [server/agent-sessions](../../server/agent-sessions) | 历史、取消删除、批准、子代理 |
| [server/data](../../server/data) | PG、资产、publication、archive 与持久状态 |
| [server/http](../../server/http) | 认证、scope、body 限制、响应契约 |
| [app/api](../../app/api) | 路由装配，不内嵌复杂业务状态机 |
| [packages/agent-contracts](../../packages/agent-contracts) | host-neutral 类型与 parser |
| [packages/agent-client](../../packages/agent-client) | Fetch / Eve session 公共适配器 |
| [packages/agent-host](../../packages/agent-host) | 签名 client、registry、验签，无宿主业务依赖 |
| [packages/agent-ui](../../packages/agent-ui) | assistant-ui workspace、状态投影和显示 |
| [packages/agent-mcp-adapter](../../packages/agent-mcp-adapter) | 已审核 MCP connection 工厂 |
| [lib](../../lib) | 通用 policy、配置、provider、容量与安全限制 |
| [scripts](../../scripts) | 构建、诊断、验收、归档与清理 |

## 消息路径

```mermaid
sequenceDiagram
  participant UI as UI / Host
  participant Web as Web
  participant DB as Product PG
  participant Worker as Mailbox worker
  participant Eve as Eve
  UI->>Web: stable operationId / clientMessageId
  Web->>DB: persist item (owner + fingerprint)
  Web-->>UI: queued / receipt
  Worker->>Web: authenticated dispatch tick
  Web->>DB: lease next eligible item
  Web->>Eve: delivery / expectedTurnId
  Eve-->>Web: accepted receipt
  Eve->>DB: delivery.consumed hook commits item
  Eve-->>UI: durable source-positioned facts / progress
  UI->>Web: revisioned projection checkpoint
```

首条 session 建立、问答 respond 与 edit 有各自边界，不把此概图当所有分支逐行实现。结构化 HITL 回答不产生普通 message consumed，admission 202 具有对应 commit 语义。参见[不变量](runtime-invariants.md)。

## 依赖方向

Contracts 不依赖 React 或 Eve。Client 根入口不加载 Eve，`/eve-session` 显式加载。Host 使用 Contracts 和 Node crypto，不查询业务数据库。UI 可以使用 Eve adapter，但不导入 Muses/探量等业务模型。扩展源码经审核构建，运行 metadata 不生成新网络执行代码。

更新公共契约同时影响 route parser、SDK、UI、示例与文档；更新 Eve 可能改变 raw event、hooks 与 Workflow replay。不要只修一个显示条件掩盖上游事实丢失，也不要为纯滚动问题改动后端消息顺序。

## 框架与补丁

当前基于 lockfile 的 Eve 0.85.0 / stream v27。补丁位于 [patches](../../patches)，保障工具过滤、间接调用防护、取消与恢复等边界；postinstall 必须成功。升级前阅读安装包对应 docs 和补丁每个 hunk，避免同时保留旧新两套事件合并逻辑。

Next 的版本约定以安装 `node_modules/next/dist/docs/` 为准，不套用旧经验。参考 [next.config.ts](../../next.config.ts) 与 preview topology，构建参数决定 runtime 代理和端口。
