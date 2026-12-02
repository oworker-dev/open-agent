---
title: UI SDK 类型
description: 公开包入口和 TypeScript 声明，以当前源码编译结果为准。
---

# UI SDK 类型

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

包：`@oworker/open-agent-ui`，工作区版本：`0.1.0-alpha.20`。以 package exports 为导入边界。下方相对 import 仅说明声明模块之间的引用，不是额外的宿主导入入口。

## 公开入口

| Import | 声明模块 |
| --- | --- |
| `@oworker/open-agent-ui` | `index.d.ts` |
| `@oworker/open-agent-ui/agent-workspace` | `agent-workspace/index.d.ts` |

## Peer Dependencies

- `ai`: `>=7.0.0 <8.0.0`
- `eve`: `>=0.85.0 <0.86.0`
- `react`: `>=19.2.0 <20.0.0`
- `react-dom`: `>=19.2.0 <20.0.0`

CSS 入口：`@oworker/open-agent-ui/styles.css`。底层组件见 [UI 组件类型](sdk-ui-components.md)。辅助 AgentWorkspaceConfig 不覆盖组件全部 Props，请使用 `Parameters<typeof AgentWorkspace>[0]` 获取组件精确参数。

## agent-workspace/agent-message

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import type { EveMessage } from "eve/react";
import type { SessionStreamEvent } from "eve/client";
import { type Answer } from "eve/events";
import { type AgentLocale, type AgentMessages } from "./i18n.js";
import type { ContextCompaction } from "./context-compaction.js";
import type { AgentSessionDeliverable } from "./contracts.js";
import { type AgentToolRenderers } from "./tool-renderers.js";
export type AgentInputResponse = Answer;
export declare const TurnDeliverablesContext: import("react").Context<{
    readonly renderer?: import("./contracts.js").AgentTurnDeliverableRenderer;
    readonly onOpenHostDeliverable?: (deliverable: Extract<import("./contracts.js").AgentTurnDeliverable, {
        kind: "host";
    }>) => void;
} | undefined>;
export declare function AgentMessage({ assetUrl, canRespond, closedInputRequestIds, contextCompactions, events: sourceEvents, fallbackStartedAt, isStreaming: sourceStreaming, locale, message, onOpenDeliverable, onOpenSubagent, onInputResponses, onCloseInputRequest, sessionId, showCopyAction, toolRenderers, }: {
    readonly assetUrl?: (assetId: string) => string;
    readonly canRespond: boolean;
    readonly closedInputRequestIds?: ReadonlySet<string>;
    readonly contextCompactions?: readonly ContextCompaction[];
    readonly events: readonly SessionStreamEvent[];
    readonly fallbackStartedAt?: number;
    readonly isStreaming: boolean;
    readonly locale: AgentLocale;
    readonly message: EveMessage;
    readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
    readonly onOpenSubagent?: (sessionId: string) => void;
    readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
    readonly onCloseInputRequest?: (requestId: string) => void;
    readonly sessionId?: string;
    readonly showCopyAction?: boolean;
    readonly toolRenderers?: AgentToolRenderers;
}): import("react/jsx-runtime").JSX.Element;
export declare function ContextCompactionNotices({ messages, notices }: {
    readonly messages: AgentMessages;
    readonly notices?: readonly ContextCompaction[];
}): import("react/jsx-runtime").JSX.Element[] | undefined;
```

## agent-workspace/agent-secondary-view

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import { type ReactNode } from "react";
import type { AgentSessionAsset, AgentSessionDeliverable } from "./contracts.js";
import type { AgentLocale } from "./i18n.js";
export type AgentSecondaryTab = "home" | "children" | "assets" | "deliverables";
export type AgentSecondaryChild = {
    readonly childSessionId: string;
    readonly nickname: string;
    readonly status: string;
    readonly task?: string;
};
export declare function AgentSecondaryView({ assetUrl, assets, assetsError, assetsLoading, childContent, children, closingChildren, childControlError, deliverables, deliverablesError, deliverablesLoading, locale, onClose, onCloseChild, onHideChild, onOpenAsset, onOpenChild, onOpenDeliverable, onRefreshAssets, onRefreshDeliverables, onSelectTab, requestedDeliverable, requestedChild, requestedDeliverableRequestId, tab, }: {
    readonly assetUrl?: (assetId: string) => string;
    readonly assets?: readonly AgentSessionAsset[];
    readonly assetsError?: string;
    readonly assetsLoading?: boolean;
    readonly childContent?: ReactNode;
    readonly children: readonly AgentSecondaryChild[];
    readonly closingChildren?: ReadonlySet<string>;
    readonly childControlError?: string;
    readonly deliverables?: readonly AgentSessionDeliverable[];
    readonly deliverablesError?: string;
    readonly deliverablesLoading?: boolean;
    readonly locale: AgentLocale;
    readonly onClose: () => void;
    readonly onCloseChild?: (sessionId: string) => void | Promise<void>;
    readonly onHideChild?: () => void;
    readonly onOpenAsset?: (asset: AgentSessionAsset) => void;
    readonly onOpenChild: (sessionId: string) => void;
    readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
    readonly onRefreshAssets?: () => void;
    readonly onRefreshDeliverables?: () => void;
    readonly onSelectTab?: (tab: AgentSecondaryTab) => void;
    readonly requestedDeliverable?: AgentSessionDeliverable;
    readonly requestedChild?: {
        readonly sessionId: string;
        readonly requestId: number;
    };
    readonly requestedDeliverableRequestId?: number;
    readonly tab?: AgentSecondaryTab;
}): import("react/jsx-runtime").JSX.Element;
```

## agent-workspace/agent-workspace

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import { type SessionStreamEvent } from "eve/client";
import type { AgentAssetEndpoint, AgentDeliverableEndpoint, AgentModelOption, AgentSessionAsset, AgentSessionInspector, AgentSessionDeliverable, AgentSubagentController, AgentSubagentLoader, AgentThread, AgentThreadPreferences, AgentWorkspaceClientConfig, AgentWorkspaceConfig, AgentWorkspaceMailbox } from "./contracts.js";
import { type AgentThreadStorage } from "./thread-storage.js";
import { type AgentToolRenderers } from "./tool-renderers.js";
export declare function AgentWorkspace({ assetEndpoint, client, commands, defaultPreferences, deliverableEndpoint, turnDeliverableRenderer, onOpenHostDeliverable, extensions, hostSlots, composerPlaceholder, approvalRenderer, layout, ref, initialSubagentSessionId, initialThreadId, inspectSession, loadSubagents, controlSubagent, mailbox, models, mentions, onEvent, onOpenAsset, onDeleteThread, onActiveSubagentChange, onActiveThreadChange, onOpenDeliverable, onStorageError, productName, reasoningLevels, runtimeStatus, storageKey, threadStorage, toolRenderers, welcome, }: {
    readonly agentName?: string;
    readonly assetEndpoint?: AgentAssetEndpoint;
    readonly client?: AgentWorkspaceClientConfig;
    readonly commands?: readonly import("./contracts.js").AgentPromptMenuItem[];
    readonly defaultPreferences: AgentThreadPreferences;
    readonly deliverableEndpoint?: AgentDeliverableEndpoint;
    readonly turnDeliverableRenderer?: AgentWorkspaceConfig["turnDeliverableRenderer"];
    readonly onOpenHostDeliverable?: AgentWorkspaceConfig["onOpenHostDeliverable"];
    readonly extensions?: readonly import("./contracts.js").AgentExtensionInfo[];
    readonly hostSlots?: import("./contracts.js").AgentWorkspaceHostSlots;
    readonly composerPlaceholder?: string;
    readonly approvalRenderer?: React.ComponentType<import("./contracts.js").AgentApprovalRendererProps>;
    readonly layout?: import("./contracts.js").AgentWorkspaceLayout;
    readonly ref?: React.Ref<import("./contracts.js").AgentWorkspaceHandle>;
    readonly initialSubagentSessionId?: string;
    readonly initialThreadId?: string | null;
    readonly inspectSession?: AgentSessionInspector;
    readonly mailbox?: AgentWorkspaceMailbox;
    readonly loadSubagents?: AgentSubagentLoader;
    readonly controlSubagent?: AgentSubagentController;
    readonly models: readonly AgentModelOption[];
    readonly mentions?: readonly import("./contracts.js").AgentPromptMenuItem[];
    readonly onEvent?: (event: SessionStreamEvent) => void;
    readonly onOpenAsset?: (asset: AgentSessionAsset) => void;
    readonly onDeleteThread?: (thread: AgentThread) => void | Promise<void>;
    readonly onActiveSubagentChange?: (threadId: string, sessionId?: string) => void;
    readonly onActiveThreadChange?: (threadId?: string) => void;
    readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
    readonly onStorageError?: (error: unknown) => void;
    readonly productName?: string;
    readonly reasoningLevels: readonly string[];
    readonly runtimeStatus?: import("./contracts.js").AgentRuntimeStatus;
    readonly storageKey?: string;
    readonly threadStorage?: AgentThreadStorage;
    readonly toolRenderers?: AgentToolRenderers;
    readonly welcome?: import("./contracts.js").AgentWorkspaceWelcome;
}): import("react/jsx-runtime").JSX.Element;
```

## agent-workspace/browser-asset-upload

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import type { AgentAssetUploadAdapter, AgentWorkspaceClientConfig } from "./contracts.js";
import type { AttachmentAdapter } from "@assistant-ui/react";
export declare function createBrowserAttachmentAdapter(uploadAdapter: AgentAssetUploadAdapter, sessionId: () => string | undefined): AttachmentAdapter;
export declare function createHttpAgentAssetUploadAdapter(config: AgentWorkspaceClientConfig | undefined): AgentAssetUploadAdapter;
export declare function createBrowserAssetId(cryptoApi?: {
    readonly randomUUID?: () => string;
} | undefined): string;
```

## agent-workspace/context-compaction

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import type { SessionStreamEvent } from "eve/client";
import type { DisplayEveMessage } from "./turn-presentation.js";
type CompactionSettlement = Extract<SessionStreamEvent, {
    type: "context.settled";
}>;
export type ContextCompaction = {
    readonly id: string;
    status: CompactionSettlement["data"]["outcome"] | "running";
};
export declare function placeContextCompactions(events: readonly SessionStreamEvent[], messages: readonly DisplayEveMessage[]): {
    beforeUser: Map<string, ContextCompaction[]>;
    afterUser: Map<string, ContextCompaction[]>;
    beforeReply: Map<string, ContextCompaction[]>;
    tail: ContextCompaction[];
};
export {};
```

## agent-workspace/contracts

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import type { ClientAuth, ClientRedirectPolicy, SessionStreamEvent, HeadersValue, PrepareSend } from "eve/client";
import type { Answer } from "eve/events";
import type { ReactNode } from "react";
import type { AgentThreadStorage } from "./thread-storage.js";
import type { AgentToolRenderers } from "./tool-renderers.js";
export type AgentThreadStatus = "cancelling" | "error" | "ready" | "streaming" | "submitted" | "waiting";
export type AgentExecutionMode = "automation" | "cautious" | "standard";
export type AgentThreadPreferences = {
    readonly executionMode?: AgentExecutionMode;
    readonly modelId: string;
    readonly reasoning: string;
};
export type AgentPendingTurn = {
    readonly beforeTurnId?: string;
    readonly delivery?: "browser" | "server";
    readonly eventCountAtSubmission?: number;
    readonly files?: PromptInputMessage["files"];
    readonly id: string;
    readonly mailboxItemId?: string;
    readonly operation?: "edit" | "send";
    readonly state: "delivery-failed" | "interrupted" | "submitting";
    readonly submittedAt: number;
    readonly text: string;
};
export type AgentComposerDraftRestore = {
    readonly id: string;
    readonly text: string;
};
export type AgentInterruptedTurn = {
    readonly pendingMessage?: AgentPendingTurn;
    readonly pendingClientMessageId?: string;
    readonly eventCount: number;
    readonly streamIndex: number;
    readonly turnId: string;
    readonly settled?: boolean;
};
export type AgentQueuedTurn = {
    readonly delivery?: "browser" | "server";
    readonly expectedTurnId?: string;
    readonly id: string;
    readonly intent?: "active-turn";
    readonly mailboxItemId?: string;
    readonly state: "accepted" | "admission-ambiguous" | "committed" | "delivering" | "delivery-failed" | "queued";
    readonly submittedAt: number;
    readonly text: string;
};
export type AgentMailboxItemStatus = "accepted" | "cancelled" | "committed" | "delivering" | "failed" | "queued" | "submission-ambiguous";
export type AgentMailboxReceipt = {
    readonly clientMessageId: string;
    readonly itemId: string;
    readonly lastError?: string;
    readonly status: AgentMailboxItemStatus;
};
export type AgentInputResponse = Answer;
export type AgentInputResponseSubmission = {
    readonly id: string;
    readonly mailboxItemId?: string;
    readonly responses: readonly AgentInputResponse[];
    readonly settledAtStreamIndex?: number;
    readonly state: "submitting" | AgentMailboxItemStatus;
    readonly streamIndexAtSubmission: number;
    readonly submittedAt: number;
};
export interface AgentWorkspaceMailbox {
    cancel(itemId: string): Promise<AgentMailboxReceipt>;
    cancelSession?(input: {
        readonly sessionId: string;
        readonly turnId?: string;
    }): Promise<"accepted" | "no_active_turn">;
    enqueue(input: {
        readonly clientMessageId: string;
        readonly clientContext?: readonly string[];
        readonly beforeTurnId?: string;
        readonly expectedTurnId?: string;
        readonly operationId: string;
        readonly preferences: AgentThreadPreferences;
        readonly sessionId: string;
    } & ({
        readonly inputResponses: readonly AgentInputResponse[];
        readonly operationKind: "respond";
    } | {
        readonly message: string;
        readonly operationKind: "edit" | "send" | "steer";
    })): Promise<AgentMailboxReceipt>;
    inspect(itemId: string): Promise<AgentMailboxReceipt>;
    retry(itemId: string): Promise<AgentMailboxReceipt>;
}
export type AgentModelOption = {
    readonly contextWindowTokens: number;
    readonly defaultReasoning?: string;
    readonly id: string;
    readonly label: string;
    readonly reasoningLevels?: readonly string[];
};
export type AgentPromptMenuItem = {
    readonly description?: string;
    readonly id: string;
    readonly keywords?: readonly string[];
    readonly label: string;
    readonly translations?: Partial<Record<"en" | "zh-CN", {
        readonly description?: string;
        readonly label?: string;
    }>>;
    readonly value: string;
};
export type PromptInputMessage = {
    readonly files: readonly {
        readonly assetId?: string;
        readonly filename?: string;
        readonly mediaType: string;
        readonly sizeBytes?: number;
        readonly url: string;
    }[];
    readonly text: string;
};
export type AgentExtensionInfo = {
    readonly description?: string;
    readonly id: string;
    readonly kind: "mcp" | "skill";
    readonly label: string;
    readonly status: "available" | "disabled" | "unconfigured";
    readonly version?: string;
};
export type AgentSubagentSummary = {
    readonly callId?: string;
    readonly childSessionId: string;
    readonly name?: string;
    readonly nickname?: string;
    readonly status: "starting" | "running" | "waiting" | "completed" | "failed" | "cancelled" | "interrupted" | "closed";
    readonly task?: string;
};
export type AgentSubagentControlAction = "close" | "interrupt" | "wait";
export type AgentSubagentController = (input: {
    readonly action: AgentSubagentControlAction;
    readonly sessionId: string;
}) => Promise<AgentSubagentSummary | undefined>;
export type AgentSubagentLoader = (parentSessionId: string) => Promise<readonly AgentSubagentSummary[]>;
export type AgentSessionBoundary = {
    readonly lastEventAt?: string;
    readonly tailIndex?: number;
    readonly state: "running" | "waiting" | "terminal";
    readonly terminalStatus?: "completed" | "failed";
    readonly turnId?: string;
};
export type AgentSessionInspector = (sessionId: string) => Promise<AgentSessionBoundary>;
export type AgentTranscriptCoverage = {
    readonly authoritative?: boolean;
    readonly complete: boolean;
    readonly endIndex: number;
    readonly projection?: "v27-source-lines";
    readonly startIndex: number;
    readonly version: 1;
};
export type AgentTranscriptWindow = {
    readonly compacted?: boolean;
    readonly endIndex: number;
    readonly hasMoreBefore: boolean;
    readonly startIndex: number;
    readonly total: number;
};
export type AgentRuntimeStatus = {
    readonly provider: "mock" | "ready" | "unconfigured";
};
export type AgentThreadSessionState = {
    readonly sessionId?: string;
    readonly streamIndex: number;
};
export type AgentThread = {
    readonly createdAt: number;
    readonly closedInputRequestIds: readonly string[];
    readonly events: readonly SessionStreamEvent[];
    readonly draftRestore?: AgentComposerDraftRestore;
    readonly hydration?: "summary";
    readonly id: string;
    readonly interruptedTurns?: readonly AgentInterruptedTurn[];
    readonly inputResponseSubmissions?: readonly AgentInputResponseSubmission[];
    readonly pendingTurn?: AgentPendingTurn;
    readonly preferences: AgentThreadPreferences;
    readonly retainedContext?: readonly string[];
    readonly queuedTurns: readonly AgentQueuedTurn[];
    readonly revision?: number;
    readonly session: AgentThreadSessionState;
    readonly status: AgentThreadStatus;
    readonly transcriptCoverage?: AgentTranscriptCoverage;
    readonly transcriptWindow?: AgentTranscriptWindow;
    readonly title: string;
    readonly updatedAt: number;
};
export type AgentThreadPatch = Partial<Omit<AgentThread, "id">>;
export type AgentWorkspaceHostSlots = {
    readonly sidebarFooter?: ReactNode;
    readonly threadHeaderStart?: ReactNode;
    readonly threadHeaderEnd?: ReactNode;
    readonly composerAttachment?: import("react").ComponentType<AgentComposerAttachmentProps>;
    readonly composerModel?: import("react").ComponentType<AgentComposerModelProps>;
};
export type AgentComposerAttachmentProps = {
    readonly disabled: boolean;
    readonly defaultControl: ReactNode;
    readonly addAsset: (asset: AgentAssetUpload) => Promise<void>;
};
export type AgentComposerModelProps = {
    readonly models: readonly AgentModelOption[];
    readonly preferences: AgentThreadPreferences;
    readonly disabled: boolean;
    readonly defaultControl: ReactNode;
    readonly onModelChange: (modelId: string) => void;
    readonly onReasoningChange: (reasoning: string) => void;
};
export type AgentApprovalRequest = {
    readonly input?: unknown;
    readonly requestId: string;
    readonly prompt: string;
    readonly toolName: string;
};
export type AgentApprovalRendererProps = {
    readonly request: AgentApprovalRequest;
    readonly locale: import("./i18n.js").AgentLocale;
    readonly defaultContent: ReactNode;
};
export type AgentWorkspaceLayout = {
    readonly height?: "viewport" | "container";
    readonly sidebar?: "visible" | "hidden";
};
export type AgentWorkspaceHandle = {
    readonly ready: boolean;
    createThread(): string | undefined;
    selectThread(threadId: string): boolean;
    getActiveThreadId(): string | undefined;
};
export type AgentWorkspaceWelcome = {
    readonly title?: string;
    readonly icon?: ReactNode;
    readonly suggestions?: readonly string[];
};
export type AgentWorkspaceClientConfig = {
    readonly assetUpload?: AgentAssetUploadAdapter;
    readonly assetUrl?: (assetId: string) => string;
    readonly auth?: ClientAuth;
    readonly headers?: HeadersValue;
    readonly host?: string;
    readonly prepareSend?: PrepareSend;
    readonly redirect?: ClientRedirectPolicy;
};
export type AgentAssetUpload = {
    readonly assetId: string;
    readonly filename: string;
    readonly mediaType: string;
    readonly sizeBytes: number;
};
export type AgentAssetUploadAdapter = {
    upload(input: {
        readonly attachmentId: string;
        readonly file: File;
        readonly onProgress: (progress: {
            readonly totalBytes: number;
            readonly uploadedBytes: number;
        }) => void;
        readonly sessionId?: string;
        readonly signal: AbortSignal;
    }): Promise<AgentAssetUpload>;
    remove?(asset: AgentAssetUpload): Promise<void>;
};
export type AgentSessionAsset = {
    readonly assetId: string;
    readonly createdAt?: string;
    readonly downloadUrl?: string;
    readonly filename: string;
    readonly mediaType: string;
    readonly previewUrl?: string;
    readonly sizeBytes: number;
    readonly url?: string;
};
export type AgentAssetEndpoint = string | ((sessionId: string) => string);
export type AgentSessionDeliverable = {
    readonly alias?: string;
    readonly createdAt: string;
    readonly expiresAt?: string;
    readonly fileCount?: number;
    readonly id: string;
    readonly kind: "artifact" | "asset" | "website-preview";
    readonly mediaType?: string;
    readonly sizeBytes?: number;
    readonly title: string;
    readonly url: string;
    readonly version?: string;
};
export type AgentTurnDeliverable = AgentSessionDeliverable | (import("@oworker/open-agent-contracts/host-capability").AgentHostDeliverable & {
    readonly kind: "host";
});
export type AgentTurnDeliverableRendererProps = {
    readonly sessionId: string;
    readonly turnId: string;
    readonly deliverables: readonly AgentTurnDeliverable[];
    readonly onOpenDeliverable: (deliverable: AgentTurnDeliverable) => void;
};
export type AgentTurnDeliverableRenderer = import("react").ComponentType<AgentTurnDeliverableRendererProps>;
export type AgentDeliverableEndpoint = string | ((sessionId: string) => string);
export type AgentWorkspaceConfig = {
    readonly agentName: string;
    readonly assetEndpoint?: AgentAssetEndpoint;
    readonly deliverableEndpoint?: AgentDeliverableEndpoint;
    readonly onOpenAsset?: (asset: AgentSessionAsset) => void;
    readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
    readonly onOpenHostDeliverable?: (deliverable: Extract<AgentTurnDeliverable, {
        kind: "host";
    }>) => void;
    readonly turnDeliverableRenderer?: AgentTurnDeliverableRenderer;
    readonly client?: AgentWorkspaceClientConfig;
    readonly commands?: readonly AgentPromptMenuItem[];
    readonly defaultPreferences: AgentThreadPreferences;
    readonly extensions?: readonly AgentExtensionInfo[];
    readonly hostSlots?: AgentWorkspaceHostSlots;
    readonly welcome?: AgentWorkspaceWelcome;
    readonly composerPlaceholder?: string;
    readonly approvalRenderer?: import("react").ComponentType<AgentApprovalRendererProps>;
    readonly layout?: AgentWorkspaceLayout;
    readonly ref?: import("react").Ref<AgentWorkspaceHandle>;
    readonly toolRenderers?: AgentToolRenderers;
    readonly initialThreadId?: string | null;
    readonly initialSubagentSessionId?: string;
    readonly mailbox?: AgentWorkspaceMailbox;
    readonly models: readonly AgentModelOption[];
    readonly mentions?: readonly AgentPromptMenuItem[];
    readonly onEvent?: (event: SessionStreamEvent) => void;
    readonly onActiveThreadChange?: (threadId?: string) => void;
    readonly onActiveSubagentChange?: (threadId: string, sessionId?: string) => void;
    readonly onDeleteThread?: (thread: AgentThread) => void | Promise<void>;
    readonly onStorageError?: (error: unknown) => void;
    readonly productName: string;
    readonly reasoningLevels: readonly string[];
    readonly runtimeStatus?: AgentRuntimeStatus;
    readonly storageKey?: string;
    readonly threadStorage?: AgentThreadStorage;
    readonly loadSubagents?: AgentSubagentLoader;
    readonly controlSubagent?: AgentSubagentController;
};
```

## agent-workspace/conversation-messages

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import type { SessionStreamEvent } from "eve/client";
import type { EveMessage } from "eve/react";
export declare function projectConversationMessages(messages: readonly EveMessage[], events: readonly SessionStreamEvent[], pendingEdit?: {
    readonly beforeTurnId: string;
    readonly clientMessageId: string;
}): readonly EveMessage[];
```

## agent-workspace/http-agent-mailbox

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import type { AgentWorkspaceMailbox } from "./contracts.js";
export type HttpAgentMailboxOptions = {
    readonly endpoint?: string;
    readonly fetch?: typeof globalThis.fetch;
    readonly getAccessToken?: () => string | Promise<string>;
    readonly sessionEndpoint?: string;
};
export declare class AgentMailboxHttpError extends Error {
    readonly code?: string;
    readonly status: number;
    constructor(status: number, message: string, code?: string);
}
export declare function createHttpAgentMailbox(options: HttpAgentMailboxOptions): AgentWorkspaceMailbox;
```

## agent-workspace/http-thread-storage

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import { type AgentThreadStorage } from "./thread-storage.js";
export type HttpAgentThreadStorageOptions = {
    readonly endpoint?: string;
    readonly fetch?: typeof globalThis.fetch;
    readonly getAccessToken?: () => string | Promise<string>;
    readonly initialThreadId?: string;
    readonly requestTimeoutMs?: number;
    readonly readRetryLimit?: number;
};
export declare class AgentThreadStorageConflictError extends Error {
    readonly currentRevision?: number;
    readonly expectedRevision: number;
    constructor(expectedRevision: number, currentRevision?: number);
}
export declare class AgentThreadStorageHttpError extends Error {
    readonly status: number;
    constructor(status: number, message: string);
}
export declare class AgentThreadStorageTimeoutError extends Error {
    constructor();
}
export declare function createHttpAgentThreadStorage(options: HttpAgentThreadStorageOptions): AgentThreadStorage;
```

## agent-workspace/i18n

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
export type AgentLocale = "en" | "zh-CN";
declare const translations: {
    readonly en: {
        readonly addFiles: "Add files";
        readonly agentWorking: "Agent is working";
        readonly attachment: "Attachment";
        readonly backToTask: "Back to parent session";
        readonly cancel: "Stop";
        readonly cacheReadTokens: "Of input, cache read";
        readonly cacheWriteTokens: "Of input, cache write";
        readonly catchingUpDurableRun: "Catching up with the durable run";
        readonly closeNavigation: "Close navigation";
        readonly closeSecondaryView: "Close side view";
        readonly closeSettings: "Close settings";
        readonly context: "Context";
        readonly contextCompaction: {
            readonly running: "Compacting context…";
            readonly completed: "Context compacted";
            readonly failed: "Context compaction failed";
            readonly interrupted: "Context compaction stopped";
            readonly cancelled: "Context compaction stopped";
        };
        readonly contextUsage: "Latest model input";
        readonly contextItems: "Workspace context";
        readonly deleteThread: "Delete thread";
        readonly deleteUnavailable: "This session could not be retired. It was left intact.";
        readonly deletingThread: "Deleting thread";
        readonly dismiss: "Dismiss";
        readonly downloadCompleteFile: "Download complete file";
        readonly elapsed: "Elapsed";
        readonly emptyTitle: "What should we work on?";
        readonly emptyDescription: "Describe the outcome and let the Agent work through the details.";
        readonly english: "English";
        readonly inputTokens: "Total input";
        readonly inputPlaceholder: "Do anything";
        readonly interfaceLanguage: "Interface language";
        readonly language: "Language";
        readonly loading: "Loading...";
        readonly loadingEarlierHistory: "Loading earlier messages";
        readonly earlierHistoryLoadFailed: "Could not load earlier messages";
        readonly historyReadTimedOut: "Reading messages timed out. Try again.";
        readonly loadEarlierHistory: "Load earlier messages";
        readonly retryEarlierHistory: "Retry loading earlier messages";
        readonly model: "Model";
        readonly mockProvider: "A deterministic test Provider is connected. Real Agent turns are disabled until an administrator configures an LLM Provider.";
        readonly newTask: "New session";
        readonly noThreads: "No sessions yet";
        readonly noSearchResults: "No matching sessions";
        readonly noModels: "No matching models";
        readonly noPromptItems: "No matching items";
        readonly providerUnconfigured: "No LLM Provider is configured. Add a valid capability-scoped credential before starting Agent turns.";
        readonly providerTakingLonger: "The model Provider is taking longer than usual";
        readonly providerStillWaiting: "Still waiting. The run remains active and transient failures retry automatically.";
        readonly previewFile: "Preview file";
        readonly previewTruncated: "Showing the first 512 KiB. Download to view the complete file.";
        readonly queuedFollowUps: "Queued follow-ups";
        readonly queueDeliveryFailed: "Delivery failed";
        readonly queueDelivering: "Sending";
        readonly queueAccepted: "Accepted";
        readonly queueAdmissionAmbiguous: "Admission needs review";
        readonly queueAttachmentsUnsupported: "Attachments can be sent after the current turn finishes.";
        readonly queueFollowUp: "Queue follow-up";
        readonly queueFull: "Up to five follow-up messages can wait for the current turn.";
        readonly removeQueuedMessage: "Remove queued message";
        readonly retryQueuedMessage: "Retry queued message";
        readonly openNavigation: "Open navigation";
        readonly openSecondaryView: "Open side view";
        readonly outputTokens: "Output";
        readonly tokenUsageOf: "of";
        readonly reasoning: "Reasoning";
        readonly renameThread: "Rename session";
        readonly reconnecting: "Reconnecting to the active run...";
        readonly reload: "Reload";
        readonly recoveryFailed: "Could not reconnect to this run";
        readonly recoveryConnectionSlow: "The connection is slow; work continues on the server";
        readonly removeAttachment: "Remove attachment";
        readonly requestFailed: "This turn failed";
        readonly requestPreserved: "Your original request is preserved in this session.";
        readonly retryingRequest: "Retrying request";
        readonly retryFailed: "Retry failed";
        readonly retry: "Reconnect";
        readonly resizeNavigation: "Resize session list";
        readonly runningTools: "Running tools";
        readonly search: "Search sessions";
        readonly searchPlaceholder: "Search session history";
        readonly searchModels: "Search models";
        readonly send: "Send";
        readonly loadedHistoryUsage: "Usage for loaded history";
        readonly sessionUsage: "Cumulative session usage";
        readonly settings: "Settings";
        readonly settingsDescription: "Choose how the standalone Agent workspace appears in this browser.";
        readonly simplifiedChinese: "简体中文";
        readonly startingTask: "Starting session";
        readonly step: "step";
        readonly steps: "steps";
        readonly storageUnavailable: "Changes could not be saved. Open Agent will keep retrying safely.";
        readonly stopping: "Stopping";
        readonly subagentSession: "Sub-agent session";
        readonly subagentUnavailable: "This sub-agent session does not belong to the current task or is no longer available.";
        readonly skillsAndCommands: "Skills and commands";
        readonly suggestionImplement: "Help me plan and implement a small feature.";
        readonly suggestionInspect: "Inspect this workspace and summarize what matters.";
        readonly suggestionResearch: "Research a topic and cite the useful sources.";
        readonly suggestionReview: "Review a change and identify the highest-risk issues.";
        readonly takeScreenshot: "Take screenshot";
        readonly toggleNavigation: "Toggle navigation";
        readonly threads: "Recent sessions";
        readonly thinking: "Thinking";
        readonly threadActions: "Task actions";
        readonly extensions: "Extensions";
        readonly extensionsDescription: "Capabilities published by this Agent service.";
        readonly available: "Available";
        readonly disabled: "Disabled";
        readonly unconfigured: "Not configured";
        readonly noMcpConnections: "No MCP connections are configured.";
        readonly estimatedCost: "Estimated cost";
        readonly editMessage: "Edit message";
        readonly cancelEdit: "Cancel";
        readonly saveAndResend: "Save and resend";
        readonly copyResponse: "Copy response";
        readonly regenerate: "Regenerate";
        readonly toolDetails: "Details";
        readonly toolRunning: "Running";
        readonly toolFailed: "Failed";
        readonly toolCompleted: "Completed";
        readonly executionMode: "Approval mode";
        readonly executionStandard: "Agent decides";
        readonly executionAutomation: "Full access";
        readonly executionAutomationDescription: "Run shell actions without approval. Use only in trusted environments.";
        readonly executionCautious: "Ask first";
        readonly executionCautiousDescription: "Ask before commands and file changes.";
        readonly executionStandardDescription: "Approve sandbox work automatically and ask before sensitive external actions.";
        readonly contextWindow: "Context window";
        readonly usage: "Usage";
        readonly waitingForModel: "Waiting for model";
        readonly waitingForApproval: "This task is waiting for your approval above.";
    };
    readonly "zh-CN": {
        readonly addFiles: "添加文件";
        readonly agentWorking: "Agent 正在执行";
        readonly attachment: "附件";
        readonly backToTask: "返回父会话";
        readonly cancel: "停止";
        readonly cacheReadTokens: "其中缓存读取";
        readonly cacheWriteTokens: "其中缓存写入";
        readonly catchingUpDurableRun: "正在同步持久化任务进度";
        readonly closeNavigation: "关闭导航栏";
        readonly closeSecondaryView: "关闭副视图";
        readonly closeSettings: "关闭设置";
        readonly context: "上下文";
        readonly contextCompaction: {
            readonly running: "正在压缩上下文…";
            readonly completed: "上下文压缩完成";
            readonly failed: "上下文压缩失败";
            readonly interrupted: "上下文压缩已停止";
            readonly cancelled: "上下文压缩已停止";
        };
        readonly contextUsage: "最近模型输入";
        readonly contextItems: "工作区上下文";
        readonly deleteThread: "删除会话";
        readonly deleteUnavailable: "当前会话未能安全终止，已保留原状态。";
        readonly deletingThread: "正在删除会话";
        readonly dismiss: "关闭";
        readonly downloadCompleteFile: "下载完整文件";
        readonly elapsed: "已运行";
        readonly emptyTitle: "我们要完成什么？";
        readonly emptyDescription: "描述你想得到的结果，Agent 会处理具体执行细节。";
        readonly english: "English";
        readonly inputTokens: "总输入";
        readonly inputPlaceholder: "做点什么";
        readonly interfaceLanguage: "界面语言";
        readonly language: "语言";
        readonly loading: "正在加载…";
        readonly loadingEarlierHistory: "正在加载更早消息";
        readonly earlierHistoryLoadFailed: "无法加载更早消息";
        readonly historyReadTimedOut: "读取消息超时，请重试。";
        readonly loadEarlierHistory: "加载更早消息";
        readonly retryEarlierHistory: "重试加载更早消息";
        readonly model: "模型";
        readonly mockProvider: "当前连接的是确定性测试 Provider。管理员配置真实 LLM Provider 前，Agent 对话已禁用。";
        readonly newTask: "新建会话";
        readonly noThreads: "暂无会话";
        readonly noSearchResults: "没有匹配的会话";
        readonly noModels: "没有匹配的模型";
        readonly noPromptItems: "没有匹配项";
        readonly providerUnconfigured: "尚未配置 LLM Provider。请先添加有效的能力范围凭证，再启动 Agent 任务。";
        readonly providerTakingLonger: "模型 Provider 的响应时间比平常更长";
        readonly providerStillWaiting: "仍在等待。任务保持运行，短暂故障会自动重试。";
        readonly previewFile: "预览文件";
        readonly previewTruncated: "当前显示前 512 KiB。下载后可查看完整文件。";
        readonly queuedFollowUps: "待发送的后续消息";
        readonly queueDeliveryFailed: "投递失败";
        readonly queueDelivering: "正在发送";
        readonly queueAccepted: "已接纳";
        readonly queueAdmissionAmbiguous: "接纳状态待确认";
        readonly queueAttachmentsUnsupported: "附件需要等当前轮次结束后发送。";
        readonly queueFollowUp: "发送后续消息";
        readonly queueFull: "当前轮次最多可以等待五条后续消息。";
        readonly removeQueuedMessage: "移除待发送消息";
        readonly retryQueuedMessage: "重试待发送消息";
        readonly openNavigation: "打开导航栏";
        readonly openSecondaryView: "打开副视图";
        readonly outputTokens: "输出";
        readonly tokenUsageOf: "/";
        readonly reasoning: "思考强度";
        readonly renameThread: "重命名会话";
        readonly reconnecting: "正在重新连接当前任务…";
        readonly reload: "重新加载";
        readonly recoveryFailed: "无法重新连接当前任务";
        readonly recoveryConnectionSlow: "连接较慢，任务仍在服务器上继续执行";
        readonly removeAttachment: "移除附件";
        readonly requestFailed: "本轮执行失败";
        readonly requestPreserved: "原始请求已保留在当前会话中。";
        readonly retryingRequest: "正在重试请求";
        readonly retryFailed: "重试失败";
        readonly retry: "重新连接";
        readonly resizeNavigation: "调整会话列表宽度";
        readonly runningTools: "正在运行工具";
        readonly search: "搜索会话";
        readonly searchPlaceholder: "搜索会话历史";
        readonly searchModels: "搜索模型";
        readonly send: "发送";
        readonly loadedHistoryUsage: "已加载记录用量";
        readonly sessionUsage: "会话累计用量";
        readonly settings: "设置";
        readonly settingsDescription: "选择独立 Agent 工作区在此浏览器中的显示方式。";
        readonly simplifiedChinese: "简体中文";
        readonly startingTask: "正在启动会话";
        readonly step: "步";
        readonly steps: "步";
        readonly storageUnavailable: "当前更改暂未保存，Open Agent 会继续安全重试。";
        readonly stopping: "正在停止";
        readonly subagentSession: "子代理会话";
        readonly subagentUnavailable: "此子代理会话不属于当前任务或已不可用。";
        readonly skillsAndCommands: "技能与命令";
        readonly suggestionImplement: "帮我规划并实现一个小功能。";
        readonly suggestionInspect: "检查当前工作区并总结重要信息。";
        readonly suggestionResearch: "研究一个主题并引用有价值的来源。";
        readonly suggestionReview: "审查一项变更并找出风险最高的问题。";
        readonly takeScreenshot: "截取屏幕";
        readonly toggleNavigation: "切换导航栏";
        readonly threads: "最近会话";
        readonly thinking: "正在思考";
        readonly threadActions: "任务操作";
        readonly extensions: "扩展能力";
        readonly extensionsDescription: "此 Agent 服务已发布的能力。";
        readonly available: "可用";
        readonly disabled: "已禁用";
        readonly unconfigured: "未配置";
        readonly noMcpConnections: "尚未配置 MCP 连接。";
        readonly estimatedCost: "预估费用";
        readonly editMessage: "编辑消息";
        readonly cancelEdit: "取消";
        readonly saveAndResend: "保存并重新发送";
        readonly copyResponse: "复制回复";
        readonly regenerate: "重新生成";
        readonly toolDetails: "查看详情";
        readonly toolRunning: "正在运行";
        readonly toolFailed: "失败";
        readonly toolCompleted: "已完成";
        readonly executionMode: "执行权限";
        readonly executionStandard: "自动批准";
        readonly executionAutomation: "完全访问";
        readonly executionAutomationDescription: "终端操作无需批准，仅在可信环境中使用。";
        readonly executionCautious: "请求批准";
        readonly executionCautiousDescription: "执行命令和修改文件前先询问。";
        readonly executionStandardDescription: "自动批准沙盒内操作，敏感外部操作仍会询问。";
        readonly contextWindow: "上下文窗口";
        readonly usage: "用量";
        readonly waitingForModel: "正在等待模型";
        readonly waitingForApproval: "此任务正在等待你批准上方的操作。";
    };
};
export type AgentMessages = {
    readonly [Key in keyof (typeof translations)["en"]]: Key extends "contextCompaction" ? Readonly<Record<keyof (typeof translations)["en"]["contextCompaction"], string>> : string;
};
export declare function resolveBrowserLocale(): AgentLocale;
export declare function messagesFor(locale: AgentLocale): AgentMessages;
export {};
```

## agent-workspace/index

Import：`@oworker/open-agent-ui/agent-workspace`

```ts
export { AgentWorkspace } from "./agent-workspace.js";
export { AgentSecondaryView, type AgentSecondaryChild, type AgentSecondaryTab } from "./agent-secondary-view.js";
export { AgentMailboxHttpError, createHttpAgentMailbox, type HttpAgentMailboxOptions, } from "./http-agent-mailbox.js";
export { AgentThreadStorageConflictError, AgentThreadStorageHttpError, AgentThreadStorageTimeoutError, createHttpAgentThreadStorage, type HttpAgentThreadStorageOptions, } from "./http-thread-storage.js";
export { AgentMessage } from "./agent-message.js";
export type { AgentToolRendererProps, AgentToolRenderers } from "./tool-renderers.js";
export { createHttpAgentAssetUploadAdapter } from "./browser-asset-upload.js";
export type { AgentAssetUpload, AgentInputResponse, AgentInputResponseSubmission, AgentAssetUploadAdapter, AgentExtensionInfo, AgentAssetEndpoint, AgentDeliverableEndpoint, AgentSessionAsset, AgentSessionDeliverable, AgentTurnDeliverable, AgentTurnDeliverableRenderer, AgentTurnDeliverableRendererProps, AgentThread, AgentPendingTurn, AgentQueuedTurn, AgentThreadPatch, AgentThreadPreferences, AgentModelOption, AgentPromptMenuItem, PromptInputMessage, AgentRuntimeStatus, AgentWorkspaceClientConfig, AgentWorkspaceConfig, AgentWorkspaceHostSlots, AgentComposerAttachmentProps, AgentComposerModelProps, AgentWorkspaceLayout, AgentWorkspaceHandle, AgentApprovalRequest, AgentApprovalRendererProps, AgentWorkspaceWelcome, AgentWorkspaceMailbox, AgentMailboxItemStatus, AgentMailboxReceipt, AgentSubagentLoader, AgentSubagentController, AgentSubagentControlAction, AgentSubagentSummary, AgentSessionBoundary, AgentSessionInspector, AgentTranscriptCoverage, AgentTranscriptWindow, } from "./contracts.js";
export { filterPromptMenuItems, findPromptTrigger, replacePromptTrigger, type PromptTrigger, } from "./prompt-menu.js";
export { AGENT_THREAD_STORAGE_VERSION, appendThreadEvent, appendThreadEventIndexed, browserThreadStorage, compactThreadEvents, createAgentThread, dedupeThreadEvents, editOperationId, eventIdentity, isThreadEvent, hasUnsettledInputResponseSubmission, inputResponseSubmissionProjectsAnswer, latestEditableTurnId, mergeThreadEventSnapshots, mergeThreadCollectionsForConflict, mergeInputResponseSubmissions, parseThreadCollection, reconcileHydratedPendingTurn, reconcilePendingTurnWithEvents, settleInputResponseSubmissions, } from "./thread-storage.js";
export type { AgentThreadCollection, AgentThreadStorage, } from "./thread-storage.js";
export { projectConversationMessages } from "./conversation-messages.js";
```

## agent-workspace/prompt-menu

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import type { AgentPromptMenuItem } from "./contracts.js";
export type PromptTrigger = {
    readonly end: number;
    readonly kind: "command" | "mention";
    readonly query: string;
    readonly start: number;
};
export declare function findPromptTrigger(input: string): PromptTrigger | undefined;
export declare function filterPromptMenuItems(items: readonly AgentPromptMenuItem[], query: string): readonly AgentPromptMenuItem[];
export declare function replacePromptTrigger(input: string, trigger: PromptTrigger, value: string): string;
```

## agent-workspace/thread-storage

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import { type SessionStreamEvent } from "eve/client";
import type { AgentInputResponseSubmission, AgentPendingTurn, AgentThread, AgentThreadPreferences, AgentTranscriptWindow } from "./contracts.js";
export declare const AGENT_THREAD_STORAGE_VERSION = 2;
export declare function editOperationId(sessionId: string, beforeTurnId: string, text: string): string;
export type AgentThreadCollection = {
    readonly activeThreadId?: string;
    readonly threads: readonly AgentThread[];
    readonly version: number;
};
export type AgentThreadStorage = {
    load(storageKey: string): AgentThreadCollection | Promise<AgentThreadCollection>;
    loadThread?(storageKey: string, threadId: string): AgentThread | undefined | Promise<AgentThread | undefined>;
    loadThreadWindow?(storageKey: string, threadId: string, options?: {
        readonly before?: number;
        readonly limit?: number;
        readonly inlineToolOutputs?: readonly string[];
        readonly signal?: AbortSignal;
    }): Promise<{
        readonly thread: AgentThread;
        readonly window: AgentTranscriptWindow;
    } | undefined>;
    loadToolOutput?(storageKey: string, threadId: string, eventId: string, callId: string, signal?: AbortSignal): Promise<{
        readonly output: unknown;
    }>;
    repairThread?(storageKey: string, threadId: string): AgentThread | undefined | Promise<AgentThread | undefined>;
    save(storageKey: string, collection: AgentThreadCollection): void | Promise<void>;
};
export declare function mergeThreadCollectionsForConflict(local: AgentThreadCollection, remote: AgentThreadCollection): AgentThreadCollection;
export declare const browserThreadStorage: AgentThreadStorage;
export declare function createAgentThread(now?: number, title?: string, preferences?: AgentThreadPreferences): AgentThread;
export declare function loadThreadCollection(storageKey: string): AgentThreadCollection;
export declare function parseThreadCollection(value: unknown): AgentThreadCollection;
export declare function saveThreadCollection(storageKey: string, threads: readonly AgentThread[], activeThreadId?: string): boolean;
export declare function titleFromPrompt(prompt: string): string;
export declare function mergeInputResponseSubmissions(left: readonly AgentInputResponseSubmission[], right: readonly AgentInputResponseSubmission[]): readonly AgentInputResponseSubmission[];
export declare function inputResponseSubmissionFailure(submission: AgentInputResponseSubmission, events: readonly SessionStreamEvent[]): string | undefined;
export declare function inputResponseSubmissionProjectsAnswer(submission: AgentInputResponseSubmission, events?: readonly SessionStreamEvent[]): boolean;
export declare function hasUnsettledInputResponseSubmission(submissions: readonly AgentInputResponseSubmission[]): boolean;
export declare function settleInputResponseSubmissions(submissions: readonly AgentInputResponseSubmission[], streamIndex: number): readonly AgentInputResponseSubmission[];
export declare function appendThreadEvent(events: readonly SessionStreamEvent[], event: SessionStreamEvent): readonly SessionStreamEvent[];
export declare function appendThreadEventIndexed(events: SessionStreamEvent[], eventIds: Set<string>, event: SessionStreamEvent): boolean;
export declare function mergeThreadEventSnapshots(left: readonly SessionStreamEvent[], right: readonly SessionStreamEvent[]): readonly SessionStreamEvent[];
export declare function eventIdentity(event: SessionStreamEvent): string;
export declare function isThreadEvent(value: unknown): value is SessionStreamEvent;
export declare function threadEventCursor(event: SessionStreamEvent): number | undefined;
export declare function hasThreadEventCheckpoint(thread: AgentThread): boolean;
export declare function mergeTranscriptWindows(current: AgentTranscriptWindow, earlier: AgentTranscriptWindow): AgentTranscriptWindow;
export declare function compactThreadEvents(events: readonly SessionStreamEvent[]): readonly SessionStreamEvent[];
export declare function reconcilePendingTurnWithEvents(pendingTurn: AgentPendingTurn | undefined, events: readonly SessionStreamEvent[]): AgentPendingTurn | undefined;
export declare function receivedClientMessageId(event: Extract<SessionStreamEvent, {
    type: "delivery.consumed";
}>): string | undefined;
export declare function textFromDelivery(event: Extract<SessionStreamEvent, {
    type: "delivery.consumed";
}>): string;
export declare function reconcileHydratedPendingTurn(pendingTurn: AgentPendingTurn | undefined, events: readonly SessionStreamEvent[]): AgentPendingTurn | undefined;
export declare function latestEditableTurnId(events: readonly SessionStreamEvent[]): string | undefined;
export declare function dedupeThreadEvents(events: readonly SessionStreamEvent[]): readonly SessionStreamEvent[];
```

## agent-workspace/tool-renderers

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import { type ComponentType, type ReactNode } from "react";
import type { SessionStreamEvent } from "eve/client";
import type { Answer } from "eve/events";
import type { EveToolPart } from "eve/react";
import type { AgentSessionDeliverable } from "./contracts.js";
import type { AgentLocale } from "./i18n.js";
export type AgentToolRendererProps = {
    readonly part: EveToolPart;
    readonly events: readonly SessionStreamEvent[];
    readonly locale: AgentLocale;
    readonly canRespond: boolean;
    readonly inputRequestClosed: boolean;
    readonly assetUrl?: (assetId: string) => string;
    readonly onInputResponses: (responses: readonly Answer[]) => void | Promise<void>;
    readonly onCloseInputRequest: (requestId: string) => void;
    readonly onOpenSubagent?: (sessionId: string) => void;
    readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
    readonly defaultContent: ReactNode;
};
export type AgentToolRenderers = Readonly<Record<string, ComponentType<AgentToolRendererProps> | undefined>>;
export declare const AgentToolRenderersContext: import("react").Context<Readonly<Record<string, ComponentType<AgentToolRendererProps> | undefined>> | undefined>;
```

## agent-workspace/turn-presentation

辅助声明：通过对应公开入口使用；该模块不保证可直接导入。

```ts
import { type SessionStreamEvent } from "eve/client";
import { type Interaction } from "eve/events";
import type { EveMessage, EveMessagePart, EveToolPart } from "eve/react";
import type { AgentInterruptedTurn, AgentPendingTurn, AgentSubagentSummary } from "./contracts.js";
export type AgentTurnStatus = "cancelled" | "completed" | "failed" | "running" | "waiting";
export type SubagentCallPresentation = {
    readonly childSessionId?: string;
    readonly endedAt?: number;
    readonly name?: string;
    readonly nickname?: string;
    readonly startedAt?: number;
    readonly status: "cancelled" | "completed" | "failed" | "running" | "starting" | "waiting";
};
export type SubagentSessionPresentation = SubagentCallPresentation & {
    readonly callId: string;
    readonly task?: string;
};
export declare function mergeSubagentSessions(events: readonly SessionStreamEvent[], durable?: readonly AgentSubagentSummary[]): readonly SubagentSessionPresentation[];
export type AgentTurnFailure = {
    readonly code: string;
    readonly message: string;
    readonly retryable?: boolean;
    readonly statusCode?: number;
};
export type AgentFailureCategory = "input-budget" | "network" | "provider" | "timeout" | "unknown";
export declare function classifyAgentFailure(failure: AgentTurnFailure): AgentFailureCategory;
export declare function isRetryableAgentFailure(failure: AgentTurnFailure): boolean;
export type AgentTurnPresentation = {
    readonly endedAt?: number;
    readonly finalPart?: Extract<EveMessagePart, {
        type: "text";
    }>;
    readonly failureAnchored?: boolean;
    readonly showExecutionGroup: boolean;
    readonly proxiedInputParts: readonly EveToolPart[];
    readonly processParts: readonly EveMessagePart[];
    readonly startedAt?: number;
    readonly status: AgentTurnStatus;
    readonly waitingFor?: Interaction["request"]["kind"];
};
export type AgentStepPresentation = {
    readonly endedAt?: number;
    readonly failure?: AgentTurnFailure;
    readonly retry?: {
        readonly attempt?: number;
        readonly error?: AgentTurnFailure;
        readonly exhausted?: boolean;
        readonly maximum?: number;
    };
    readonly retries?: readonly {
        readonly attempt: number;
        readonly error: AgentTurnFailure;
        readonly exhausted?: boolean;
        readonly maximum?: number;
    }[];
    readonly startedAt?: number;
    readonly status: "completed" | "failed" | "running";
};
export declare function presentationSnapshot(events: readonly SessionStreamEvent[]): import("eve/client").ConversationState;
export declare function eventTurnId(event: SessionStreamEvent): string | undefined;
export declare function eventStepIndex(event: SessionStreamEvent, events: readonly SessionStreamEvent[]): number | undefined;
export declare function eventTimestamp(event: SessionStreamEvent | undefined): number | undefined;
export declare function stableUserMessageId(sourceId: string, _turnId: string, _stableRoot: string): string;
export declare function activeTurnIdAfterPendingSubmission(events: readonly SessionStreamEvent[], pending: Pick<AgentPendingTurn, "eventCountAtSubmission" | "submittedAt">): string | undefined;
export declare const INTERRUPTED_TOOL_ERROR = "Open Agent: tool call cancelled before completion.";
export declare const INCOMPLETE_TOOL_ERROR = "Open Agent: tool call did not complete.";
export declare function isInterruptedToolPart(part: EveToolPart): boolean;
export type DisplayEveMessage = EveMessage & {
    readonly metadata?: EveMessage["metadata"] & {
        readonly localStatus?: "cancelled";
        readonly localStopStreamIndex?: number;
    };
};
export declare function isLocallyInterruptedMessage(message: EveMessage): boolean;
export declare function eventsForMessagePresentation(message: EveMessage, events: readonly SessionStreamEvent[]): readonly SessionStreamEvent[];
export declare function projectInterruptedMessages(messages: readonly EveMessage[], events: readonly SessionStreamEvent[], interruptions: readonly AgentInterruptedTurn[]): readonly DisplayEveMessage[];
export declare function presentAgentStep(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number): AgentStepPresentation;
export declare function reasoningContentForStep(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number | undefined): string;
export declare function reasoningTiming(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number | undefined): {
    readonly endedAt?: number;
    readonly startedAt?: number;
};
export declare function presentAgentTurn(message: EveMessage, events: readonly SessionStreamEvent[], closedIds?: ReadonlySet<string>): AgentTurnPresentation | undefined;
export declare function syntheticMessageReceiptClientMessageId(event: Extract<SessionStreamEvent, {
    type: "delivery.consumed";
}>, _ordinal: number): string;
export declare function unresolvedInputRequests(events: readonly SessionStreamEvent[], closedIds?: ReadonlySet<string>): readonly Interaction[];
export declare function nextUnansweredApproval(requests: readonly Interaction[], events: readonly SessionStreamEvent[]): Interaction | undefined;
export declare function hasUnresolvedInputRequests(events: readonly SessionStreamEvent[], closedIds?: ReadonlySet<string>): boolean;
export declare function hasSettledLatestTurn(events: readonly SessionStreamEvent[]): boolean;
export declare function hasTerminalSessionBoundary(events: readonly SessionStreamEvent[]): boolean;
export declare function failureForTurn(events: readonly SessionStreamEvent[], turnId: string | undefined): AgentTurnFailure | undefined;
export declare function eventsBeforeLastUserTurn(events: readonly SessionStreamEvent[]): readonly SessionStreamEvent[];
export declare function presentSubagentCall(events: readonly SessionStreamEvent[], callId: string, durable?: readonly AgentSubagentSummary[]): SubagentCallPresentation;
export declare function presentSubagentSessions(events: readonly SessionStreamEvent[]): readonly SubagentSessionPresentation[];
export declare function eventsForAssistantSegment(message: EveMessage, events: readonly SessionStreamEvent[]): {
    readonly events: readonly SessionStreamEvent[];
    readonly settledAt?: number;
};
export declare function hasModelStepOutput(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number): boolean;
export declare function withThinkingPlaceholder(message: EveMessage, events: readonly SessionStreamEvent[]): readonly EveMessagePart[];
```

## index

Import：`@oworker/open-agent-ui`

```ts
export declare const AGENT_UI_VERSION: "0.1.0-alpha.20";
export * from "./agent-workspace/index.js";
export { ContextDisplay } from "./assistant-ui/context-display.js";
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger, } from "./ui/tooltip.js";
```
