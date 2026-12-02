import type {
  ClientAuth,
  ClientRedirectPolicy,
  SessionStreamEvent,
  HeadersValue,
  PrepareSend,
} from "eve/client";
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
  /** Exact durable user turn replaced by an edit operation. */
  readonly beforeTurnId?: string;
  readonly delivery?: "browser" | "server";
  /** Number of locally observed Eve events when this admission was created. */
  readonly eventCountAtSubmission?: number;
  readonly files?: PromptInputMessage["files"];
  readonly id: string;
  readonly mailboxItemId?: string;
  /** Distinguishes an explicit last-message edit from a normal admission. */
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
  /** Kept only until an unacknowledged stopped send appears in the transcript. */
  readonly pendingMessage?: AgentPendingTurn;
  /** Identifies the stopped send until delivery.consumed assigns its turn. */
  readonly pendingClientMessageId?: string;
  /** Persisted presentation-event count observed at cancellation. */
  readonly eventCount: number;
  /** Absolute Eve stream cursor observed at cancellation. */
  readonly streamIndex: number;
  readonly turnId: string;
  /**
   * Whether Eve has emitted the authoritative cancellation boundary.
   * Legacy snapshots omit this field and are treated as settled.
   */
  readonly settled?: boolean;
};

export type AgentQueuedTurn = {
  readonly delivery?: "browser" | "server";
  /** Exact Eve turn that may accept this message at its next model boundary. */
  readonly expectedTurnId?: string;
  readonly id: string;
  readonly intent?: "active-turn";
  readonly mailboxItemId?: string;
  readonly state:
    | "accepted"
    | "admission-ambiguous"
    | "committed"
    | "delivering"
    | "delivery-failed"
    | "queued";
  readonly submittedAt: number;
  readonly text: string;
};

export type AgentMailboxItemStatus =
  | "accepted"
  | "cancelled"
  | "committed"
  | "delivering"
  | "failed"
  | "queued"
  | "submission-ambiguous";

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
  } & (
    | {
        readonly inputResponses: readonly AgentInputResponse[];
        readonly operationKind: "respond";
      }
    | {
        readonly message: string;
        readonly operationKind: "edit" | "send" | "steer";
      }
  )): Promise<AgentMailboxReceipt>;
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

/** Host-provided lifecycle bridge for durable child sessions. */
export type AgentSubagentController = (input: {
  readonly action: AgentSubagentControlAction;
  readonly sessionId: string;
}) => Promise<AgentSubagentSummary | undefined>;

/** Host-provided durable loader. Event streams remain the optimistic fast path. */
export type AgentSubagentLoader = (parentSessionId: string) => Promise<readonly AgentSubagentSummary[]>;

/** A lightweight, server-authoritative Eve lifecycle probe. */
export type AgentSessionBoundary = {
  readonly lastEventAt?: string;
  readonly tailIndex?: number;
  readonly state: "running" | "waiting" | "terminal";
  readonly terminalStatus?: "completed" | "failed";
  readonly turnId?: string;
};

export type AgentSessionInspector = (sessionId: string) => Promise<AgentSessionBoundary>;

/**
 * Coverage of the compact UI transcript against Eve's absolute stream.
 *
 * `endIndex` is the next unread Eve cursor, so a repaired or live transcript
 * that started at zero covers `[startIndex, endIndex)`. Legacy checkpoints do
 * not carry this marker and must never be treated as complete history.
 */
export type AgentTranscriptCoverage = {
  /** True only after the server has read Eve's finite transcript to its tail. */
  readonly authoritative?: boolean;
  readonly complete: boolean;
  readonly endIndex: number;
  /** Identifies server transcripts that already applied edit/clear branches. */
  readonly projection?: "v27-source-lines";
  readonly startIndex: number;
  readonly version: 1;
};

/** Metadata for a bounded event window. The indexes are ordered transcript
 * positions (end exclusive), not a retention limit and not an Eve cursor. */
export type AgentTranscriptWindow = {
  /** Whether the store could verify the source log for the compact projection. */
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
  /** Server-backed indexes omit the event transcript until the thread is opened. */
  readonly hydration?: "summary";
  readonly id: string;
  readonly interruptedTurns?: readonly AgentInterruptedTurn[];
  readonly inputResponseSubmissions?: readonly AgentInputResponseSubmission[];
  readonly pendingTurn?: AgentPendingTurn;
  readonly preferences: AgentThreadPreferences;
  /** Token-bounded settled history retained across an Eve context rewrite. */
  readonly retainedContext?: readonly string[];
  readonly queuedTurns: readonly AgentQueuedTurn[];
  readonly revision?: number;
  readonly session: AgentThreadSessionState;
  readonly status: AgentThreadStatus;
  readonly transcriptCoverage?: AgentTranscriptCoverage;
  /** The bounded history range currently materialized in the browser. */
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
  /** Ready asset already authorized for this Agent session or its pre-session upload. */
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

/** Display only: approval actions and submission state remain owned by the runtime UI. */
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
  /** Reuses an untouched draft. Undefined until storage hydration completes. */
  createThread(): string | undefined;
  /** Select a loaded thread without reloading the collection. False if unavailable. */
  selectThread(threadId: string): boolean;
  getActiveThreadId(): string | undefined;
};

export type AgentWorkspaceWelcome = {
  readonly title?: string;
  /** Omit for the default icon; pass null to hide it. */
  readonly icon?: ReactNode;
  /** Suggested prompts populate the composer. An empty array hides them. */
  readonly suggestions?: readonly string[];
};

export type AgentWorkspaceClientConfig = {
  /** Host-replaceable browser upload transport. */
  readonly assetUpload?: AgentAssetUploadAdapter;
  /** Optional host-authorized URL resolver for persisted session assets. */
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
  /** Upload bytes without placing them in an Agent message or durable event. */
  upload(input: {
    readonly attachmentId: string;
    readonly file: File;
    readonly onProgress: (progress: { readonly totalBytes: number; readonly uploadedBytes: number }) => void;
    readonly sessionId?: string;
    readonly signal: AbortSignal;
  }): Promise<AgentAssetUpload>;
  /** Optional cleanup for a completed upload removed before message send. */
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

export type AgentTurnDeliverable = AgentSessionDeliverable | (
  import("@oworker/open-agent-contracts/host-capability").AgentHostDeliverable & { readonly kind: "host" }
);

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
  /** Optional GET endpoint (or resolver) returning `{ assets: [...] }` metadata for the active session. */
  readonly assetEndpoint?: AgentAssetEndpoint;
  /** Optional GET endpoint (or resolver) returning `{ deliverables: [...] }` for the active session. */
  readonly deliverableEndpoint?: AgentDeliverableEndpoint;
  readonly onOpenAsset?: (asset: AgentSessionAsset) => void;
  readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
  readonly onOpenHostDeliverable?: (deliverable: Extract<AgentTurnDeliverable, { kind: "host" }>) => void;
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
