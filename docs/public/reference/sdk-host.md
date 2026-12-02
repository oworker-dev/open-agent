---
title: Host SDK 类型
description: 公开包入口和 TypeScript 声明，以当前源码编译结果为准。
---

# Host SDK 类型

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

包：`@oworker/open-agent-host`，工作区版本：`0.1.0-alpha.20`。以 package exports 为导入边界。下方相对 import 仅说明声明模块之间的引用，不是额外的宿主导入入口。

## 公开入口

| Import | 声明模块 |
| --- | --- |
| `@oworker/open-agent-host` | `index.d.ts` |
| `@oworker/open-agent-host/client` | `capability-client.d.ts` |
| `@oworker/open-agent-host/registry` | `capability-registry.d.ts` |
| `@oworker/open-agent-host/signature` | `capability-signature.d.ts` |

## Peer Dependencies

- `@oworker/open-agent-contracts`: `0.1.0-alpha.20`

## capability-client

Import：`@oworker/open-agent-host/client`

```ts
import type { AgentHostInvocationIdentity } from "@oworker/open-agent-contracts/host";
import { type AgentHostCapabilityDescriptor, type AgentHostCapabilityInvokeRequest, type AgentHostCapabilityInvokeResponse } from "@oworker/open-agent-contracts/host-capability";
import type { JsonValue } from "@oworker/open-agent-contracts/agent-run";
export type AgentHostCapabilityClientOptions = {
    readonly baseUrl: string;
    readonly fetch?: typeof globalThis.fetch;
    readonly identity: AgentHostInvocationIdentity | (() => AgentHostInvocationIdentity | Promise<AgentHostInvocationIdentity>);
    readonly now?: () => number;
    readonly secret: string | (() => string | Promise<string>);
    readonly timeoutMs?: number;
};
export interface AgentHostCapabilityClient {
    list(options?: {
        readonly signal?: AbortSignal;
    }): Promise<readonly AgentHostCapabilityDescriptor[]>;
    invoke(input: AgentHostCapabilityInvokeRequest, options?: {
        readonly signal?: AbortSignal;
    }): Promise<AgentHostCapabilityInvokeResponse>;
}
export declare function createAgentHostCapabilityClient(options: AgentHostCapabilityClientOptions): AgentHostCapabilityClient;
export declare class AgentHostCapabilityHttpError extends Error {
    readonly status: number;
    readonly body: unknown;
    constructor(status: number, message: string, body: unknown);
}
export declare class AgentHostCapabilityContractError extends Error {
    readonly body: unknown;
    constructor(body: unknown);
}
export type AgentHostCapabilityInvocation = {
    readonly capability: string;
    readonly correlationId?: string;
    readonly input: Readonly<Record<string, JsonValue>>;
    readonly runId: string;
    readonly sessionId: string;
};
```

## capability-registry

Import：`@oworker/open-agent-host/registry`

```ts
import type { AgentHostCapabilityDescriptor } from "@oworker/open-agent-contracts/host-capability";
import type { JsonValue } from "@oworker/open-agent-contracts/agent-run";
export type AgentHostCapabilityRegistration<TContext> = {
    readonly descriptor: AgentHostCapabilityDescriptor;
    readonly invoke: (input: Readonly<Record<string, JsonValue>>, context: TContext) => JsonValue | Promise<JsonValue>;
    readonly validate?: (input: unknown) => input is Readonly<Record<string, JsonValue>>;
};
export interface AgentHostCapabilityRegistry<TContext> {
    list(): readonly AgentHostCapabilityDescriptor[];
    invoke(name: string, input: unknown, context: TContext): Promise<JsonValue>;
}
export declare function createAgentHostCapabilityRegistry<TContext>(registrations: readonly AgentHostCapabilityRegistration<TContext>[]): AgentHostCapabilityRegistry<TContext>;
export declare class AgentHostCapabilityNotFoundError extends Error {
    readonly capability: string;
    constructor(capability: string);
}
export declare class AgentHostCapabilityInputError extends Error {
    readonly capability: string;
    constructor(capability: string);
}
```

## capability-signature

Import：`@oworker/open-agent-host/signature`

```ts
import type { AgentHostInvocationIdentity } from "@oworker/open-agent-contracts/host";
export declare const AGENT_HOST_SIGNATURE_VERSION: "0.2.0";
export declare const AGENT_HOST_HEADER: {
    readonly actorType: "x-agent-host-actor-type";
    readonly principal: "x-agent-host-principal";
    readonly scope: "x-agent-host-scope";
    readonly signature: "x-agent-host-signature";
    readonly tenant: "x-agent-host-tenant";
    readonly timestamp: "x-agent-host-timestamp";
};
export type AgentHostSignatureInput = {
    readonly body?: string;
    readonly identity: AgentHostInvocationIdentity;
    readonly method: string;
    readonly secret: string;
    readonly timestamp?: number;
    readonly url: string | URL;
};
export type AgentHostSignatureVerificationInput = {
    readonly body?: string;
    readonly headers: Headers | HeadersInit;
    readonly maxClockSkewMs?: number;
    readonly method: string;
    readonly now?: number;
    readonly secret: string;
    readonly url: string | URL;
};
export declare function signAgentHostCapabilityRequest(input: AgentHostSignatureInput): Readonly<Record<string, string>>;
export declare function verifyAgentHostCapabilityRequest(input: AgentHostSignatureVerificationInput): AgentHostInvocationIdentity;
export declare class AgentHostCapabilityAuthError extends Error {
    readonly code: string;
    readonly status: number;
    constructor(code: string, message: string, status?: number);
}
```

## index

Import：`@oworker/open-agent-host`

```ts
export * from "./capability-client.js";
export * from "./capability-registry.js";
export * from "./capability-signature.js";
export * from "./skill-client.js";
```

## skill-client

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import { type AgentRuntimeSkillPackage, type AgentRuntimeSkillReference } from "@oworker/open-agent-contracts/runtime-config";
export type AgentSkillClientOptions = {
    readonly baseUrl: string;
    /** Server-only token with agent.extensions.manage, signed hostId and tenantId. */
    readonly token: string | (() => string | Promise<string>);
    readonly fetch?: typeof globalThis.fetch;
};
export declare function createAgentSkillClient(options: AgentSkillClientOptions): {
    /** Package bytes are sent once to the service, never through the session JWT. */
    publish(skill: AgentRuntimeSkillPackage, requestOptions?: {
        readonly signal?: AbortSignal;
    }): Promise<AgentRuntimeSkillReference>;
    inspect(reference: AgentRuntimeSkillReference, requestOptions?: {
        readonly signal?: AbortSignal;
    }): Promise<{
        readonly status: "available";
        readonly skillRef: AgentRuntimeSkillReference;
    }>;
};
export declare class AgentSkillHttpError extends Error {
    readonly status: number;
    readonly code?: string | undefined;
    readonly errorId?: string | undefined;
    constructor(status: number, code?: string | undefined, errorId?: string | undefined);
}
/** Read a reviewed standard Skill directory. Reject links, special files and oversized packages. */
export declare function readAgentSkillDirectory(directory: string): Promise<AgentRuntimeSkillPackage>;
```
