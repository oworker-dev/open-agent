---
title: Contracts SDK 类型
description: 公开包入口和 TypeScript 声明，以当前源码编译结果为准。
---

# Contracts SDK 类型

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

包：`@oworker/open-agent-contracts`，工作区版本：`0.1.0-alpha.20`。以 package exports 为导入边界。下方相对 import 仅说明声明模块之间的引用，不是额外的宿主导入入口。

## 公开入口

| Import | 声明模块 |
| --- | --- |
| `@oworker/open-agent-contracts` | `index.d.ts` |
| `@oworker/open-agent-contracts/agent-run` | `agent-run.d.ts` |
| `@oworker/open-agent-contracts/agent-session` | `agent-session.d.ts` |
| `@oworker/open-agent-contracts/client-context` | `client-context.d.ts` |
| `@oworker/open-agent-contracts/embed` | `agent-embed.d.ts` |
| `@oworker/open-agent-contracts/host` | `agent-host.d.ts` |
| `@oworker/open-agent-contracts/host-capability` | `host-capability.d.ts` |
| `@oworker/open-agent-contracts/runtime-config` | `runtime-config.d.ts` |
| `@oworker/open-agent-contracts/asset` | `asset.d.ts` |

## agent-embed

Import：`@oworker/open-agent-contracts/embed`

```ts
import type { AgentRunPolicy, JsonValue } from "./agent-run.js";
import { type AgentRuntimeConfigSnapshot } from "./runtime-config.js";
export declare const AGENT_EMBED_CONTRACT_VERSION: "0.1.0";
export type AgentEmbedTheme = "dark" | "light" | "system";
export type AgentEmbedConfigureMessage = {
    readonly type: "agent.embed.configure";
    readonly contractVersion: typeof AGENT_EMBED_CONTRACT_VERSION;
    readonly requestId: string;
    readonly accessToken: string;
    readonly expiresAt: string;
    readonly serviceUrl: string;
    readonly storageKey: string;
    readonly profile: {
        readonly id: string;
        readonly version: string;
    };
    /** UI catalog hint. Runtime authorization still comes from the access token. */
    readonly runtimeConfig?: AgentRuntimeConfigSnapshot;
    readonly runPolicy?: AgentRunPolicy;
    readonly clientContext?: string | readonly string[] | Readonly<Record<string, JsonValue>>;
    readonly locale?: "en" | "zh-CN";
    readonly theme?: AgentEmbedTheme;
};
export type AgentEmbedHostMessage = AgentEmbedConfigureMessage;
export type AgentEmbedReadyMessage = {
    readonly type: "agent.embed.ready";
    readonly contractVersion: typeof AGENT_EMBED_CONTRACT_VERSION;
};
export type AgentEmbedConfiguredMessage = {
    readonly type: "agent.embed.configured";
    readonly contractVersion: typeof AGENT_EMBED_CONTRACT_VERSION;
    readonly requestId: string;
};
export type AgentEmbedErrorMessage = {
    readonly type: "agent.embed.error";
    readonly contractVersion: typeof AGENT_EMBED_CONTRACT_VERSION;
    readonly requestId?: string;
    readonly code: string;
    readonly message: string;
};
export type AgentEmbedTurnMessage = {
    readonly type: "agent.embed.turn-started" | "agent.embed.turn-completed" | "agent.embed.turn-failed" | "agent.embed.turn-cancelled";
    readonly contractVersion: typeof AGENT_EMBED_CONTRACT_VERSION;
    readonly turnId: string;
    readonly message?: string;
};
export type AgentEmbedHostCapabilityMessage = {
    readonly type: "agent.embed.host-capability-completed";
    readonly contractVersion: typeof AGENT_EMBED_CONTRACT_VERSION;
    readonly capability: string;
    readonly output: JsonValue;
};
export type AgentEmbedEvent = AgentEmbedReadyMessage | AgentEmbedConfiguredMessage | AgentEmbedErrorMessage | AgentEmbedTurnMessage | AgentEmbedHostCapabilityMessage;
export declare function parseAgentEmbedEvent(value: unknown): AgentEmbedEvent | undefined;
export declare function parseAgentEmbedHostMessage(value: unknown): AgentEmbedHostMessage | undefined;
export declare function isAllowedAgentEmbedParentOrigin(referrer: string, allowedOrigins: readonly string[]): string | undefined;
```

## agent-host

Import：`@oworker/open-agent-contracts/host`

```ts
import type { JsonValue } from "./agent-run.js";
export declare const AGENT_HOST_CONTRACT_VERSION: "0.1.0-draft";
export type AgentHostTokenClaims = {
    readonly sub: string;
    readonly tenantId: string;
    readonly actorType: "user" | "service";
    /** Stable server-side Host Registry key used to route Host capabilities. */
    readonly hostId?: string;
    /** Opaque host-defined scope values. The Agent never interprets their keys. */
    readonly hostScope?: Readonly<Record<string, string>>;
    readonly permissions?: readonly string[];
};
export type AgentHostInvocationIdentity = {
    readonly tenantId: string;
    readonly principalId: string;
    readonly actorType: "user" | "service";
    /** Opaque host-defined scope values carried through the signed adapter call. */
    readonly scope?: Readonly<Record<string, string>>;
};
export type AgentHostToolDescriptor = {
    readonly name: string;
    readonly version: string;
    readonly description: string;
    readonly inputSchema: Readonly<Record<string, JsonValue>>;
    readonly requiredPermissions: readonly string[];
};
export type AgentHostContext = {
    readonly tenantId: string;
    readonly principalId: string;
    readonly actorType: "user" | "service";
    readonly tools?: readonly AgentHostToolDescriptor[];
    readonly metadata?: Readonly<Record<string, JsonValue>>;
};
```

## agent-run

Import：`@oworker/open-agent-contracts/agent-run`

```ts
export declare const AGENT_RUN_CONTRACT_VERSION: "0.1.0-draft";
export declare const DEFAULT_AGENT_PROFILE: {
    readonly profileId: "general-purpose";
    readonly version: "0.1.0";
};
export type JsonPrimitive = boolean | null | number | string;
export type JsonValue = JsonPrimitive | {
    readonly [key: string]: JsonValue;
} | readonly JsonValue[];
export type AgentRunStatus = "submitting" | "running" | "waiting-input" | "waiting-authorization" | "completed" | "failed" | "cancelled" | "submission-ambiguous";
export type AgentProfileRef = {
    readonly profileId: string;
    readonly version: string;
};
export type AgentExtensionRef = {
    readonly id: string;
    readonly version: string;
};
export type AgentRunLimits = {
    /** Cumulative active execution time; excludes paused interactions and idle turns. */
    readonly maxDurationMs?: number;
    readonly maxInputTokens?: number;
    readonly maxModelCalls?: number;
    readonly maxOutputTokens?: number;
    readonly maxToolCalls?: number;
    readonly maxTurns?: number;
};
export type AgentExecutionMode = "automation" | "cautious" | "standard";
/** Host-neutral execution policy discovered from the active host. */
export type AgentRunPolicy = {
    readonly executionMode?: AgentExecutionMode;
    readonly hostCapabilities?: readonly string[];
    readonly limits?: AgentRunLimits;
    readonly mcpConnections?: readonly AgentExtensionRef[];
    readonly skills?: readonly AgentExtensionRef[];
    /**
     * Optional session-scoped allowlist of compiled tools. Omitted means the
     * deployment's normal tool set; an empty list intentionally exposes none.
     */
    readonly tools?: readonly string[];
};
export type AgentRunParentRef = {
    readonly depth: number;
    readonly parentRunId: string;
    readonly rootRunId: string;
    readonly source: "agent" | "workflow";
};
export type StartAgentRunRequest = {
    readonly clientContext?: Readonly<Record<string, JsonValue>>;
    readonly correlationId?: string;
    readonly idempotencyKey: string;
    readonly message: string;
    readonly metadata?: Readonly<Record<string, JsonValue>>;
    readonly outputSchema?: Readonly<Record<string, JsonValue>>;
    readonly parent?: AgentRunParentRef;
    readonly policy?: AgentRunPolicy;
    readonly profile: AgentProfileRef;
};
export type AgentRunUsage = {
    readonly cacheReadTokens: number;
    readonly cacheWriteTokens: number;
    readonly costUsd: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly steps: number;
};
export type AgentRunResult = {
    readonly kind: "json";
    readonly value: JsonValue;
} | {
    readonly kind: "text";
    readonly value: string;
};
/** A structured answer to one currently pending Eve input request. */
export type AgentRunInputResponse = {
    readonly requestId: string;
    readonly optionId?: string;
    readonly text?: string;
};
/**
 * Resume a parked AgentRun. The idempotency key covers the complete response
 * batch so hosts can retry an ambiguous HTTP request without answering twice.
 */
export type RespondAgentRunRequest = {
    readonly idempotencyKey: string;
    readonly inputResponses: readonly AgentRunInputResponse[];
};
export type AgentRunSnapshot = {
    readonly contractVersion: typeof AGENT_RUN_CONTRACT_VERSION;
    readonly cancellationRequestedAt?: string;
    readonly correlationId: string;
    readonly createdAt: string;
    readonly eventCount: number;
    readonly failure?: {
        readonly code: string;
        readonly message: string;
        readonly retryable: boolean;
    };
    readonly harness: {
        readonly kind: "eve";
        readonly sessionId?: string;
    };
    readonly metadata: Readonly<Record<string, JsonValue>>;
    readonly parent?: AgentRunParentRef;
    readonly policy: AgentRunPolicy;
    readonly profile: AgentProfileRef;
    readonly result?: AgentRunResult;
    readonly revision: number;
    readonly runId: string;
    readonly status: AgentRunStatus;
    readonly updatedAt: string;
    readonly usage: AgentRunUsage;
};
export type AgentEventType = "run.started" | "run.completed" | "run.failed" | "run.cancelled" | "message.received" | "message.delta" | "message.completed" | "reasoning.delta" | "reasoning.completed" | "tool.input.delta" | "tool.requested" | "tool.completed" | "input.requested" | "authorization.required" | "authorization.completed" | "result.completed" | "usage.recorded" | "runtime.event";
export type AgentEvent = {
    readonly contractVersion: typeof AGENT_RUN_CONTRACT_VERSION;
    readonly createdAt?: string;
    readonly data: Readonly<Record<string, JsonValue>>;
    readonly runId: string;
    readonly sequence: number;
    readonly position: {
        readonly line: number;
        readonly index: number;
    };
    readonly cursor: number;
    readonly type: AgentEventType;
};
```

## agent-session

Import：`@oworker/open-agent-contracts/agent-session`

```ts
import type { JsonValue } from "./agent-run.js";
export declare const AGENT_SESSION_CONTRACT_VERSION: "0.1.0-draft";
/** Product-level operations are deliberately separate from Eve event types. */
export type AgentSessionOperationKind = "send" | "steer" | "edit" | "cancel" | "approval";
export type AgentSessionOperationState = "queued" | "delivering" | "accepted" | "committed" | "failed" | "ambiguous" | "cancelled";
export type AgentSessionOperation = {
    readonly operationId: string;
    readonly clientMessageId?: string;
    readonly expectedTurnId?: string;
    readonly sessionId: string;
    readonly kind: AgentSessionOperationKind;
    readonly state: AgentSessionOperationState;
    readonly attemptCount: number;
    readonly createdAt: string;
    readonly updatedAt: string;
    readonly lastError?: string;
};
/** Serializable position used to resume one durable interactive conversation. */
export type AgentSessionCursor = {
    readonly sessionId?: string;
    /** Exclusive durable source-line cursor, as Eve v27 defines it. */
    readonly streamIndex: number;
    /** Opaque Eve delivery routing hint; preserve it when restoring a session. */
    readonly inbox?: string;
};
export type AgentSessionTextPart = {
    readonly type: "text";
    readonly text: string;
};
export type AgentSessionFilePart = {
    readonly type: "file";
    readonly data: string;
    readonly mediaType: string;
    readonly filename?: string;
};
export type AgentSessionUserContent = readonly (AgentSessionTextPart | AgentSessionFilePart)[];
export type AgentSessionInputResponse = {
    readonly interactionId: string;
    readonly optionId?: string;
    readonly text?: string;
};
export type AgentSessionInputOption = {
    readonly id: string;
    readonly label: string;
    readonly description?: string;
    readonly style?: "danger" | "default" | "primary";
};
export type AgentSessionInputRequest = {
    readonly interactionId: string;
    readonly turnId: string;
    readonly request: {
        readonly kind: string;
        readonly prompt: string;
        readonly allowFreeform?: boolean;
        readonly display?: string;
        readonly options?: readonly AgentSessionInputOption[];
    };
    readonly call?: {
        readonly callId: string;
        readonly name: string;
        readonly input?: JsonValue;
    };
    readonly status: "open" | "settled";
    readonly outcome?: string;
};
export type AgentSessionSendPayload = {
    readonly clientContext?: string | readonly string[] | Readonly<Record<string, JsonValue>>;
    readonly inputResponses?: readonly AgentSessionInputResponse[];
    readonly message?: string | AgentSessionUserContent;
    readonly outputSchema?: Readonly<Record<string, JsonValue>>;
};
export type AgentSessionEvent = {
    readonly contractVersion: typeof AGENT_SESSION_CONTRACT_VERSION;
    /** Exclusive source-line cursor after this event's complete line. */
    readonly cursor: number;
    readonly data?: JsonValue;
    readonly meta?: JsonValue;
    readonly position: {
        readonly line: number;
        readonly index: number;
    };
    readonly scope?: {
        readonly turnId?: string;
        readonly runId?: string;
        readonly taskId?: string;
        readonly changeId?: string;
    };
    readonly type: string;
};
/** A bounded server-authoritative history page used after a refresh/reconnect. */
export type AgentSessionHistory = {
    readonly session: AgentSessionSnapshot;
    readonly events: readonly AgentSessionEvent[];
    readonly nextCursor: number;
    readonly hasMore: boolean;
};
export type AgentSessionSnapshot = {
    readonly sessionId: string;
    readonly cursor: AgentSessionCursor;
    readonly status: "running" | "waiting" | "completed" | "failed" | "cancelled" | "unknown";
    readonly activeTurnId?: string;
};
export type AgentSessionApprovalStatus = "requested" | "approved" | "rejected" | "expired" | "cancelled";
export type AgentSessionApprovalRequest = {
    readonly requestId: string;
    readonly sessionId: string;
    readonly turnId?: string;
    readonly toolCallId: string;
    readonly toolName: string;
    readonly input: Readonly<Record<string, JsonValue>>;
    readonly status: AgentSessionApprovalStatus;
    readonly selection?: "approve" | "reject";
    readonly createdAt: string;
    readonly resolvedAt?: string;
};
export type AgentSessionSteerRequest = {
    readonly clientMessageId: string;
    readonly message: string;
    readonly operationId: string;
    /** The observed active turn to steer; never target an unrelated running turn. */
    readonly expectedTurnId: string;
    /** Complete preference snapshot validated against the host's published runtime config. */
    readonly preferences: {
        readonly executionMode: "automation" | "cautious" | "standard";
        readonly modelId: string;
        readonly reasoning: string;
    };
};
export type AgentSessionOperationReceipt = {
    readonly ok: true;
    readonly operationId?: string;
    readonly clientMessageId?: string;
    readonly itemId?: string;
    readonly status: AgentSessionOperationState | "no_active_turn";
};
export type AgentSessionTurnResult<TOutput = unknown> = {
    readonly data: TOutput | undefined;
    readonly events: readonly AgentSessionEvent[];
    readonly inputRequests: readonly AgentSessionInputRequest[];
    readonly message: string | undefined;
    readonly sessionId: string;
    readonly status: "completed" | "failed" | "waiting" | "cancelled";
};
export type AgentSessionCancellation = {
    readonly sessionId: string;
    readonly status: "accepted";
} | {
    readonly status: "no_active_turn";
};
export type AgentSessionReset = {
    readonly previousSessionId: string;
    readonly status: "reset";
} | {
    readonly status: "no_active_session";
};
/** Lifecycle projection for one Eve delegated child session. */
export type AgentSubagentStatus = "starting" | "running" | "waiting" | "completed" | "failed" | "interrupted" | "closed";
export type AgentSubagentWaitPolicy = "wait" | "no-wait";
export type AgentSubagentRecord = {
    readonly childSessionId: string;
    /** Eve's persistent-session id when agent messaging is enabled. */
    readonly agentId?: string;
    readonly parentSessionId: string;
    readonly callId?: string;
    readonly toolName?: string;
    readonly name?: string;
    readonly nickname: string;
    readonly task?: string;
    readonly status: AgentSubagentStatus;
    readonly waitPolicy: AgentSubagentWaitPolicy;
    readonly depth: number;
    readonly createdAt: string;
    readonly updatedAt: string;
    readonly startedAt?: string;
    readonly finishedAt?: string;
    readonly lastError?: string;
};
export type AgentSubagentSnapshot = {
    readonly parentSessionId: string;
    readonly children: readonly AgentSubagentRecord[];
    readonly activeCount: number;
    readonly revision: number;
};
export type AgentSubagentAction = {
    readonly action: "send";
    readonly message: string;
    readonly operationId?: string;
} | {
    readonly action: "resume";
    readonly message: string;
    readonly operationId?: string;
} | {
    readonly action: "wait";
    readonly timeoutMs?: number;
} | {
    readonly action: "interrupt";
} | {
    readonly action: "close";
};
```

## ask-question-answer

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
export type MultiSelectAnswer = {
    readonly optionIds: readonly string[];
    readonly additionalText: string;
};
export declare function encodeMultiSelectAnswer(answer: MultiSelectAnswer): string;
export declare function parseMultiSelectAnswer(value: string): MultiSelectAnswer | undefined;
```

## asset

Import：`@oworker/open-agent-contracts/asset`

```ts
/**
 * Host-neutral asset contracts.
 *
 * Asset bytes deliberately do not appear in these request/metadata types. A
 * host may back the store with S3, R2, GCS, or the filesystem development
 * adapter, while Agent messages carry only the stable asset id and metadata.
 */
export type AssetOwner = {
    /** Optional authenticated actor type used by host adapters for isolation. */
    readonly issuer?: string;
    readonly tenantId: string;
    readonly principalId: string;
    readonly principalType?: string;
};
export type AssetStatus = "uploading" | "ready" | "failed" | "expired";
/** Content-safety state is independent from the byte-storage lifecycle. */
export type AssetScanStatus = "disabled" | "pending" | "scanning" | "clean" | "rejected" | "error";
export type AssetScanResult = {
    readonly status: "clean" | "rejected";
    /** Optional host-local diagnostic. It must not contain file bytes or secrets. */
    readonly reason?: string;
};
/**
 * Host-neutral content scanner. The Open Agent runtime never chooses a
 * vendor, endpoint, or credential; the host supplies this adapter when
 * untrusted uploads must be scanned before sandbox access.
 */
export interface AssetScanner {
    scan(input: {
        readonly asset: AssetMetadata;
        readonly openReadStream: () => Promise<ReadableStream<Uint8Array>>;
    }): Promise<AssetScanResult>;
}
export type AssetMetadata = {
    readonly assetId: string;
    readonly createdAt: string;
    readonly expiresAt?: string;
    readonly filename: string;
    readonly mediaType: string;
    readonly messageId?: string;
    readonly principalId: string;
    readonly principalType?: string;
    readonly issuer?: string;
    readonly sessionId: string;
    readonly sizeBytes: number;
    readonly status: AssetStatus;
    readonly storageKey: string;
    readonly tenantId: string;
    readonly checksumSha256?: string;
    /** Optional for backwards-compatible host adapters; missing is fail-closed. */
    readonly scanStatus?: AssetScanStatus;
};
export type AssetUpload = {
    readonly chunkSizeBytes: number;
    readonly createdAt: string;
    readonly filename: string;
    readonly mediaType: string;
    readonly maxBytes: number;
    readonly partCount?: number;
    /** Parts durably acknowledged by the application metadata store. */
    readonly parts?: readonly AssetPart[];
    readonly sizeBytes: number;
    readonly status: "uploading" | "ready" | "failed";
    /** Content scan state when the storage adapter exposes scanning. */
    readonly scanStatus?: AssetScanStatus;
    readonly uploadId: string;
    readonly assetId: string;
    readonly owner: AssetOwner;
    /**
     * `direct` means the browser sends bytes to a short-lived object-store URL.
     * `proxy` is reserved for development/custom adapters that accept bytes
     * through the application server.
     */
    readonly transferStrategy?: "direct" | "proxy";
};
export type AssetPart = {
    readonly etag?: string;
    readonly partNumber: number;
    readonly sizeBytes: number;
};
export type AssetPartUploadTarget = {
    readonly expiresAt: string;
    readonly headers?: Readonly<Record<string, string>>;
    readonly method: "PUT";
    readonly partNumber: number;
    readonly url: string;
};
export type AssetMessagePart = {
    readonly assetId: string;
    readonly filename: string;
    readonly mediaType: string;
    readonly sizeBytes: number;
    readonly type: "asset";
};
/** Small durable references; image bytes are resolved only at the model boundary. */
export type AssetPromptReference = {
    readonly id: string;
    readonly mediaType: string;
    readonly name: string;
    readonly size?: number;
};
export declare function parseAssetPrompt(value: string): {
    readonly text: string;
    readonly assets: readonly AssetPromptReference[];
    readonly clientMessageId?: string;
};
export declare function serializeAssetPrompt(text: string, assets: readonly AssetPromptReference[], clientMessageId?: string): string;
export type AssetQuota = {
    readonly activeUploadBytes: number;
    readonly limitBytes: number;
    readonly usedBytes: number;
};
export type AssetCleanupResult = {
    /** Multipart uploads whose provider state was aborted and metadata removed. */
    readonly abortedUploads: number;
    /** Completed or failed asset objects whose metadata and bytes were removed. */
    readonly deletedAssets: number;
};
export type AssetReadOptions = {
    readonly end?: number;
    readonly start?: number;
};
export type AssetDownload = {
    readonly contentLength: number;
    readonly contentType: string;
    readonly filename: string;
    readonly stream: ReadableStream<Uint8Array>;
};
export interface AssetStore {
    createUpload(input: {
        readonly assetId?: string;
        readonly filename: string;
        readonly mediaType: string;
        readonly messageId?: string;
        readonly owner: AssetOwner;
        readonly sizeBytes: number;
        readonly sessionId: string;
        readonly expiresAt?: Date;
    }): Promise<AssetUpload>;
    writePart(input: {
        readonly content: Uint8Array;
        readonly owner: AssetOwner;
        readonly partNumber: number;
        readonly uploadId: string;
    }): Promise<AssetPart>;
    /**
     * Create a short-lived browser-to-object-store target. Production stores
     * should implement this so large bytes never traverse the application
     * server. Development adapters may omit it and use `writePart` instead.
     */
    createPartUpload?(input: {
        readonly owner: AssetOwner;
        readonly partNumber: number;
        readonly sizeBytes: number;
        readonly uploadId: string;
    }): Promise<AssetPartUploadTarget>;
    /** Persist the provider ETag returned after a direct part upload. */
    acknowledgePart?(input: {
        readonly etag: string;
        readonly owner: AssetOwner;
        readonly partNumber: number;
        readonly sizeBytes: number;
        readonly uploadId: string;
    }): Promise<AssetPart>;
    completeUpload(input: {
        readonly checksumSha256?: string;
        readonly owner: AssetOwner;
        /** Optional reconciliation payload for hosts that acknowledge at complete. */
        readonly parts?: readonly AssetPart[];
        readonly uploadId: string;
    }): Promise<AssetMetadata>;
    abortUpload(input: {
        readonly owner: AssetOwner;
        readonly uploadId: string;
    }): Promise<void>;
    deleteAsset(input: {
        readonly assetId: string;
        readonly owner: AssetOwner;
    }): Promise<void>;
    getQuota(owner: AssetOwner): Promise<AssetQuota>;
    /** Bind a pre-session browser upload to its first durable Agent session. */
    bindAssetSession?(input: {
        readonly assetId: string;
        readonly owner: AssetOwner;
        readonly sessionId: string;
    }): Promise<AssetMetadata | undefined>;
    findAsset(assetId: string, owner: AssetOwner): Promise<AssetMetadata | undefined>;
    findUpload(uploadId: string, owner: AssetOwner): Promise<AssetUpload | undefined>;
    /**
     * Recover an interrupted idempotent upload by its stable asset id. Hosts may
     * omit this when they do not support resumable app-authored imports.
     */
    findUploadByAsset?(assetId: string, owner: AssetOwner): Promise<AssetUpload | undefined>;
    /** Optional listing used by the session-assets side panel. */
    listAssets?(sessionId: string, owner: AssetOwner): Promise<readonly AssetMetadata[]>;
    /** Optional retention hook for a host-scheduled expiry worker. */
    cleanupExpired?(options?: {
        readonly limit?: number;
        readonly now?: Date;
    }): Promise<AssetCleanupResult>;
    openReadStream(assetId: string, owner: AssetOwner, options?: AssetReadOptions): Promise<AssetDownload | undefined>;
}
```

## client-context

Import：`@oworker/open-agent-contracts/client-context`

```ts
export declare const AGENT_CLIENT_CONTEXT_MAX_ENTRIES = 64;
export declare const AGENT_CLIENT_CONTEXT_MAX_TOKENS = 20000;
export declare const AGENT_APPROXIMATE_BYTES_PER_TOKEN = 4;
export declare const AGENT_CLIENT_CONTEXT_MAX_BYTES: number;
/** Transport guard for model-facing client context. Semantic reduction happens before this boundary. */
export declare function isBoundedAgentClientContext(value: unknown): value is readonly string[];
```

## host-capability

Import：`@oworker/open-agent-contracts/host-capability`

```ts
import type { JsonValue } from "./agent-run.js";
export declare const AGENT_HOST_CAPABILITY_CONTRACT_VERSION: "0.1.0-draft";
export type AgentHostCapabilitySideEffect = "none" | "project-write" | "external";
export type AgentHostCapabilityDescriptor = {
    readonly name: string;
    readonly version: string;
    readonly description: string;
    readonly inputSchema: Readonly<Record<string, JsonValue>>;
    readonly requiredPermissions: readonly string[];
    readonly sideEffect: AgentHostCapabilitySideEffect;
};
export type AgentHostCapabilitiesResponse = {
    readonly contractVersion: typeof AGENT_HOST_CAPABILITY_CONTRACT_VERSION;
    readonly capabilities: readonly AgentHostCapabilityDescriptor[];
};
export type AgentHostCapabilityInvokeRequest = {
    readonly capability: string;
    readonly input: Readonly<Record<string, JsonValue>>;
    readonly runId: string;
    readonly sessionId: string;
    readonly correlationId?: string;
};
export type AgentHostCapabilityInvokeResponse = {
    readonly contractVersion: typeof AGENT_HOST_CAPABILITY_CONTRACT_VERSION;
    readonly capability: string;
    readonly output: JsonValue;
    readonly deliverables?: readonly AgentHostDeliverable[];
};
/** A versioned result owned and served by the authenticated host. */
export type AgentHostDeliverable = {
    readonly id: string;
    readonly title: string;
    readonly mediaType: string;
    readonly url: string;
    readonly version?: string;
    readonly description?: string;
    readonly thumbnailUrl?: string;
    readonly downloadUrl?: string;
};
export declare function parseAgentHostDeliverables(value: unknown): readonly AgentHostDeliverable[] | undefined;
```

## index

Import：`@oworker/open-agent-contracts`

```ts
export * from "./agent-embed.js";
export * from "./agent-host.js";
export * from "./agent-run.js";
export * from "./agent-session.js";
export * from "./client-context.js";
export * from "./host-capability.js";
export * from "./runtime-config.js";
export * from "./asset.js";
export * from "./ask-question-answer.js";
```

## runtime-config

Import：`@oworker/open-agent-contracts/runtime-config`

```ts
import type { AgentExtensionRef, AgentRunLimits, JsonValue } from "./agent-run.js";
export declare const AGENT_RUNTIME_CONFIG_CONTRACT_VERSION: "0.1.0";
export declare const AGENT_REASONING_LEVELS: readonly ["none", "low", "medium", "high", "xhigh", "max"];
export type AgentReasoningLevel = (typeof AGENT_REASONING_LEVELS)[number];
export type AgentRuntimeModel = {
    readonly id: string;
    readonly providerModelId: string;
    readonly label: string;
    readonly contextWindowTokens: number;
    readonly maxOutputTokens: number;
    readonly reasoningLevels: readonly AgentReasoningLevel[];
    readonly defaultReasoning: AgentReasoningLevel;
};
/**
 * Framework session limits published by a host. Token lifetime limits may be
 * explicitly disabled with `false`; this maps directly to Eve's
 * uncapped-session semantics and is distinct from an omitted field.
 */
export type AgentRuntimeLimits = Omit<AgentRunLimits, "maxInputTokens" | "maxOutputTokens"> & {
    readonly maxInputTokens?: number | false;
    readonly maxOutputTokens?: number | false;
};
export type AgentRuntimeProfile = {
    readonly id: string;
    readonly version: string;
    readonly label: string;
    readonly outputMode: "json" | "text";
    readonly instructions?: string;
    readonly allowedSkills: readonly AgentExtensionRef[];
    readonly defaultSkills: readonly AgentExtensionRef[];
    readonly allowedMcpConnections: readonly AgentExtensionRef[];
    readonly defaultMcpConnections: readonly AgentExtensionRef[];
    /** Optional compiled-tool allowlist. Omitted preserves the deployment default. */
    readonly allowedTools?: readonly string[];
    /** Tools selected by default for sessions using this profile. */
    readonly defaultTools?: readonly string[];
};
/**
 * A JSON-safe representation of one file in a host-provided Skill package.
 * Text is the common path for Markdown, references, and scripts. Binary
 * assets use explicit base64 so the runtime never guesses an encoding.
 */
export type AgentRuntimeSkillFile = string | {
    readonly encoding: "base64";
    readonly data: string;
};
/** Immutable, server-stored package in the authenticated host/tenant namespace. */
export type AgentRuntimeSkillReference = {
    readonly sha256: string;
};
export type AgentRuntimeSkillPackage = {
    readonly markdown: string;
    readonly files?: Readonly<Record<string, AgentRuntimeSkillFile>>;
    readonly license?: string;
    readonly metadata?: Readonly<Record<string, string>>;
};
/**
 * Host-published extension metadata. Skill content is an explicitly bounded
 * procedure package; credentials and opaque provider secrets are never valid
 * in this contract.
 */
export type AgentRuntimeExtension = AgentExtensionRef & {
    readonly kind: "mcp" | "skill";
    readonly label: string;
    readonly description: string;
    readonly skill?: AgentRuntimeSkillPackage;
    readonly skillRef?: AgentRuntimeSkillReference;
    readonly mcp?: {
        readonly endpoint: string;
        readonly authProvider?: string;
    };
};
/**
 * A credential-free, versioned execution snapshot supplied by the standalone
 * deployment or an authenticated integrator. Existing durable sessions pin the
 * exact snapshot; changing a Host default never mutates an active session.
 */
export type AgentRuntimeConfigSnapshot = {
    readonly contractVersion: typeof AGENT_RUNTIME_CONFIG_CONTRACT_VERSION;
    readonly id: string;
    readonly version: string;
    readonly defaultModelId: string;
    readonly models: readonly AgentRuntimeModel[];
    readonly profile: AgentRuntimeProfile;
    readonly compaction: {
        readonly thresholdPercent: number;
    };
    readonly limits: AgentRuntimeLimits;
    readonly extensions?: readonly AgentRuntimeExtension[];
    readonly metadata?: Readonly<Record<string, JsonValue>>;
};
export declare function parseAgentRuntimeConfigSnapshot(value: unknown): AgentRuntimeConfigSnapshot;
export declare function parseAgentRuntimeSkillReference(value: unknown): AgentRuntimeSkillReference;
/** Published packages have separate bounds; the inline JWT allowance stays small. */
export declare const AGENT_STORED_SKILL_LIMITS: {
    readonly packageBytes: number;
    readonly fileBytes: number;
    readonly fileCount: 1024;
    readonly requestBytes: number;
};
export declare function parseAgentRuntimeSkillPackage(value: unknown, storage?: "inline" | "stored"): AgentRuntimeSkillPackage;
```
