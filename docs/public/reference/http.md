---
title: HTTP 接口
description: 身份、幂等、游标、请求与响应，以及完整端点的行为边界。
---

# HTTP 接口

Base URL 是 Open Agent 服务根地址，以下路径均相对它。接口默认 JSON，带 `Authorization: Bearer <host-jwt>`，JSON body 设 Content-Type。除签名下载外，不在 query 传长效令牌。

示例 id、域名、日期均需替换，完整类型见 [Contracts](sdk-contracts.md)，所有实际路由见[路由表](routes.md)。

## 通用约定

- owner 不匹配通常返回 403 或伪装 404，不应通过报错探测其他租户资源。
- 产品 JSON 成功一般有 `ok: true`，失败常为 `{ ok: false, code?, error }`；不同资产/框架路由不保证完全同形。处理 HTTP status 后再解析具体契约。
- 400 输入不合法，401 身份缺失/失效，403 缺权限，404 资源不可用，409 状态/幂等冲突，413 过大，428 缺 revision，429 容量，5xx 基础设施或执行异常。
- `cache-control: no-store` 与 ETag 可同时存在：ETag 用于显式条件请求，不能用共享缓存复用私人响应。
- 非幂等写入超时不等于失败。先按 operationId / idempotencyKey 查询，不换键重发。

## Headless Runs

所有端点要求 `agent:runs`。

| 方法与路径 | 输入 | 成功响应 |
| --- | --- | --- |
| POST `/api/agent/runs` | StartAgentRunRequest | 202 started / 200 replayed，`{ ok, disposition, run }` |
| GET `/api/agent/runs/:runId` | 无 | `{ ok, run }` |
| GET `/api/agent/runs/:runId/events?after=0` | 非负事件序号 | `{ ok, events, nextCursor, run }` |
| POST `/api/agent/runs/:runId/input` | RespondAgentRunRequest | 202 accepted / 200 replayed，`{ ok, disposition, run }` |
| DELETE `/api/agent/runs/:runId` | 无 | `{ ok, cancellation, run }` |

start 必填 message、idempotencyKey、profile `{ profileId, version }`，可带 clientContext、correlationId、metadata、outputSchema、parent、policy。start 请求上限检查 256 KiB，回答上限检查 128 KiB。不要依赖缺 Content-Length 绕过体积限制，网关同样需要总请求限制。

```bash
curl --request POST "$AGENT_URL/api/agent/runs" \
  --header "Authorization: Bearer $HOST_ACCESS_TOKEN" \
  --header 'Content-Type: application/json' \
  --data '{"idempotencyKey":"review-project-42-1","profile":{"profileId":"general-purpose","version":"0.1.0"},"message":"列出当前项目需要补齐的资料","policy":{"tools":[]}}'
```

成功 run 包含 contractVersion、runId、revision、status、profile、policy、createdAt/updatedAt、eventCount、harness，以及可选 result/failure/usage/parent/metadata。result `{ kind: "text" | "json", value }`；failure `{ code, message, retryable }`。

事件含 sequence、cursor、position、type、data 等，按 nextCursor 继续，不自行加 UI 事件个数。回答 body：

```json
{
  "idempotencyKey": "answer-project-42-1",
  "inputResponses": [{ "requestId": "request-id-from-events", "text": "先采用保守方案" }]
}
```

cancellation 为 accepted / already_requested / no_active_turn / terminal。start 503 可能附带 submission-ambiguous 的 run，502 表示提交拒绝；429 capacity 带 Retry-After。状态含义和可靠轮询见 [Headless](../integrations/headless.md)。

## 会话历史、控制和批准

| 方法与路径 | Scope | 输入 / 返回 |
| --- | --- | --- |
| GET `/api/agent/sessions/:id?after=0&limit=200` | agent:sessions:read | `{ ok, session, events, nextCursor, hasMore, subagents?, pendingApprovals? }` |
| POST `/api/agent/sessions/:id` | agent:sessions:write | action 为 send / steer / cancel，见下文 |
| DELETE `/api/agent/sessions/:id` | agent:sessions:delete | 202 `{ ok, deletion, disposition, reset }` |
| GET `/api/agent/sessions/:id/approvals` | agent:approvals:read | `{ ok, pendingApprovals, session }` |
| GET `/api/agent/sessions/:id/configuration` | agent:sessions:read | `{ ok, requestedRevision, appliedRevision, requestedRuntimeConfigRef, appliedRuntimeConfigRef }` |
| PUT `/api/agent/sessions/:id/configuration` | agent:sessions:configure | 同一响应结构。待生效返回 202，已生效返回 200 |

历史 after 是非负源行 cursor，limit 为 1–1000。session 含 sessionId、cursor、status、activeTurnId?。分页与实时事件按源位置去重。

配置更新面向宿主拥有的根会话。PUT 使用带 `agentRuntimeConfigRef` 的同一用户身份令牌，无需请求体。正在执行或等待审批的轮次保留原版本。下一轮统一读取新指令、模型目录、Skill、工具策略、压缩比例和预算，结算后公开实际应用的版本。旧模型已移除时使用新版本默认模型，推理级别不可用时使用所选模型的默认值。会话 ID 和历史继续可用于宿主原有关联。重复提交相同请求返回同一修订号。`0` 表示尚未请求更新。`null` 版本引用表示会话当前使用内联配置。

仍使用内联 JWT 配置的会话可沿用预算与匹配模型窗口的部分更新，也可以显式切换至注册版本。完整切换需要原会话签发方、主体、租户及签发时的 `hostId` 保持一致。选用注册配置后，配置更新使用版本引用。服务端须先执行数据库迁移 `0029_session_configuration.sql` 和 `0030_runtime_config_versions.sql`。

### 注册宿主配置

宿主后端使用具有 `agent:runtime-configs:write` scope 的 Host JWT 调用 `POST /api/agent/runtime-configs`。请求体直接传 credential-free 的 `AgentRuntimeConfigSnapshot`，最大 1 MiB。使用单独的 Skill 发布接口上传正文和文件，配置中填写 `extensions[].skillRef`。请求成功返回 `201 { ok: true, runtimeConfigRef }`。同一命名空间重复提交同一配置返回同一引用，新内容生成新引用。

在后续令牌中配置 `agentRuntimeConfigRef` claim。服务按已验证的 issuer、hostId、tenantId 解析引用。未知或其他命名空间的引用统一返回 403，引用与内联配置不得同时签发。注册接口对无效配置返回 400，对超限请求体返回 413，对数据库故障返回 503。换发新版令牌只影响新会话。已有会话通过上面的 PUT 显式更新。

取消 body `{ "action": "cancel", "turnId": "observed-turn-id" }`；turnId 可省略，提供时只针对所观察轮。返回 accepted（202）或 no_active_turn（200）。删除请求不是清空消息数组，会退休执行并记录清理任务；异步清理不表示资产/备份已立即物理销毁。

send/steer 复用 mailbox 解析，必须提供完整 preferences 与 operation metadata。action 字段本身不会补齐 operationKind：

```json
{
  "action": "steer",
  "sessionId": "session-id",
  "operationKind": "steer",
  "operationId": "op-stable-42",
  "clientMessageId": "message-stable-42",
  "expectedTurnId": "turn-id",
  "message": "请先处理最高优先级问题。",
  "preferences": { "modelId": "gpt-6.1-sol", "reasoning": "medium", "executionMode": "standard" }
}
```

成功创建返回 202，重放返回 200，响应为 mailbox 的嵌套回执：

```json
{
  "ok": true,
  "disposition": "created",
  "item": {
    "operationId": "op-stable-42",
    "operationKind": "steer",
    "expectedTurnId": "turn-id",
    "clientMessageId": "message-stable-42",
    "itemId": "mailbox-item-id",
    "status": "queued"
  }
}
```

`createAgentSessionControlClient().steer()` 自动补齐 operationKind，并将 item 读取为扁平的 `{ ok, operationId, clientMessageId, itemId, status }`。其中 mailbox 的 `submission-ambiguous` 映射为公开 operation 状态 `ambiguous`。helper 的 expectedTurnId 与完整 preferences 均必填，使用示例见 [Session SDK](../integrations/sessions.md)。此修复属于工作区源码，不能推定旧 alpha.13 归档已经包含，见[版本说明](../installation.md)。

## 耐久 Mailbox

| 方法与路径 | Scope | 行为 |
| --- | --- | --- |
| POST `/api/agent/mailbox` | agent:mailbox:write | 创建 202 / 重放 200，`{ ok, disposition: "created" | "replay", item }` |
| GET `/api/agent/mailbox/:itemId` | agent:mailbox:read | 查询 item |
| DELETE `/api/agent/mailbox/:itemId` | agent:mailbox:write | 取消该消息投递 |
| PATCH `/api/agent/mailbox/:itemId` | agent:mailbox:write | 重试可重试失败项 |

推荐使用显式 operationId、clientMessageId、operationKind、sessionId、preferences。send/steer/edit 提供 message；respond 提供 inputResponses 且不能混 message。steer 必须 expectedTurnId，edit 必须 beforeTurnId；respond 使用 interactionId。

同一会话有界 FIFO，最多五条 pending，满时 429 mailbox_full；同键不同 payload 为 409 mailbox_idempotency_conflict。某些被 steer 消费的消息没有独立编辑 checkpoint，edit 会返回 409，而不是猜测截断位置。

状态 queued / delivering / accepted / committed / failed / cancelled / submission-ambiguous。accepted 是 runtime 接纳，不等于模型已使用；committed 才是持久消费边界。异步 worker 必须运行，不然队列可能一直不动。详见[部署](../operations/deployment.md)。

## Thread Collection

此接口用于 UI 投影，不用于给模型直接设置任意上下文。当前 GET/PATCH 要求 Host JWT owner，repair 另需 agent:sessions:write。

| 方法与路径 | 用途 |
| --- | --- |
| GET `/api/agent/thread-collections/:storageKey` | `{ collection, revision }`，无记录为 version 2 空集合 |
| GET 同路径 `?view=index` | 轻量摘要索引，可带 threadId |
| GET 同路径 `?threadId=...` | `{ thread, revision }` |
| GET 同路径 `?threadId=...&eventWindow=1&eventBefore=...&eventLimit=256` | `{ thread, eventWindow, revision }`，eventLimit 1–1000 |
| GET 同路径 `?threadId=...&view=tool-output&eventId=...&callId=...` | `{ output }`，按同一会话权限读取延迟加载的工具结果 |
| PATCH 同路径 | If-Match revision 的增量变更 |
| POST 同路径 `/repair?threadId=...` | 从权威有限历史重建缺失/旧投影 |

窗口请求支持 `compact=1`，内置 SDK 默认启用。服务端校验 Eve 源事件连续性后，保留首次增量、工具参数与消息的最终值，以及状态转换。正在生成且没有最终值的增量继续完整返回。`eventWindow.compacted` 表示服务端是否采用了该投影。加载更早的历史时，将 `eventWindow.startIndex` 作为下一次的 `eventBefore`。窗口索引以原始事件记录为单位，Eve 续读使用 `thread.session.streamIndex` 的源行坐标。

使用 `compact=1` 且省略 `eventBefore` 时，`eventLimit` 是首批条数目标。服务端可能扩展窗口以包含最近可见轮次的起点，源事件位置存在缺口时也会保留这个边界。为恢复用户提问，响应会附带当前窗口所需的早期接纳事件。翻页可能再次读到这些事件，按 Eve 源位置合并即可。

新版 HTTP 存储在 `compact=1` 基础上请求 `projection=1`。页面按轮次控制在约 112 KiB 的 JSON 目标以内。必要的单轮内容可能超过该目标。部分内置工具的大结果在展开详情时读取，审批和宿主交付事件随对应轮次返回。注册了自定义工具渲染器时，工作区通过 `inlineToolOutput` 请求对应工具的完整内容。读取超时由 SDK 以 `AgentThreadStorageTimeoutError` 抛出，工作区提供重试入口。

GET 可带 If-None-Match，未变化返回 304。PATCH 必须 `If-Match: "<revision>"`；缺失 428，冲突 409，成功 `{ revision }`。body：

```json
{
  "version": 2,
  "activeThreadId": null,
  "deletedThreadIds": [],
  "upsertThreads": [],
  "eventAppends": []
}
```

upsertThreads 使用公开 AgentThread；eventAppends 为 `{ threadId, events, replaceFrom? }`。不能将摘要/窗口误当全量历史替换，服务会拒绝不完整替换（422）。PATCH 体积限制 64 MiB 不是建议每次写满。使用内置 Storage adapter 处理 revision 和增量。

## 子代理

| 方法与路径 | Scope | 输入 / 返回 |
| --- | --- | --- |
| GET `/api/agent/sessions/:id/subagents` | agent:subagents:read | `{ ok, parentSessionId, children, activeCount, revision }` |
| POST 同路径 | agent:subagents:write | `{ action: "spawn", task, name?, nickname?, waitPolicy? }`，需要部署 spawn adapter |
| GET `/api/agent/subagents/:childId` | agent:subagents:read | `{ ok, subagent }` |
| POST 同路径 | agent:subagents:write | send/resume/wait/interrupt/close；返回 `{ ok, subagent }` |

send/resume 带 message、operationId?，wait 带 timeoutMs?。spawn 并非所有默认部署都支持；通常由模型 agent 工具创建。使用 [Subagent 类型](sdk-contracts.md)。

## 扩展

三个接口均要求 `agent.extensions.manage`：

| 方法与路径 | 输入 | 响应 |
| --- | --- | --- |
| GET `/api/agent/extensions` | 无 | `{ ok, extensions }` |
| PUT `/api/agent/extensions/:id/:version` | `{ credentialRef? }`，最大 8 KiB | `{ ok, extension }` |
| DELETE 同路径 | 无 | `{ ok, extension }` |

精确版本须存在于配置/编译目录。credentialRef 不是供应商明文 secret。服务端启用状态和本轮 policy 都必须允许，见 [Skills](../capabilities/skills.md)与 [MCP](../capabilities/mcp.md)。

## 资产与交付

Bearer 模式使用 asset:read / asset:write，standalone 可使用其 owner cookie。媒体 GET 支持受限签名下载授权；不要把内部对象 key 当公开路径。

| 方法与路径 | 输入 / 返回 |
| --- | --- |
| POST `/api/assets/uploads` | `{ sessionId, filename, mediaType, sizeBytes, assetId?, messageId? }` → 201 `{ ok, upload }` |
| GET `/api/assets/uploads/:uploadId` | `{ ok, upload }` |
| DELETE 同路径 | 中止未完成上传 |
| PUT 同路径 `/parts/:partNumber` | proxy 原始字节 → `{ ok, part }` |
| POST 同路径 `/parts/:partNumber` | sign 或 acknowledge → `{ ok, target }` / `{ ok, part }` |
| POST 同路径 `/complete` | `{ parts?, checksumSha256? }` → 201 `{ ok, asset }` |
| GET `/api/assets?sessionId=...` | `{ ok, assets }` |
| GET `/api/assets/:assetId` | 授权资源字节，支持下载授权与范围读取约定 |
| DELETE 同路径 | 删除 owner 资产 |
| POST `/api/assets/:assetId/download` | `{ ok, url, expiresAt }` 短期下载授权 |
| GET `/api/deliverables?sessionId=...` | `{ ok, deliverables }` |
| GET `/api/artifacts/:artifactId?token=...` | 签名文件内容 |
| GET `/api/previews/:previewId/:path?token=...` | 签名静态内容 |

direct POST sign body `{ action: "sign", sizeBytes }`，按 target PUT 后 acknowledge `{ action: "acknowledge", etag, sizeBytes }`。完整流程见[资产](../capabilities/assets.md)。不以扫描失败的资产创建可用模型输入。上传异常可能返回 errorId，用它关联服务端脱敏日志。

## 原生 Eve 协议

由 Eve channel 挂载，不在 app/api 清单里：

| 路径 | 用途 |
| --- | --- |
| GET `/eve/v1/health`、`/eve/v1/info` | 就绪与编译目录信息；不替代真实业务验收 |
| POST `/eve/v1/session` | 创建 session，可带首条 message |
| POST `/eve/v1/session/:id` | 后续消息/交互输入，返回 delivery identity |
| GET `/eve/v1/session/:id/stream?startIndex=0` | stream v27 NDJSON，带原子 commit 和 progress |
| POST `/eve/v1/session/:id/cancel` | 可带 turnId，取消目标轮 |
| POST `/eve/v1/session/:id/compact`、`/clear`、`/reset` | 上下文压缩、清理与退休控制 |

流包含心跳、lease-ended、stream.ended 等 transport record，它们不是消息。每个 commit 可包含多条 facts，游标按源行递增。优先使用 [Session SDK](../integrations/sessions.md)，更底层协议以部署安装的 Eve docs 为准。

## 内部与 standalone 入口

`/api/standalone/*` 是独立应用 owner cookie 适配层，不是宿主绕过 JWT 的备用 API。`/api/internal/agent-mailbox/dispatch` 与 `/api/internal/metrics` 使用独立 worker/metrics 凭据，不给终端用户开放。网关按路径隔离；不要把内部接口暴露为无鉴权公共代理。

## 宿主 Skill 源对象

| 方法与路径 | Scope | 输入 / 返回 |
| --- | --- | --- |
| POST `/api/agent/skills` | agent.extensions.manage | AgentRuntimeSkillPackage；201 `{ ok, skillRef: { sha256 }, status: "available" }` |
| GET `/api/agent/skills/:sha256` | agent.extensions.manage | 200 `{ ok, skillRef, status: "available", fileCount }`，含 SKILL.md；不返回正文 |

还要求签名身份包含 hostId、tenantId，issuer 也参与命名空间。正文从服务端发送到此发布接口，不通过 JWT；授权 runtime config 只带 `extensions[].skillRef`。400 格式错误、413 实际请求超限、429 发布繁忙。GET 在当前命名空间没有源对象时返回 404；存储故障或摘要校验失败返回 503（errorId），不能作为“尚未发布”处理。GET 的 available 不是沙箱准备完成状态。生产复用 S3 资产配置并单独保留源对象，完整限额、权限、复用与更新见 [Skills](../capabilities/skills.md)。
