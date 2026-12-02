---
title: 交互式 Session SDK
description: 用稳定游标消费耐久事件、回答问题、追加消息、取消与重置。
---

# 交互式 Session SDK

需要自有 UI 时使用 `@oworker/open-agent-client/eve-session`，这是显式依赖 Eve 0.85.x 的适配入口。根 Client 入口只包含 Headless 与控制客户端。

<!-- example: session.ts -->
```ts
import { createEveAgentSessionClient } from "@oworker/open-agent-client/eve-session";
import type { AgentSessionCursor } from "@oworker/open-agent-contracts/agent-session";

export async function converse(input: {
  baseUrl: string;
  getAccessToken: () => Promise<string>;
  savedCursor?: AgentSessionCursor;
  saveCursor: (cursor: AgentSessionCursor) => Promise<void>;
}) {
  const client = createEveAgentSessionClient(input);
  const session = client.session(input.savedCursor);
  const turn = await session.send("请先概述这个项目需要哪些资料。");
  for await (const event of turn) {
    // UI 应按 position / callId 合并投影，不能把每个事件当成一条消息。
    console.log(event.type, event.position);
  }
  const result = await turn.result();
  await input.saveCursor(session.cursor);
  if (result.status === "waiting") {
    const question = result.inputRequests.find((item) => item.status === "open");
    if (question) {
      // 实际 UI 收集用户答案后再发送，不能自动替用户批准。
      return { session, question };
    }
  }
  return { session, result };
}
```
<!-- /example -->

## 消费与保存

`send()` 返回 AsyncIterable turn，`result()` 返回聚合结果：status、message、data、events、inputRequests、sessionId。可先逐事件消费再读 result；不要并发创建多个消费者。result 自身也会排空事件。

持久化完整 `session.cursor`，包括 opaque inbox；`streamIndex` 是下一未读源行，不是事件个数。恢复：`client.session(savedCursor)`，再 `session.stream({ follow: true })`。按 `position.line/index` 去重，同一源行可能包含多个事件；单纯每收到一个事件就落一个“下一行”游标，崩溃时可能漏掉同一行的剩余事件。对整行或完整批次原子保存消息与游标。

`stream({ follow: false, after: 0 })` 有界读取当前历史。不要将 Headless sequence、UI 窗口 index 或 streamIndex 相互替代。需要耐久分页时使用根入口 `createAgentSessionControlClient().history(sessionId, { after, limit })`，limit 为 1–1000。

## 问答与批准

收到 open inputRequest 后展示 prompt/options；收集真实用户选择后：

```ts
await session.send({
  inputResponses: [{ interactionId: question.interactionId, optionId: selectedId }],
});
```

自由文本使用 text，多选编码见[工具](../capabilities/tools.md)。等待输入是合法状态，不要把它当失败重开 session。新的普通消息可能中断待答问题；被结算的 interaction 不能继续回应。

## 追加与停止

运行中追加使用稳定业务 operationId/clientMessageId，可通过 `createAgentSessionControlClient().steer()` 或默认 UI mailbox 接纳。steer 必须提供从权威快照/事件观察到的 expectedTurnId，以及完整 preferences（executionMode、modelId、reasoning）；客户端自动补齐 operationKind。模型会在安全模型边界消费；工具执行期间接纳不表示马上抢占或撤销外部写入。目标轮已结束时会等待下一次可接纳边界，不会误投到另一个正在运行的轮。

<!-- example: session-control.ts -->
```ts
import { createAgentSessionControlClient } from "@oworker/open-agent-client/session-control";
import type { AgentSessionSteerRequest } from "@oworker/open-agent-contracts/agent-session";

export async function steerActiveTurn(input: {
  baseUrl: string;
  getAccessToken: () => Promise<string>;
  sessionId: string;
  expectedTurnId: string;
  operationId: string;
  clientMessageId: string;
  preferences: AgentSessionSteerRequest["preferences"];
}) {
  const control = createAgentSessionControlClient(input);
  const receipt = await control.steer(input.sessionId, {
    // 从权威会话快照或事件取得当前 turnId。
    expectedTurnId: input.expectedTurnId,
    // 在宿主创建业务操作时生成并保存；重试同一请求继续使用原 id 与内容。
    operationId: input.operationId,
    clientMessageId: input.clientMessageId,
    message: "请先处理最高优先级问题。",
    // 从发布的 Runtime Config 和当前选择取得完整快照。
    preferences: input.preferences,
  });
  // queued 仅表示耐久入队，模型使用以权威消费事件为准。
  return receipt;
}
```
<!-- /example -->

steer 返回扁平的 `{ ok, operationId, clientMessageId, itemId, status }`，queued 表示耐久入队，accepted 表示运行时接纳，committed 表示已消费。HTTP mailbox 的 `submission-ambiguous` 在该控制客户端中映射为 `ambiguous`；不能把不确定提交当失败换键重发。完整 wire 请求与回执见 [HTTP 控制请求](../reference/http.md)。本修复属于当前工作区源码，旧归档需核对 revision，见[版本说明](../installation.md)。

`session.cancel({ turnId })` 或控制客户端 cancel 发出取消。取消某一轮不能误杀随后新轮。UI 可立即冻结并停止读取可见输出；`AbortSignal` 中止的是本地 HTTP/事件消费，**不能代替服务端 cancel**。

`session.reset()` 退休旧 session，确认目标 reset 回执或 terminal 后才清除本地 cursor；失败保留句柄。下一次 send 创建新 session。reset 不只是清空 UI，也不等于删除所有资产/数据库记录。当前确认修复属于工作区源码，见[版本说明](../installation.md)。

## 避免双写

不要既调用 session.send 又往 mailbox 投递同一内容，也不要把 UI 的乐观用户消息当另一条耐久用户消息存入 transcript。宿主只选择一个投递路径。生产级聊天推荐完整 UI 已提供的 mailbox、历史投影与存储合并，不建议重新复制这些状态机。

完整类型见 [Client 参考](../reference/sdk-client.md)和 [Contracts](../reference/sdk-contracts.md)。底层 `/eve/v1` 使用 NDJSON 协议，通常不需手写解析，见 [HTTP](../reference/http.md)。
