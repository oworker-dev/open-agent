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
//# sourceMappingURL=agent-message.d.ts.map