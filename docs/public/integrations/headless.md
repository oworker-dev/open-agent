---
title: Headless AgentRun
description: 幂等创建后台任务、增量轮询、处理人工输入、取消和不确定提交。
---

# Headless AgentRun

`AgentRun` 是产品级后台任务，不要求 React 或 Eve 客户端。包根入口 `createAgentRunClient()` 使用 Fetch，服务接口要求 `agent:runs` scope 与产品数据库。

## 提交与观察

<!-- example: headless.ts -->
```ts
import { createAgentRunClient } from "@oworker/open-agent-client";
import type { StartAgentRunRequest } from "@oworker/open-agent-contracts/agent-run";

export async function startAndObserve(input: {
  baseUrl: string;
  getAccessToken: () => Promise<string>;
  request: StartAgentRunRequest;
  signal: AbortSignal;
}) {
  const client = createAgentRunClient(input);
  const { run: accepted } = await client.start(input.request, { signal: input.signal });
  let run = accepted;
  let after = 0;
  while (["submitting", "running"].includes(run.status)) {
    const page = await client.events(run.runId, after, { signal: input.signal });
    for (const event of page.events) console.log(event.sequence, event.type);
    after = page.nextCursor;
    run = page.run;
    if (!["submitting", "running"].includes(run.status)) break;
    await new Promise<void>((resolve, reject) => {
      input.signal.throwIfAborted();
      const onAbort = () => { clearTimeout(timer); reject(input.signal.reason); };
      const timer = setTimeout(() => {
        input.signal.removeEventListener("abort", onAbort); resolve();
      }, 500);
      input.signal.addEventListener("abort", onAbort, { once: true });
    });
  }
  // waiting-input / waiting-authorization 交由调用方收集输入；它们不是失败。
  return { client, run, after };
}
```
<!-- /example -->

调用方传入 request，例如：

```json
{
  "idempotencyKey": "weekly-review-project-42-2026-11-17",
  "profile": { "profileId": "general-purpose", "version": "0.1.0" },
  "message": "汇总给定项目状态并列出三个风险。",
  "clientContext": { "projectId": "project-42", "status": "资料待核对" },
  "policy": { "tools": [], "limits": { "maxModelCalls": 10 } }
}
```

profile 选择部署已支持的配置，不是上传任意智能体定义。`outputSchema` 可提供结构化结果 schema；读取 `run.result.kind/value`，不要从自然语言“已成功”推断业务写入完成。

## 幂等与状态

同一业务提交保存一个 idempotencyKey，网络错误后复用同一请求和键查询/重试。相同 key 不同请求应被当成冲突处理。start 返回 started（202）或 replayed（200）。保留 runId 和 correlationId。

| 状态 | 调用方处理 |
| --- | --- |
| submitting / running | 继续查询，以 nextCursor 读取新事件 |
| waiting-input | 收集问题答案，respond 后继续 |
| waiting-authorization | 完成被请求的授权或明确拒绝 |
| completed | 校验并采用 result |
| failed | 查看 failure.code/message/retryable |
| cancelled | 终止展示，保留审计事实 |
| submission-ambiguous | 提交可能已生效，先核对，不能换键盲重发 |

events 是 JSON 分页/轮询，不是 SSE。游标是 AgentRun 事件 sequence，不能用交互 Session 的源行游标。polling 应有超时/退避，切后台后可降低频率。

## 人工输入和取消

`respond(runId, { idempotencyKey, inputResponses: [{ requestId, optionId?, text? }] })` 使用该 Run 事件投影给出的 requestId。人工答案另用稳定幂等键，不与 start 共用。服务返回 accepted 或 replayed。服务身份不会凭空产生人类批准；自动化应明确授予可执行能力。

`cancel(runId)` 返回 cancellation 状态；HTTP signal 只取消本地请求。后端无法承诺撤销已经提交的外部业务操作。需要外部写入幂等和对账，见[宿主能力](../capabilities/host-capabilities.md)。

## 错误策略

`AgentClientHttpError` 提供 status/body；`AgentClientContractError` 表示成功响应不符合契约。429 按 Retry-After 退避；401 刷新身份；403 调整授权；409 核对幂等输入；503 ambiguous 先对账。不要对所有错误统一自动重发。

准确字段和返回体见 [HTTP](../reference/http.md)与 [Contracts 类型](../reference/sdk-contracts.md)。本 SDK 不提供业务 scheduler、计费、审批后台或工作流编排器。
