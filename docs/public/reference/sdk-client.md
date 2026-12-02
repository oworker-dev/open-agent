---
title: Client SDK 类型
description: 公开包入口和 TypeScript 声明，以当前源码编译结果为准。
---

# Client SDK 类型

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

包：`@oworker/open-agent-client`，工作区版本：`0.1.0-alpha.20`。以 package exports 为导入边界。下方相对 import 仅说明声明模块之间的引用，不是额外的宿主导入入口。

## 公开入口

| Import | 声明模块 |
| --- | --- |
| `@oworker/open-agent-client` | `index.d.ts` |
| `@oworker/open-agent-client/agent-run` | `agent-run-client.d.ts` |
| `@oworker/open-agent-client/eve-session` | `eve-session-client.d.ts` |
| `@oworker/open-agent-client/session-control` | `session-control-client.d.ts` |

## Peer Dependencies

- `@oworker/open-agent-contracts`: `0.1.0-alpha.20`
- `eve`: `>=0.85.0 <0.86.0`

## agent-run-client

Import：`@oworker/open-agent-client/agent-run`

```ts
import { type AgentEvent, type RespondAgentRunRequest, type AgentRunSnapshot, type StartAgentRunRequest } from "@oworker/open-agent-contracts/agent-run";
export declare const AGENT_CLIENT_VERSION: "0.1.0-alpha.20";
export declare const AGENT_HOST_SDK_VERSION: "0.1.0-draft";
export type AgentClientHeaders = Readonly<Record<string, string>> | (() => Readonly<Record<string, string>> | Promise<Readonly<Record<string, string>>>);
export type AgentRunClientOptions = {
    readonly baseUrl: string;
    readonly getAccessToken: () => string | Promise<string>;
    readonly fetch?: typeof globalThis.fetch;
    readonly headers?: AgentClientHeaders;
    readonly redirect?: RequestRedirect;
};
export type AgentRunRequestOptions = {
    readonly signal?: AbortSignal;
};
export type AgentRunStartInput = Omit<StartAgentRunRequest, "idempotencyKey"> & {
    readonly idempotencyKey: string;
};
export type AgentRunStartResponse = {
    readonly disposition: "started" | "replayed";
    readonly run: AgentRunSnapshot;
};
export type AgentRunEventsResponse = {
    readonly events: readonly AgentEvent[];
    readonly nextCursor: number;
    readonly run: AgentRunSnapshot;
};
export type AgentRunCancelResponse = {
    readonly cancellation: "accepted" | "already_requested" | "no_active_turn" | "terminal";
    readonly run: AgentRunSnapshot;
};
export type AgentRunRespondResponse = {
    readonly disposition: "accepted" | "replayed";
    readonly run: AgentRunSnapshot;
};
export interface AgentRunClient {
    start(input: AgentRunStartInput, options?: AgentRunRequestOptions): Promise<AgentRunStartResponse>;
    inspect(runId: string, options?: AgentRunRequestOptions): Promise<AgentRunSnapshot>;
    events(runId: string, after?: number, options?: AgentRunRequestOptions): Promise<AgentRunEventsResponse>;
    respond(runId: string, input: RespondAgentRunRequest, options?: AgentRunRequestOptions): Promise<AgentRunRespondResponse>;
    cancel(runId: string, options?: AgentRunRequestOptions): Promise<AgentRunCancelResponse>;
}
export declare function createAgentRunClient(options: AgentRunClientOptions): AgentRunClient;
export declare class AgentClientHttpError extends Error {
    readonly status: number;
    readonly body: unknown;
    constructor(status: number, message: string, body: unknown);
}
export declare class AgentClientContractError extends Error {
    readonly body: unknown;
    constructor(message: string, body: unknown);
}
```

## eve-session-client

Import：`@oworker/open-agent-client/eve-session`

```ts
import { type AgentSessionCancellation, type AgentSessionCursor, type AgentSessionEvent, type AgentSessionReset, type AgentSessionSendPayload, type AgentSessionTurnResult } from "@oworker/open-agent-contracts/agent-session";
import type { AgentClientHeaders } from "./agent-run-client.js";
export declare const EVE_AGENT_SESSION_ADAPTER_VERSION: "0.1.0-alpha.20";
export type AgentSessionClientOptions = {
    readonly baseUrl: string;
    readonly getAccessToken: () => string | Promise<string>;
    readonly headers?: AgentClientHeaders;
    readonly redirect?: RequestRedirect;
};
export type AgentSessionSendInput = string | (AgentSessionSendPayload & {
    readonly headers?: Readonly<Record<string, string>>;
    readonly signal?: AbortSignal;
});
export type AgentSessionStreamOptions = {
    readonly after?: number;
    readonly follow?: boolean;
    readonly signal?: AbortSignal;
};
export interface AgentSessionTurn<TOutput = unknown> extends AsyncIterable<AgentSessionEvent> {
    readonly sessionId: string;
    result(): Promise<AgentSessionTurnResult<TOutput>>;
}
export interface AgentSession {
    readonly cursor: AgentSessionCursor;
    send<TOutput = unknown>(input: AgentSessionSendInput): Promise<AgentSessionTurn<TOutput>>;
    stream(options?: AgentSessionStreamOptions): AsyncIterable<AgentSessionEvent>;
    cancel(options?: {
        readonly turnId?: string;
    }): Promise<AgentSessionCancellation>;
    reset(): Promise<AgentSessionReset>;
}
export interface AgentSessionClient {
    session(cursor?: AgentSessionCursor): AgentSession;
}
/** Host-neutral adapter over Eve's ID-addressed v27 session and delivery API. */
export declare function createEveAgentSessionClient(options: AgentSessionClientOptions): AgentSessionClient;
```

## index

Import：`@oworker/open-agent-client`

```ts
export * from "./agent-run-client.js";
export * from "./session-control-client.js";
```

## session-control-client

Import：`@oworker/open-agent-client/session-control`

```ts
import type { AgentSessionHistory, AgentSessionOperationReceipt, AgentSessionSteerRequest } from "@oworker/open-agent-contracts/agent-session";
import type { AgentClientHeaders } from "./agent-run-client.js";
export type AgentSessionControlClientOptions = {
    readonly baseUrl: string;
    readonly getAccessToken: () => string | Promise<string>;
    readonly headers?: AgentClientHeaders;
    readonly redirect?: RequestRedirect;
};
export interface AgentSessionControlClient {
    history(sessionId: string, options?: {
        readonly after?: number;
        readonly limit?: number;
        readonly signal?: AbortSignal;
    }): Promise<AgentSessionHistory>;
    steer(sessionId: string, request: AgentSessionSteerRequest): Promise<AgentSessionOperationReceipt>;
    cancel(sessionId: string): Promise<AgentSessionOperationReceipt>;
}
/**
 * Host-neutral HTTP control client.  Eve's stream client remains responsible
 * for the live runtime; this adapter owns durable history and mailbox control
 * routes exposed by the Open Agent host service.
 */
export declare function createAgentSessionControlClient(options: AgentSessionControlClientOptions, fetchImplementation?: typeof fetch): AgentSessionControlClient;
```
