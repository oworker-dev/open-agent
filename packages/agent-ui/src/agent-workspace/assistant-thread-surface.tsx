"use client";

import {
  ActionBarPrimitive,
  AttachmentPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  unstable_useMentionAdapter,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import type { Attachment as AssistantAttachment, CompleteAttachment } from "@assistant-ui/react";
import { LexicalComposerInput, type DirectiveChipProps } from "@assistant-ui/react-lexical";
import type { SessionStreamEvent } from "eve/client";
import { runs } from "eve/events";
import type { EveMessage } from "eve/react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  AtSignIcon,
  CheckIcon,
  CircleGaugeIcon,
  CircleXIcon,
  CopyIcon,
  ChevronDownIcon,
  DownloadIcon,
  FileIcon,
  LockKeyholeIcon,
  LoaderCircleIcon,
  PlusIcon,
  PencilIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SlashIcon,
  SquareIcon,
  WrenchIcon,
  WifiIcon,
  XIcon,
} from "lucide-react";
import { Component, memo, type FormEvent, type ReactNode, useContext, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ComposerTriggerPopover } from "../assistant-ui/composer-trigger-popover.js";
import { copyText } from "../assistant-ui/copy-text.js";
import { ContextDisplay } from "../assistant-ui/context-display.js";
import { DirectiveText } from "../assistant-ui/directive-text.js";
import { MarkdownText } from "../assistant-ui/markdown-text.js";
import { ModelSelector, type ModelOption } from "../assistant-ui/model-selector.js";
import { ToolFallback } from "../assistant-ui/tool-fallback.js";
import { TooltipIconButton } from "../assistant-ui/tooltip-icon-button.js";
import { Button } from "../ui/button.js";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert.js";
import { Attachment, AttachmentGroup } from "../ui/attachment.js";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog.js";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible.js";
import { cn } from "../utils.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu.js";
import { AgentMessage, ContextCompactionNotices, type AgentInputResponse } from "./agent-message.js";
import { placeContextCompactions, type ContextCompaction } from "./context-compaction.js";
import { classifyAgentFailure, isLocallyInterruptedMessage, presentAgentTurn, presentationSnapshot, type AgentTurnFailure } from "./turn-presentation.js";
import type { AgentAssetUpload, AgentComposerDraftRestore, AgentExecutionMode, AgentModelOption, AgentPromptMenuItem, AgentSessionDeliverable, AgentThreadPreferences } from "./contracts.js";
import type { AgentLocale, AgentMessages } from "./i18n.js";
import type { AgentUsageSummary } from "./usage.js";
import { useAssetDownload, useAssetText } from "./asset-preview.js";
import { useTaskScrollAnchor } from "./use-task-scroll-anchor.js";
import { receivedClientMessageId } from "./thread-storage.js";
import { AgentHistoryLoading } from "./history-loading.js";
import { AgentHostPresentationContext } from "./host-presentation.js";
import { AgentToolRenderersContext } from "./tool-renderers.js";
import { AttachmentFileIcon, AttachmentImagePreview } from "./attachment-preview.js";

export type AgentCancellationState = "idle" | "requested" | "cancelling";

export type AgentApprovalTakeover = import("./contracts.js").AgentApprovalRequest;

const NO_CLOSED_INPUTS: ReadonlySet<string> = new Set();
const AUTOMATIC_HISTORY_PAGE_LIMIT = 2;
const ignoreInput = () => undefined;

export function AssistantThreadSurface({
  assetUrl,
  approvalTakeover,
  cancellationState,
  closedInputRequestIds,
  commands,
  composerTop,
  composerHidden = false,
  draftStorageKey,
  draftRestore,
  events,
  eveMessages,
  fallbackStartedAt,
  historyHasMore = false,
  historyLoadError,
  historyLoading = false,
  historyNeedsMessages = false,
  historyStartIndex,
  inputDisabled,
  isBusy,
  isRestoring = false,
  scrollToBottomOnInitialize = true,
  scrollToBottomOnThreadSwitch = true,
  sessionId,
  sessionTerminal,
  sessionSettled,
  messageEditingAllowed,
  onCancel,
  locale,
  mentions,
  messages,
  models,
  onInputResponses,
  onCloseInputRequest,
  onDraftRestoreConsumed,
  onOpenDeliverable,
  onOpenSubagent,
  onLoadEarlier,
  onPreferencesChange,
  onRetryRuntimeError,
  preferences,
  reasoningLevels,
  runtimeError,
  runtimeFailure,
  runtimeRetry,
  usage,
  welcome,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly approvalTakeover?: AgentApprovalTakeover;
  readonly cancellationState: AgentCancellationState;
  readonly closedInputRequestIds: ReadonlySet<string>;
  readonly commands: readonly AgentPromptMenuItem[];
  readonly composerTop?: ReactNode;
  readonly composerHidden?: boolean;
  readonly draftStorageKey: string;
  readonly draftRestore?: AgentComposerDraftRestore;
  readonly events: readonly SessionStreamEvent[];
  readonly eveMessages: readonly EveMessage[];
  readonly fallbackStartedAt?: number;
  readonly historyHasMore?: boolean;
  readonly historyLoadError?: string;
  readonly historyLoading?: boolean;
  readonly historyNeedsMessages?: boolean;
  readonly historyStartIndex?: number;
  /** Locks the main composer without disabling assistant-ui's edit composer. */
  readonly inputDisabled?: boolean;
  readonly isBusy: boolean;
  readonly isRestoring?: boolean;
  /** Avoid assistant-ui's mount-time bottom scroll during an edit remount. */
  readonly scrollToBottomOnInitialize?: boolean;
  /** Avoid thread-switch scroll during an edit remount. */
  readonly scrollToBottomOnThreadSwitch?: boolean;
  /** True when Eve has durably completed or failed the current session. */
  readonly sessionTerminal?: boolean;
  readonly sessionId?: string;
  /** Authoritative Eve session boundary; overrides a stale local hook state. */
  readonly sessionSettled?: boolean;
  readonly messageEditingAllowed: boolean;
  readonly onCancel?: () => void;
  readonly locale: AgentLocale;
  readonly mentions: readonly AgentPromptMenuItem[];
  readonly messages: AgentMessages;
  readonly models: readonly AgentModelOption[];
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly onCloseInputRequest: (requestId: string) => void;
  readonly onDraftRestoreConsumed: (id: string) => void;
  readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly onLoadEarlier?: (beforeInsert: () => void) => void | Promise<void>;
  readonly onPreferencesChange: (preferences: AgentThreadPreferences) => void;
  readonly onRetryRuntimeError?: () => void;
  readonly preferences: AgentThreadPreferences;
  readonly reasoningLevels: readonly string[];
  readonly runtimeError?: string;
  readonly runtimeFailure?: AgentTurnFailure;
  readonly runtimeRetry?: {
    readonly attempt: number;
    readonly error: AgentTurnFailure;
    readonly exhausted?: boolean;
    readonly maximum: number;
  };
  readonly usage: AgentUsageSummary;
  readonly welcome?: import("./contracts.js").AgentWorkspaceWelcome;
}) {
  // Entering assistant-ui's edit composer changes the external message store
  // before our edit callback runs. Suppress mount/switch scrolling for that
  // handoff so the user's current viewport is not pulled to the bottom.
  const composerIsEditing = useAuiState((state) => state.thread.messages.some((message) => message.composer.isEditing));
  const runtimeDisabled = useAuiState((state) => state.thread.isDisabled);
  const renderedUserId = useAuiState((state) => state.thread.messages.findLast((message) => message.role === "user")?.id);
  const viewportRef = useRef<HTMLDivElement>(null);
  const historyRequestInFlightRef = useRef(false);
  const pendingHistoryAnchorRef = useRef<{
    readonly firstMessageId?: string;
    readonly messageId?: string;
    readonly messageOffsetTop?: number;
    readonly scrollHeight: number;
    readonly scrollTop: number;
    readonly startIndex: number;
  } | undefined>(undefined);
  const viewportScrollOnInitialize = scrollToBottomOnInitialize && !composerIsEditing;
  const viewportScrollOnThreadSwitch = scrollToBottomOnThreadSwitch && !composerIsEditing;
  const eveMessagesById = useMemo(
    () => new Map(eveMessages.map((message) => [message.id, message])),
    [eveMessages],
  );
  const lastAssistant = eveMessages.findLast((message) => message.role === "assistant");
  const lastAssistantMessageId = lastAssistant?.id;
  const liveTurnId = lastAssistant?.metadata?.turnId;
  const toolRenderers = useContext(AgentToolRenderersContext);
  const historyEvents = useHistoryEvents(events, isBusy ? liveTurnId : undefined);
  const compactions = useMemo(() => placeContextCompactions(events, eveMessages), [events, eveMessages]);
  const latestMessage = eveMessages.at(-1);
  const latestUserId = eveMessages.findLast((message) => message.role === "user")?.id;
  const latestUserReceipt = events.findLast((event) => event.type === "delivery.consumed"
    && latestUserId === `${event.data.deliveryId}:user`);
  // Eve replaces an optimistic user ID with its delivery ID. Keep scroll
  // intent attached to the submission across that receipt handoff.
  const userKey = latestUserReceipt?.type === "delivery.consumed"
    ? `${receivedClientMessageId(latestUserReceipt) ?? latestUserReceipt.data.deliveryId}:user`
    : latestUserId;
  const { contentRef, reserveRef, pauseBottomFollow, resumeBottomFollow } = useTaskScrollAnchor({
    hasExecutionGroup: latestMessage?.role === "assistant"
      && Boolean(presentAgentTurn(latestMessage, events, closedInputRequestIds)?.showExecutionGroup),
    isBusy,
    isEditing: composerIsEditing,
    isRestoring,
    renderedUserId,
    scrollOnInitialize: viewportScrollOnInitialize,
    scrollOnThreadSwitch: viewportScrollOnThreadSwitch,
    userId: latestUserId,
    userKey,
    viewportRef,
  });
  const canRespondToInputRequest = eveMessages.some((message) =>
    message.parts.some((part) =>
      (part.type === "tool" && part.interaction?.status === "open") || (part.type === "interaction" && part.status === "open"),
    ),
  );
  // Keep the edit affordance on the latest rendered user row only.
  const canEditLatest = messageEditingAllowed && !isBusy && !sessionTerminal && sessionSettled !== false;

  const loadEarlier = useCallback(() => {
    const viewport = viewportRef.current;
    if (
      !viewport || !historyHasMore || historyLoading ||
      historyRequestInFlightRef.current || !onLoadEarlier ||
      historyStartIndex === undefined
    ) return;
    historyRequestInFlightRef.current = true;
    void Promise.resolve()
      .then(() => onLoadEarlier(() => {
        pendingHistoryAnchorRef.current = undefined;
        const currentViewport = viewportRef.current;
        if (historyNeedsMessages || currentViewport !== viewport ||
            viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 1) return;
        const viewportTop = viewport.getBoundingClientRect().top;
        const messageRows = [...viewport.querySelectorAll<HTMLElement>("[data-message-id]")];
        const visibleMessage = messageRows.find((element) =>
          element.getBoundingClientRect().bottom > viewportTop,
        );
        pauseBottomFollow();
        pendingHistoryAnchorRef.current = {
          firstMessageId: messageRows[0]?.dataset.messageId,
          messageId: visibleMessage?.dataset.messageId,
          messageOffsetTop: visibleMessage ? visibleMessage.getBoundingClientRect().top - viewportTop : undefined,
          scrollHeight: viewport.scrollHeight,
          scrollTop: viewport.scrollTop,
          startIndex: historyStartIndex,
        };
      }))
      .catch(() => undefined)
      .finally(() => {
        historyRequestInFlightRef.current = false;
      });
  }, [historyHasMore, historyLoading, historyNeedsMessages, historyStartIndex, onLoadEarlier, pauseBottomFollow]);

  const automaticHistoryPages = useRef(new Set<number>());
  const incompleteHistory = historyNeedsMessages && historyHasMore && onLoadEarlier !== undefined;
  const autoLoadEarlier = incompleteHistory && !historyLoadError && historyStartIndex !== undefined &&
    automaticHistoryPages.current.size < AUTOMATIC_HISTORY_PAGE_LIMIT;
  useEffect(() => {
    if (!autoLoadEarlier || historyLoading || historyStartIndex === undefined ||
        automaticHistoryPages.current.has(historyStartIndex)) return;
    automaticHistoryPages.current.add(historyStartIndex);
    loadEarlier();
  }, [autoLoadEarlier, historyLoading, historyStartIndex, loadEarlier]);

  const handleViewportScroll = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport || viewport.scrollTop > 240 || incompleteHistory || historyLoadError) return;
    loadEarlier();
  }, [historyLoadError, incompleteHistory, loadEarlier]);

  useLayoutEffect(() => {
    const anchor = pendingHistoryAnchorRef.current;
    const viewport = viewportRef.current;
    if (!anchor || !viewport || historyStartIndex === undefined || historyStartIndex >= anchor.startIndex) return;
    let frameCount = 0;
    let frame: number | undefined;
    const restore = () => {
      const currentViewport = viewportRef.current;
      if (!currentViewport) return;
      const messageRows = [...currentViewport.querySelectorAll<HTMLElement>("[data-message-id]")];
      // The loading indicator, tools and streamed content can change height
      // before the prepended message rows have reached the DOM.
      if (messageRows.length > 0 && messageRows[0]?.dataset.messageId !== anchor.firstMessageId) {
        const currentMessage = messageRows.find((element) => element.dataset.messageId === anchor.messageId);
        if (currentMessage && anchor.messageOffsetTop !== undefined) {
          const nextOffsetTop = currentMessage.getBoundingClientRect().top - currentViewport.getBoundingClientRect().top;
          currentViewport.scrollTop += nextOffsetTop - anchor.messageOffsetTop;
        } else {
          currentViewport.scrollTop = anchor.scrollTop + (currentViewport.scrollHeight - anchor.scrollHeight);
        }
        pendingHistoryAnchorRef.current = undefined;
        return;
      }
      if (frameCount >= 8) {
        pendingHistoryAnchorRef.current = undefined;
      } else {
        frameCount += 1;
        frame = window.requestAnimationFrame(restore);
      }
    };
    frame = window.requestAnimationFrame(restore);
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [eveMessages.length, historyLoading, historyStartIndex]);

  return (
    <ThreadPrimitive.Root
      className="aui-root flex h-full min-h-0 flex-col bg-background"
      style={{ "--thread-max-width": "48rem" } as React.CSSProperties}
    >
      <ThreadPrimitive.Viewport
        aria-live="polite"
        autoScroll={false}
        scrollToBottomOnRunStart={false}
        onScroll={handleViewportScroll}
        ref={viewportRef}
        scrollToBottomOnInitialize={false}
        scrollToBottomOnThreadSwitch={false}
        turnAnchor="bottom"
        className="relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 pt-3 sm:px-4 sm:pt-4"
        data-slot="thread-viewport"
        role="log"
      >
        {(historyHasMore && onLoadEarlier) || historyLoadError ? (
          <div className="mx-auto flex w-full max-w-(--thread-max-width) flex-col items-center gap-2 py-4 text-sm text-muted-foreground">
            {historyLoading || autoLoadEarlier ? (
              <div className="flex items-center gap-2" data-agent-history-loading role="status">
                <LoaderCircleIcon className="size-4 animate-spin" />
                {messages.loadingEarlierHistory}
              </div>
            ) : (
              <>
                {historyLoadError ? <p role="alert">{historyLoadError}</p> : null}
                <Button onClick={loadEarlier} size="sm" type="button" variant="outline">
                  {historyLoadError ? messages.retryEarlierHistory : messages.loadEarlierHistory}
                </Button>
              </>
            )}
          </div>
        ) : null}
        <div ref={contentRef} className="mx-auto mb-14 flex w-full shrink-0 max-w-(--thread-max-width) flex-col gap-y-6 empty:hidden">
          <ThreadPrimitive.Messages>
            {({ message }) => {
              if (message.role === "user") {
                return (
                  <>
                    <ContextCompactionNotices messages={messages} notices={compactions.beforeUser.get(message.id)} />
                    {message.composer.isEditing ? <EditMessage messages={messages} />
                      : <UserMessage canEdit={canEditLatest && message.id === renderedUserId} messages={messages} />}
                    <ContextCompactionNotices messages={messages} notices={compactions.afterUser.get(message.id)} />
                  </>
                );
              }
              const row = eveMessagesById.get(message.id);
              const isLast = message.id === lastAssistantMessageId;
              // A terminal/retry error replaces the live thinking placeholder.
              const isStreaming = isBusy && !runtimeError && isLast;
              const historical = !toolRenderers && !isLast && canReuseHistory(row, liveTurnId);
              return (
                <AssistantMessage
                  assetUrl={assetUrl}
                  canRespond={!historical && !runtimeDisabled && (!isBusy || canRespondToInputRequest)}
                  closedInputRequestIds={historical ? NO_CLOSED_INPUTS : closedInputRequestIds}
                  contextCompactions={compactions.beforeReply.get(message.id)}
                  events={historical ? historyEvents : events}
                  fallbackStartedAt={fallbackStartedAt}
                  isStreaming={isStreaming}
                  locale={locale}
                  message={row}
                  messages={messages}
                  onCloseInputRequest={historical ? ignoreInput : onCloseInputRequest}
                  onInputResponses={historical ? ignoreInput : onInputResponses}
                  onOpenDeliverable={onOpenDeliverable}
                  onOpenSubagent={onOpenSubagent}
                  onRetryRuntimeError={isLast && runtimeError ? onRetryRuntimeError : undefined}
                  runtimeError={isLast ? runtimeError : undefined}
                  runtimeFailure={isLast ? runtimeFailure : undefined}
                  runtimeRetry={isLast ? runtimeRetry : undefined}
                  sessionId={sessionId}
                  historical={historical}
                />
              );
            }}
          </ThreadPrimitive.Messages>
          <ContextCompactionNotices messages={messages} notices={compactions.tail} />
          {runtimeError && !lastAssistantMessageId ? (
            <RuntimeErrorMessage
              locale={locale}
              message={runtimeError}
              messages={messages}
              onRetry={onRetryRuntimeError}
              failure={runtimeFailure}
              retry={runtimeRetry}
            />
          ) : null}
        </div>
        <div aria-hidden="true" className="shrink-0" data-slot="task-scroll-reserve" ref={reserveRef} />

        <ThreadPrimitive.Empty>
          {incompleteHistory ? null : isRestoring ? <AgentHistoryLoading locale={locale} /> : !isBusy && !runtimeError ? <AssistantEmptyState messages={messages} welcome={welcome} /> : null}
        </ThreadPrimitive.Empty>

        <ThreadPrimitive.ViewportFooter data-slot="thread-viewport-footer" className="sticky bottom-0 z-20 mx-auto mt-auto flex w-full shrink-0 max-w-(--thread-max-width) flex-col bg-background pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-0 sm:pb-4 md:pb-5">
          <ThreadPrimitive.ScrollToBottom asChild>
            <TooltipIconButton
              tooltip={locale === "zh-CN" ? "滚动到底部" : "Scroll to bottom"}
              onClick={resumeBottomFollow}
              className="absolute -top-9 left-1/2 z-10 size-8 -translate-x-1/2 rounded-full disabled:invisible"
              variant="outline"
            >
              <ArrowDownIcon className="size-4" />
            </TooltipIconButton>
          </ThreadPrimitive.ScrollToBottom>
          {composerHidden ? null : <AssistantComposer
            assetUrl={assetUrl}
            approvalTakeover={approvalTakeover}
            cancellationState={cancellationState}
            commands={commands}
            composerTop={composerTop}
            draftStorageKey={draftStorageKey}
            draftRestore={draftRestore}
            historyHasMore={historyHasMore}
            inputDisabled={inputDisabled}
            isBusy={isBusy}
            sessionSettled={sessionSettled}
            locale={locale}
            mentions={mentions}
            messages={messages}
            models={models}
            onPreferencesChange={onPreferencesChange}
            onInputResponses={onInputResponses}
            onCancel={onCancel}
            onDraftRestoreConsumed={onDraftRestoreConsumed}
            preferences={preferences}
            reasoningLevels={reasoningLevels}
            usage={usage}
          />}
        </ThreadPrimitive.ViewportFooter>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  );
}

function RuntimeErrorMessage({
  failure,
  locale,
  message,
  messages,
  onRetry,
  retry,
}: {
  readonly failure?: AgentTurnFailure;
  readonly locale: AgentLocale;
  readonly message: string;
  readonly messages: AgentMessages;
  readonly onRetry?: () => void;
  readonly retry?: {
    readonly attempt: number;
    readonly error: AgentTurnFailure;
    readonly exhausted?: boolean;
    readonly maximum: number;
  };
}) {
  const category = classifyAgentFailure(failure ?? { code: "", message });
  const transient = category !== "unknown";
  const title = retry?.exhausted
    ? messages.retryFailed
    : retry
      ? `${messages.retryingRequest} (${retry.attempt}/${retry.maximum})`
      : failure
        ? failureTitle(locale, failure)
        : locale === "zh-CN" ? "本轮执行失败" : messages.requestFailed;
  const detailFailure = retry?.error ?? failure ?? { code: "", message };
  if (retry && !retry.exhausted) {
    return (
      <Collapsible className="mx-auto w-full max-w-(--thread-max-width) text-sm text-muted-foreground" data-agent-retry defaultOpen={false}>
        <CollapsibleTrigger className="group/retry flex max-w-full items-center gap-2 px-1 py-1.5 text-left hover:text-foreground">
          <WifiIcon className="size-4 shrink-0" />
          <span>
            {title}
          </span>
          <ChevronDownIcon className="size-3.5 -rotate-90 transition-transform group-data-[state=open]/retry:rotate-0" />
        </CollapsibleTrigger>
        <CollapsibleContent className="overflow-hidden">
          <div className="ml-7 mt-1 max-w-full text-xs">
            <p className="break-words text-foreground">{failureSummary(locale, detailFailure)}</p>
            {detailFailure.code ? <code className="mt-1 block break-all text-muted-foreground">{detailFailure.code}</code> : null}
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  }
  return (
    <Alert className="mx-auto mt-2 w-full max-w-(--thread-max-width) py-2.5" data-agent-failure-alert data-agent-message-error variant="destructive">
      <CircleXIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{failureSummary(locale, detailFailure)}</p>
        {detailFailure.code ? <code className="break-all text-xs">{detailFailure.code}</code> : null}
        {!retry?.exhausted && !retry && !transient ? <p>{messages.requestPreserved}</p> : null}
        {onRetry ? (
          <Button className="mt-1 h-7 px-2.5 text-xs" onClick={onRetry} size="sm" variant="outline">
            <RotateCcwIcon className="size-3.5" />
            {messages.retry}
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

function failureTitle(locale: AgentLocale, failure: AgentTurnFailure): string {
  switch (classifyAgentFailure(failure)) {
    case "network": return locale === "zh-CN" ? "网络连接失败" : "Network connection failed";
    case "timeout": return locale === "zh-CN" ? "请求超时" : "Request timed out";
    case "provider": return locale === "zh-CN" ? "模型请求失败" : "Model request failed";
    default: return locale === "zh-CN" ? "本轮执行失败" : "This turn failed";
  }
}

function failureSummary(locale: AgentLocale, failure: AgentTurnFailure): string {
  const statusCode = failure.statusCode;
  const status = statusCode === undefined ? "" : ` (HTTP ${statusCode})`;
  switch (classifyAgentFailure(failure)) {
    case "network": return locale === "zh-CN" ? `连接失败${status}。` : `The connection failed${status}.`;
    case "timeout": return locale === "zh-CN" ? `请求超时${status}。` : `The request timed out${status}.`;
    case "provider": return locale === "zh-CN" ? `模型请求未完成${status}。` : `The model request could not be completed${status}.`;
    default: return locale === "zh-CN" ? `请求未完成${status}。` : `The request could not be completed${status}.`;
  }
}

const UserMessage = memo(function UserMessage({ canEdit, messages }: { readonly canEdit: boolean; readonly messages: AgentMessages }) {
  const [actionsVisible, setActionsVisible] = useState(false);
  return (
    <MessagePrimitive.Root
      className="group fade-in slide-in-from-bottom-1 animate-in mx-auto grid w-full max-w-(--thread-max-width) auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 duration-150 [&:where(>*)]:col-start-2"
    >
      <div className="col-start-2 ml-auto flex max-w-full flex-col items-end gap-3 empty:hidden" data-user-attachments>
        <div className="flex max-w-full flex-wrap justify-end gap-3 empty:hidden" data-user-image-attachments>
          <MessagePrimitive.Attachments>
            {({ attachment }) => isImageAttachment(attachment) ? <UserAttachment attachment={attachment} messages={messages} /> : null}
          </MessagePrimitive.Attachments>
        </div>
        <div className="flex max-w-full flex-wrap justify-end gap-2 empty:hidden" data-user-file-attachments>
          <MessagePrimitive.Attachments>
            {({ attachment }) => !isImageAttachment(attachment) ? <UserAttachment attachment={attachment} messages={messages} /> : null}
          </MessagePrimitive.Attachments>
        </div>
      </div>
      <div className="relative col-start-2 min-w-0">
        <div
          className="peer whitespace-pre-wrap rounded-xl bg-muted px-4 py-2 text-foreground wrap-anywhere empty:hidden"
          onClick={() => {
            if (window.matchMedia("(pointer: coarse)").matches) setActionsVisible((visible) => !visible);
          }}
        >
          <MessagePrimitive.Parts components={{ Text: DirectiveText }} />
        </div>
        <div className={cn("flex min-h-7.5 items-center justify-end gap-0.5 pt-1.5 transition-opacity peer-empty:hidden", actionsVisible ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100")}>
          <ActionBarPrimitive.Root className="flex items-center justify-end gap-0.5 text-muted-foreground">
            <ReliableCopyButton label={messages.copyResponse} />
            {canEdit ? (
              <ActionBarPrimitive.Edit asChild>
                <TooltipIconButton aria-label={messages.editMessage} className="text-muted-foreground hover:text-foreground" tooltip={messages.editMessage}>
                  <PencilIcon className="size-3.5" />
                </TooltipIconButton>
              </ActionBarPrimitive.Edit>
            ) : null}
          </ActionBarPrimitive.Root>
        </div>
      </div>
    </MessagePrimitive.Root>
  );
});

function isImageAttachment(attachment: AssistantAttachment): boolean {
  return attachment.contentType?.startsWith("image/") ?? attachment.type === "image";
}

function UserAttachment({ attachment, messages }: { readonly attachment: CompleteAttachment; readonly messages: AgentMessages }) {
  const isImage = isImageAttachment(attachment);
  const isTextPreviewable = isTextAssetPreviewable(attachment.contentType);
  const contentUrl = attachmentContentUrl(attachment);
  const [textPreviewOpen, setTextPreviewOpen] = useState(false);
  const textPreview = useAssetText(textPreviewOpen && isTextPreviewable ? contentUrl : undefined);
  const download = useAssetDownload(contentUrl, attachment.name);
  return (
    <>
      {isImage ? (
        <AttachmentImagePreview dismissLabel={messages.dismiss} label={`${messages.attachment}: ${attachment.name}`} name={attachment.name} retryLabel={messages.retry} source={contentUrl} />
      ) : (
        <Attachment className="h-10 min-w-0 max-w-full flex-nowrap rounded-full" data-attachment-kind="file" state="done">
          <button aria-label={`${messages.attachment}: ${attachment.name}`} className="flex h-full min-w-0 items-center gap-2 rounded-full px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" disabled={download.loading || !contentUrl} onClick={() => isTextPreviewable ? setTextPreviewOpen(true) : void download.download()} title={attachment.name} type="button">
            <AttachmentFileIcon filename={attachment.name} mediaType={attachment.contentType} />
            <span className="truncate font-medium">{attachment.name}</span>
          </button>
        </Attachment>
      )}
      {download.error ? <p className="text-xs text-destructive" role="alert">{download.error}</p> : null}
      {isTextPreviewable ? <Dialog open={textPreviewOpen} onOpenChange={setTextPreviewOpen}>
        <DialogContent className="grid max-h-[min(80vh,48rem)] max-w-3xl grid-rows-[auto_minmax(0,1fr)_auto]">
          <DialogHeader>
            <DialogTitle className="truncate pr-8">{attachment.name}</DialogTitle>
            <DialogDescription>{attachment.contentType ?? messages.attachment}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-auto rounded-md border bg-muted/20 p-3">
            {textPreview.error ? <p className="text-sm text-destructive" role="alert">{textPreview.error}</p>
              : textPreview.text !== undefined ? <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-5">{textPreview.text}</pre>
                : <p aria-live="polite" className="text-sm text-muted-foreground">{messages.loading}</p>}
          </div>
          <DialogFooter className="flex-row items-center justify-between sm:justify-between">
            <div className="min-w-0 flex-1 text-xs text-muted-foreground">
              {textPreview.truncated ? messages.previewTruncated : null}
              {textPreview.error ? <Button className="mt-1" onClick={textPreview.retry} size="sm" variant="ghost"><RotateCcwIcon className="size-3.5" />{messages.retry}</Button> : null}
            </div>
            <Button disabled={download.loading} onClick={() => void download.download()} size="sm"><DownloadIcon className="size-3.5" />{messages.downloadCompleteFile}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}
    </>
  );
}

function isTextAssetPreviewable(mediaType: string | undefined): boolean {
  const normalized = mediaType?.split(";", 1)[0]?.trim().toLowerCase();
  return Boolean(normalized && (
    ["text/plain", "text/html", "text/markdown", "text/csv", "text/tab-separated-values", "application/json", "application/x-ndjson", "application/yaml", "application/x-yaml"].includes(normalized)
  ));
}

function attachmentContentUrl(attachment: AssistantAttachment): string | undefined {
  for (const part of attachment.content ?? []) {
    const value = part.type === "file" ? part.data : part.type === "image" ? part.image : undefined;
    if (typeof value === "string") return value;
    const candidate: unknown = value;
    if (candidate instanceof URL) return candidate.toString();
  }
  return undefined;
}

type AssistantMessageProps = {
  readonly assetUrl?: (assetId: string) => string;
  readonly canRespond: boolean;
  readonly closedInputRequestIds: ReadonlySet<string>;
  readonly contextCompactions?: readonly ContextCompaction[];
  readonly events: readonly SessionStreamEvent[];
  readonly fallbackStartedAt?: number;
  readonly isStreaming: boolean;
  readonly locale: AgentLocale;
  readonly message?: EveMessage;
  readonly messages: AgentMessages;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly onCloseInputRequest: (requestId: string) => void;
  readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly onRetryRuntimeError?: () => void;
  readonly runtimeError?: string;
  readonly runtimeFailure?: AgentTurnFailure;
  readonly runtimeRetry?: {
    readonly attempt: number;
    readonly error: AgentTurnFailure;
    readonly exhausted?: boolean;
    readonly maximum: number;
  };
  readonly historical: boolean;
  readonly sessionId?: string;
};

const AssistantMessage = memo(function AssistantMessage({
  assetUrl,
  canRespond,
  closedInputRequestIds,
  contextCompactions,
  events,
  fallbackStartedAt,
  isStreaming,
  locale,
  message,
  messages,
  onInputResponses,
  onCloseInputRequest,
  onOpenDeliverable,
  onOpenSubagent,
  onRetryRuntimeError,
  runtimeError,
  runtimeFailure,
  runtimeRetry,
  sessionId,
}: AssistantMessageProps) {
  const task = message ? presentAgentTurn(message, events, closedInputRequestIds) : undefined;
  const copyableText = message
    ? task
      ? task.status === "completed" ? task.finalPart?.text.trim() : undefined
      : message.metadata?.status === "failed"
        ? undefined
        : message.parts
            .filter((part): part is Extract<typeof part, { type: "text" }> => part.type === "text")
            .map((part) => part.text)
            .join("\n")
            .trim() || undefined
    : undefined;
  return (
    <MessagePrimitive.Root className="group relative mx-auto w-full max-w-(--thread-max-width)">
      <div className="min-w-0 px-2 leading-relaxed text-foreground wrap-break-word">
        {message ? (
          <AgentMessage
            assetUrl={assetUrl}
            canRespond={canRespond}
            closedInputRequestIds={closedInputRequestIds}
            contextCompactions={contextCompactions}
            events={events}
            fallbackStartedAt={fallbackStartedAt}
            isStreaming={isStreaming}
            locale={locale}
            message={message}
            onInputResponses={onInputResponses}
            onCloseInputRequest={onCloseInputRequest}
            onOpenDeliverable={onOpenDeliverable}
            onOpenSubagent={onOpenSubagent}
            sessionId={sessionId}
            showCopyAction={false}
          />
        ) : (
          <MessagePrimitive.Parts components={{ Text: MarkdownText, tools: { Fallback: ToolFallback } }} />
        )}
        {runtimeError ? (
          <RuntimeErrorMessage
            failure={runtimeFailure}
            locale={locale}
            message={runtimeError}
            messages={messages}
            onRetry={onRetryRuntimeError}
            retry={runtimeRetry}
          />
        ) : null}
      </div>
      {!isStreaming && copyableText ? (
        <div className="-mb-7.5 ml-2 flex min-h-7.5 items-center pt-1.5">
          <ActionBarPrimitive.Root
            autohide="not-last"
            className="text-muted-foreground flex gap-1"
            hideWhenRunning
          >
            <ReliableCopyButton label={messages.copyResponse} text={copyableText} />
          </ActionBarPrimitive.Root>
        </div>
      ) : null}
    </MessagePrimitive.Root>
  );
}, (previous, current) => {
  if (!previous.historical || !current.historical) return false;
  const { message: before, ...previousProps } = previous;
  const { message: after, ...currentProps } = current;
  return Boolean(before && after && before.id === after.id &&
    shallowEqual(previousProps, currentProps) &&
    shallowEqual(before.metadata, after.metadata) &&
    before.parts.length === after.parts.length &&
    before.parts.every((part, index) => shallowEqual(part, after.parts[index])));
});

function shallowEqual(left: object | undefined, right: object | undefined): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) =>
    Object.hasOwn(right, key) && Object.is(left[key as keyof typeof left], right[key as keyof typeof right]),
  );
}

function canReuseHistory(message: EveMessage | undefined, liveTurnId: string | undefined): boolean {
  // A background call can still produce output after steering. Keep those
  // rows and any interaction controls connected to the latest events.
  return message?.metadata?.status === "complete" && message.metadata.turnId !== undefined &&
    message.metadata.turnId !== liveTurnId && !isLocallyInterruptedMessage(message) &&
    message.parts.every((part) => part.type !== "interaction" &&
      (part.type !== "tool" || !part.interaction && (
        part.state === "completed" || part.state === "failed" || part.state === "rejected" || part.state === "cancelled"
      )));
}

function useHistoryEvents(events: readonly SessionStreamEvent[], liveTurnId: string | undefined) {
  const history = useRef(events);
  return useMemo(() => {
    const end = events.findLastIndex((event) => event.type !== "call.input" && event.type !== "content.delta") + 1;
    if (liveTurnId && end < events.length) {
      const announced = new Set<string>();
      const liveRuns = new Set(runs(presentationSnapshot(events).view, { turnId: liveTurnId }).map((run) => run.runId));
      const lastFact = events[end - 1];
      // Reuse a shared prefix only while the suffix consists of previews
      // explicitly opened in the live turn. Replays, new facts and progress
      // from a background call all go through the full snapshot.
      const onlyLivePreviews = events.slice(end).every((event) => {
        if (event.type !== "call.input" && event.type !== "content.delta") return false;
        if (lastFact && event.meta.position.line === lastFact.meta.position.line) return false;
        if (event.scope?.turnId && event.scope.turnId !== liveTurnId) return false;
        const runId = event.scope?.runId;
        if (runId && !liveRuns.has(runId)) return false;
        const key = event.type === "call.input" ? `call:${event.data.callId}` : `part:${event.data.partId}`;
        if (runId) announced.add(key);
        return announced.has(key);
      });
      if (onlyLivePreviews) {
        const prefix = history.current;
        if (prefix.length === end && prefix.every((event, index) => event === events[index])) return prefix;
        history.current = events.slice(0, end);
        return history.current;
      }
    }
    history.current = events;
    return events;
  }, [events, liveTurnId]);
}

function ReliableCopyButton({ label, text }: { readonly label: string; readonly text?: string }) {
  const aui = useAui();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <TooltipIconButton
      aria-label={label}
      className="text-muted-foreground hover:bg-accent hover:text-foreground"
      type="button"
      tooltip={copied ? "Copied" : label}
      variant="ghost"
      onClick={() => {
        const copyValue = text ?? aui.message.getCopyText();
        void copyText(copyValue).then(() => {
          setCopied(true);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setCopied(false), 1_500);
        }).catch(() => setCopied(false));
      }}
    >
      {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
    </TooltipIconButton>
  );
}

function EditMessage({ messages }: { readonly messages: AgentMessages }) {
  const aui = useAui();
  const canSend = useAuiState((state) => state.composer.canSend);

  const resendFromHere = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSend) return;
    // Editing rewinds and reruns from this message. assistant-ui otherwise
    // treats unchanged content as a no-op and never calls the host onEdit.
    aui.composer.send({ startRun: true });
  };

  return (
    <MessagePrimitive.Root className="mx-auto w-full max-w-(--thread-max-width)" data-agent-edit-composer>
      <ComposerPrimitive.Root className="rounded-2xl bg-muted/70 px-4 py-3" onSubmit={resendFromHere}>
        <ComposerPrimitive.Input
          autoComplete="off"
          autoFocus
          className="min-h-12 w-full resize-none border-0 bg-transparent text-[15px] leading-6 outline-none"
          id="agent-edit-message"
          name="agent-edit-message"
        />
        <div className="mt-2 flex justify-end gap-2">
          <ComposerPrimitive.Cancel asChild>
            <Button className="h-7 bg-background px-2.5 text-xs" size="sm" variant="ghost">{messages.cancelEdit}</Button>
          </ComposerPrimitive.Cancel>
          <Button className="h-7 px-2.5 text-xs" disabled={!canSend} size="sm" type="submit">{messages.send}</Button>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

export function AssistantComposer({
  assetUrl,
  approvalTakeover,
  cancellationState,
  commands,
  composerTop,
  draftStorageKey,
  draftRestore,
  historyHasMore = false,
  inputDisabled = false,
  isBusy = false,
  sessionSettled = false,
  locale,
  mentions,
  messages,
  models,
  onPreferencesChange,
  onInputResponses,
  onCancel,
  onDraftRestoreConsumed,
  preferences,
  reasoningLevels,
  usage,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly approvalTakeover?: AgentApprovalTakeover;
  readonly cancellationState: AgentCancellationState;
  readonly commands: readonly AgentPromptMenuItem[];
  readonly composerTop?: ReactNode;
  readonly draftStorageKey: string;
  readonly draftRestore?: AgentComposerDraftRestore;
  readonly historyHasMore?: boolean;
  readonly inputDisabled?: boolean;
  readonly isBusy?: boolean;
  readonly sessionSettled?: boolean;
  readonly locale: AgentLocale;
  readonly mentions: readonly AgentPromptMenuItem[];
  readonly messages: AgentMessages;
  readonly models: readonly AgentModelOption[];
  readonly onPreferencesChange: (preferences: AgentThreadPreferences) => void;
  readonly onInputResponses: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly onCancel?: () => void;
  readonly onDraftRestoreConsumed: (id: string) => void;
  readonly preferences: AgentThreadPreferences;
  readonly reasoningLevels: readonly string[];
  readonly usage: AgentUsageSummary;
}) {
  const { composerPlaceholder, composerAttachment: AttachmentControl, composerModel: ModelControl } = useContext(AgentHostPresentationContext);
  const aui = useAui();
  const isRunning = useAuiState((state) => state.thread.isRunning);
  const composerIsEmpty = useAuiState((state) => state.composer.isEmpty);
  const composerText = useAuiState((state) => state.composer.text);
  const hasSendableContent = useAuiState((state) => state.composer.text.trim().length > 0
    || state.composer.attachments.some((attachment) => attachment.status.type === "complete" || attachment.status.type === "requires-action"));
  const hasPendingAttachment = useAuiState((state) => state.composer.attachments.some((attachment) => attachment.status.type === "running" || attachment.status.type === "incomplete"));
  const runtimeInputDisabled = useAuiState((state) => state.thread.isDisabled);
  const stopping = cancellationState !== "idle";
  const runtimeBusy = isBusy || (isRunning && !sessionSettled);
  const composerDisabled = inputDisabled || runtimeInputDisabled;
  const attachmentsDisabled = composerDisabled || Boolean(approvalTakeover);
  const addFiles = (files: FileList) => {
    if (attachmentsDisabled) return;
    for (const file of files) {
      // The composer reports adapter errors through its attachment state/events.
      void aui.composer.addAttachment(file).catch(() => undefined);
    }
  };
  const addAsset = async (asset: AgentAssetUpload) => {
    if (attachmentsDisabled) throw new Error("The composer cannot accept attachments right now.");
    if (!/^[A-Za-z0-9_-]+$/.test(asset.assetId) || !asset.filename.trim() || !asset.mediaType.trim()) {
      throw new Error("A ready Agent asset with a valid ID, filename and media type is required.");
    }
    await aui.composer.addAttachment({
      name: asset.filename,
      contentType: asset.mediaType,
      type: asset.mediaType.startsWith("image/") ? "image" : "file",
      content: [{ type: "file", data: `asset://${asset.assetId}`, mimeType: asset.mediaType, filename: asset.filename }],
    });
  };
  const composerInputRef = useRef<HTMLDivElement>(null);
  const auiRef = useRef(aui);
  const draftHydrationRef = useRef<{ readonly key: string; readonly text: string } | undefined>(undefined);
  const previousDraftKeyRef = useRef<string | undefined>(undefined);
  auiRef.current = aui;
  const consumedDraftRestoreIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (previousDraftKeyRef.current && previousDraftKeyRef.current !== draftStorageKey) {
      window.localStorage.removeItem(previousDraftKeyRef.current);
    }
    previousDraftKeyRef.current = draftStorageKey;
    const savedDraft = window.localStorage.getItem(draftStorageKey) ?? "";
    draftHydrationRef.current = { key: draftStorageKey, text: savedDraft };
    const composer = auiRef.current.composer;
    if (composer.getState().text !== savedDraft) composer.setText(savedDraft);
  }, [draftStorageKey]);
  useEffect(() => {
    if (!draftRestore || consumedDraftRestoreIdRef.current === draftRestore.id) return;
    consumedDraftRestoreIdRef.current = draftRestore.id;
    draftHydrationRef.current = undefined;
    aui.composer.setText(draftRestore.text);
    onDraftRestoreConsumed(draftRestore.id);
  }, [aui, draftRestore, onDraftRestoreConsumed]);
  useEffect(() => {
    const hydration = draftHydrationRef.current;
    if (hydration?.key === draftStorageKey) {
      if (composerText !== hydration.text) return;
      draftHydrationRef.current = undefined;
    }
    if (composerText) window.localStorage.setItem(draftStorageKey, composerText);
    else window.localStorage.removeItem(draftStorageKey);
  }, [composerText, draftStorageKey]);
  useEffect(() => {
    const input = composerInputRef.current?.querySelector<HTMLElement>('[role="textbox"]');
    if (!input) return;
    input.setAttribute("aria-label", composerPlaceholder ?? messages.inputPlaceholder);
    input.setAttribute("aria-disabled", String(composerDisabled));
    input.setAttribute("contenteditable", String(!composerDisabled));
  }, [approvalTakeover?.requestId, composerDisabled, composerPlaceholder, messages.inputPlaceholder]);
  const mention = unstable_useMentionAdapter({
    fallbackIcon: AtSignIcon,
    includeModelContextTools: false,
    items: mentions.map((sourceItem) => {
      const item = localizePromptMenuItem(sourceItem, locale);
      return {
      description: item.description,
      id: item.value,
      label: item.label,
      type: "context",
      };
    }),
  });
  const command = unstable_useMentionAdapter({
    fallbackIcon: SlashIcon,
    includeModelContextTools: false,
    items: commands.map((sourceItem) => {
      const item = localizePromptMenuItem(sourceItem, locale);
      return {
      description: item.description,
      id: item.value,
      label: item.label,
      type: "command",
      };
    }),
  });
  const model = models.find((candidate) => candidate.id === preferences.modelId) ?? models[0];
  const selectorModels = useMemo<readonly ModelOption[]>(() => models.map((candidate) => ({
    efforts: (candidate.reasoningLevels ?? reasoningLevels).map((level) => ({
      id: level,
      name: formatReasoningLevel(level, locale),
    })),
    id: candidate.id,
    name: candidate.label,
  })), [models, reasoningLevels]);
  const contextLabels = {
    cachedInput: messages.cacheReadTokens,
    cacheWrite: messages.cacheWriteTokens,
    contextUsage: messages.contextUsage,
    estimatedCost: messages.estimatedCost,
    input: messages.inputTokens,
    of: messages.tokenUsageOf,
    output: messages.outputTokens,
    reasoning: messages.reasoning,
    sessionUsage: historyHasMore ? messages.loadedHistoryUsage : messages.sessionUsage,
  };
  const contextUsage = {
    totalTokens: usage.contextInputTokens,
  };
  const sessionUsage = {
    cachedInputTokens: usage.cacheReadTokens,
    cacheWriteTokens: usage.cacheWriteTokens,
    costUsd: usage.costUsd,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    reasoningTokens: 0,
    totalTokens: usage.inputTokens + usage.outputTokens,
  };
  const touchInput = typeof window !== "undefined" && window.matchMedia("(pointer: coarse) and (not (any-pointer: fine))").matches;
  const changeModel = (modelId: string) => {
    const selected = models.find((candidate) => candidate.id === modelId);
    if (!selected) return;
    const levels = selected.reasoningLevels ?? reasoningLevels;
    const reasoning = levels.includes(preferences.reasoning) ? preferences.reasoning
      : selected.defaultReasoning ?? levels[0] ?? preferences.reasoning;
    onPreferencesChange({ ...preferences, modelId, reasoning });
  };
  const changeReasoning = (reasoning: string) => {
    if ((model?.reasoningLevels ?? reasoningLevels).includes(reasoning)) onPreferencesChange({ ...preferences, reasoning });
  };
  const defaultAttachment = (
    <ComposerPrimitive.AddAttachment asChild disabled={attachmentsDisabled}>
      <Button aria-label={messages.addFiles} className="size-9 rounded-full text-muted-foreground sm:size-8" size="icon-sm" type="button" variant="ghost">
        <PlusIcon className="size-4" />
      </Button>
    </ComposerPrimitive.AddAttachment>
  );
  const defaultModel = (
    <ModelSelector
      align="start"
      className="h-9 min-w-0 max-w-48 rounded-full px-2 text-muted-foreground sm:h-8 sm:max-w-64"
      contentClassName="w-72 max-w-[calc(100vw-1.5rem)] text-xs"
      effort={preferences.reasoning}
      effortLabel={messages.reasoning}
      models={selectorModels}
      onEffortChange={changeReasoning}
      onValueChange={changeModel}
      searchable={models.length > 6}
      size="sm"
      value={model?.id ?? preferences.modelId}
      valueClassName="text-xs font-normal"
      variant="ghost"
      triggerLabel={messages.model}
    />
  );

  return (
    <ComposerPrimitive.Unstable_TriggerPopoverRoot>
      <ComposerPrimitive.Root
        className="relative flex w-full flex-col"
        onDragOverCapture={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = attachmentsDisabled ? "none" : "copy";
        }}
        onDropCapture={(event) => {
          if (!event.dataTransfer.files.length) return;
          event.preventDefault();
          event.stopPropagation();
          addFiles(event.dataTransfer.files);
        }}
        onPasteCapture={(event) => {
          if (!event.clipboardData.files.length) return;
          if (!event.clipboardData.getData("text/plain")) {
            event.preventDefault();
            event.stopPropagation();
          }
          addFiles(event.clipboardData.files);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!composerDisabled) {
            aui.composer.send();
            blurComposerOnTouch(composerInputRef);
          }
        }}
      >
        <div className="flex w-full flex-col gap-2 rounded-[1.5rem] border border-border/70 bg-background p-2.5 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.24)]">
          {composerTop}
          {approvalTakeover ? (
            <ApprovalComposerTakeover key={approvalTakeover.requestId} cancellationState={cancellationState} locale={locale} onCancel={onCancel} onRespond={onInputResponses} request={approvalTakeover} />
          ) : (
            <>
              <AttachmentGroup className="gap-2.5 px-1 py-1 empty:hidden" data-composer-attachments>
                <ComposerPrimitive.Attachments>
                  {({ attachment }) => (
                    <ComposerAttachment assetUrl={assetUrl} attachment={attachment} messages={messages} />
                  )}
                </ComposerPrimitive.Attachments>
              </AttachmentGroup>
              <LexicalComposerInput
            aria-disabled={composerDisabled}
            directiveChip={DirectiveChip}
            placeholder={composerPlaceholder ?? messages.inputPlaceholder}
            ref={composerInputRef}
            submitMode={touchInput ? "ctrlEnter" : "enter"}
            onKeyDownCapture={(event) => {
              if (touchInput || !isRunning || event.key !== "Enter" || event.shiftKey || composerDisabled || composerIsEmpty) return;
              const input = event.target instanceof HTMLElement
                ? event.target.closest<HTMLElement>('[role="textbox"]')
                : null;
              const pickerOpen = input?.getAttribute("aria-expanded") === "true" ||
                Boolean(composerInputRef.current?.querySelector('[data-slot="composer-trigger-popover"][data-state="open"]'));
              if (pickerOpen) return;
              event.preventDefault();
              aui.composer.send();
              blurComposerOnTouch(composerInputRef);
            }}
            className="aui-composer-input relative max-h-40 min-h-12 w-full resize-none overflow-y-auto bg-transparent px-2 py-1 text-[15px] leading-6 outline-none aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_.aui-directive-chip]:inline-flex [&_.aui-directive-chip]:items-center [&_.aui-directive-chip]:gap-1 [&_.aui-directive-chip]:rounded-md [&_.aui-directive-chip]:bg-muted [&_.aui-directive-chip]:px-1.5 [&_.aui-directive-chip]:py-0.5 [&_.aui-directive-chip]:text-[13px] [&_.aui-directive-chip]:font-medium [&_.aui-directive-chip]:text-foreground [&_.aui-directive-chip-icon]:text-muted-foreground [&_.aui-lexical-input]:min-h-6 [&_.aui-lexical-input]:outline-none [&_.aui-lexical-placeholder]:pointer-events-none [&_.aui-lexical-placeholder]:absolute [&_.aui-lexical-placeholder]:inset-x-0 [&_.aui-lexical-placeholder]:top-0 [&_.aui-lexical-placeholder]:truncate [&_.aui-lexical-placeholder]:px-2 [&_.aui-lexical-placeholder]:py-1 [&_.aui-lexical-placeholder]:text-muted-foreground"
              />
              <div className="flex min-h-9 items-center gap-0.5 sm:min-h-8 sm:gap-1">
                {AttachmentControl ? <AttachmentControl addAsset={addAsset} defaultControl={defaultAttachment} disabled={attachmentsDisabled} /> : defaultAttachment}
                <ExecutionModeMenu messages={messages} onChange={(executionMode) => onPreferencesChange({ ...preferences, executionMode })} value={preferences.executionMode ?? "standard"} />
                {ModelControl ? <ModelControl defaultControl={defaultModel} disabled={composerDisabled} models={models} preferences={preferences} onModelChange={changeModel} onReasoningChange={changeReasoning} /> : defaultModel}
                <span className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-1">
              {model ? (
                <ContextDisplay.Ring
                  className="h-9 shrink-0 rounded-full px-1.5 sm:h-8"
                  label={messages.context}
                  labels={contextLabels}
                  modelContextWindow={model.contextWindowTokens}
                  side="top"
                  sessionUsage={sessionUsage}
                  usage={contextUsage}
                />
              ) : null}
              {/**
               * Keep both controls mounted for the lifetime of the composer.
               * Eve emits frequent stream checkpoints; swapping a Cancel
               * primitive for a normal Button at each checkpoint makes the
               * visible control detach while a user is clicking it. A stable
               * DOM anchor preserves the assistant-ui cancellation contract
               * without changing the visual one-button interaction.
               */}
              <Button
                aria-hidden={!((stopping || runtimeBusy) && composerIsEmpty)}
                aria-label={cancellationState === "idle" ? messages.cancel : messages.stopping}
                className={cn("size-9 shrink-0 rounded-full sm:size-8", !((stopping || runtimeBusy) && composerIsEmpty) && "hidden")}
                disabled={cancellationState !== "idle" || !((stopping || runtimeBusy) && composerIsEmpty)}
                onClick={() => onCancel?.()}
                size="icon-sm"
                tabIndex={(stopping || runtimeBusy) && composerIsEmpty ? 0 : -1}
                type="button"
              >
                {cancellationState === "idle" ? (
                  <SquareIcon className="size-3.5 fill-current" />
                ) : (
                  <LoaderCircleIcon className="size-4 animate-spin" />
                )}
              </Button>
              <Button
                aria-hidden={(stopping || runtimeBusy) && composerIsEmpty}
                aria-label={runtimeBusy && !stopping ? messages.queueFollowUp : messages.send}
                className={cn("size-9 shrink-0 rounded-full sm:size-8", ((stopping || runtimeBusy) && composerIsEmpty) && "hidden")}
                disabled={composerDisabled || !hasSendableContent || hasPendingAttachment || ((stopping || runtimeBusy) && composerIsEmpty)}
                onClick={() => {
                  aui.composer.send();
                  blurComposerOnTouch(composerInputRef);
                }}
                size="icon-sm"
                tabIndex={(stopping || runtimeBusy) && composerIsEmpty ? -1 : 0}
                type="button"
              >
                <ArrowUpIcon className="size-4" />
              </Button>
                </span>
              </div>
            </>
          )}
        </div>

        <ComposerTriggerPopover char="@" {...mention} emptyItemsLabel={messages.noPromptItems} />
        <ComposerTriggerPopover char="/" {...command} emptyItemsLabel={messages.noPromptItems} />
      </ComposerPrimitive.Root>
    </ComposerPrimitive.Unstable_TriggerPopoverRoot>
  );
}

function blurComposerOnTouch(inputRef: React.RefObject<HTMLDivElement | null>) {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  window.requestAnimationFrame(() => {
    inputRef.current?.querySelector<HTMLElement>('[role="textbox"]')?.blur();
  });
}

function ComposerAttachment({ assetUrl, attachment, messages }: {
  readonly assetUrl?: (assetId: string) => string;
  readonly attachment: AssistantAttachment;
  readonly messages: AgentMessages;
}) {
  const [previewUrl, setPreviewUrl] = useState<string>();
  useEffect(() => {
    if (!attachment.file || !attachment.contentType?.startsWith("image/")) {
      setPreviewUrl(undefined);
      return;
    }
    const url = URL.createObjectURL(attachment.file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attachment.contentType, attachment.file]);
  const isImage = isImageAttachment(attachment);
  const persistedReference = attachmentContentUrl(attachment);
  const persistedPreview = persistedReference?.startsWith("asset://")
    ? assetUrl?.(persistedReference.slice(8)) ?? `/api/assets/${encodeURIComponent(persistedReference.slice(8))}`
    : undefined;
  const state = attachment.status.type === "incomplete" ? "error" : attachment.status.type === "running" ? "uploading" : "done";
  const progress = attachment.status.type === "running" ? Math.max(0, Math.min(100, Math.round(attachment.status.progress))) : 0;
  const controls = <>
    {attachment.status.type === "running" ? (
      <span aria-label={`${messages.attachment}: ${attachment.name}`} aria-valuemax={100} aria-valuemin={0} aria-valuenow={progress} aria-valuetext={`${progress}%`} className="pointer-events-none absolute left-1.5 top-1.5 z-20 flex size-6 items-center justify-center rounded-full bg-background/95 text-foreground shadow-sm" role="progressbar" title={`${progress}%`}>
        <svg aria-hidden className="absolute inset-0 size-full -rotate-90" fill="none" viewBox="0 0 24 24">
          <circle className="text-border" cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" pathLength="100" r="9.5" stroke="currentColor" strokeDasharray="100" strokeDashoffset={100 - progress} strokeLinecap="round" strokeWidth="2" />
        </svg>
        <span aria-hidden className="text-[8px] font-medium tabular-nums">{progress}</span>
      </span>
    ) : attachment.status.type === "incomplete" ? (
      <span className={cn("pointer-events-none absolute inset-x-1.5 bottom-9 z-20 line-clamp-2 rounded bg-background/95 px-1.5 py-1 text-[10px] leading-3 text-destructive shadow-sm", isImage && "bottom-1.5")} role="alert" title={attachment.status.message}>
        {attachment.status.message ?? messages.attachment}
      </span>
    ) : null}
    <AttachmentPrimitive.Remove aria-label={`${messages.removeAttachment}: ${attachment.name}`} className="absolute right-1.5 top-1.5 z-20 flex size-6 items-center justify-center rounded-full border border-border/60 bg-background/95 text-muted-foreground opacity-0 shadow-sm transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover/attachment:opacity-100 group-focus-within/attachment:opacity-100 [@media(hover:none)]:opacity-100">
      <XIcon className="size-3.5" />
    </AttachmentPrimitive.Remove>
  </>;
  return isImage ? (
    <AttachmentImagePreview className="size-24" dismissLabel={messages.dismiss} label={`${messages.attachment}: ${attachment.name}`} name={attachment.name} retryLabel={messages.retry} source={previewUrl ?? persistedPreview} state={state}>
      {controls}
    </AttachmentImagePreview>
  ) : (
    <Attachment className="h-24 w-36 min-w-0 max-w-[calc(100vw-4rem)] flex-col flex-nowrap gap-0 overflow-hidden rounded-lg" data-attachment-kind="file" state={state}>
      <div className="flex w-full flex-1 items-center justify-center bg-muted/50 text-muted-foreground"><FileIcon className="size-5" strokeWidth={1.5} /></div>
      <div className="flex h-8 w-full shrink-0 items-center gap-1.5 px-2" title={attachment.name}>
        <AttachmentFileIcon className="size-3.5" filename={attachment.name} mediaType={attachment.contentType} preview />
        <span className="min-w-0 truncate text-xs">{attachment.name}</span>
      </div>
      {controls}
    </Attachment>
  );
}

export function ApprovalComposerTakeover({
  cancellationState,
  locale,
  onCancel,
  onRespond,
  request,
}: {
  readonly cancellationState: AgentCancellationState;
  readonly locale: AgentLocale;
  readonly onCancel?: () => void;
  readonly onRespond: (responses: readonly AgentInputResponse[]) => void | Promise<void>;
  readonly request: AgentApprovalTakeover;
}) {
  const isZh = locale === "zh-CN";
  const stopping = cancellationState !== "idle";
  const [submitting, setSubmitting] = useState(false);
  const respond = async (optionId: string) => {
    if (submitting || stopping) return;
    setSubmitting(true);
    try {
      await onRespond([{ optionId, interactionId: request.requestId }]);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <section
      aria-label={isZh ? "工具调用等待批准" : "Tool call awaiting approval"}
      className="flex min-h-28 items-start gap-3 px-1 py-1"
      data-agent-approval-takeover
      role="alertdialog"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300">
        <ShieldCheckIcon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <ApprovalPresentation locale={locale} request={request} />
        <div className="mt-3 flex justify-end gap-2">
          {onCancel ? <Button className="mr-auto" disabled={submitting || stopping} onClick={onCancel} size="sm" title={isZh ? "停止当前任务" : "Stop the current task"} variant="ghost">
            {stopping ? <LoaderCircleIcon className="size-3.5 animate-spin" /> : <SquareIcon className="size-3 fill-current" />}
            {stopping ? (isZh ? "正在停止" : "Stopping") : (isZh ? "停止" : "Stop")}
          </Button> : null}
          <Button className="min-w-16" disabled={submitting || stopping} onClick={() => void respond("deny")} size="sm" variant="ghost">{isZh ? "拒绝" : "Deny"}</Button>
          <Button className="min-w-16" disabled={submitting || stopping} onClick={() => void respond("approve")} size="sm">
            {submitting ? <LoaderCircleIcon className="size-3.5 animate-spin" /> : null}
            {isZh ? "批准" : "Approve"}
          </Button>
        </div>
      </div>
    </section>
  );
}

function ApprovalPresentation({ locale, request }: { readonly locale: AgentLocale; readonly request: AgentApprovalTakeover }) {
  const { approvalRenderer: Renderer } = useContext(AgentHostPresentationContext);
  const isZh = locale === "zh-CN";
  const defaultContent = <>
        <p className="text-sm font-medium text-foreground">
          {isZh ? `批准工具调用：${approvalToolLabel(request.toolName, locale)}` : `Approve tool call: ${approvalToolLabel(request.toolName, locale)}`}
        </p>
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{request.prompt}</p>
        <ApprovalTakeoverDetails input={request.input} toolName={request.toolName} />
  </>;
  return Renderer ? <ApprovalPresentationBoundary fallback={defaultContent} key={request.requestId}>
    <Renderer defaultContent={defaultContent} locale={locale} request={request} />
  </ApprovalPresentationBoundary> : defaultContent;
}

/** A faulty host display must not remove the native approval/deny controls. */
class ApprovalPresentationBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function ApprovalTakeoverDetails({ input, toolName }: { readonly input: unknown; readonly toolName: string }) {
  if (input === undefined) return null;
  const normalized = toolName.toLocaleLowerCase().replaceAll("-", "_");
  const record = typeof input === "object" && input !== null && !Array.isArray(input)
    ? input as Record<string, unknown>
    : undefined;
  const command = ["bash", "shell", "terminal", "exec_command"].includes(normalized)
    ? [record?.command, record?.cmd].find((value): value is string => typeof value === "string")
    : undefined;
  let detail: string | undefined = command;
  if (!detail) {
    try {
      detail = typeof input === "string" ? input : JSON.stringify(input, null, 2);
    } catch {
      detail = String(input);
    }
  }
  if (!detail) return null;
  return <pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted/60 px-3 py-2 font-mono text-xs text-foreground">{detail}</pre>;
}

function approvalToolLabel(toolName: string, locale: AgentLocale): string {
  const normalized = toolName.toLocaleLowerCase().replaceAll("-", "_");
  if (["bash", "shell", "terminal", "exec_command"].includes(normalized)) return locale === "zh-CN" ? "终端命令" : "Terminal command";
  if (["apply_patch", "patch_file", "write_file", "edit_file"].includes(normalized)) return locale === "zh-CN" ? "文件变更" : "File change";
  if (["web_fetch", "fetch_url", "web_search", "search_web"].includes(normalized)) return locale === "zh-CN" ? "网络访问" : "Network access";
  return toolName;
}

function DirectiveChip({ directiveId, directiveType, label }: DirectiveChipProps) {
  const Icon = directiveType === "command" ? SlashIcon : AtSignIcon;
  return (
    <span className="aui-directive-chip" data-directive-id={directiveId} data-directive-type={directiveType}>
      <Icon className="aui-directive-chip-icon size-3" />
      <span>{label}</span>
    </span>
  );
}

function ExecutionModeMenu({
  messages,
  onChange,
  value,
}: {
  readonly messages: AgentMessages;
  readonly onChange: (value: AgentExecutionMode) => void;
  readonly value: AgentExecutionMode;
}) {
  const options: readonly {
    readonly description: string;
    readonly icon: React.ComponentType<{ className?: string }>;
    readonly label: string;
    readonly value: AgentExecutionMode;
  }[] = [
    { description: messages.executionStandardDescription, icon: ShieldCheckIcon, label: messages.executionStandard, value: "standard" },
    { description: messages.executionAutomationDescription, icon: CircleGaugeIcon, label: messages.executionAutomation, value: "automation" },
    { description: messages.executionCautiousDescription, icon: LockKeyholeIcon, label: messages.executionCautious, value: "cautious" },
  ];
  const selected = options.find((option) => option.value === value) ?? options[0]!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-label={messages.executionMode} className="h-9 max-w-40 gap-1.5 rounded-full px-2.5 text-muted-foreground sm:h-8" type="button" variant="ghost">
          <ShieldCheckIcon className="size-4" />
          <span className="hidden truncate text-xs sm:inline">{selected.label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80 max-w-[calc(100vw-1.5rem)] text-xs" side="top">
        <DropdownMenuLabel className="text-xs">{messages.executionMode}</DropdownMenuLabel>
        <DropdownMenuRadioGroup onValueChange={(next) => onChange(next as AgentExecutionMode)} value={value}>
          {options.map((option) => {
            const Icon = option.icon;
            return (
              <DropdownMenuRadioItem className="items-start py-2 text-xs" key={option.value} value={option.value}>
                <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-foreground">{option.label}</span>
                  <span className="mt-0.5 block whitespace-normal text-xs leading-4 text-muted-foreground">{option.description}</span>
                </span>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function formatReasoningLevel(level: string, locale: AgentLocale): string {
  if (locale === "zh-CN") {
    if (level === "none") return "无";
    if (level === "low") return "低";
    if (level === "medium") return "中";
    if (level === "high") return "高";
    if (level === "xhigh") return "极高";
    if (level === "max") return "最大";
  }
  if (level === "none") return "None";
  if (level === "xhigh") return "X high";
  if (level === "max") return "Max";
  if (level === "medium") return "Med";
  return level.charAt(0).toUpperCase() + level.slice(1);
}

function localizePromptMenuItem(
  item: AgentPromptMenuItem,
  locale: AgentLocale,
): AgentPromptMenuItem {
  const translation = item.translations?.[locale];
  if (!translation) return item;
  return {
    ...item,
    description: translation.description ?? item.description,
    label: translation.label ?? item.label,
  };
}

function AssistantEmptyState({ messages, welcome }: {
  readonly messages: AgentMessages;
  readonly welcome?: import("./contracts.js").AgentWorkspaceWelcome;
}) {
  const suggestions = welcome?.suggestions ?? [
    messages.suggestionInspect,
    messages.suggestionImplement,
    messages.suggestionResearch,
    messages.suggestionReview,
  ];
  const aui = useAui();

  return (
    <div className="mx-auto flex min-h-[min(30rem,62vh)] w-full max-w-(--thread-max-width) flex-1 flex-col items-center justify-center gap-5 px-1 pb-6 text-center sm:gap-6 sm:px-2 sm:pb-8">
      {welcome?.icon === undefined ? <WrenchIcon className="size-8 text-muted-foreground/60" /> : welcome.icon}
      <h1 className="text-2xl font-medium tracking-normal text-foreground">{welcome?.title ?? messages.emptyTitle}</h1>
      {suggestions.length > 0 ? <div className="grid w-full grid-cols-1 gap-2 min-[520px]:grid-cols-2">
        {suggestions.map((suggestion, index) => (
          <button
            className={cn(
              "min-h-20 rounded-lg border border-border/70 px-3 py-3 text-left text-sm leading-5 transition-colors hover:bg-muted/50",
              index > 1 && "hidden min-[520px]:block",
            )}
            key={`${index}:${suggestion}`}
            onClick={() => aui.composer.setText(suggestion)}
            type="button"
          >
            {suggestion}
          </button>
        ))}
      </div> : null}
    </div>
  );
}
