---
title: 产品 HTTP 路由清单
description: 从 app/api 自动提取方法，明确公开、独立应用和内部边界。
---

# 产品 HTTP 路由清单

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

此表枚举源码中的全部产品路由，不是都对浏览器开放。参数和错误处理见 [HTTP 接口](http.md)。原生 `/eve/v1` 由框架挂载，另见同页协议说明。

| 方法 | 路径 | 身份边界 | 用途 |
| --- | --- | --- | --- |
| PUT / DELETE | `/api/agent/extensions/:extensionId/:version` | Host JWT · agent.extensions.manage | 租户扩展状态 |
| GET | `/api/agent/extensions` | Host JWT · agent.extensions.manage | 租户扩展状态 |
| GET / DELETE / PATCH | `/api/agent/mailbox/:itemId` | Host JWT · agent:mailbox:read/write | 耐久投递 |
| POST | `/api/agent/mailbox` | Host JWT · agent:mailbox:read/write | 耐久投递 |
| GET | `/api/agent/runs/:runId/events` | Host JWT · agent:runs | Headless Run |
| POST | `/api/agent/runs/:runId/input` | Host JWT · agent:runs | Headless Run |
| GET / DELETE | `/api/agent/runs/:runId` | Host JWT · agent:runs | Headless Run |
| POST | `/api/agent/runs` | Host JWT · agent:runs | Headless Run |
| POST | `/api/agent/runtime-configs` | Host JWT · agent:runtime-configs:write + hostId/tenantId | 注册不可变运行配置 |
| GET | `/api/agent/sessions/:sessionId/approvals` | Host JWT · 按读/写/配置/删除/批准/子代理 scope | 交互会话与子代理 |
| GET / PUT | `/api/agent/sessions/:sessionId/configuration` | Host JWT · 按读/写/配置/删除/批准/子代理 scope | 交互会话与子代理 |
| GET / POST / DELETE | `/api/agent/sessions/:sessionId` | Host JWT · 按读/写/配置/删除/批准/子代理 scope | 交互会话与子代理 |
| GET / POST | `/api/agent/sessions/:sessionId/subagents` | Host JWT · 按读/写/配置/删除/批准/子代理 scope | 交互会话与子代理 |
| GET | `/api/agent/skills/:sha256` | Host JWT · agent.extensions.manage + hostId/tenantId | 标准 Skill 源发布与检查 |
| POST | `/api/agent/skills` | Host JWT · agent.extensions.manage + hostId/tenantId | 标准 Skill 源发布与检查 |
| GET / POST | `/api/agent/subagents/:childSessionId` | Host JWT · agent:subagents:read/write | 子代理生命周期 |
| POST | `/api/agent/thread-collections/:storageKey/repair` | Host JWT owner；repair 另需 sessions:write | UI 投影，ETag/revision |
| GET / PATCH | `/api/agent/thread-collections/:storageKey` | Host JWT owner；repair 另需 sessions:write | UI 投影，ETag/revision |
| GET | `/api/artifacts/:artifactId` | 限期签名 token | 交付文件 |
| POST | `/api/assets/:assetId/download` | Host JWT asset:read/write 或 standalone owner；下载可用授权 | 附件与上传 |
| GET / DELETE | `/api/assets/:assetId` | Host JWT asset:read/write 或 standalone owner；下载可用授权 | 附件与上传 |
| GET | `/api/assets` | Host JWT asset:read/write 或 standalone owner；下载可用授权 | 附件与上传 |
| POST | `/api/assets/uploads/:uploadId/complete` | Host JWT asset:read/write 或 standalone owner；下载可用授权 | 附件与上传 |
| POST / PUT | `/api/assets/uploads/:uploadId/parts/:partNumber` | Host JWT asset:read/write 或 standalone owner；下载可用授权 | 附件与上传 |
| GET / DELETE | `/api/assets/uploads/:uploadId` | Host JWT asset:read/write 或 standalone owner；下载可用授权 | 附件与上传 |
| POST | `/api/assets/uploads` | Host JWT asset:read/write 或 standalone owner；下载可用授权 | 附件与上传 |
| GET | `/api/deliverables` | asset:read + owner | 交付列表 |
| POST | `/api/internal/agent-mailbox/dispatch` | 独立 worker secret；内部使用 | 队列调度 |
| GET | `/api/internal/metrics` | 独立 metrics secret；内部使用 | 运维指标 |
| GET | `/api/previews/:previewId/:path*` | 限期签名 token | 静态预览 |
| GET / DELETE / PATCH | `/api/standalone/mailbox/:itemId` | 独立应用 owner cookie；不用于宿主绕过 JWT | standalone 适配层 |
| POST | `/api/standalone/mailbox` | 独立应用 owner cookie；不用于宿主绕过 JWT | standalone 适配层 |
| GET / POST | `/api/standalone/sessions/:sessionId` | 独立应用 owner cookie；不用于宿主绕过 JWT | standalone 适配层 |
| GET | `/api/standalone/sessions/:sessionId/subagents` | 独立应用 owner cookie；不用于宿主绕过 JWT | standalone 适配层 |
| GET / POST | `/api/standalone/subagents/:childSessionId` | 独立应用 owner cookie；不用于宿主绕过 JWT | standalone 适配层 |
| POST | `/api/standalone/thread-collections/:storageKey/repair` | 独立应用 owner cookie；不用于宿主绕过 JWT | standalone 适配层 |
| GET / PATCH | `/api/standalone/thread-collections/:storageKey` | 独立应用 owner cookie；不用于宿主绕过 JWT | standalone 适配层 |
