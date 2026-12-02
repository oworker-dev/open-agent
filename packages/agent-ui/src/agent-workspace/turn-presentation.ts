import { conversationOf, type SessionStreamEvent } from "eve/client";
import { activeTurn, call, calls, children, contentPreviews, failure, openInteractions, part, parts, runs, session, task, turn, turns, waiting, type Interaction, type RunObservation, type SessionView } from "eve/events";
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

/** Merge durable server records over the optimistic parent event projection. */
export function mergeSubagentSessions(
  events: readonly SessionStreamEvent[],
  durable: readonly AgentSubagentSummary[] = [],
): readonly SubagentSessionPresentation[] {
  const projected = presentSubagentSessions(events);
  const bySession = new Map(durable.map((child) => [child.childSessionId, child]));
  const merged = projected.map((session) => {
    const durableSession = session.childSessionId ? bySession.get(session.childSessionId) : undefined;
    if (!durableSession) return session;
    return {
      ...session,
      ...(durableSession.callId ? { callId: durableSession.callId } : {}),
      ...(durableSession.name ? { name: durableSession.name } : {}),
      ...(durableSession.nickname ? { nickname: durableSession.nickname } : {}),
      ...(durableSession.task ? { task: durableSession.task } : {}),
      status: durableStatus(durableSession.status),
    };
  });
  const known = new Set(projected.map((session) => session.childSessionId).filter(Boolean));
  for (const child of durable) {
    if (known.has(child.childSessionId)) continue;
    merged.push({
      callId: child.callId ?? child.childSessionId,
      childSessionId: child.childSessionId,
      ...(child.name ? { name: child.name } : {}),
      ...(child.nickname ? { nickname: child.nickname } : {}),
      ...(child.task ? { task: child.task } : {}),
      status: durableStatus(child.status),
    });
  }
  return merged;
}

function durableStatus(status: AgentSubagentSummary["status"]): SubagentSessionPresentation["status"] {
  if (status === "interrupted" || status === "closed") return "cancelled";
  return status;
}

export type AgentTurnFailure = {
  readonly code: string;
  readonly message: string;
  /** Provider/runtime diagnostics preserved by Eve on failure events. */
  readonly retryable?: boolean;
  readonly statusCode?: number;
};

export type AgentFailureCategory = "input-budget" | "network" | "provider" | "timeout" | "unknown";

function isInputBudgetFailure(failure: AgentTurnFailure | undefined): boolean {
  return failure?.code === "HOOK_FAILED" && failure.message.startsWith("AgentRun policy exceeded maxInputTokens");
}

/** Classify failures for a stable user-facing status. */
export function classifyAgentFailure(failure: AgentTurnFailure): AgentFailureCategory {
  if (isInputBudgetFailure(failure)) return "input-budget";
  const code = failure.code.toLocaleLowerCase();
  const message = failure.message.toLocaleLowerCase();
  const value = `${code} ${message}`;
  if (/timeout|timed out|deadline|\b408\b|\b504\b/u.test(value)) return "timeout";
  // A provider stream ending is normally an upstream retry/failure. Only call
  // it a network error when the diagnostic actually names a transport fault;
  // this avoids turning every exhausted model retry into a vague network flash.
  if (/network|fetch|socket|connection reset|connection refused|econn|dns|chunked encoding/u.test(value)) return "network";
  if (/provider|model|rate.?limit|\b429\b|overload|upstream|quota|\b5(?:00|02|03)\b|stream.?interrupted|stream.?ended/u.test(value)) return "provider";
  return "unknown";
}

/** Decide retryability from Eve diagnostics before falling back to text. */
export function isRetryableAgentFailure(failure: AgentTurnFailure): boolean {
  if (isInputBudgetFailure(failure)) return false;
  if (failure.retryable !== undefined) return failure.retryable;
  if (failure.statusCode !== undefined && failure.statusCode >= 400 && failure.statusCode < 500) {
    // Provider 403/404s are recoverable in Open Agent even when Eve's durable
    // failure details omit its internal retryable flag. A missing route or
    // model selection must not turn a long-lived interactive session into a
    // terminal conversation; an explicit `retryable: false` above still wins
    // for genuinely terminal failures from older/runtime-specific events.
    return (failure.statusCode === 403 && failure.code === "MODEL_CALL_FAILED") ||
      failure.statusCode === 404 || failure.statusCode === 408 || failure.statusCode === 409 || failure.statusCode === 425 || failure.statusCode === 429;
  }
  const category = classifyAgentFailure(failure);
  if (category === "unknown") return false;
  const value = `${failure.code} ${failure.message}`.toLocaleLowerCase();
  return !/\b(?:400|401|403|404|422|unauthori[sz]ed|forbidden|rejected|invalid[_ -]?request)\b/u.test(value);
}


export type AgentTurnPresentation = {
  readonly endedAt?: number;
  readonly finalPart?: Extract<EveMessagePart, { type: "text" }>;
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
  readonly retry?: { readonly attempt?: number; readonly error?: AgentTurnFailure; readonly exhausted?: boolean; readonly maximum?: number };
  readonly retries?: readonly { readonly attempt: number; readonly error: AgentTurnFailure; readonly exhausted?: boolean; readonly maximum?: number }[];
  readonly startedAt?: number;
  readonly status: "completed" | "failed" | "running";
};

// Cache the official fold per immutable event snapshot. Presentation queries share it;
// the durable event log and Eve's own message projection are never rewritten.
const snapshots = new WeakMap<readonly SessionStreamEvent[], {
  readonly length: number;
  readonly last: SessionStreamEvent | undefined;
  readonly value: ReturnType<typeof conversationOf>;
}>();
export function presentationSnapshot(events: readonly SessionStreamEvent[]) {
  const cached = snapshots.get(events);
  // Check append-only buffers as well as immutable React snapshots. Keeping a
  // view cached solely by array identity left imperative admission queries stale.
  if (cached?.length === events.length && cached.last === events.at(-1)) return cached.value;
  const value = conversationOf(events);
  snapshots.set(events, { length: events.length, last: events.at(-1), value });
  return value;
}

const runsByView = new WeakMap<SessionView, ReadonlyMap<string, readonly RunObservation[]>>();
function runsForTurn(view: SessionView, turnId: string): readonly RunObservation[] {
  let index = runsByView.get(view);
  if (!index) {
    const grouped = new Map<string, RunObservation[]>();
    for (const run of runs(view)) {
      if (!run.turnId) continue;
      const entries = grouped.get(run.turnId) ?? [];
      entries.push(run);
      grouped.set(run.turnId, entries);
    }
    index = grouped;
    runsByView.set(view, index);
  }
  return index.get(turnId) ?? [];
}

export function eventTurnId(event: SessionStreamEvent): string | undefined {
  return event.scope?.turnId ?? ("turnId" in event.data ? event.data.turnId : undefined);
}
export function eventStepIndex(event: SessionStreamEvent, events: readonly SessionStreamEvent[]): number | undefined {
  const runId = event.scope?.runId ?? ("runId" in event.data ? event.data.runId : undefined);
  const turnId = eventTurnId(event);
  const view = presentationSnapshot(events).view;
  const allRuns = turnId ? runsForTurn(view, turnId) : runs(view);
  return runId ? ((index) => index < 0 ? undefined : index)(allRuns.findIndex((candidate) => candidate.runId === runId)) : undefined;
}
export function eventTimestamp(event: SessionStreamEvent | undefined): number | undefined {
  return timestamp(event?.meta.at);
}
function timestamp(at: string | undefined): number | undefined {
  const value = at ? Date.parse(at) : NaN;
  return Number.isFinite(value) ? value : undefined;
}

export function stableUserMessageId(sourceId: string, _turnId: string, _stableRoot: string): string {
  // v27 user identity belongs to its delivery, independent of turn edits and steering.
  return sourceId;
}
export function activeTurnIdAfterPendingSubmission(events: readonly SessionStreamEvent[], pending: Pick<AgentPendingTurn, "eventCountAtSubmission" | "submittedAt">): string | undefined {
  const current = activeTurn(presentationSnapshot(events).view);
  if (!current) return undefined;
  const index = events.findIndex((event) => event.type === "turn.started" && event.data.turnId === current.turnId);
  if (pending.eventCountAtSubmission !== undefined && events.length >= pending.eventCountAtSubmission) {
    return index >= pending.eventCountAtSubmission ? current.turnId : undefined;
  }
  return (timestamp(current.startedAt) ?? 0) >= pending.submittedAt - 1000 ? current.turnId : undefined;
}

export const INTERRUPTED_TOOL_ERROR = "Open Agent: tool call cancelled before completion.";
export const INCOMPLETE_TOOL_ERROR = "Open Agent: tool call did not complete.";
export function isInterruptedToolPart(part: EveToolPart): boolean { return part.state === "cancelled"; }

/** App-owned presentation state, never a fabricated Eve lifecycle fact. */
export type DisplayEveMessage = EveMessage & {
  readonly metadata?: EveMessage["metadata"] & {
    readonly localStatus?: "cancelled";
    readonly localStopStreamIndex?: number;
  };
};

export function isLocallyInterruptedMessage(message: EveMessage): boolean {
  return (message as DisplayEveMessage).metadata?.localStatus === "cancelled";
}

/** Every message-local query must observe the same frozen source prefix. */
export function eventsForMessagePresentation(message: EveMessage, events: readonly SessionStreamEvent[]): readonly SessionStreamEvent[] {
  const boundary = (message as DisplayEveMessage).metadata?.localStopStreamIndex;
  return boundary === undefined ? events : events.filter((event) => event.meta.position.line < boundary);
}

/**
 * Freeze only the interrupted turn's assistant rows at the observed complete
 * source-line boundary. Always fold the full log: receipts and cancellation
 * settlement may share a commit with output that arrived after Stop.
 */
export function projectInterruptedMessages(
  messages: readonly EveMessage[],
  events: readonly SessionStreamEvent[],
  interruptions: readonly AgentInterruptedTurn[],
): readonly DisplayEveMessage[] {
  if (!interruptions.length) return messages;
  const frozen = new Map<string, { streamIndex: number; messages: Map<string, EveMessage> }>();
  for (const interruption of interruptions) {
    if (frozen.has(interruption.turnId)) continue;
    const prefix = events.filter((event) => event.meta.position.line < interruption.streamIndex);
    const snapshot = conversationOf(prefix);
    frozen.set(interruption.turnId, { streamIndex: interruption.streamIndex, messages: new Map(snapshot.messages
      .filter((message) => message.role === "assistant" && message.metadata?.turnId === interruption.turnId)
      .map((message) => [message.id, message])) });
  }
  return messages.flatMap((message): DisplayEveMessage[] => {
    const turnId = message.metadata?.turnId;
    const stopped = message.role === "assistant" && turnId ? frozen.get(turnId) : undefined;
    if (!stopped) return [message];
    const observed = stopped.messages.get(message.id);
    // A receipt after Stop may introduce an assistant segment. Keep an empty
    // stopped anchor rather than showing any newly generated content.
    return [{
      ...message,
      parts: (observed?.parts ?? []).map((part) => {
        if (part.type === "text" || part.type === "reasoning") return { ...part, state: "done" };
        if (part.type === "interaction" && part.status === "open") return { ...part, status: "settled", outcome: "interrupted" };
        if (part.type === "tool" && !["completed", "failed", "rejected", "cancelled"].includes(part.state)) {
          return { ...part, inputText: undefined, state: "cancelled",
            ...(part.interaction ? { interaction: { ...part.interaction, status: "settled", outcome: "interrupted" } } : {}),
            error: { code: "LOCAL_CANCELLED", message: INTERRUPTED_TOOL_ERROR } };
        }
        return part;
      }),
      metadata: { ...message.metadata, status: "complete", localStatus: "cancelled", localStopStreamIndex: stopped.streamIndex },
    }];
  });
}

export function presentAgentStep(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number): AgentStepPresentation {
  if (!turnId) return { status: "running" };
  const view = presentationSnapshot(events).view;
  const turnRuns = runsForTurn(view, turnId);
  const run = turnRuns[stepIndex];
  const latest = turnRuns.at(-1);
  const terminalFailure = latest?.runId === run?.runId ? failure(view, turnId) : undefined;
  const runFailure = run?.outcome === "failed" ? run.error : undefined;
  // Budget exhaustion belongs to the turn. A reasoning row can be collapsed
  // or absent, so the turn renders the only budget alert.
  const stepFailure = terminalFailure ?? runFailure;
  const inputBudgetReached = isInputBudgetFailure(stepFailure);
  const error = inputBudgetReached ? undefined : stepFailure;
  const retries = inputBudgetReached ? [] : events.flatMap((event) => event.type === "model.retried" && event.data.runId === run?.runId
    ? [{ attempt: event.data.attempt + 1, error: event.data.error, ...(error ? { exhausted: true } : {}) }]
    : []);
  return {
    ...(timestamp(run?.startedAt) !== undefined ? { startedAt: timestamp(run?.startedAt) } : {}),
    ...(timestamp(run?.endedAt) !== undefined ? { endedAt: timestamp(run?.endedAt) } : {}),
    ...(error ? { failure: error } : {}),
    ...(retries.length ? { retries, retry: retries.at(-1) } : {}),
    status: stepFailure ? "failed" : run?.status === "settled" ? "completed" : "running",
  };
}
export function reasoningContentForStep(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number | undefined): string {
  if (!turnId) return "";
  const view = presentationSnapshot(events).view;
  const selected = runsForTurn(view, turnId).filter((_run, index) => stepIndex === undefined || index === stepIndex);
  const ids = new Set(selected.map((run) => run.runId));
  return [...parts(view, { turnId, kind: "reasoning" }).flatMap((part) => ids.has(part.runId) && typeof part.value === "string" ? [part.value] : []),
    ...contentPreviews(view).flatMap((part) => part.kind === "reasoning" && part.runId && ids.has(part.runId) ? [part.text] : [])].join("\n\n").trim();
}

/** Reasoning ends at its content boundary, independently of reply/tool execution. */
export function reasoningTiming(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number | undefined): { readonly endedAt?: number; readonly startedAt?: number } {
  if (!turnId) return {};
  const view = presentationSnapshot(events).view;
  const run = runsForTurn(view, turnId)[stepIndex ?? 0];
  const step = presentAgentStep(events, turnId, stepIndex ?? 0);
  const retryIndex = events.findLastIndex((event) => event.type === "model.retried" && event.data.runId === run?.runId);
  const completed = events.findLast((event, index) => index > retryIndex && event.type === "content.completed" && event.data.kind === "reasoning" && event.data.runId === run?.runId);
  const streaming = contentPreviews(view).some((part) => part.runId === run?.runId && part.kind === "reasoning");
  return { startedAt: step.startedAt, endedAt: streaming ? step.endedAt : eventTimestamp(completed) ?? step.endedAt };
}

/** Completion can be committed after a call; keep its thought above that step's tools. */
function orderReasoningBeforeTools(parts: readonly EveMessagePart[]): readonly EveMessagePart[] {
  const ordered = [...parts];
  for (const part of parts) {
    if (part.type !== "reasoning" || part.stepIndex === undefined) continue;
    const index = ordered.indexOf(part);
    const toolIndex = ordered.findIndex((candidate) => candidate.type === "tool" && candidate.stepIndex === part.stepIndex);
    if (toolIndex < 0 || index < toolIndex) continue;
    ordered.splice(index, 1);
    ordered.splice(toolIndex, 0, part);
  }
  return ordered;
}

export function presentAgentTurn(message: EveMessage, events: readonly SessionStreamEvent[], closedIds: ReadonlySet<string> = new Set()): AgentTurnPresentation | undefined {
  const turnId = message.metadata?.turnId;
  if (message.role !== "assistant" || !turnId) return undefined;
  const view = presentationSnapshot(events).view;
  const owner = turn(view, turnId);
  const segment = eventsForAssistantSegment(message, events);
  const interactionIds = new Set(message.parts.flatMap((part) => part.type === "interaction"
    ? [part.interactionId] : part.type === "tool" && part.interaction ? [part.interaction.interactionId] : []));
  const pending = interactionIds.size
    ? unresolvedInputRequests(events, closedIds).filter((item) => interactionIds.has(item.interactionId))
    : [];
  const turnRuns = runsForTurn(view, turnId);
  const hasExecution = isLocallyInterruptedMessage(message) || message.parts.some((part) => part.type !== "text") || turnRuns.length > 0 || pending.length > 0;
  if (!hasExecution) return undefined;
  const showExecutionGroup = pending.length > 0 || message.parts.some((part) =>
    part.type === "interaction" || part.type === "tool" && part.kind !== "control",
  );
  const finalPart = message.parts.findLast((candidate): candidate is Extract<EveMessagePart, { type: "text" }> => {
    if (candidate.type !== "text" || candidate.id === undefined) return false;
    const content = part(view, candidate.id);
    return content?.kind === "text" && content.phase === "reply" && turnRuns.some((run) => run.runId === content.runId);
  });
  let ended = timestamp(owner?.endedAt);
  let status: AgentTurnStatus;
  if (isLocallyInterruptedMessage(message)) status = "cancelled";
  else if (segment.settledAt !== undefined) {
    // Background tasks can outlive a steering boundary. Their own call and
    // approval stay live in the original row, independently of the new work.
    const ownCalls = message.parts.flatMap((part) => part.type === "tool" ? [call(view, part.callId)] : []).filter((item) => item !== undefined);
    status = pending.length ? "waiting" : ownCalls.some((item) =>
      item.state === "requested" || item.state === "approval" || item.state === "running" || item.state === "blocked",
    ) ? "running" : "completed";
    ended = status === "completed" ? Math.max(segment.settledAt, ...ownCalls.flatMap((item) => {
      const at = timestamp(item.endedAt);
      return at === undefined ? [] : [at];
    })) : undefined;
  } else status = owner?.outcome ?? (pending.length ? "waiting" : ended !== undefined ? "completed" : "running");
  return {
    endedAt: ended,
    finalPart,
    processParts: orderReasoningBeforeTools(message.parts.filter((part) => part !== finalPart)),
    proxiedInputParts: [],
    showExecutionGroup,
    startedAt: eventTimestamp(segment.events.find((event) => event.type === "model.started" || event.type === "call.requested")) ?? timestamp(owner?.startedAt),
    status,
    ...(pending[0] ? { waitingFor: pending[0].request.kind } : {}),
  };
}

export function syntheticMessageReceiptClientMessageId(event: Extract<SessionStreamEvent, { type: "delivery.consumed" }>, _ordinal: number): string { return event.data.deliveryId; }

export function unresolvedInputRequests(events: readonly SessionStreamEvent[], closedIds: ReadonlySet<string> = new Set()): readonly Interaction[] {
  return openInteractions(presentationSnapshot(events).view).filter((item) => !closedIds.has(item.interactionId));
}

export function nextUnansweredApproval(
  requests: readonly Interaction[],
  events: readonly SessionStreamEvent[],
): Interaction | undefined {
  const approvals = requests.filter((item) => item.request.kind === "approval");
  if (!approvals[0]?.answer) return approvals[0];

  // Eve keeps every interaction in a batch open until the whole batch can
  // settle. Its projected answer also includes submissions still under
  // review, so advance the composer only on a live response admission.
  const submitted = new Map<string, string>();
  const admitted = new Set<string>();
  for (const event of events) {
    if (event.type === "response.submitted") {
      submitted.set(event.data.responseId, event.data.interactionId);
    } else if (event.type === "response.admitted") {
      admitted.add(event.data.responseId);
    } else if (event.type === "response.settled") {
      admitted.delete(event.data.responseId);
    }
  }
  const answered = new Set([...admitted].map((id) => submitted.get(id)));
  return approvals.find((item) => !answered.has(item.interactionId));
}

export function hasUnresolvedInputRequests(events: readonly SessionStreamEvent[], closedIds: ReadonlySet<string> = new Set()): boolean { return unresolvedInputRequests(events, closedIds).length > 0; }
export function hasSettledLatestTurn(events: readonly SessionStreamEvent[]): boolean {
  const view = presentationSnapshot(events).view;
  const state = session(view);
  return state.status === "ended" || turns(view).at(-1)?.status === "settled";
}
export function hasTerminalSessionBoundary(events: readonly SessionStreamEvent[]): boolean { return session(presentationSnapshot(events).view).status === "ended"; }
export function failureForTurn(events: readonly SessionStreamEvent[], turnId: string | undefined): AgentTurnFailure | undefined { return turnId ? failure(presentationSnapshot(events).view, turnId) : undefined; }
export function eventsBeforeLastUserTurn(events: readonly SessionStreamEvent[]): readonly SessionStreamEvent[] {
  const receipt = events.findLast((event) => event.type === "delivery.consumed" && event.data.parts.length > 0);
  if (receipt?.type !== "delivery.consumed") return [];
  const index = events.findIndex((event) => event.type === "turn.started" && event.data.turnId === receipt.data.turnId);
  return events.slice(0, index < 0 ? events.indexOf(receipt) : index);
}
export function presentSubagentCall(events: readonly SessionStreamEvent[], callId: string, durable: readonly AgentSubagentSummary[] = []): SubagentCallPresentation {
  const view = presentationSnapshot(events).view;
  const entry = call(view, callId);
  const input = entry?.input && typeof entry.input === "object" && !Array.isArray(entry.input) ? entry.input : undefined;
  const taskId = entry?.taskId ?? (input && "taskId" in input && typeof input.taskId === "string" ? input.taskId : undefined);
  const originalCallId = taskId ? task(view, taskId)?.callId ?? callId : callId;
  const child = children(view).find((candidate) => candidate.callId === originalCallId);
  const originalInput = call(view, originalCallId)?.input;
  const nickname = originalInput && typeof originalInput === "object" && "nickname" in originalInput
    && typeof originalInput.nickname === "string" ? originalInput.nickname.trim() : undefined;
  const state = entry?.state;
  const record = durable.find((candidate) => candidate.childSessionId === child?.sessionId || candidate.callId === callId);
  return {
    ...(child ? { childSessionId: child.sessionId, name: child.name } : {}),
    ...(record?.nickname || nickname ? { nickname: record?.nickname || nickname } : {}),
    startedAt: timestamp(entry?.startedAt), endedAt: timestamp(entry?.endedAt),
    status: !entry ? "starting" : state === "completed" ? "completed" : state === "failed" || state === "rejected" ? "failed" : state === "cancelled" ? "cancelled" : state === "approval" || state === "blocked" ? "waiting" : "running",
  };
}
export function presentSubagentSessions(events: readonly SessionStreamEvent[]): readonly SubagentSessionPresentation[] {
  const sessions = new Map<string, SubagentSessionPresentation>();
  for (const event of events) {
    if (event.type !== "call.requested" || event.data.capability.kind !== "agent") continue;
    const child = { ...presentSubagentCall(events, event.data.callId), callId: event.data.callId, task: subagentTask(event.data.input) };
    sessions.set(child.childSessionId ?? child.callId, child);
  }
  return [...sessions.values()];
}
function indexAssistantSegments(events: readonly SessionStreamEvent[]) {
  const turnEvents = new Map<string, { event: SessionStreamEvent; index: number }[]>();
  const turnStarts = new Map<string, number>();
  const receipts = new Map<string, number>();
  for (const [index, event] of events.entries()) {
    const turnId = eventTurnId(event);
    if (turnId) {
      const entries = turnEvents.get(turnId) ?? [];
      entries.push({ event, index });
      turnEvents.set(turnId, entries);
    }
    if (event.type === "turn.started" && !turnStarts.has(event.data.turnId)) turnStarts.set(event.data.turnId, index);
    if (event.type === "delivery.consumed") {
      const id = `${event.data.deliveryId}:user`;
      if (!receipts.has(id)) receipts.set(id, index);
    }
  }

  // Eve's row order determines steering boundaries, even when multiple
  // deliveries precede the first committed assistant content.
  const messages = presentationSnapshot(events).messages;
  const previousUser = new Map<string, string>();
  const nextUser = new Map<string, string>();
  const boundaries = new Map<string, { start?: number; end?: number }>();
  for (const message of messages) {
    const turnId = message.metadata?.turnId;
    if (!turnId) continue;
    const id = previousUser.get(turnId);
    boundaries.set(message.id, { start: id ? receipts.get(id) : undefined });
    if (message.role === "user") previousUser.set(turnId, message.id);
  }
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!;
    const turnId = message.metadata?.turnId;
    if (!turnId) continue;
    const id = nextUser.get(turnId);
    if (id) boundaries.get(message.id)!.end = receipts.get(id);
    if (message.role === "user") nextUser.set(turnId, message.id);
  }
  return { boundaries, turnEvents, turnStarts };
}

const assistantSegments = new WeakMap<readonly SessionStreamEvent[], {
  readonly length: number;
  readonly last: SessionStreamEvent | undefined;
  readonly index: ReturnType<typeof indexAssistantSegments>;
}>();

export function eventsForAssistantSegment(message: EveMessage, events: readonly SessionStreamEvent[]): { readonly events: readonly SessionStreamEvent[]; readonly settledAt?: number } {
  const turnId = message.metadata?.turnId;
  if (!turnId) return { events: [] };
  let cached = assistantSegments.get(events);
  const last = events.at(-1);
  if (!cached || cached.length !== events.length || cached.last !== last) {
    cached = { length: events.length, last, index: indexAssistantSegments(events) };
    assistantSegments.set(events, cached);
  }
  const { boundaries, turnEvents, turnStarts } = cached.index;
  const boundary = boundaries.get(message.id) ?? boundaries.get(`${turnId}:assistant`);
  const start = boundary?.start ?? turnStarts.get(turnId) ?? 0;
  const end = boundary?.end;
  return {
    events: (turnEvents.get(turnId) ?? []).flatMap(({ event, index }) =>
      index >= start && (end === undefined || index < end) ? [event] : [],
    ),
    ...(end !== undefined ? { settledAt: eventTimestamp(events[end]) } : {}),
  };
}

/** Visible output includes tool input previews before a call is committed. */
export function hasModelStepOutput(events: readonly SessionStreamEvent[], turnId: string | undefined, stepIndex: number): boolean {
  if (!turnId) return false;
  return presentationSnapshot(events).messages.some((message) => message.role === "assistant" && message.metadata?.turnId === turnId &&
    message.parts.some((part) => part.stepIndex === stepIndex && (
      part.type === "tool" && part.kind !== "control" || part.type === "text" && part.text.trim().length > 0
    )),
  );
}

/** Add only the current empty model step; Eve already owns real reasoning parts. */
export function withThinkingPlaceholder(message: EveMessage, events: readonly SessionStreamEvent[]): readonly EveMessagePart[] {
  const turnId = message.metadata?.turnId;
  if (!turnId || message.metadata?.status !== "streaming" || isLocallyInterruptedMessage(message)) return message.parts;
  const view = presentationSnapshot(events).view;
  const steps = runsForTurn(view, turnId);
  const stepIndex = steps.length - 1;
  const run = steps[stepIndex];
  if (!run || run.status === "settled" || message.parts.some((part) => part.type === "reasoning" && part.stepIndex === stepIndex)) return message.parts;
  if (hasModelStepOutput(events, turnId, stepIndex)) return message.parts;
  return orderReasoningBeforeTools([...message.parts, { type: "reasoning", state: "streaming", stepIndex, text: "" }]);
}
function subagentTask(input: unknown): string | undefined {
  if (!input || typeof input !== "object") return undefined;
  for (const key of ["task", "prompt", "message"]) { const value = Reflect.get(input, key); if (typeof value === "string") return value; }
  return undefined;
}
