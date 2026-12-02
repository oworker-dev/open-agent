"use client";

import type {
  EveInteractionPart,
  EveToolPart,
  EveMessage,
  EveMessagePart,
} from "eve/react";
import {
  BracesIcon,
  CheckIcon,
  CheckCircleIcon,
  CircleAlertIcon,
  ChevronDownIcon,
  CircleStopIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileIcon,
  ImageIcon,
  ImagesIcon,
  KeyRoundIcon,
  LoaderCircleIcon,
  NetworkIcon,
  SearchIcon,
  ShrinkIcon,
  TerminalIcon,
  FileSearchIcon,
  MessageCircleQuestionIcon,
  MonitorIcon,
  ShieldCheckIcon,
  WifiIcon,
  XCircleIcon,
} from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { SessionStreamEvent } from "eve/client";
import { calls, runs, signInEnding, type Answer } from "eve/events";
import { encodeMultiSelectAnswer, parseMultiSelectAnswer } from "@oworker/open-agent-contracts";
import { useScrollLock } from "@assistant-ui/react";
import { useAssetDownload, useAssetPreview } from "./asset-preview.js";
import { parsePartialJsonObject } from "assistant-stream/utils";
import { StaticMarkdownText } from "../assistant-ui/markdown-text.js";
import { ArtifactCard } from "../assistant-ui/artifact-card.js";
import { copyText } from "../assistant-ui/copy-text.js";
import {
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "../assistant-ui/reasoning.js";
import {
  ToolFallbackContent,
  ToolFallbackRoot,
} from "../assistant-ui/tool-fallback.js";
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from "../assistant-ui/tool-group.js";
import { DiffViewer } from "../assistant-ui/diff-viewer.js";
import { Button } from "../ui/button.js";
import { Attachment, AttachmentAction, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle, AttachmentTrigger } from "../ui/attachment.js";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert.js";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible.js";
import {
  Questionnaire,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireError,
  QuestionnaireItem,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "../ui/questionnaire.js";
import { cn } from "../utils.js";
import { messagesFor, type AgentLocale, type AgentMessages } from "./i18n.js";
import type { ContextCompaction } from "./context-compaction.js";
import type { AgentSessionDeliverable } from "./contracts.js";
import { AgentToolRenderersContext, type AgentToolRenderers } from "./tool-renderers.js";
import { AgentHostPresentationContext } from "./host-presentation.js";
import { AgentSubagentsContext } from "./subagent-context.js";
import { deliverableExpired, hostDeliverablesForMessage, publicationVersionLabel } from "./session-deliverables.js";
import { AttachmentImagePreview } from "./attachment-preview.js";
import {
  eventsForMessagePresentation,
  isLocallyInterruptedMessage,
  eventTurnId,
  presentationSnapshot,
  failureForTurn,
  classifyAgentFailure,
  isRetryableAgentFailure,
  hasModelStepOutput,
  isInterruptedToolPart,
  presentAgentTurn,
  presentAgentStep,
  presentSubagentCall,
  reasoningContentForStep,
  reasoningTiming,
  withThinkingPlaceholder,
  type AgentStepPresentation,
  type AgentTurnPresentation,
  type AgentTurnStatus,
  type AgentTurnFailure,
} from "./turn-presentation.js";

function Message({ children, from, ...props }: { readonly children: React.ReactNode; readonly from: string; readonly [key: string]: unknown }) {
  return <article className={cn("group flex w-full flex-col", from === "user" ? "items-end" : "items-start")} {...props}>{children}</article>;
}

function MessageContent({ children, className }: { readonly children: React.ReactNode; readonly className?: string }) {
  return <div className={cn("min-w-0 max-w-full", className)}>{children}</div>;
}

function MessageActions({ children, className }: { readonly children: React.ReactNode; readonly className?: string }) {
  return <div className={cn("mt-1 flex gap-1", className)}>{children}</div>;
}

function MessageAction({ children, label, onClick, tooltip }: { readonly children: React.ReactNode; readonly label: string; readonly onClick: () => void; readonly tooltip?: string }) {
  return <Button aria-label={label} className="size-7" onClick={onClick} size="icon-sm" title={tooltip} variant="ghost">{children}</Button>;
}

function safeStringify(value: unknown): string {
  try { return JSON.stringify(value ?? {}, null, 2); } catch { return String(value); }
}

function useThrottledValue<T>(value: T, delayMs: number): T {
  const latestRef = useRef(value);
  const timerRef = useRef<number | undefined>(undefined);
  const [snapshot, setSnapshot] = useState(value);
  latestRef.current = value;

  useEffect(() => {
    if (Object.is(snapshot, value) || timerRef.current !== undefined) return;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = undefined;
      setSnapshot(latestRef.current);
    }, delayMs);
  }, [delayMs, snapshot, value]);

  useEffect(() => () => {
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
  }, []);

  return snapshot;
}

export type AgentInputResponse = Answer;

type EveFilePart = Extract<EveMessagePart, { type: "file" }>;
const EMPTY_CLOSED_INPUT_REQUEST_IDS: ReadonlySet<string> = new Set();
export const TurnDeliverablesContext = createContext<{
  readonly renderer?: import("./contracts.js").AgentTurnDeliverableRenderer;
  readonly onOpenHostDeliverable?: (deliverable: Extract<import("./contracts.js").AgentTurnDeliverable, { kind: "host" }>) => void;
} | undefined>(undefined);

const DeliverableOpenContext = createContext<((deliverable: AgentSessionDeliverable) => void) | undefined>(undefined);
const InterruptedMessageContext = createContext<number | undefined>(undefined);

export function AgentMessage({
  assetUrl,
  canRespond,
  closedInputRequestIds = EMPTY_CLOSED_INPUT_REQUEST_IDS,
  contextCompactions,
  events: sourceEvents,
  fallbackStartedAt,
  isStreaming: sourceStreaming,
  locale,
  message,
  onOpenDeliverable,
  onOpenSubagent,
  onInputResponses,
  onCloseInputRequest = () => undefined,
  sessionId,
  showCopyAction = true,
  toolRenderers,
}: {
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
}) {
  const inheritedToolRenderers = useContext(AgentToolRenderersContext);
  const interrupted = isLocallyInterruptedMessage(message);
  const events = eventsForMessagePresentation(message, sourceEvents);
  const isStreaming = sourceStreaming && !interrupted;
  const showThinking = isStreaming && !contextCompactions?.some(({ status }) => status === "running");
  const stoppedAt = interrupted ? Date.parse(events.at(-1)?.meta.at ?? "") || fallbackStartedAt || 0 : undefined;
  const displayMessage = assetUrl
    ? {
        ...message,
        parts: message.parts.map((part) => part.type === "file" && part.url?.startsWith("asset://")
          ? { ...part, url: assetUrl(part.url.slice("asset://".length)) }
          : part),
      }
    : message;
  const task = presentAgentTurn(displayMessage, events, closedInputRequestIds);
  const responseText = task?.finalPart?.text ?? (task ? undefined : lastText(displayMessage.parts));
  const failure = task?.status === "failed" ? failureForTurn(events, displayMessage.metadata?.turnId) : undefined;
  const hasFailureStepAnchor = task?.failureAnchored === true;
  // Keep one execution shell for the lifetime of a live assistant row. The
  // first tool/retry event must not move an existing reasoning DOM subtree from
  // the direct-message branch into a newly mounted collapsible container.
  const executionShellRef = useRef(Boolean(task || isStreaming || failure));
  if (task || isStreaming || failure) executionShellRef.current = true;
  const showExecutionShell = executionShellRef.current;
  const executionTask: AgentTurnPresentation = task ?? {
    proxiedInputParts: [],
    processParts: [],
    showExecutionGroup: false,
    startedAt: fallbackStartedAt,
    status: isStreaming ? "running" : failure ? "failed" : "completed",
  };
  const publishedDeliverables = task?.status === "completed"
    ? deliverablesForTurn(events, displayMessage.metadata?.turnId, new Set(displayMessage.parts.flatMap((part) => part.type === "tool" ? [part.callId] : [])))
    : [];
  const turnId = displayMessage.metadata?.turnId;
  const hostDeliverables = message.role === "assistant" && turnId
    ? hostDeliverablesForMessage(displayMessage)
    : [];
  const turnDeliverables = [...publishedDeliverables, ...hostDeliverables];
  const deliverablePresentation = useContext(TurnDeliverablesContext);
  const DeliverableRenderer = deliverablePresentation?.renderer;
  const openTurnDeliverable: import("./contracts.js").AgentTurnDeliverableRendererProps["onOpenDeliverable"] = (item) => {
    const onOpen = item.kind === "host" ? deliverablePresentation?.onOpenHostDeliverable : undefined;
    if (item.kind === "host" && onOpen) onOpen(item);
    else if (item.kind !== "host" && onOpenDeliverable) onOpenDeliverable(item);
    else window.open(item.url, "_blank", "noopener,noreferrer");
  };
  const directParts = !task && message.role === "assistant" && showThinking && !failure &&
    !displayMessage.parts.some((part) => part.type === "reasoning")
    ? [
        {
          state: "streaming" as const,
          stepIndex: activeReasoningStep(events, displayMessage.metadata?.turnId),
          text: "",
          type: "reasoning" as const,
        },
        ...displayMessage.parts,
      ]
    : displayMessage.parts;
  // A failed admission can leave an optimistic assistant row with no parts.
  // Do not keep an empty execution collapsible in the layout; it otherwise
  // contributes padding even though there is nothing to show.
  const renderExecutionShell = showExecutionShell && (
    Boolean(task) || isStreaming || directParts.length > 0
  );
  const processParts = showThinking
    ? withThinkingPlaceholder({ ...displayMessage, parts: task?.processParts ?? directParts }, events)
    : task?.processParts ?? directParts;

  return (
    <AgentToolRenderersContext.Provider value={toolRenderers ?? inheritedToolRenderers}>
    <InterruptedMessageContext.Provider value={stoppedAt}>
    <DeliverableOpenContext.Provider value={onOpenDeliverable}>
    <Message
      data-optimistic={message.metadata?.optimistic ? "true" : undefined}
      from={message.role}
    >
      <MessageContent className={message.role === "assistant" ? "w-full" : undefined}>
        {renderExecutionShell ? (
          <ExecutionGroup
            collapseWhenSettled={Boolean(task && task.status === "completed" && (
              task.finalPart?.text.trim() || hasLaterFinalDelivery(events, message.metadata?.turnId)
            ))}
            fallbackStartedAt={fallbackStartedAt}
            locale={locale}
            hasExecutionGroup={Boolean(task?.showExecutionGroup)}
            task={executionTask}
          >
            <div>
              <ProcessParts
                assetUrl={assetUrl}
                canRespond={canRespond}
                closedInputRequestIds={closedInputRequestIds}
                events={events}
                inActiveExecution={executionTask.status === "running" || executionTask.status === "waiting"}
                locale={locale}
                onInputResponses={onInputResponses}
                onCloseInputRequest={onCloseInputRequest}
                onOpenSubagent={onOpenSubagent}
                parts={processParts}
                turnId={message.metadata?.turnId}
              />
              {task?.proxiedInputParts.map((part) => (
                <div className="space-y-2" key={`proxied-input:${part.callId}`}>
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    {localize(locale, "A delegated task needs your approval", "子代理任务需要你的批准")}
                  </p>
                  <AgentMessagePart
                    assetUrl={assetUrl}
                    canRespond={canRespond}
                    closedInputRequestIds={closedInputRequestIds}
                    events={events}
                    inActiveExecution
                    locale={locale}
                    onInputResponses={onInputResponses}
                    onCloseInputRequest={onCloseInputRequest}
                    onOpenSubagent={onOpenSubagent}
                    part={part}
                    turnId={message.metadata?.turnId}
                  />
                </div>
              ))}
            </div>
          </ExecutionGroup>
        ) : null}
        <ContextCompactionNotices messages={messagesFor(locale)} notices={contextCompactions} />
        {renderExecutionShell ? (
          task?.finalPart ? (
            <div className={task.showExecutionGroup ? "pt-2" : undefined}>
              <AgentMessagePart
                assetUrl={assetUrl}
                canRespond={canRespond}
                events={events}
                inActiveExecution={false}
                locale={locale}
                onInputResponses={onInputResponses}
                onCloseInputRequest={onCloseInputRequest}
                onOpenSubagent={onOpenSubagent}
                part={task.finalPart}
                turnId={message.metadata?.turnId}
              />
            </div>
          ) : null
        ) : directParts.map((part, index) => (
          <AgentMessagePart
            assetUrl={assetUrl}
            canRespond={canRespond}
            events={events}
            inActiveExecution={false}
            key={partKey(part, index)}
            locale={locale}
            onInputResponses={onInputResponses}
            onCloseInputRequest={onCloseInputRequest}
            onOpenSubagent={onOpenSubagent}
            part={part}
            turnId={message.metadata?.turnId}
          />
        ))}
        {turnDeliverables.length > 0 ? (
          <div className="space-y-2 pt-3" data-turn-deliverables>
            {DeliverableRenderer && sessionId && turnId ? (
              <DeliverableRenderer sessionId={sessionId} turnId={turnId} deliverables={turnDeliverables} onOpenDeliverable={openTurnDeliverable} />
            ) : turnDeliverables.map((deliverable) => deliverable.kind === "host" ? (
              <ArtifactCard
                key={JSON.stringify(["host", deliverable.id, deliverable.version])}
                aria-label={`${localize(locale, "Open", "打开")} ${deliverable.title}`}
                meta={[publicationVersionLabel(deliverable.version), deliverable.mediaType].filter(Boolean).join(" · ")}
                onClick={() => openTurnDeliverable(deliverable)}
                title={deliverable.title}
              />
            ) : <PublishedDeliverableCard deliverable={deliverable} key={`${deliverable.kind}:${deliverable.id}`} locale={locale} />)}
          </div>
        ) : null}
        {failure && !hasFailureStepAnchor ? <TurnFailure events={events} failure={failure} locale={locale} turnId={message.metadata?.turnId} /> : null}
      </MessageContent>
      {showCopyAction && message.role === "assistant" && responseText && !isStreaming ? (
        <CopyResponseAction locale={locale} text={responseText} />
      ) : null}
    </Message>
    </DeliverableOpenContext.Provider>
    </InterruptedMessageContext.Provider>
    </AgentToolRenderersContext.Provider>
  );
}

function AgentMessagePart({
  assetUrl,
  canRespond,
  closedInputRequestIds = EMPTY_CLOSED_INPUT_REQUEST_IDS,
  events,
  inActiveExecution,
  locale,
  onOpenSubagent,
  onInputResponses,
  onCloseInputRequest = () => undefined,
  part,
  turnId,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly canRespond: boolean;
  readonly closedInputRequestIds?: ReadonlySet<string>;
  readonly events: readonly SessionStreamEvent[];
  readonly inActiveExecution: boolean;
  readonly locale: AgentLocale;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly onCloseInputRequest?: (requestId: string) => void;
  readonly part: EveMessagePart;
  readonly turnId?: string;
}) {
  switch (part.type) {
    case "text":
      if (!part.text.trim()) return null;
      return (
        <div className="relative break-words">
          <StaticMarkdownText text={part.text} />
        </div>
      );
    case "reasoning": {
      return <ReasoningPart events={events} locale={locale} part={part} turnId={turnId} />;
    }
    case "file":
      return <AttachmentPart locale={locale} part={part} />;
    case "interaction":
      return part.request.kind === "sign-in" ? <AuthorizationPrompt locale={locale} part={part} /> : <InputRequestCard canRespond={canRespond} closed={closedInputRequestIds.has(part.interactionId)} events={events} locale={locale} onClose={onCloseInputRequest} onInputResponses={onInputResponses} part={part} />;
    case "tool": {
      return <ToolPart assetUrl={assetUrl} canRespond={canRespond} closedInputRequestIds={closedInputRequestIds} events={events} inActiveExecution={inActiveExecution} locale={locale} onCloseInputRequest={onCloseInputRequest} onInputResponses={onInputResponses} onOpenSubagent={onOpenSubagent} part={part} />;
    }
  }
}

function ProcessParts({
  assetUrl,
  canRespond,
  closedInputRequestIds = EMPTY_CLOSED_INPUT_REQUEST_IDS,
  events,
  inActiveExecution,
  locale,
  onInputResponses,
  onCloseInputRequest = () => undefined,
  onOpenSubagent,
  parts,
  turnId,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly canRespond: boolean;
  readonly closedInputRequestIds?: ReadonlySet<string>;
  readonly events: readonly SessionStreamEvent[];
  readonly inActiveExecution: boolean;
  readonly locale: AgentLocale;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly onCloseInputRequest?: (requestId: string) => void;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly parts: readonly EveMessagePart[];
  readonly turnId?: string;
}) {
  const renderers = useContext(AgentToolRenderersContext);
  const usesImageGallery = (part: EveToolPart) => isViewImageTool(normalizeToolName(part.name))
    && !part.interaction && !renderers?.[part.name]
    && !["cancelled", "failed", "rejected", "approval"].includes(part.state);
  const rendered: React.ReactNode[] = [];
  const toolGroupOrdinalByStep = new Map<number, number>();
  const lastReasoningPartByStep = new Map<number, number>();
  for (let partIndex = 0; partIndex < parts.length; partIndex += 1) {
    const candidate = parts[partIndex];
    if (candidate?.type === "reasoning" && typeof candidate.stepIndex === "number") {
      // Eve retries a model step with the same stepIndex but a new message
      // part. Render the latest attempt once; otherwise one logical thought
      // appears as several consecutive "Reasoning complete" rows.
      lastReasoningPartByStep.set(candidate.stepIndex, partIndex);
    }
  }

  for (let index = 0; index < parts.length;) {
    const part = parts[index]!;
    if (
      part.type === "reasoning" &&
      typeof part.stepIndex === "number" &&
      lastReasoningPartByStep.get(part.stepIndex) !== index
    ) {
      index += 1;
      continue;
    }
    if (part.type !== "tool") {
      rendered.push(
        <AgentMessagePart
          assetUrl={assetUrl}
          canRespond={canRespond}
          events={events}
          inActiveExecution={inActiveExecution}
          key={partKey(part, index)}
          locale={locale}
          onInputResponses={onInputResponses}
          onCloseInputRequest={onCloseInputRequest}
          closedInputRequestIds={closedInputRequestIds}
          onOpenSubagent={onOpenSubagent}
          part={part}
          turnId={turnId}
        />,
      );
      index += 1;
      continue;
    }

    const imageGallery = usesImageGallery(part);
    const toolParts: EveToolPart[] = [];
    let cursor = index;
    while (cursor < parts.length && parts[cursor]?.type === "tool" && usesImageGallery(parts[cursor] as EveToolPart) === imageGallery) {
      toolParts.push(parts[cursor] as EveToolPart);
      cursor += 1;
    }
    if (imageGallery) {
      rendered.push(<ViewedImages assetUrl={assetUrl} key={`images:${toolParts[0]!.callId}`} locale={locale} parts={toolParts} />);
      index = cursor;
      continue;
    }
    if (toolParts.every((toolPart) => Boolean(toolPart.interaction))) {
      rendered.push(
        <div className="space-y-2" key={`inputs:${toolParts[0]?.callId}`}>
          {toolParts.map((toolPart) => (
            <AgentMessagePart
              assetUrl={assetUrl}
              canRespond={canRespond}
              events={events}
              inActiveExecution={inActiveExecution}
              key={toolPart.callId}
              locale={locale}
              onInputResponses={onInputResponses}
              onCloseInputRequest={onCloseInputRequest}
              closedInputRequestIds={closedInputRequestIds}
              onOpenSubagent={onOpenSubagent}
              part={toolPart}
              turnId={turnId}
            />
          ))}
        </div>,
      );
      index = cursor;
      continue;
    }
    const active = toolParts.some((toolPart) => !isToolTerminal(toolPart));
    const needsInput = toolParts.some((toolPart) =>
      toolPart.state === "approval" ||
      Boolean(toolPart.interaction && !toolPart.interaction.answer)
    );
    if (toolParts.length === 1) {
      rendered.push(
        <AgentMessagePart
          assetUrl={assetUrl}
          canRespond={canRespond}
          closedInputRequestIds={closedInputRequestIds}
          events={events}
          inActiveExecution={inActiveExecution}
          key={toolParts[0]!.callId}
          locale={locale}
          onCloseInputRequest={onCloseInputRequest}
          onInputResponses={onInputResponses}
          onOpenSubagent={onOpenSubagent}
          part={toolParts[0]!}
          turnId={turnId}
        />,
      );
    } else {
      const groupStepIndex = toolParts[0]?.stepIndex;
      const groupOrdinal = groupStepIndex === undefined
        ? index
        : toolGroupOrdinalByStep.get(groupStepIndex) ?? 0;
      if (groupStepIndex !== undefined) {
        toolGroupOrdinalByStep.set(groupStepIndex, groupOrdinal + 1);
      }
      rendered.push(<ProcessToolGroup
        active={active}
        assetUrl={assetUrl}
        canRespond={canRespond}
        closedInputRequestIds={closedInputRequestIds}
        events={events}
        inActiveExecution={inActiveExecution}
        // A group's identity is the logical step, not whichever tool happens
        // to be first after a retry projection updates the parts array.
        key={`tools:${turnId ?? "unknown"}:${groupStepIndex ?? "unknown"}:${groupOrdinal}`}
        locale={locale}
        needsInput={needsInput}
        onCloseInputRequest={onCloseInputRequest}
        onInputResponses={onInputResponses}
        onOpenSubagent={onOpenSubagent}
        toolParts={toolParts}
        turnId={turnId}
      />);
    }
    index = cursor;
  }

  return <>{rendered}</>;
}

function ProcessToolGroup({
  active,
  assetUrl,
  canRespond,
  closedInputRequestIds,
  events,
  inActiveExecution,
  locale,
  needsInput,
  onCloseInputRequest,
  onInputResponses,
  onOpenSubagent,
  toolParts,
  turnId,
}: {
  readonly active: boolean;
  readonly assetUrl?: (assetId: string) => string;
  readonly canRespond: boolean;
  readonly closedInputRequestIds: ReadonlySet<string>;
  readonly events: readonly SessionStreamEvent[];
  readonly inActiveExecution: boolean;
  readonly locale: AgentLocale;
  readonly needsInput: boolean;
  readonly onCloseInputRequest: (requestId: string) => void;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly toolParts: readonly EveToolPart[];
  readonly turnId?: string;
}) {
  const [open, setOpen] = useState(active || inActiveExecution || needsInput);
  useEffect(() => {
    if (active || inActiveExecution || needsInput) setOpen(true);
  }, [active, inActiveExecution, needsInput]);
  return (
    <ToolGroupRoot onOpenChange={setOpen} open={open} variant="ghost">
      <ToolGroupTrigger
        active={active}
        count={toolParts.length}
        label={localize(
          locale,
          active
            ? `Running ${toolParts.length} ${toolParts.length === 1 ? "tool" : "tools"}`
            : `Ran ${toolParts.length} ${toolParts.length === 1 ? "tool" : "tools"}`,
          active ? `正在运行 ${toolParts.length} 个工具` : `已运行 ${toolParts.length} 个工具`,
        )}
      />
      <ToolGroupContent>
        {toolParts.map((toolPart) => (
          <AgentMessagePart
            assetUrl={assetUrl}
            canRespond={canRespond}
            closedInputRequestIds={closedInputRequestIds}
            events={events}
            inActiveExecution={inActiveExecution}
            key={toolPart.callId}
            locale={locale}
            onCloseInputRequest={onCloseInputRequest}
            onInputResponses={onInputResponses}
            onOpenSubagent={onOpenSubagent}
            part={toolPart}
            turnId={turnId}
          />
        ))}
      </ToolGroupContent>
    </ToolGroupRoot>
  );
}

function ToolPart(props: React.ComponentProps<typeof DefaultToolPart>) {
  const renderers = useContext(AgentToolRenderersContext);
  const onOpenDeliverable = useContext(DeliverableOpenContext);
  const Renderer = renderers && Object.hasOwn(renderers, props.part.name)
    ? renderers[props.part.name] : undefined;
  const defaultContent = <DefaultToolPart {...props} />;
  if (!Renderer || deferredToolOutputEventId(props.part) !== undefined) return defaultContent;
  return <Renderer
    assetUrl={props.assetUrl}
    canRespond={props.canRespond}
    defaultContent={defaultContent}
    events={props.events}
    inputRequestClosed={Boolean(props.part.interaction && props.closedInputRequestIds?.has(props.part.interaction.interactionId))}
    locale={props.locale}
    onCloseInputRequest={props.onCloseInputRequest ?? (() => undefined)}
    onInputResponses={props.onInputResponses}
    onOpenDeliverable={onOpenDeliverable}
    onOpenSubagent={props.onOpenSubagent}
    part={props.part}
  />;
}

function DefaultToolPart({
  assetUrl,
  canRespond,
  closedInputRequestIds = EMPTY_CLOSED_INPUT_REQUEST_IDS,
  events,
  locale,
  onInputResponses,
  onCloseInputRequest = () => undefined,
  onOpenSubagent,
  part,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly canRespond: boolean;
  readonly closedInputRequestIds?: ReadonlySet<string>;
  readonly events: readonly SessionStreamEvent[];
  readonly inActiveExecution: boolean;
  readonly locale: AgentLocale;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly onCloseInputRequest?: (requestId: string) => void;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly part: EveToolPart;
}) {
  const subagents = useContext(AgentSubagentsContext);
  const inputRequest = part.interaction;
  if (inputRequest) {
    return <InputRequestCard canRespond={canRespond} closed={closedInputRequestIds.has(inputRequest.interactionId)} events={events} locale={locale} onClose={onCloseInputRequest} onInputResponses={onInputResponses} part={part} />;
  }
  const running = !isToolTerminal(part);
  const defaultOpen = part.state === "approval";
  const Icon = toolIcon(part);
  const interrupted = isInterruptedToolPart(part);
  const statusLabel = isFileMutationTool(part) ? undefined : toolStatusLabel(locale, part);

  return (
    <ToolFallbackRoot className="my-0" defaultOpen={defaultOpen}>
      <CollapsibleTrigger
        className="group/trigger flex w-fit max-w-full origin-left items-center gap-2 py-1.5 text-left text-sm text-muted-foreground transition-[color,scale] hover:text-foreground active:scale-[0.98]"
      >
        {running ? (
          <LoaderCircleIcon className="size-4 shrink-0 animate-spin [animation-duration:0.65s]" />
        ) : interrupted ? (
          <CircleStopIcon className="size-4 shrink-0 text-muted-foreground" />
        ) : part.state === "failed" || part.state === "rejected" ? (
          <XCircleIcon className="size-4 shrink-0 text-destructive" />
        ) : (
          <Icon className="size-4 shrink-0" />
        )}
        {isFileMutationTool(part) ? (
          <FileMutationToolTitle events={events} locale={locale} part={part} />
        ) : (
          <span className="truncate">{toolTitle(locale, part, events, subagents)}</span>
        )}
        {statusLabel ? (
          <span className={cn("shrink-0 text-xs", part.state === "failed" && "text-destructive")}>
            {statusLabel}
          </span>
        ) : null}
        <ChevronDownIcon className="size-3.5 shrink-0 -rotate-90 transition-transform group-data-[state=open]/trigger:rotate-0" />
      </CollapsibleTrigger>
      <ToolFallbackContent>
        <HistoryToolContent assetUrl={assetUrl} events={events} locale={locale} onOpenSubagent={onOpenSubagent} part={part} />
        {part.error?.message ? (
          <p className={cn("whitespace-pre-wrap text-xs", interrupted ? "text-muted-foreground" : "text-destructive")}>
            {interrupted
              ? localize(locale, "Tool call stopped before completion.", "工具调用在完成前已中断。")
              : part.error?.message}
          </p>
        ) : null}
      </ToolFallbackContent>
    </ToolFallbackRoot>
  );
}

function deferredToolOutputEventId(part: EveToolPart): string | undefined {
  const reference = "output" in part ? asRecord(part.output) : undefined;
  const eventId = reference?.__openAgentDeferredToolOutput;
  return typeof eventId === "string" && reference?.callId === part.callId ? eventId : undefined;
}

function HistoryToolContent(props: React.ComponentProps<typeof KnownToolContent>) {
  const { loadToolOutput } = useContext(AgentHostPresentationContext);
  const eventId = deferredToolOutputEventId(props.part);
  const callId = props.part.callId;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ output: unknown } | { failed: true }>();
  useEffect(() => {
    if (!loadToolOutput || eventId === undefined) return;
    const controller = new AbortController();
    setResult(undefined);
    void loadToolOutput(eventId, callId, controller.signal).then(
      (detail) => { if (!controller.signal.aborted) setResult(detail); },
      () => { if (!controller.signal.aborted) setResult({ failed: true }); },
    );
    return () => controller.abort();
  }, [attempt, callId, eventId, loadToolOutput]);
  if (eventId === undefined) return <KnownToolContent {...props} />;
  if (!loadToolOutput || result && "failed" in result) return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-muted-foreground">
      {localize(props.locale, "Could not load the tool result.", "无法加载工具结果。")}
      {loadToolOutput ? <Button type="button" size="sm" variant="outline" onClick={() => setAttempt(attempt + 1)}>
        {localize(props.locale, "Retry", "重试")}
      </Button> : null}
    </div>
  );
  if (!result) return <p role="status" className="text-muted-foreground">{localize(props.locale, "Loading result…", "正在加载结果…")}</p>;
  return <KnownToolContent {...props} part={{ ...props.part, output: result.output } as EveToolPart} />;
}

function KnownToolContent({
  assetUrl,
  events,
  locale,
  onOpenSubagent,
  part,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly events: readonly SessionStreamEvent[];
  readonly locale: AgentLocale;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly part: EveToolPart;
}) {
  const normalized = normalizeToolName(part.name);
  // File mutations have their own 75ms-throttled patch preview. Avoid parsing
  // their potentially hundreds-of-kilobytes inputText again in this parent.
  const input = isFileMutationTool(part) ? asRecord(part.input) : toolInput(part);
  const output = "output" in part ? part.output : undefined;
  const openDeliverable = useContext(DeliverableOpenContext);

  if (part.kind === "agent") {
    return <SubagentProgress events={events} locale={locale} onOpenSubagent={onOpenSubagent} part={part} />;
  }

  if (["apply_patch", "patch_file", "write_file", "edit_file"].includes(normalized)) {
    return <FileMutationToolContent events={events} locale={locale} part={part} />;
  }

  if (["bash", "shell", "terminal", "exec_command"].includes(normalized)) {
    const command = firstString(input, ["command", "cmd"]);
    const result = shellOutput(output);
    return <ShellToolContent command={command} locale={locale} output={output} result={result} running={!isToolTerminal(part)} />;
  }

  if (["read_file", "read", "view_file"].includes(normalized)) {
    const path = firstString(input, ["path", "file", "filename"]);
    const result = readableOutput(output);
    return (
      <div className="overflow-hidden rounded-md bg-muted/50 text-xs" data-tool-view="file-read">
        {path ? <p className="truncate border-b border-border/40 px-3 py-2 font-mono text-muted-foreground">{path}</p> : null}
        {result ? <pre className="max-h-72 overflow-auto whitespace-pre px-3 py-2.5 font-mono text-foreground">{result}</pre> : null}
      </div>
    );
  }

  if (isViewImageTool(normalized)) {
    return <ViewImageToolContent assetUrl={assetUrl} input={input} locale={locale} output={output} running={!isToolTerminal(part)} />;
  }

  if (["glob", "find_files", "grep", "search_files", "web_search", "search_web", "search"].includes(normalized)) {
    const query = firstString(input, ["query", "pattern", "glob", "path"]);
    const result = readableOutput(output);
    return (
      <div className="overflow-hidden rounded-md bg-muted/50 text-xs" data-tool-view="search">
        {query ? <p className="border-b border-border/40 px-3 py-2 font-mono text-muted-foreground">{query}</p> : null}
        {result ? <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words px-3 py-2.5 text-foreground">{result}</pre> : null}
      </div>
    );
  }

  if (["web_fetch", "fetch_url"].includes(normalized)) {
    const record = asRecord(output);
    const contentType = firstString(record, ["contentType", "content_type"]);
    const url = firstString(record, ["url"]) ?? firstString(input, ["url"]);
    const binary = record?.binary === true;
    const content = firstString(record, ["content"]);
    return (
      <div className="overflow-hidden rounded-md bg-muted/50 text-xs" data-tool-view="web-fetch">
        {url ? <p className="truncate border-b border-border/40 px-3 py-2 text-muted-foreground">{url}</p> : null}
        {binary ? (
          <p className="px-3 py-2.5 text-muted-foreground">
            {localize(locale, "Binary response kept out of text context", "二进制响应未进入文本上下文")}
            {contentType ? ` · ${contentType}` : ""}
          </p>
        ) : content ? (
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words px-3 py-2.5 text-foreground">{content}</pre>
        ) : null}
      </div>
    );
  }

  if (["publish_preview", "website_preview"].includes(normalized)) {
    const result = readableOutput(output);
    const url = firstUrl(output) ?? firstString(input, ["url"]);
    const deliverable = publishedDeliverable(output, "website-preview", url);
    return url ? (
      <ArtifactCard
        icon={<MonitorIcon className="size-4" />}
        meta={deliverable ? publishedDeliverableMeta(deliverable, locale) : localize(locale, "Website preview", "网站预览")}
        onClick={() => deliverable && openDeliverable ? openDeliverable(deliverable) : window.open(url, "_blank", "noopener,noreferrer")}
        title={deliverable?.alias ?? deliverable?.title ?? firstString(asRecord(output), ["title", "entrypoint"]) ?? localize(locale, "Published website", "已发布网站")}
      />
    ) : result ? <p className="whitespace-pre-wrap text-xs text-muted-foreground">{result}</p> : null;
  }

  if (["import_asset", "import_remote_asset", "remote_asset_import"].includes(normalized)) {
    const record = asRecord(output);
    const filename = firstString(record, ["filename"]) ?? firstString(input, ["filename", "url", "assetId"]) ?? localize(locale, "Asset", "资产");
    const mediaType = firstString(record, ["mediaType", "contentType"]);
    const bytes = firstNumber(record, ["bytes", "sizeBytes"]);
    return (
      <div className="flex items-center gap-2 text-sm" data-tool-view="asset-import">
        <AttachmentMedia variant="icon"><FileIcon className="size-4" /></AttachmentMedia>
        <span className="min-w-0 truncate">{filename}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{[mediaType, bytes !== undefined ? formatBytes(bytes) : undefined].filter(Boolean).join(" · ")}</span>
      </div>
    );
  }

  if (["publish_artifact", "artifact_publish"].includes(normalized)) {
    const record = asRecord(output);
    const url = firstUrl(output);
    const filename = firstString(record, ["filename", "name"]) ?? firstString(input, ["filename", "path"]);
    const deliverable = publishedDeliverable(output, "artifact", url);
    return url ? (
      <ArtifactCard
        meta={deliverable ? publishedDeliverableMeta(deliverable, locale) : [firstString(record, ["mediaType"]), formatBytes(firstNumber(record, ["bytes", "sizeBytes"]))].filter(Boolean).join(" · ") || localize(locale, "Session artifact", "会话产物")}
        onClick={() => deliverable && openDeliverable ? openDeliverable(deliverable) : window.open(url, "_blank", "noopener,noreferrer")}
        title={deliverable?.alias ?? filename ?? localize(locale, "Open artifact", "打开产物")}
      />
    ) : <p className="text-xs text-muted-foreground">{filename ?? localize(locale, "Publishing artifact...", "正在发布产物…")}</p>;
  }

  if (["record_checkpoint", "checkpoint"].includes(normalized)) {
    const checkpoint = asRecord(output) ?? input;
    const summary = firstString(checkpoint, ["summary"]);
    const rows = [
      { label: localize(locale, "Completed", "已完成"), values: stringArray(checkpoint?.completed) },
      { label: localize(locale, "Next", "下一步"), values: stringArray(checkpoint?.next) },
      { label: localize(locale, "Risks", "风险"), values: stringArray(checkpoint?.risks) },
    ].filter((row) => row.values.length > 0);
    return (
      <div className="space-y-2 text-sm">
        {summary ? <p>{summary}</p> : null}
        {rows.map((row) => <div className="flex gap-2 text-xs" key={row.label}><span className="w-14 shrink-0 text-muted-foreground">{row.label}</span><span>{row.values.join(" · ")}</span></div>)}
      </div>
    );
  }

  if (part.kind === "skill") {
    const skill = firstString(input, ["name", "skill", "id"]) ?? readableOutput(output);
    return skill ? <p className="text-xs text-muted-foreground">{skill}</p> : null;
  }

  return (
    <div className="space-y-2 text-xs" data-tool-view="fallback">
      {input !== undefined ? (
        <div><p className="mb-1 text-muted-foreground">{localize(locale, "Parameters", "参数")}</p><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-2.5">{safeStringify(input)}</pre></div>
      ) : null}
      {output !== undefined ? (
        <div><p className="mb-1 text-muted-foreground">{localize(locale, "Result", "结果")}</p><pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-2.5">{safeStringify(output)}</pre></div>
      ) : null}
    </div>
  );
}

function FileMutationToolContent({
  events,
  locale,
  part,
}: {
  readonly events: readonly SessionStreamEvent[];
  readonly locale: AgentLocale;
  readonly part: EveToolPart;
}) {
  // Eve v25 accumulates raw JSON argument deltas in inputText. Parsing a large
  // patch for every token is quadratic in the file size and can block the
  // browser, so publish an in-progress snapshot at a bounded cadence while
  // showing terminal tool input immediately.
  const previewPart = usePreviewFileMutationPart(part);
  const patch = toolPatch(previewPart, events);
  const fileChange = toolFileChange(previewPart, events);

  if (patch) {
    return <div data-tool-view="diff"><DiffViewer contentClassName="max-h-72 overflow-auto" patch={patch} showIcon size="sm" variant="muted" /></div>;
  }
  if (fileChange) {
    return (
      <div data-tool-view="diff">
        <DiffViewer
          contentClassName="max-h-72 overflow-auto"
          newFile={{ content: fileChange.newContent, name: fileChange.path }}
          oldFile={{ content: fileChange.oldContent, name: fileChange.path }}
          showIcon
          size="sm"
          variant="muted"
        />
      </div>
    );
  }
  if (part.state === "failed" || part.state === "rejected") {
    return (
      <p className="text-xs text-muted-foreground">
        {part.state === "rejected"
          ? localize(locale, "File change was not approved.", "文件变更未获批准。")
          : localize(locale, "File change failed before a diff was produced.", "文件变更失败，未生成可展示的差异。")}
      </p>
    );
  }
  return <p className="text-xs text-muted-foreground">{localize(locale, "Receiving file changes...", "正在接收文件变更…")}</p>;
}

function FileMutationToolTitle({
  events,
  locale,
  part,
}: {
  readonly events: readonly SessionStreamEvent[];
  readonly locale: AgentLocale;
  readonly part: EveToolPart;
}) {
  const previewPart = usePreviewFileMutationPart(part);
  const summary = fileMutationSummary(previewPart, events);
  return (
    <span className="flex min-w-0 items-center gap-1.5 truncate">
      <span className="truncate">{fileMutationActionLabel(locale, previewPart, summary)}{summary.path ? ` ${summary.path}` : ""}</span>
      {summary.additions > 0 ? <><span aria-hidden="true"> </span><span className="shrink-0 text-green-600 dark:text-green-400">+{summary.additions}</span></> : null}
      {summary.deletions > 0 ? <span className="shrink-0 text-red-600 dark:text-red-400">-{summary.deletions}</span> : null}
    </span>
  );
}

function usePreviewFileMutationPart(part: EveToolPart): EveToolPart {
  const liveInput = useThrottledValue(part.input, 75);
  const liveInputText = useThrottledValue(part.inputText, 75);
  return isToolTerminal(part)
    ? part
    : part.state === "streaming" ? { ...part, inputText: liveInputText ?? "" } : { ...part, input: liveInput };
}

const VIEW_IMAGE_MEDIA_TYPES = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/svg+xml",
  "image/webp",
]);

function ViewedImages({ assetUrl, locale, parts }: {
  readonly assetUrl?: (assetId: string) => string;
  readonly locale: AgentLocale;
  readonly parts: readonly EveToolPart[];
}) {
  const running = parts.some(part => !isToolTerminal(part));
  const label = running
    ? localize(locale, `Viewing ${parts.length} ${parts.length === 1 ? "image" : "images"}`, `正在查看 ${parts.length} 张图像`)
    : localize(locale, `Viewed ${parts.length} ${parts.length === 1 ? "image" : "images"}`, `已查看 ${parts.length} 张图像`);
  return <ToolFallbackRoot className="my-0" data-tool-view="view-images" defaultOpen>
    <CollapsibleTrigger className="group/trigger flex max-w-full items-center gap-2 py-1.5 text-sm text-muted-foreground hover:text-foreground">
      {running ? <LoaderCircleIcon className="size-4 shrink-0 animate-spin" /> : <ImagesIcon className="size-4 shrink-0" />}
      <span>{label}</span>
      <ChevronDownIcon className="size-3.5 shrink-0 -rotate-90 transition-transform group-data-[state=open]/trigger:rotate-0" />
    </CollapsibleTrigger>
    <CollapsibleContent>
      <div className="flex flex-wrap gap-3 py-1" data-viewed-image-thumbnails>
        {parts.map(part => <ViewImageToolContent assetUrl={assetUrl} input={toolInput(part)} key={part.callId} locale={locale} output={part.output} running={!isToolTerminal(part)} />)}
      </div>
    </CollapsibleContent>
  </ToolFallbackRoot>;
}

function ViewImageToolContent({
  assetUrl,
  input,
  locale,
  output,
  running,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly input: Record<string, unknown> | undefined;
  readonly locale: AgentLocale;
  readonly output: unknown;
  readonly running: boolean;
}) {
  const record = asRecord(output);
  const path = firstString(record, ["path"]) ?? firstString(input, ["path"])
    ?? localize(locale, "Workspace image", "工作区图片");
  const mediaType = firstString(record, ["mediaType"]);
  const bytes = nonnegativeInteger(record?.bytes);
  const originalBytes = positiveInteger(record?.originalBytes);
  const dimensions = imageDimensions(record?.dimensions);
  const resized = record?.resized === true;
  const assetId = firstString(record, ["assetId"]);
  const sourceUrl = assetId
    ? assetUrl?.(assetId) ?? `/api/assets/${encodeURIComponent(assetId)}`
    : undefined;
  const details = [
    mediaType && VIEW_IMAGE_MEDIA_TYPES.has(mediaType) ? mediaType : undefined,
    dimensions ? `${dimensions.width}\u00d7${dimensions.height}` : undefined,
    formatBytes(bytes),
    resized
      ? originalBytes !== undefined
        ? localize(locale, `resized from ${formatBytes(originalBytes)}`, `已从 ${formatBytes(originalBytes)} 缩放`)
        : localize(locale, "resized preview", "已缩放预览图")
      : undefined,
  ].filter((value): value is string => Boolean(value));
  return <AttachmentImagePreview dismissLabel={localize(locale, "Close image preview", "关闭图片预览")} label={localize(locale, `Preview ${path}`, `预览 ${path}`)} name={path} retryLabel={localize(locale, "Retry preview", "重试预览")} source={sourceUrl} state={running ? "processing" : "done"} title={[path, ...details].join(" · ")} />;
}

function imageDimensions(value: unknown): { readonly height: number; readonly width: number } | undefined {
  const record = asRecord(value);
  const height = positiveInteger(record?.height);
  const width = positiveInteger(record?.width);
  return height !== undefined && width !== undefined ? { height, width } : undefined;
}

function nonnegativeInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function toolIcon(part: EveToolPart): React.ComponentType<{ className?: string }> {
  const normalized = normalizeToolName(part.name);
  if (isViewImageTool(normalized)) return ImageIcon;
  if (["bash", "shell", "terminal", "exec_command"].includes(normalized)) return TerminalIcon;
  if (["read_file", "read", "view_file", "glob", "find_files"].includes(normalized)) return FileSearchIcon;
  if (["grep", "search_files", "web_search", "search_web", "search"].includes(normalized)) return SearchIcon;
  if (["web_fetch", "fetch_url"].includes(normalized)) return ExternalLinkIcon;
  if (["write_file", "edit_file", "apply_patch", "patch_file", "publish_artifact", "artifact_publish"].includes(normalized)) return FileIcon;
  if (["record_checkpoint", "checkpoint"].includes(normalized)) return CheckCircleIcon;
  return BracesIcon;
}

function isToolTerminal(part: EveToolPart): boolean {
  return part.state === "rejected" || part.state === "failed" ||
    part.state === "completed" || part.state === "cancelled";
}

function normalizeToolName(toolName: string): string {
  return toolName.toLocaleLowerCase().replaceAll("-", "_");
}

function isViewImageTool(normalizedToolName: string): boolean {
  return normalizedToolName === "view_image" || normalizedToolName.endsWith("__view_image");
}

function isFileMutationTool(part: EveToolPart): boolean {
  return ["apply_patch", "patch_file", "write_file", "edit_file"].includes(
    normalizeToolName(part.name),
  );
}

type FileMutationSummary = {
  readonly additions: number;
  readonly deletions: number;
  readonly operation: "create" | "delete" | "edit";
  readonly path?: string;
};

function fileMutationSummary(
  part: EveToolPart,
  events: readonly SessionStreamEvent[] = [],
): FileMutationSummary {
  const patch = toolPatch(part, events);
  const change = toolFileChange(part, events);
  const patchPath = patch ? patchFilePath(patch) : undefined;
  const path = change?.path ?? patchPath;
  const patchStats = patch ? patchLineStats(patch) : undefined;
  const additions = patchStats?.additions ?? countContentLines(change?.newContent);
  const deletions = patchStats?.deletions ?? countContentLines(change?.oldContent);
  const output = part.state === "completed" ? asRecord(part.output) : undefined;
  const existed = typeof output?.existed === "boolean" ? output.existed : undefined;
  const operation = patch?.includes("--- /dev/null") || existed === false || (change && change.oldContent.length === 0)
    ? "create"
    : patch?.includes("+++ /dev/null") || (change && change.newContent.length === 0)
      ? "delete"
      : "edit";
  return { additions, deletions, operation, ...(path ? { path } : {}) };
}

function fileMutationTitle(
  locale: AgentLocale,
  part: EveToolPart,
  events: readonly SessionStreamEvent[] = [],
): string {
  if (isInterruptedToolPart(part)) {
    const summary = fileMutationSummary(part, events);
    const stats = [
      summary.additions > 0 ? `+${summary.additions}` : undefined,
      summary.deletions > 0 ? `-${summary.deletions}` : undefined,
    ].filter(Boolean).join(" ");
    return [localize(locale, "Stopped", "已中断"), summary.path, stats].filter(Boolean).join(" ");
  }
  const running = !isToolTerminal(part);
  const summary = fileMutationSummary(part, events);
  const action = fileMutationActionLabel(locale, part, summary);
  const stats = [
    summary.additions > 0 ? `+${summary.additions}` : undefined,
    summary.deletions > 0 ? `-${summary.deletions}` : undefined,
  ].filter(Boolean).join(" ");
  return [action, summary.path, stats].filter(Boolean).join(" ");
}

function fileMutationActionLabel(
  locale: AgentLocale,
  part: EveToolPart,
  summary: FileMutationSummary,
): string {
  if (isInterruptedToolPart(part)) return localize(locale, "Stopped", "已中断");
  if (part.state === "failed") return localize(locale, "Failed", "失败");
  if (part.state === "rejected") return localize(locale, "Not approved", "未批准");
  const running = !isToolTerminal(part);
  return summary.operation === "create"
    ? running ? localize(locale, "Creating", "正在创建") : localize(locale, "Created", "已创建")
    : summary.operation === "delete"
      ? running ? localize(locale, "Deleting", "正在删除") : localize(locale, "Deleted", "已删除")
      : running ? localize(locale, "Editing", "正在编辑") : localize(locale, "Edited", "已编辑");
}

function patchFilePath(patch: string): string | undefined {
  const match = patch.match(/^\+\+\+\s+(?:b\/)?(.+)$/m) ?? patch.match(/^---\s+(?:a\/)?(.+)$/m);
  const path = match?.[1]?.trim();
  return path && path !== "/dev/null" ? path : undefined;
}

function patchLineStats(patch: string): { readonly additions: number; readonly deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const line of patch.split("\n")) {
    if (line.startsWith("+") && !line.startsWith("+++")) additions += 1;
    if (line.startsWith("-") && !line.startsWith("---")) deletions += 1;
  }
  return { additions, deletions };
}

function countContentLines(value: string | undefined): number {
  if (!value) return 0;
  return value.endsWith("\n") ? value.slice(0, -1).split("\n").length : value.split("\n").length;
}

function StepFailure({
  failure,
  locale,
}: {
  readonly failure: { readonly code: string; readonly message: string };
  readonly locale: AgentLocale;
}) {
  return (
    <Alert className="mb-2 py-2.5" data-agent-failure-alert variant="destructive">
      <XCircleIcon />
      <AlertTitle>{failureTitle(locale, failure)}</AlertTitle>
      <AlertDescription>
        <p>{failureSummary(locale, failure)}</p>
        {failure.code ? <code className="break-all text-xs">{failure.code}</code> : null}
      </AlertDescription>
    </Alert>
  );
}

function RetryStatus({
  locale,
  retry,
}: {
  readonly locale: AgentLocale;
  readonly retry: NonNullable<ReturnType<typeof presentAgentStep>["retry"]>;
}) {
  if (retry.exhausted) {
    // Eve persists one failed boundary after its internal retry budget is
    // exhausted. The retry row still communicates the final attempt, while
    // the separate Alert below carries the user-facing terminal failure.
    const attempt = retry.maximum ?? retry.attempt;
    return (
      <>
        <Collapsible className="mb-1 text-sm text-muted-foreground" data-agent-retry defaultOpen={false}>
          <CollapsibleTrigger className="group/retry flex max-w-full items-center gap-2 py-1.5 text-left hover:text-foreground">
            <WifiIcon className="size-4 shrink-0" />
            <span>
              {retryTitle(locale, retry.error)}
              {attempt !== undefined && retry.maximum !== undefined
                ? ` (${attempt}/${retry.maximum})`
                : ""}
            </span>
            <ChevronDownIcon className="size-3.5 -rotate-90 transition-transform group-data-[state=open]/retry:rotate-0" />
          </CollapsibleTrigger>
          {retry.error ? (
            <CollapsibleContent className="overflow-hidden">
              <div className="ml-6 mt-1 max-w-full text-xs">
                <p className="break-words text-foreground">{failureSummary(locale, retry.error)}</p>
                {retry.error.code ? <code className="mt-1 block break-all text-muted-foreground">{retry.error.code}</code> : null}
              </div>
            </CollapsibleContent>
          ) : null}
        </Collapsible>
        <Alert className="mb-2 py-2.5" data-agent-failure-alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{localize(locale, "Retry failed", "重试失败")}</AlertTitle>
          {retry.error ? (
            <AlertDescription>
              <p>{failureSummary(locale, retry.error)}</p>
              {retry.error.code ? <code className="break-all text-xs">{retry.error.code}</code> : null}
            </AlertDescription>
          ) : null}
        </Alert>
      </>
    );
  }
  return (
    <Collapsible className="mb-1 text-sm text-muted-foreground" data-agent-retry defaultOpen={false}>
      <CollapsibleTrigger className="group/retry flex max-w-full items-center gap-2 py-1.5 text-left hover:text-foreground">
        <WifiIcon className="size-4 shrink-0" />
        <span>
          {retryTitle(locale, retry.error)}
          {retry.attempt !== undefined && retry.maximum !== undefined
            ? ` (${retry.attempt}/${retry.maximum})`
            : ""}
        </span>
        {retry.error ? <ChevronDownIcon className="size-3.5 -rotate-90 transition-transform group-data-[state=open]/retry:rotate-0" /> : null}
      </CollapsibleTrigger>
      {retry.error ? (
        <CollapsibleContent className="overflow-hidden">
          <div className="ml-6 mt-1 max-w-full text-xs">
            <p className="break-words text-foreground">{failureSummary(locale, retry.error)}</p>
            <code className="mt-1 block break-all text-muted-foreground">{retry.error.code}</code>
          </div>
        </CollapsibleContent>
      ) : null}
    </Collapsible>
  );
}

function ReasoningPart({
  events,
  locale,
  part,
  turnId,
}: {
  readonly events: readonly SessionStreamEvent[];
  readonly locale: AgentLocale;
  readonly part: Extract<EveMessagePart, { type: "reasoning" }>;
  readonly turnId?: string;
}) {
  // The optimistic assistant placeholder intentionally has no turn id until
  // Eve acknowledges the new request. Treating an undefined id as a wildcard
  // would read the previous turn's reasoning/timer and show it as current.
  const interrupted = useContext(InterruptedMessageContext) !== undefined;
  const hasTurnId = typeof turnId === "string" && turnId.length > 0;
  const timing = hasTurnId ? reasoningTiming(events, turnId, part.stepIndex) : {};
  const step: AgentStepPresentation = hasTurnId
    ? presentAgentStep(events, turnId, part.stepIndex ?? 0)
    : { status: "running" as const };
  const retryItems = step.retries ?? (step.retry ? [step.retry] : []);
  const stepIndex = part.stepIndex ?? 0;
  const retryInFlight = hasTurnId && isReasoningRetryInFlight(events, turnId, part.stepIndex);
  const eventText = hasTurnId ? reasoningContentForStep(events, turnId, part.stepIndex) : "";
  // When Eve retries a step it reuses the same step/turn coordinates. The
  // reducer snapshot can still contain the previous attempt's completed text
  // while the new attempt has not emitted its first delta; never display that
  // stale text during the hand-off. For compact historical checkpoints with
  // no retry boundary, the reducer text remains the useful fallback.
  const text = hasTurnId ? (retryInFlight ? eventText : eventText || part.text.trim()) : "";
  // An empty placeholder ends as soon as this step displays text or a tool,
  // including streamed arguments. Real reasoning and retry diagnostics stay.
  // Without a durable turn id, output from earlier turns cannot hide it.
  const streaming = !interrupted && (part.state === "streaming" || retryInFlight) &&
    (Boolean(text) || !hasModelStepOutput(events, turnId, stepIndex));
  const durationSeconds = useElapsedSeconds(text || streaming ? timing.startedAt : undefined, timing.endedAt);
  return (
    <ReasoningBlock
      durationSeconds={durationSeconds}
      events={events}
      failure={step.failure}
      locale={locale}
      retryItems={retryItems}
      stepIndex={stepIndex}
      streaming={streaming}
      text={text}
      timing={timing}
      turnId={turnId}
    />
  );
}

function ReasoningBlock({
  durationSeconds,
  failure,
  locale,
  retryItems,
  stepIndex,
  streaming,
  text,
  timing,
  turnId,
}: {
  readonly durationSeconds: number;
  readonly events: readonly SessionStreamEvent[];
  readonly failure?: AgentTurnFailure;
  readonly locale: AgentLocale;
  readonly retryItems: readonly NonNullable<ReturnType<typeof presentAgentStep>["retry"]>[];
  readonly stepIndex: number;
  readonly streaming: boolean;
  readonly text: string;
  readonly timing: { readonly endedAt?: number; readonly startedAt?: number };
  readonly turnId?: string;
}) {
  const hasText = text.trim().length > 0;
  // Eve keeps every retry event for durable diagnostics, but the UI should
  // present one live status row whose attempt and summary update in place.
  // Keeping a stable key also preserves the user's expanded/collapsed state
  // while another retry event arrives.
  const latestRetry = retryItems.at(-1);
  return (
    <>
      {latestRetry ? <RetryStatus key={`retry:${turnId ?? "unknown"}:${stepIndex}`} locale={locale} retry={latestRetry} /> : null}
      {failure && !retryItems.some((retry) => retry.exhausted) ? <StepFailure failure={failure} locale={locale} /> : null}
      {hasText || streaming ? (
        <ReasoningRoot
          className="mb-1"
          role={streaming ? "status" : undefined}
          streaming={streaming}
          variant="ghost"
        >
          <ReasoningTrigger
            active={streaming}
            duration={timing.startedAt && durationSeconds > 0 ? durationSeconds : undefined}
            hideChevron={!hasText}
            label={reasoningTriggerLabel(locale, streaming, text)}
          />
          {hasText ? (
            <ReasoningContent aria-busy={streaming}>
              <ReasoningText><StaticMarkdownText text={text} /></ReasoningText>
            </ReasoningContent>
          ) : null}
        </ReasoningRoot>
      ) : null}
    </>
  );
}

function isReasoningRetryInFlight(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number | undefined): boolean {
  if (!turnId || stepIndex === undefined) return false;
  const run = runs(presentationSnapshot(events).view, { turnId })[stepIndex];
  return run?.status === "running" && events.some((event) => event.type === "model.retried" && event.data.runId === run.runId);
}

function reasoningTriggerLabel(
  locale: AgentLocale,
  streaming: boolean,
  text: string,
): string {
  if (streaming) return reasoningSummary(text) ?? localize(locale, "Thinking", "正在思考");
  return localize(locale, "Reasoning complete", "思考完成");
}

function reasoningSummary(text: string): string | undefined {
  const firstLine = text
    .replaceAll(/^[#>*\-\s]+/gm, "")
    .replaceAll(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replaceAll(/[*_`~]/g, "")
    .split(/\n|(?<=[.!?。！？])\s+/u)
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstLine) return undefined;
  return firstLine.length > 64 ? `${firstLine.slice(0, 63)}…` : firstLine;
}

function activeReasoningStep(events: readonly SessionStreamEvent[], turnId: string | undefined): number {
  return turnId ? Math.max(0, runs(presentationSnapshot(events).view, { turnId }).length - 1) : 0;
}

function eventTime(event: SessionStreamEvent | undefined): number | undefined {
  const at = event?.meta?.at;
  if (!at) return undefined;
  const parsed = Date.parse(at);
  return Number.isFinite(parsed) ? parsed : undefined;
}

type FileChange = {
  readonly newContent: string;
  readonly oldContent: string;
  readonly path?: string;
};

function toolFileChange(
  part: EveToolPart,
  events: readonly SessionStreamEvent[] = [],
): FileChange | undefined {
  const input = toolInput(part);
  const output = part.state === "completed" ? asRecord(part.output) : undefined;
  if (!input && !output) return undefined;
  const newContent = firstString(output, ["content", "newContent", "new_content", "new_string", "replacement"])
    ?? firstString(input, ["content", "newContent", "new_content", "new_string", "replacement"]);
  if (newContent === undefined) return undefined;
  const path = firstString(output, ["path", "filePath", "file", "filename"])
    ?? firstString(input, ["path", "filePath", "file", "filename"]);
  const partialPath = partialPathFromText(part.inputText);
  const resolvedPath = path ?? partialPath;
  const oldContent = firstString(output, ["oldContent", "old_content", "old_string", "before"])
    ?? firstString(input, ["oldContent", "old_content", "old_string", "before"])
    ?? previousFileContent(events, resolvedPath, part.callId)
    ?? "";
  return { newContent, oldContent, ...(resolvedPath ? { path: resolvedPath } : {}) };
}

/** Recover a path from an incomplete JSON tool argument stream. */
function partialPathFromText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = value.match(/"(?:path|filePath|file|filename)"\s*:\s*"((?:\\.|[^"\\])*)/u);
  if (!match?.[1]) return undefined;
  try {
    return JSON.parse(`"${match[1]}"`);
  } catch {
    return match[1];
  }
}

function previousFileContent(events: readonly SessionStreamEvent[], path: string | undefined, currentCallId: string): string | undefined {
  if (!path) return undefined;
  const reads = new Set<string>();
  let latest: string | undefined;
  for (const event of events) {
    if (event.type === "call.requested") {
      if (event.data.callId === currentCallId) return latest;
      if (event.data.capability.kind !== "tool" || !["read_file", "read", "view_file"].includes(normalizeToolName(event.data.capability.name))) continue;
      if (firstString(asRecord(event.data.input), ["path", "filePath", "file", "filename"]) === path) reads.add(event.data.callId);
    }
    if (event.type === "call.settled" && reads.has(event.data.callId) && event.data.outcome === "completed") latest = readableOutput(event.data.output) ?? latest;
  }
  return latest;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

/**
 * Eve v25 streams raw tool argument deltas into `inputText` and only exposes
 * validated `input` once `actions.requested` arrives. Reuse assistant-ui's
 * tolerant parser so every tool card can present fields as they grow without
 * weakening the completed call's schema-validated source of truth.
 */
function toolInput(part: EveToolPart): Record<string, unknown> | undefined {
  const validated = asRecord(part.input);
  if (validated) return validated;
  if (!part.inputText) return undefined;
  return asRecord(parsePartialJsonObject(part.inputText));
}

function firstString(
  record: Record<string, unknown> | undefined,
  keys: readonly string[],
): string | undefined {
  if (!record) return undefined;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return undefined;
}

function firstNumber(
  record: Record<string, unknown> | undefined,
  keys: readonly string[],
): number | undefined {
  if (!record) return undefined;
  for (const key of keys) {
    const value = record[key];
    const parsed = typeof value === "number" || typeof value === "string" ? Number(value) : Number.NaN;
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return undefined;
}

function readableOutput(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    const lines = value.map((item) => readableOutput(item) ?? safeStringify(item));
    return lines.length > 0 ? lines.join("\n") : undefined;
  }
  const record = asRecord(value);
  if (!record) return value === undefined ? undefined : String(value);
  return firstString(record, ["stdout", "content", "text", "message", "result", "output", "url"])
    ?? (Object.keys(record).length > 0 ? safeStringify(record) : undefined);
}

function shellOutput(value: unknown): string | undefined {
  if (typeof value === "string") return value || undefined;
  const record = asRecord(value);
  if (!record) return undefined;
  const stdout = typeof record.stdout === "string" ? record.stdout.trimEnd() : "";
  const stderr = typeof record.stderr === "string" ? record.stderr.trimEnd() : "";
  return [stdout, stderr].filter(Boolean).join("\n") || undefined;
}

function ShellToolContent({
  command,
  locale,
  output,
  result,
  running,
}: {
  readonly command?: string;
  readonly locale: AgentLocale;
  readonly output: unknown;
  readonly result?: string;
  readonly running: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const exitCode = shellExitCode(output);
  const copyCommand = async () => {
    if (!command) return;
    try {
      await copyText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="overflow-hidden rounded-md bg-muted/50 font-mono text-xs" data-tool-view="terminal">
      <div className="flex min-h-9 items-start gap-2 px-3 py-2.5">
        <TerminalIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre text-foreground">{command ?? localize(locale, "Shell command", "终端命令")}</pre>
        {running ? (
          <LoaderCircleIcon className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
        ) : exitCode !== undefined ? (
          <span className={cn("shrink-0 tabular-nums", exitCode === 0 ? "text-muted-foreground" : "text-destructive")}>exit {exitCode}</span>
        ) : null}
        {command ? (
          <Button aria-label={localize(locale, "Copy command", "复制命令")} className="size-6 shrink-0" onClick={() => void copyCommand()} size="icon-sm" type="button" variant="ghost">
            {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
          </Button>
        ) : null}
      </div>
      {result ? (
        <pre className="max-h-72 overflow-auto border-t border-border/40 bg-background/40 px-3 py-2.5 whitespace-pre text-muted-foreground">{result}</pre>
      ) : !running && output !== undefined ? (
        <p className="border-t border-border/50 px-3 py-2 font-sans text-muted-foreground">{localize(locale, "Command completed with no output.", "命令已完成，没有输出。")}</p>
      ) : null}
    </div>
  );
}

function shellExitCode(value: unknown): number | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  for (const key of ["exitCode", "exit_code", "code"]) {
    const candidate = record[key];
    if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate;
  }
  return undefined;
}

function stringArray(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function firstUrl(value: unknown): string | undefined {
  const direct = typeof value === "string" ? value : firstString(asRecord(value), ["url", "previewUrl", "preview_url"]);
  if (!direct) return undefined;
  if (direct.startsWith("/") && !direct.startsWith("//")) return direct;
  try {
    const parsed = new URL(direct);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.toString();
  } catch {
    // Some tool outputs wrap the URL in explanatory text; recover it below.
  }
  const match = direct.match(/https?:\/\/[^\s"'<>]+/u);
  return match?.[0];
}

function publishedDeliverable(
  value: unknown,
  kind: "artifact" | "website-preview",
  url: string | undefined,
): AgentSessionDeliverable | undefined {
  const record = asRecord(value);
  const id = firstString(record, kind === "artifact" ? ["artifactId", "id"] : ["previewId", "id"]);
  if (!record || !id || !url) return undefined;
  const title = firstString(record, kind === "artifact" ? ["filename", "name"] : ["title", "entrypoint"])
    ?? (kind === "artifact" ? "Artifact" : "Website preview");
  const createdAt = firstString(record, ["createdAt"]);
  const expiresAt = firstString(record, ["expiresAt"]);
  const fileCount = firstNumber(record, ["fileCount"]);
  const mediaType = firstString(record, ["mediaType"]);
  const alias = firstString(record, ["alias"]);
  const version = firstString(record, ["version"]);
  const sizeBytes = firstNumber(record, ["bytes", "sizeBytes"]);
  return {
    ...(alias ? { alias } : {}),
    createdAt: createdAt ?? new Date().toISOString(),
    ...(expiresAt ? { expiresAt } : {}),
    ...(fileCount !== undefined ? { fileCount } : {}),
    id,
    kind,
    ...(mediaType ? { mediaType } : {}),
    ...(sizeBytes !== undefined ? { sizeBytes } : {}),
    title,
    url,
    ...(version ? { version } : {}),
  };
}

function deliverablesForTurn(events: readonly SessionStreamEvent[], turnId: string | undefined, callIds: ReadonlySet<string>): readonly AgentSessionDeliverable[] {
  if (!turnId || !callIds.size) return [];
  const deliverables = new Map<string, AgentSessionDeliverable>();
  for (const event of events) {
    if (event.type !== "call.settled" || eventTurnId(event) !== turnId || event.data.outcome !== "completed" || !callIds.has(event.data.callId)) continue;
    const requested = events.find((candidate) => candidate.type === "call.requested" && candidate.data.callId === event.data.callId);
    if (requested?.type !== "call.requested") continue;
    const normalized = normalizeToolName(requested.data.capability.name);
    const kind = ["publish_preview", "website_preview"].includes(normalized)
      ? "website-preview"
      : ["publish_artifact", "artifact_publish"].includes(normalized)
        ? "artifact"
        : undefined;
    if (!kind) continue;
    const deliverable = publishedDeliverable(event.data.output, kind, firstUrl(event.data.output));
    if (deliverable) deliverables.set(`${deliverable.kind}:${deliverable.id}`, deliverable);
  }
  return [...deliverables.values()];
}

function PublishedDeliverableCard({ deliverable, locale }: { readonly deliverable: AgentSessionDeliverable; readonly locale: AgentLocale }) {
  const openDeliverable = useContext(DeliverableOpenContext);
  return <ArtifactCard
    aria-label={`${locale === "zh-CN" ? "打开" : "Open"} ${deliverable.title}`}
    disabled={deliverableExpired(deliverable)}
    icon={deliverable.kind === "website-preview" ? <MonitorIcon className="size-4" /> : undefined}
    meta={publishedDeliverableMeta(deliverable, locale)}
    onClick={() => openDeliverable ? openDeliverable(deliverable) : window.open(deliverable.url, "_blank", "noopener,noreferrer")}
    title={deliverable.alias ?? deliverable.title}
  />;
}

function publishedDeliverableMeta(deliverable: AgentSessionDeliverable, locale: AgentLocale): string {
  const title = deliverable.alias && deliverable.title !== deliverable.alias ? deliverable.title : undefined;
  const version = publicationVersionLabel(deliverable.version);
  const kind = deliverable.kind === "website-preview"
    ? localize(locale, "Website preview", "网站预览")
    : localize(locale, "Published artifact", "发布资产");
  const fileCount = deliverable.fileCount ? `${deliverable.fileCount} ${localize(locale, "files", "个文件")}` : undefined;
  return [kind, deliverableExpired(deliverable) ? localize(locale, "Expired", "已过期") : undefined, version, title, fileCount, deliverable.mediaType, formatBytes(deliverable.sizeBytes)].filter(Boolean).join(" · ");
}

function toolPatch(part: EveToolPart, _events: readonly SessionStreamEvent[] = []): string | undefined {
  if (!["apply_patch", "patch_file"].includes(normalizeToolName(part.name))) return undefined;
  return patchFromValue(part.input) ?? patchFromValue(part.output) ?? patchFromValue(toolInput(part)) ?? partialPatchFromText(part.inputText);
}

function patchFromValue(value: unknown): string | undefined {
  if (typeof value === "string") return displayablePatch(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const patch = record.patch ?? record.diff;
  return typeof patch === "string" ? displayablePatch(patch) : undefined;
}

function displayablePatch(value: string): string | undefined {
  if (looksLikeUnifiedDiff(value)) return value;
  return codexPatchToUnifiedDiff(value);
}

/**
 * Provider tool arguments arrive as JSON fragments. During input streaming the
 * JSON envelope is intentionally incomplete, so parse the completed value
 * when possible and otherwise recover the patch string without waiting for a
 * closing brace or `*** End Patch` marker.
 */
function partialPatchFromText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const direct = displayablePatch(value);
  if (direct) return direct;
  try {
    const parsed = JSON.parse(value) as unknown;
    const complete = patchFromValue(parsed);
    if (complete) return complete;
  } catch {
    // The provider is still streaming the JSON envelope.
  }
  const match = value.match(/"(?:patch|diff)"\s*:\s*"((?:\\.|[^"\\])*)/u);
  if (!match?.[1]) return undefined;
  let patchText: string;
  try {
    patchText = JSON.parse(`"${match[1]}"`) as string;
  } catch {
    return undefined;
  }
  return codexPatchToUnifiedDiff(patchText, true) ?? displayablePatch(patchText);
}

function looksLikeUnifiedDiff(value: string): boolean {
  return /^(?:diff --git |--- )/m.test(value) && /^\+\+\+ /m.test(value) && /^@@ /m.test(value);
}

/** Convert the model-facing Codex patch envelope into a display-only unified diff. */
function codexPatchToUnifiedDiff(value: string, allowPartial = false): string | undefined {
  const lines = value.replace(/\r\n?/gu, "\n").split("\n");
  const begin = lines.findIndex((line) => line.trim() === "*** Begin Patch");
  const end = lines.findIndex((line, index) => index > begin && line.trim() === "*** End Patch");
  if (begin < 0 || (!allowPartial && end < 0)) return undefined;
  const stop = end >= 0 ? end : lines.length;
  const sections: string[] = [];
  for (let index = begin + 1; index < stop;) {
    if (!lines[index]?.trim()) {
      index += 1;
      continue;
    }
    const directive = /^\*\*\* (Add|Update|Delete) File:\s*(.+?)\s*$/u.exec(lines[index]!);
    if (!directive) {
      if (allowPartial && sections.length > 0) break;
      return undefined;
    }
    const operation = directive[1]!;
    const sourcePath = directive[2]!;
    index += 1;
    let destinationPath = sourcePath;
    if (operation === "Update") {
      const move = /^\*\*\* Move to:\s*(.+?)\s*$/u.exec(lines[index] ?? "");
      if (move) {
        destinationPath = move[1]!;
        index += 1;
      }
    }
    const body: string[] = [];
    while (index < stop && !lines[index]!.startsWith("*** ")) {
      body.push(lines[index]!);
      index += 1;
    }
    // The /dev/null side is useful to a patch parser but is not meaningful to
    // end users. Keep the operation semantics in the tool title and show only
    // the human-readable workspace path in the diff header.
    const displaySourcePath = operation === "Add" ? destinationPath : sourcePath;
    const displayDestinationPath = operation === "Delete" ? sourcePath : destinationPath;
    const oldName = displaySourcePath;
    const newName = displayDestinationPath;
    const hunks = operation === "Add"
      ? addFileHunk(body)
      : operation === "Delete"
        ? []
        : normalizeCodexHunks(body);
    sections.push([
      `diff --git a/${sourcePath} b/${destinationPath}`,
      `--- ${oldName}`,
      `+++ ${newName}`,
      ...hunks,
    ].join("\n"));
  }
  return sections.length > 0 ? sections.join("\n") : undefined;
}

function addFileHunk(lines: readonly string[]): readonly string[] {
  const additions = lines.filter((line) => line.startsWith("+"));
  return additions.length > 0
    ? [`@@ -0,0 +1,${additions.length} @@`, ...additions]
    : [];
}

function normalizeCodexHunks(lines: readonly string[]): readonly string[] {
  if (lines.length === 0) return [];
  const hunkStarts = lines.flatMap((line, index) => line.startsWith("@@") ? [index] : []);
  if (hunkStarts.length === 0) return normalizedHunk(lines, 1, 1);
  const normalized: string[] = [];
  let fallbackOldStart = 1;
  let fallbackNewStart = 1;
  for (let hunkIndex = 0; hunkIndex < hunkStarts.length; hunkIndex += 1) {
    const start = hunkStarts[hunkIndex]!;
    const end = hunkStarts[hunkIndex + 1] ?? lines.length;
    const header = lines[start]!;
    const body = lines.slice(start + 1, end);
    if (/^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/u.test(header)) {
      normalized.push(header, ...body);
    } else {
      normalized.push(...normalizedHunk(body, fallbackOldStart, fallbackNewStart, header.slice(2).trim()));
    }
    fallbackOldStart += body.filter((line) => line.startsWith(" ") || line.startsWith("-")).length;
    fallbackNewStart += body.filter((line) => line.startsWith(" ") || line.startsWith("+")).length;
  }
  return normalized;
}

function normalizedHunk(lines: readonly string[], oldStart: number, newStart: number, suffix = ""): readonly string[] {
  const body = lines.filter((line) => /^(?: |\+|-|\\)/u.test(line));
  const oldCount = body.filter((line) => line.startsWith(" ") || line.startsWith("-")).length;
  const newCount = body.filter((line) => line.startsWith(" ") || line.startsWith("+")).length;
  const trailer = suffix ? ` ${suffix}` : "";
  return [`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@${trailer}`, ...body];
}

function SubagentProgress({
  events,
  locale,
  onOpenSubagent,
  part,
}: {
  readonly events: readonly SessionStreamEvent[];
  readonly locale: AgentLocale;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly part: EveToolPart;
}) {
  const subagents = useContext(AgentSubagentsContext);
  const presentation = presentSubagentCall(events, part.callId, subagents);
  const elapsedSeconds = useElapsedSeconds(presentation.startedAt, presentation.endedAt);
  const isActive = presentation.status === "running" || presentation.status === "starting";
  const title = presentation.status === "completed"
    ? localize(locale, "Sub-agent finished and returned its result to the parent Agent", "子代理已完成，结果已返回父 Agent")
    : presentation.status === "cancelled"
      ? localize(locale, "Sub-agent stopped", "子代理已停止")
    : presentation.status === "failed"
      ? localize(locale, "Sub-agent failed and returned control to the parent Agent", "子代理执行失败，控制权已返回父 Agent")
      : presentation.status === "running" && elapsedSeconds >= 45
        ? localize(locale, "Sub-agent is still working; the parent Agent will resume automatically", "子代理仍在执行；完成后父 Agent 会自动继续")
        : presentation.status === "running"
          ? localize(locale, "Sub-agent is working independently", "子代理正在独立执行")
          : localize(locale, "Starting the delegated task", "正在启动委派任务");

  return (
    <div
      className={cn(
        "flex items-start gap-3 py-1.5 text-sm",
        presentation.status === "failed"
          ? "text-destructive"
          : "text-foreground",
      )}
      role={isActive ? "status" : undefined}
    >
      {isActive ? (
        <LoaderCircleIcon className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground" />
      ) : presentation.status === "completed" ? (
        <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
      ) : presentation.status === "cancelled" ? (
        <CircleStopIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      ) : (
        <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-foreground">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          <NetworkIcon className="mr-1 inline size-3" />
          {presentation.name === "agent"
            ? localize(locale, "Works in the parent Agent workspace.", "在父 Agent 的工作区中执行。")
            : localize(locale, "Runs in its own isolated workspace.", "在独立隔离的工作区中执行。")}
        </p>
        {presentation.childSessionId && onOpenSubagent ? (
          <Button
            className="mt-2 h-7 px-2 text-xs"
            onClick={() => onOpenSubagent(presentation.childSessionId!)}
            size="sm"
            variant="outline"
          >
            <NetworkIcon className="size-3.5" />
            {localize(
              locale,
              `Open ${presentation.name === "agent" ? "sub-agent" : presentation.name ?? "sub-agent"} session`,
              `打开${presentation.name && presentation.name !== "agent" ? ` ${presentation.name}` : "子代理"}会话`,
            )}
          </Button>
        ) : null}
      </div>
      {presentation.startedAt ? (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
          {formatDuration(elapsedSeconds)}
        </span>
      ) : null}
    </div>
  );
}

function ExecutionGroup({
  children,
  collapseWhenSettled,
  fallbackStartedAt,
  hasExecutionGroup,
  locale,
  task,
}: {
  readonly children: React.ReactNode;
  readonly collapseWhenSettled: boolean;
  readonly fallbackStartedAt?: number;
  readonly hasExecutionGroup: boolean;
  readonly locale: AgentLocale;
  readonly task: AgentTurnPresentation;
}) {
  const isActive = task.status === "running" || task.status === "waiting";
  const hasFinalDelivery = task.status === "completed" && collapseWhenSettled;
  const [open, setOpen] = useState(!hasFinalDelivery);
  const previousStatus = useRef(task.status);
  const previousFinalDelivery = useRef(hasFinalDelivery);
  const executionRef = useRef<HTMLDivElement>(null);
  const lockScroll = useScrollLock(executionRef, 200);
  const startedAt = task.startedAt ?? fallbackStartedAt;
  const elapsedSeconds = useElapsedSeconds(startedAt, task.endedAt);

  useEffect(() => {
    const wasActive = previousStatus.current === "running" || previousStatus.current === "waiting";
    const finalDeliveryArrived = !previousFinalDelivery.current && hasFinalDelivery;
    if (task.status === "waiting") setOpen(true);
    else if (finalDeliveryArrived || wasActive && hasFinalDelivery) setOpen(false);
    else if (wasActive && !isActive) setOpen(true);
    previousStatus.current = task.status;
    previousFinalDelivery.current = hasFinalDelivery;
  }, [hasFinalDelivery, isActive, task.status]);

  return (
    <Collapsible
      className="group/execution w-full"
      onOpenChange={(nextOpen) => {
        lockScroll();
        setOpen(nextOpen);
      }}
      open={!hasExecutionGroup || open}
      ref={executionRef}
    >
      {hasExecutionGroup ? (
        <CollapsibleTrigger asChild>
          <button
            className="flex w-full items-center gap-1.5 border-b border-border/60 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:text-foreground"
            type="button"
          >
            <span>{executionLabel(locale, task)}</span>
            {startedAt && elapsedSeconds > 0 ? <span className="tabular-nums">{formatDuration(elapsedSeconds)}</span> : null}
            <ChevronDownIcon className="size-3.5 transition-transform group-data-[state=open]/execution:rotate-180" />
          </button>
        </CollapsibleTrigger>
      ) : null}
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-out data-[state=open]:animate-in">
        <div className={hasExecutionGroup ? "mt-2 space-y-3 pt-2" : "space-y-3"}>
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function hasLaterFinalDelivery(events: readonly SessionStreamEvent[], turnId: string | undefined): boolean {
  return Boolean(turnId && events.some((event) => event.type === "content.completed" && event.data.kind === "text" && event.data.phase === "reply" && eventTurnId(event) === turnId && typeof event.data.value === "string" && event.data.value.trim()));
}

function CopyResponseAction({ locale, text }: { readonly locale: AgentLocale; readonly text: string }) {
  const [copied, setCopied] = useState(false);
  const timeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timeout.current), []);

  return (
    <MessageActions>
      <MessageAction
        label={localize(locale, "Copy response", "复制回复")}
        onClick={() => {
          void copyText(text).then(() => {
            setCopied(true);
            window.clearTimeout(timeout.current);
            timeout.current = window.setTimeout(() => setCopied(false), 1_500);
          });
        }}
        tooltip={localize(locale, copied ? "Copied" : "Copy response", copied ? "已复制" : "复制回复")}
      >
        {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
      </MessageAction>
    </MessageActions>
  );
}

function useElapsedSeconds(startedAt: number | undefined, endedAt: number | undefined): number {
  const stoppedAt = useContext(InterruptedMessageContext);
  endedAt ??= stoppedAt;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!startedAt || endedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [endedAt, startedAt]);
  if (!startedAt) return 0;
  return Math.max(0, Math.floor(((endedAt ?? now) - startedAt) / 1_000));
}

function executionLabel(locale: AgentLocale, task: AgentTurnPresentation): string {
  if (task.status === "running") return localize(locale, "Working", "正在处理");
  if (task.status === "waiting") {
    return task.waitingFor === "approval"
      ? localize(locale, "Waiting for approval", "等待批准")
      : localize(locale, "Waiting for confirmation", "等待确认");
  }
  if (task.status === "completed") return localize(locale, "Worked for", "已处理完成");
  if (task.status === "cancelled") return localize(locale, "Stopped after", "已停止");
  return localize(locale, "Failed after", "执行失败");
}

function formatDuration(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function lastText(parts: readonly EveMessagePart[]): string | undefined {
  const part = [...parts].reverse().find((candidate) => candidate.type === "text");
  return part?.type === "text" ? part.text : undefined;
}

function AttachmentPart({ locale, part }: { readonly locale: AgentLocale; readonly part: EveFilePart }) {
  const label = part.filename ?? localize(locale, "Attachment", "附件");
  const detail = [part.mediaType, formatBytes(part.size)].filter(Boolean).join(" - ");
  const isImage = part.mediaType.startsWith("image/") && part.url !== undefined;
  const { url: previewUrl } = useAssetPreview(isImage ? part.url : undefined);
  const download = useAssetDownload(part.url, label);
  const Icon = isImage ? ImageIcon : FileIcon;
  const [previewOpen, setPreviewOpen] = useState(false);
  return (
    <>
      <Attachment className="max-w-sm" size="default" state="done">
        <AttachmentMedia variant={isImage ? "image" : "icon"}>
          {isImage && previewUrl ? <img alt={label} src={previewUrl} /> : <Icon className="size-4" />}
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>{label}</AttachmentTitle>
          {detail ? <AttachmentDescription>{detail}</AttachmentDescription> : null}
        </AttachmentContent>
        {isImage && previewUrl ? (
          <AttachmentAction aria-label={localize(locale, "Preview image", "预览图片")} onClick={() => setPreviewOpen(true)} title={localize(locale, "Preview image", "预览图片")}>
            <ImageIcon className="size-3.5" />
          </AttachmentAction>
        ) : !isImage && part.url ? (
          <AttachmentAction aria-label={localize(locale, "Download attachment", "下载附件")} disabled={download.loading} onClick={() => void download.download()} title={localize(locale, "Download attachment", "下载附件")}>
            <ExternalLinkIcon className="size-3.5" />
          </AttachmentAction>
        ) : null}
      </Attachment>
      {download.error ? <p className="text-sm text-destructive" role="alert">{download.error}</p> : null}
      {previewOpen && previewUrl ? (
        <button className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/70 p-6" onClick={() => setPreviewOpen(false)} type="button">
          <img alt={label} className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-2xl" src={previewUrl} />
        </button>
      ) : null}
    </>
  );
}

function AuthorizationPrompt({ locale, part }: { readonly locale: AgentLocale; readonly part: EveInteractionPart }) {
  const signIn = part.request.signIn;
  const name = signIn?.displayName ?? signIn?.name ?? "";
  const ended = part.status === "settled";
  return <section className="space-y-3 rounded-md border p-3">
    <p className="font-medium text-sm">{ended && part.outcome ? `${name}: ${signInEnding(part.outcome)}` : localize(locale, `Connect ${name}`, `连接 ${name}`)}</p>
    <p className="text-muted-foreground text-sm">{signIn?.instructions ?? part.request.prompt}</p>
    {!ended && signIn?.userCode ? <code>{signIn.userCode}</code> : null}
    {!ended && signIn?.url ? <Button asChild size="sm"><a href={signIn.url} rel="noreferrer" target="_blank"><ExternalLinkIcon className="size-4" />{localize(locale, "Sign in", "登录")}</a></Button> : null}
  </section>;
}

function formatBytes(size: number | undefined): string | undefined {
  if (size === undefined) {
    return undefined;
  }
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function InputRequestCard({
  canRespond,
  closed,
  events,
  locale,
  onClose,
  onInputResponses,
  part,
}: {
  readonly canRespond: boolean;
  readonly closed: boolean;
  readonly events: readonly SessionStreamEvent[];
  readonly locale: AgentLocale;
  readonly onClose: (requestId: string) => void;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly part: EveToolPart | EveInteractionPart;
}) {
  const interaction = part.type === "tool" ? part.interaction : part;
  const inputRequest = interaction?.request;
  if (!inputRequest || !interaction) {
    return null;
  }

  const inputResponse = interaction.answer;
  const selectedOption = inputRequest.options?.find(
    (option) => option.id === inputResponse?.optionId,
  );

  const isQuestion = inputRequest.kind === "question";
  const isApproval = inputRequest.kind === "approval";
  const acceptsFreeform = isQuestion && (inputRequest.allowFreeform === true || !inputRequest.options?.length);
  const Icon = isQuestion ? MessageCircleQuestionIcon : isApproval ? ShieldCheckIcon : CircleStopIcon;
  const eyebrow = isQuestion
    ? localize(locale, "Agent question", "Agent 需要确认")
    : isApproval
      ? localize(
          locale,
          `Approve tool call: ${approvalToolName(part.type === "tool" ? part.name : interaction.call?.name ?? "", locale)}`,
          `批准工具调用：${approvalToolName(part.type === "tool" ? part.name : interaction.call?.name ?? "", locale)}`,
        )
      : localize(locale, "Session limit reached", "已达到会话限制");

  const choices = inputRequest.options ?? [];
  const multipleSelection = isQuestion && part.type === "tool" && asRecord(part.input)?.multiple === true;

  const settled = interaction.status === "settled" || Boolean(inputResponse) || closed;
  const [open, setOpen] = useState(!settled);
  useEffect(() => {
    if (settled) setOpen(false);
  }, [settled]);
  if (isApproval && !settled) return null;
  const status = closed
    ? localize(locale, "Closed", "已关闭")
    : inputResponse
      ? localize(locale, "Responded", "已回复")
      : isQuestion
        ? localize(locale, "Waiting for confirmation", "等待确认")
        : undefined;

  return (
    <Collapsible className={cn("my-1 max-w-full transition-[width] duration-200", open ? "w-full max-w-xl" : "w-fit")} onOpenChange={setOpen} open={open}>
      <section className="rounded-xl border border-border/70 bg-background px-3.5 py-3" data-input-request-kind={inputRequest.kind}>
        <div className="flex items-start gap-2.5">
          <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <CollapsibleTrigger asChild>
                <button className="group/request flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-medium text-muted-foreground hover:text-foreground" type="button">
                  <span className="truncate">{eyebrow}</span>
                  {status ? <span className="shrink-0 font-normal text-muted-foreground/80">· {status}</span> : null}
                  <ChevronDownIcon className="size-3.5 shrink-0 transition-transform group-data-[state=open]/request:rotate-180" />
                </button>
              </CollapsibleTrigger>
              {!inputResponse && !closed && isQuestion ? <Button className="h-6 shrink-0 px-2 text-xs" onClick={() => onClose(interaction.interactionId)} size="sm" type="button" variant="ghost">{localize(locale, "Close", "关闭")}</Button> : null}
            </div>
            <CollapsibleContent className="overflow-hidden">
              <p className="mt-1 text-sm leading-6 text-foreground">{inputRequest.prompt}</p>
              {isApproval && part.type === "tool" ? <ApprovalActionPreview events={events} locale={locale} part={part} /> : null}
              {settled ? (
                <InputRequestReview
                  closed={closed}
                  inputResponse={inputResponse}
                  locale={locale}
                  multipleSelection={multipleSelection}
                  options={choices}
                  selectedOptionId={selectedOption?.id}
                />
              ) : isApproval ? (
                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  {localize(locale, "Respond using the approval controls below.", "请使用下方批准控件继续。")}
                </p>
              ) : (
                <QuestionnaireResponseForm
                  acceptsFreeform={acceptsFreeform}
                  canRespond={canRespond}
                  locale={locale}
                  multipleSelection={multipleSelection}
                  onInputResponses={onInputResponses}
                  options={choices}
                  prompt={inputRequest.prompt}
                  requestId={interaction.interactionId}
                />
              )}
            </CollapsibleContent>
          </div>
        </div>
      </section>
    </Collapsible>
  );
}

function approvalToolName(toolName: string, locale: AgentLocale): string {
  const normalized = normalizeToolName(toolName);
  if (["bash", "shell", "terminal", "exec_command"].includes(normalized)) return localize(locale, "Terminal command", "终端命令");
  if (["apply_patch", "patch_file", "write_file", "edit_file"].includes(normalized)) return localize(locale, "File change", "文件变更");
  if (["web_fetch", "fetch_url", "web_search", "search_web"].includes(normalized)) return localize(locale, "Network access", "网络访问");
  return toolName;
}

function ApprovalActionPreview({
  events,
  locale,
  part,
}: {
  readonly events: readonly SessionStreamEvent[];
  readonly locale: AgentLocale;
  readonly part: EveToolPart;
}) {
  const normalized = normalizeToolName(part.name);
  const input = asRecord(part.input);
  if (["bash", "shell", "terminal", "exec_command"].includes(normalized)) {
    return (
      <div className="mt-3">
        <ShellToolContent
          command={firstString(input, ["command", "cmd"])}
          locale={locale}
          output={undefined}
          running={false}
        />
      </div>
    );
  }
  if (isFileMutationTool(part)) {
    const patch = toolPatch(part, events);
    const change = toolFileChange(part, events);
    if (patch) {
      return <div className="mt-3" data-tool-view="approval-diff"><DiffViewer contentClassName="max-h-56 overflow-auto" patch={patch} showIcon size="sm" variant="muted" /></div>;
    }
    if (change) {
      return (
        <div className="mt-3" data-tool-view="approval-diff">
          <DiffViewer
            contentClassName="max-h-56 overflow-auto"
            newFile={{ content: change.newContent, name: change.path }}
            oldFile={{ content: change.oldContent, name: change.path }}
            showIcon
            size="sm"
            variant="muted"
          />
        </div>
      );
    }
  }
  return (
    <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 px-3 py-2.5 text-xs text-foreground" data-tool-view="approval-input">
      {safeStringify(part.input)}
    </pre>
  );
}

function InputRequestReview({
  closed,
  inputResponse,
  locale,
  multipleSelection,
  options,
  selectedOptionId,
}: {
  readonly closed: boolean;
  readonly inputResponse?: Answer;
  readonly locale: AgentLocale;
  readonly multipleSelection: boolean;
  readonly options: readonly { readonly description?: string; readonly id: string; readonly label: string }[];
  readonly selectedOptionId?: string;
}) {
  const decodedAnswer = multipleSelection && inputResponse?.text
    ? parseMultiSelectAnswer(inputResponse.text)
    : undefined;
  const selectedOptionIds = new Set(decodedAnswer?.optionIds ?? (selectedOptionId ? [selectedOptionId] : []));
  const additionalText = decodedAnswer?.additionalText ?? inputResponse?.text?.trim();
  return (
    <div className="mt-3 space-y-2 text-sm" data-tool-view="input-review">
      <p className="text-xs text-muted-foreground">
        {closed
          ? localize(locale, "This question was closed. The details remain available for review.", "此问题已关闭，详细内容仍可回看。")
          : localize(locale, "Response", "回复")}
      </p>
      {options.length > 0 ? (
        <ul className="space-y-1.5" aria-label={localize(locale, "Options", "选项")}>
          {options.map((option) => (
            <li
              className={cn(
                "flex items-start gap-2 rounded-md bg-muted/40 px-2.5 py-2",
                selectedOptionIds.has(option.id) && "bg-accent/80 text-foreground",
              )}
              data-option-selected={selectedOptionIds.has(option.id) ? "true" : undefined}
              key={option.id}
            >
              <span className={cn(
                "mt-1 size-2 shrink-0 border border-muted-foreground/40",
                multipleSelection ? "rounded-[2px]" : "rounded-full",
                selectedOptionIds.has(option.id) && "border-primary bg-primary",
              )} />
              <span className="min-w-0">
                <span className="block font-medium">{option.label}</span>
                {option.description ? <span className="block text-xs leading-5 text-muted-foreground">{option.description}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="rounded-md bg-muted/40 px-2.5 py-2">
        <p className="text-xs text-muted-foreground">{localize(locale, "Additional information", "补充信息")}</p>
        <p className="mt-1 whitespace-pre-wrap break-words text-foreground">
          {additionalText || localize(locale, "No additional information provided.", "未提供补充信息。")}
        </p>
      </div>
    </div>
  );
}

const FREEFORM_OPTION_ID = "__open_agent_freeform__";

function QuestionnaireResponseForm({
  acceptsFreeform,
  canRespond,
  locale,
  multipleSelection,
  onInputResponses,
  options,
  prompt,
  requestId,
}: {
  readonly acceptsFreeform: boolean;
  readonly canRespond: boolean;
  readonly locale: AgentLocale;
  readonly multipleSelection: boolean;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly options: readonly { readonly description?: string; readonly id: string; readonly label: string; readonly style?: "danger" | "default" | "primary" }[];
  readonly prompt: string;
  readonly requestId: string;
}) {
  const [freeformText, setFreeformText] = useState("");
  const [selectedOptionIds, setSelectedOptionIds] = useState<readonly string[]>([]);
  const hasFreeformAnswer = acceptsFreeform && freeformText.trim().length > 0;
  const questionnaireItems = [{
    choices: [
      ...options.map((option) => ({ value: option.id })),
      ...(acceptsFreeform ? [{ value: FREEFORM_OPTION_ID }] : []),
    ],
    name: "response",
    required: true,
  }];

  return (
    <Questionnaire
      className="mt-3"
      items={questionnaireItems}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!canRespond) return;
        const text = freeformText.trim();
        if (multipleSelection) {
          if (selectedOptionIds.length === 0 && !text) return;
          void onInputResponses([{
            interactionId: requestId,
            text: encodeMultiSelectAnswer({ additionalText: text, optionIds: selectedOptionIds }),
          }]);
          return;
        }
        const selectedOptionId = selectedOptionIds[0];
        if (!selectedOptionId && !text) return;
        void onInputResponses([{
          ...(selectedOptionId ? { optionId: selectedOptionId } : {}),
          ...(text ? { text } : {}),
          interactionId: requestId,
        }]);
      }}
    >
      <QuestionnaireItem multiple={multipleSelection} name="response" required>
        <QuestionnaireTitle className="sr-only">{prompt}</QuestionnaireTitle>
        <QuestionnaireChoices>
          {multipleSelection && options.length > 0 ? (
            <p className="text-xs text-muted-foreground">{localize(locale, "Choose all that apply.", "可多选。")}</p>
          ) : null}
          {options.map((option) => (
            <QuestionnaireChoice
              checked={selectedOptionIds.includes(option.id)}
              className={option.style === "danger" ? "border-destructive/40 data-checked:bg-destructive/10" : option.style === "primary" ? "data-checked:border-primary/50" : undefined}
              disabled={!canRespond}
              key={option.id}
              multipleSelection={multipleSelection}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setSelectedOptionIds((current) => {
                  if (!multipleSelection) return checked ? [option.id] : [];
                  if (checked) return current.includes(option.id) ? current : [...current, option.id];
                  return current.filter((id) => id !== option.id);
                });
              }}
              value={option.id}
            >
              <span className={cn("min-w-0 break-words font-medium", option.style === "danger" && "text-destructive")}>{option.label}</span>
              {option.description ? <QuestionnaireChoiceDescription>{option.description}</QuestionnaireChoiceDescription> : null}
            </QuestionnaireChoice>
          ))}
          {acceptsFreeform ? (
            <>
              <QuestionnaireChoice checked={(multipleSelection || selectedOptionIds.length === 0) && hasFreeformAnswer} className="hidden" multipleSelection={multipleSelection} value={FREEFORM_OPTION_ID}>
                {localize(locale, "Freeform answer", "补充回答")}
              </QuestionnaireChoice>
              <textarea
                aria-label={options.length > 0 ? localize(locale, "Additional information", "补充信息") : localize(locale, "Answer", "回答")}
                className="min-h-20 w-full resize-y rounded-lg border border-border/70 bg-transparent px-3 py-2 text-sm leading-5 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canRespond}
                onChange={(event) => setFreeformText(event.currentTarget.value)}
                placeholder={options.length > 0 ? localize(locale, "Add context (optional)", "补充信息（可选）") : localize(locale, "Type your answer", "输入你的回答")}
                value={freeformText}
              />
            </>
          ) : null}
        </QuestionnaireChoices>
        <QuestionnaireError>{localize(locale, "Choose an option or add information to continue.", "请选择一个选项或补充信息后继续。")}</QuestionnaireError>
      </QuestionnaireItem>
      <div className="flex justify-end pt-1">
        <QuestionnaireSubmit disabled={!canRespond}>{localize(locale, "Confirm", "确认")}</QuestionnaireSubmit>
      </div>
    </Questionnaire>
  );
}

function TurnFailure({ events, failure, locale, turnId }: {
  readonly events: readonly SessionStreamEvent[];
  readonly failure: { readonly code: string; readonly message: string };
  readonly locale: AgentLocale;
  readonly turnId?: string;
}) {
  // A turn-level failure has no step anchor in older checkpoints. Only show a
  // retry row when Eve actually persisted retry events; a retryable-looking
  // error by itself is not evidence that a retry occurred.
  const latestRetryEvent = classifyAgentFailure(failure) === "input-budget" ? undefined
    : events.findLast((event) => event.type === "model.retried" && eventTurnId(event) === turnId);
  if (latestRetryEvent?.type === "model.retried") {
    const data = latestRetryEvent.data;
    return (
      <RetryStatus
        key={`turn-retry:${turnId}`}
        locale={locale}
        retry={{
          attempt: data.attempt + 1,
          error: failure.code === "MODEL_CALL_FAILED" ? failure : { ...failure, code: "MODEL_CALL_FAILED" },
          exhausted: true,

        }}
      />
    );
  }
  return (
    <Alert className="mt-2 py-2.5" data-agent-failure-alert variant="destructive">
      <XCircleIcon />
      <AlertTitle>{failureTitle(locale, failure)}</AlertTitle>
      <AlertDescription>
        <p>{failureSummary(locale, failure)}</p>
        {failure.code ? <code className="break-all text-xs">{failure.code}</code> : null}
      </AlertDescription>
    </Alert>
  );
}

function failureTitle(locale: AgentLocale, failure: { readonly code: string; readonly message: string }): string {
  switch (classifyAgentFailure(failure)) {
    case "input-budget": return localize(locale, "Input budget reached", "已达累计输入上限");
    case "network": return localize(locale, "Network error", "网络错误");
    case "timeout": return localize(locale, "Request timed out", "请求超时");
    case "provider": return localize(locale, "Model request failed", "模型请求失败");
    default: return localize(locale, "This turn failed", "本轮执行失败");
  }
}

function failureSummary(locale: AgentLocale, failure: AgentTurnFailure): string {
  const statusCode = failure.statusCode;
  const status = statusCode === undefined ? "" : ` (HTTP ${statusCode})`;
  switch (classifyAgentFailure(failure)) {
    case "input-budget": return localize(locale, "This turn stopped after reaching the host's cumulative model input limit.", "模型累计输入用量已达到宿主设置的上限，本轮执行已停止。");
    case "network": return localize(locale, `The connection failed${status}.`, `连接失败${status}。`);
    case "timeout": return localize(locale, `The request timed out${status}.`, `请求超时${status}。`);
    case "provider": return localize(locale, `The model request could not be completed${status}.`, `模型请求未完成${status}。`);
    default: return localize(locale, `The request could not be completed${status}.`, `请求未完成${status}。`);
  }
}

function retryTitle(locale: AgentLocale, failure: { readonly code: string; readonly message: string } | undefined): string {
  return localize(locale, "Retrying", "正在重试");
}

export function ContextCompactionNotices({ messages, notices }: {
  readonly messages: AgentMessages;
  readonly notices?: readonly ContextCompaction[];
}) {
  return notices?.map(({ id, status }) => (
    <div
      className="flex min-h-6 items-center gap-2 text-xs text-muted-foreground"
      data-agent-context-compaction={status}
      key={id}
      role="status"
    >
      {status === "running" ? (
        <LoaderCircleIcon aria-hidden="true" className="size-3.5 shrink-0 motion-safe:animate-spin" />
      ) : (
        <ShrinkIcon aria-hidden="true" className="size-3.5 shrink-0" />
      )}
      {messages.contextCompaction[status]}
    </div>
  ));
}

function localize(locale: AgentLocale, english: string, chinese: string): string {
  return locale === "zh-CN" ? chinese : english;
}

function toolStatusLabel(locale: AgentLocale, part: EveToolPart): string {
  if (isInterruptedToolPart(part)) return localize(locale, "Stopped", "已中断");
  if (part.state === "running" || part.state === "blocked") {
    return localize(locale, "Running", "运行中");
  }
  switch (part.state) {
    case "approval":
      return localize(locale, "Awaiting approval", "等待批准");
    case "requested":
      return localize(locale, "Running", "运行中");
    case "streaming":
      return localize(locale, "Pending", "准备中");
    case "completed":
      return localize(locale, "Completed", "已完成");
    case "rejected":
      return localize(locale, "Denied", "已拒绝");
    case "failed":
      return localize(locale, "Error", "错误");
    case "cancelled":
      return localize(locale, "Stopped", "已停止");
  }
}

function toolTitle(
  locale: AgentLocale,
  part: EveToolPart,
  events: readonly SessionStreamEvent[] = [],
  subagents: React.ContextType<typeof AgentSubagentsContext> = [],
): string {
  const kind = part.kind;
  if (kind === "skill") return localize(locale, "Loaded skill", "加载技能");
  if (kind === "agent") {
    const child = presentSubagentCall(events, part.callId, subagents);
    const label = child.nickname ?? (child.name !== "agent" ? child.name : undefined);
    return [localize(locale, "Sub-agent", "子代理"), label].filter(Boolean).join(" · ");
  }

  const normalized = part.name.toLocaleLowerCase().replaceAll("-", "_");
  if (normalized === "ask_question") return localize(locale, "Question", "确认问题");
  if (isFileMutationTool(part)) return fileMutationTitle(locale, part, events);
  const input = toolInput(part);
  if (["bash", "shell", "terminal", "exec_command"].includes(normalized)) {
    const command = firstString(input, ["command", "cmd"]);
    return [localize(locale, "Terminal command", "终端命令"), command].filter(Boolean).join(" ");
  }
  if (["publish_preview", "website_preview"].includes(normalized)) return localize(locale, "Published preview", "发布网站预览");
  if (["import_asset", "import_remote_asset", "remote_asset_import"].includes(normalized)) {
    const filename = firstString(input, ["filename", "url", "assetId"]);
    return [localize(locale, "Imported asset", "导入资产"), filename].filter(Boolean).join(" ");
  }
  if (["publish_artifact", "artifact_publish"].includes(normalized)) return localize(locale, "Published artifact", "发布产物");
  if (["record_checkpoint", "checkpoint"].includes(normalized)) return localize(locale, "Saved checkpoint", "保存检查点");
  if (["read_file", "read", "view_file"].includes(normalized)) {
    const path = firstString(input, ["path", "filePath", "file", "filename"]);
    return [localize(locale, "Read file", "读取文件"), path].filter(Boolean).join(" ");
  }
  if (isViewImageTool(normalized)) {
    const path = firstString(input, ["path"]);
    return [localize(locale, "Viewed image", "查看图片"), path].filter(Boolean).join(" ");
  }
  if (["glob", "find_files"].includes(normalized)) {
    const query = firstString(input, ["query", "pattern", "glob", "path"]);
    return [localize(locale, "Found files", "查找文件"), query].filter(Boolean).join(" ");
  }
  if (["grep", "search_files"].includes(normalized)) {
    const query = firstString(input, ["query", "pattern", "path"]);
    return [localize(locale, "Searched files", "搜索文件"), query].filter(Boolean).join(" ");
  }
  if (["web_search", "search_web", "search"].includes(normalized)) return localize(locale, "Searched the web", "搜索网页");
  if (["web_fetch", "fetch_url"].includes(normalized)) {
    const url = firstString(input, ["url"]);
    return [localize(locale, "Fetched webpage", "读取网页"), url].filter(Boolean).join(" ");
  }
  return part.name.replaceAll("_", " ");
}

function partKey(part: EveMessagePart, index: number): string {
  switch (part.type) {
    case "interaction":
      return `interaction:${part.interactionId}`;
    case "reasoning":
      return `reasoning:${part.stepIndex ?? "pending"}`;
    case "tool":
      return part.callId;
    default:
      return `${part.type}:${index}`;
  }
}
