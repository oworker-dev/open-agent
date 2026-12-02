import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AgentMessage } from "@oworker/open-agent-ui";
import { conversationOf, type EveMessage, type SessionStreamEvent } from "eve/client";
import { placeContextCompactions } from "../../packages/agent-ui/dist/agent-workspace/context-compaction.js";
import {
  activeTurnIdAfterPendingSubmission, classifyAgentFailure, eventsBeforeLastUserTurn,
  eventsForAssistantSegment, failureForTurn, hasModelStepOutput, hasSettledLatestTurn, hasTerminalSessionBoundary,
  isRetryableAgentFailure, mergeSubagentSessions, presentAgentStep, presentAgentTurn,
  presentSubagentCall, reasoningContentForStep, reasoningTiming, unresolvedInputRequests, withThinkingPlaceholder,
} from "../../packages/agent-ui/dist/agent-workspace/turn-presentation.js";
import { summarizeUsage } from "../../packages/agent-ui/dist/agent-workspace/usage.js";
import { line, startTurn, reply } from "../helpers/session-events.ts";

const running = () => [...line(0, { type: "session.started", data: {} }), ...startTurn(1, "turn", "delivery", "Run")];
const assistant = (events: readonly SessionStreamEvent[]): EveMessage => {
  const message = conversationOf(events).messages.findLast((message) => message.role === "assistant");
  assert.ok(message); return message;
};
const error = { code: "MODEL_CALL_FAILED", message: "Provider stream interrupted" };
const tool = () => line(4,
  { type: "call.requested", scope: { turnId: "turn" }, data: { callId: "call", owner: { runId: "turn:run" }, capability: { kind: "tool", name: "bash" }, input: { command: "npm test" } } },
  { type: "call.started", scope: { turnId: "turn" }, data: { callId: "call" } });

test("a native running turn has one stable thinking anchor", () => {
  const events = running(); const message = assistant(events);
  assert.equal(message.id, "turn:assistant");
  const presentation = presentAgentTurn(message, events);
  assert.equal(presentation?.status, "running");
  assert.equal(presentation?.showExecutionGroup, false);
  assert.equal(presentAgentStep(events, "turn", 0).status, "running");
  assert.equal(hasSettledLatestTurn(events), false);
});

test("final reply is separate from tool execution and narration", () => {
  const events = [...running(), ...line(4, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "narration", runId: "turn:run", kind: "text", phase: "narration", value: "Checking" } }),
    ...tool().map((event) => ({ ...event, meta: { ...event.meta, position: { ...event.meta.position, line: 5 } } })),
    ...line(6, { type: "call.settled", scope: { turnId: "turn" }, data: { callId: "call", outcome: "completed", output: "ok" } }), ...reply(7, "turn", "delivery", "Done")];
  const presentation = presentAgentTurn(assistant(events), events);
  assert.equal(presentation?.finalPart?.text, "Done");
  assert.equal(presentation?.showExecutionGroup, true);
  assert.deepEqual(presentation?.processParts.map((part) => part.type), ["text", "tool"]);
  assert.equal(presentation?.status, "completed");
  assert.ok(presentation?.startedAt); assert.ok(presentation?.endedAt);
});

test("plain imported assistant messages remain ordinary dialogue", () => {
  const message: EveMessage = { id: "imported", role: "assistant", parts: [{ type: "text", state: "done", text: "Hello" }] };
  assert.equal(presentAgentTurn(message, []), undefined);
});

test("historical reasoning is never borrowed by an optimistic placeholder", () => {
  const events = [...running(), ...line(4, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "reason", runId: "turn:run", kind: "reasoning", phase: "narration", value: "Old reasoning" } })];
  assert.equal(reasoningContentForStep(events, undefined, undefined), "");
  assert.equal(reasoningContentForStep(events, "other", 0), "");
  assert.equal(reasoningContentForStep(events, "turn", 0), "Old reasoning");
});

test("empty reasoning completion does not fabricate content", () => {
  const events = [...running(), ...line(4, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "reason", runId: "turn:run", kind: "reasoning", phase: "narration", value: "" } })];
  assert.equal(reasoningContentForStep(events, "turn", 0), "");
});

test("tool input previews end the empty placeholder only for their own model step", () => {
  const events = running();
  assert.equal(hasModelStepOutput(events, "turn", 0), false);
  assert.equal(withThinkingPlaceholder(assistant(events), events)[0]?.type, "reasoning");
  events.push(...line(4, { type: "call.input", scope: { turnId: "turn", runId: "turn:run" }, data: {
    callId: "file", kind: "tool", name: "edit_file", delta: '{"path":"example.txt"',
  } }));
  assert.equal(hasModelStepOutput(events, "turn", 0), true);
  assert.equal(hasModelStepOutput(events, undefined, 0), false);
  assert.equal(hasModelStepOutput(events, "other", 0), false);
  assert.equal(hasModelStepOutput(events, "turn", 1), false);
  assert.deepEqual(withThinkingPlaceholder(assistant(events), events).map((part) => part.type), ["tool"]);
});

test("step output includes streamed and committed text while excluding control calls", () => {
  const control = [...running(), ...line(4, { type: "call.requested", scope: { turnId: "turn" }, data: {
    callId: "control", owner: { runId: "turn:run" }, capability: { kind: "control", name: "wait" }, input: {},
  } })];
  assert.equal(hasModelStepOutput(control, "turn", 0), false);
  const streamed = [...running(), ...line(4, { type: "content.delta", scope: { turnId: "turn", runId: "turn:run" }, data: {
    partId: "text", kind: "text", delta: "Reply started",
  } })];
  assert.equal(hasModelStepOutput(streamed, "turn", 0), true);
  const completed = [...running(), ...line(4, { type: "content.completed", scope: { turnId: "turn" }, data: {
    partId: "text", runId: "turn:run", kind: "text", phase: "reply", value: "Reply finished",
  } })];
  assert.equal(hasModelStepOutput(completed, "turn", 0), true);
});

test("reasoning stops timing at its content boundary while the model continues", () => {
  const events = [...running(), ...line(4, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "reason", runId: "turn:run", kind: "reasoning", phase: "narration", value: "Finished thinking" } }),
    ...line(8, { type: "content.delta", scope: { turnId: "turn", runId: "turn:run" }, data: { partId: "reply", kind: "text", delta: "Still writing" } })];
  assert.equal(presentAgentStep(events, "turn", 0).endedAt, undefined);
  assert.equal(reasoningTiming(events, "turn", 0).endedAt, Date.parse(events.find((event) => event.type === "content.completed")!.meta.at));
  assert.deepEqual(reasoningTiming(events, undefined, 0), {});
  const continued = [...events, ...line(9, { type: "content.delta", scope: { turnId: "turn", runId: "turn:run" }, data: { partId: "reason2", kind: "reasoning", delta: "Another summary" } })];
  assert.equal(reasoningTiming(continued, "turn", 0).endedAt, undefined);
});

test("late reasoning completion stays before its tools without moving the next step", () => {
  const events = [...running(), ...tool(), ...line(5,
    { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "reason", runId: "turn:run", kind: "reasoning", phase: "narration", value: "Earlier thought" } },
    { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "completed", finishReason: "tool-calls" } }),
    ...line(6,
      { type: "model.requested", scope: { turnId: "turn" }, data: { runId: "next", owner: { turnId: "turn" } } },
      { type: "model.started", scope: { turnId: "turn" }, data: { runId: "next", modelId: "test", attempt: 0 } }),
    ...line(7, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "reason2", runId: "next", kind: "reasoning", phase: "narration", value: "Next thought" } })];
  assert.deepEqual(presentAgentTurn(assistant(events), events)?.processParts.map((part) => [part.type, part.stepIndex]), [["reasoning", 0], ["tool", 0], ["reasoning", 1]]);
  // Presentation does not change the official transcript or its coordinates.
  assert.equal(assistant(events).parts[0]?.type, "tool");
});

test("distinct reasoning summaries remain separate paragraphs", () => {
  const events = [...running(), ...line(4, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "r1", runId: "turn:run", kind: "reasoning", phase: "narration", value: "**First**" } }),
    ...line(5, { type: "content.delta", scope: { turnId: "turn", runId: "turn:run" }, data: { partId: "r2", kind: "reasoning", delta: "**Second**" } })];
  assert.equal(reasoningContentForStep(events, "turn", 0), "**First**\n\n**Second**");
});

for (const outcome of ["failed", "interrupted", "completed"] as const) test(`a ${outcome} tool retains its durable identity and diagnostics`, () => {
  const events = [...running(), ...tool(), ...line(5, { type: "call.settled", scope: { turnId: "turn" }, data: { callId: "call", outcome, ...(outcome === "completed" ? { output: "ok" } : { error }) } })];
  const part = assistant(events).parts.find((part) => part.type === "tool");
  assert.equal(part?.callId, "call");
  assert.equal(part?.state, outcome === "interrupted" ? "cancelled" : outcome);
  if (outcome !== "completed") assert.deepEqual(part?.error, error);
});

test("failed model diagnostics attach to the owning step and turn", () => {
  const events = [...running(), ...line(4,
    { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "failed", error } },
    { type: "turn.settled", data: { turnId: "turn", outcome: "failed", error } })];
  assert.deepEqual(failureForTurn(events, "turn"), error);
  assert.equal(presentAgentStep(events, "turn", 0).status, "failed");
  assert.equal(presentAgentTurn(assistant(events), events)?.status, "failed");
  assert.equal(hasSettledLatestTurn(events), true);
  assert.equal(hasTerminalSessionBoundary(events), false);
});

test("cumulative input exhaustion is a single turn failure even after a model retry", () => {
  const budgetError = { code: "HOOK_FAILED", message: "AgentRun policy exceeded maxInputTokens (1009573 > 1000000)." };
  const events = [...running(), ...line(4,
    { type: "model.retried", scope: { turnId: "turn" }, data: { runId: "turn:run", attempt: 0, error } }),
    ...line(5,
      { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "reason", runId: "turn:run", kind: "reasoning", phase: "narration", value: "Preparing the next step" } },
      { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "failed", error: budgetError } },
      { type: "turn.settled", data: { turnId: "turn", outcome: "failed", error: budgetError } })];
  const step = presentAgentStep(events, "turn", 0);
  assert.equal(step.failure, undefined);
  assert.equal(step.retry, undefined);
  assert.equal(presentAgentTurn(assistant(events), events)?.status, "failed");
  assert.deepEqual(failureForTurn(events, "turn"), budgetError);
  assert.equal(classifyAgentFailure(budgetError), "input-budget");
  assert.equal(isRetryableAgentFailure(budgetError), false);
  const html = renderToStaticMarkup(createElement(AgentMessage, {
    canRespond: false, events, isStreaming: false, locale: "zh-CN", message: assistant(events),
    onInputResponses: () => {},
  }));
  assert.equal(html.match(/data-agent-failure-alert/gu)?.length, 1);
  assert.match(html, /已达累计输入上限/u);
  assert.doesNotMatch(html, /正在重试/u);
});

test("model-only failures do not create a tool execution group", () => {
  const events = [...running(), ...line(4,
    { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "failed", error } },
    { type: "turn.settled", data: { turnId: "turn", outcome: "failed", error } })];
  assert.equal(presentAgentTurn(assistant(events), events)?.showExecutionGroup, false);
});

test("internal control calls stay out of the user-facing execution group", () => {
  const events = [...running(), ...line(4, { type: "call.requested", scope: { turnId: "turn" }, data: {
    callId: "control", owner: { runId: "turn:run" }, capability: { kind: "control", name: "wait" }, input: { taskId: "task" },
  } })];
  assert.equal(presentAgentTurn(assistant(events), events)?.showExecutionGroup, false);
});

test("only explicit model retry facts create retry attempts", () => {
  const events = [...running(), ...line(4, { type: "model.retried", scope: { turnId: "turn" }, data: { runId: "turn:run", attempt: 0, error } }),
    ...line(5, { type: "model.started", scope: { turnId: "turn" }, data: { runId: "turn:run", attempt: 1, modelId: "test" } })];
  assert.equal(presentAgentStep(events, "turn", 0).retry?.attempt, 1);
  assert.equal(presentAgentStep(running(), "turn", 0).retry, undefined);
});

test("exhausted retries preserve all real attempts and terminal failure", () => {
  const events = [...running(), ...line(4, { type: "model.retried", scope: { turnId: "turn" }, data: { runId: "turn:run", attempt: 0, error } }),
    ...line(5, { type: "model.retried", scope: { turnId: "turn" }, data: { runId: "turn:run", attempt: 1, error } }),
    ...line(6, { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "failed", error } }, { type: "turn.settled", data: { turnId: "turn", outcome: "failed", error } })];
  const step = presentAgentStep(events, "turn", 0);
  assert.deepEqual(step.retries?.map((retry) => retry.attempt), [1, 2]);
  assert.equal(step.retry?.exhausted, true);
});

for (const [code, message, category] of [
  ["TIMEOUT", "Request timed out", "timeout"], ["FETCH", "socket closed", "network"],
  ["MODEL_CALL_FAILED", "Provider stream interrupted", "provider"], ["UNKNOWN", "Execution failed", "unknown"],
] as const) test(`failure classification preserves ${category} diagnostics`, () => assert.equal(classifyAgentFailure({ code, message }), category));

test("explicit terminal provider policy overrides retry heuristics", () => {
  assert.equal(isRetryableAgentFailure({ ...error, retryable: false, statusCode: 503 }), false);
  assert.equal(isRetryableAgentFailure({ ...error, retryable: true, statusCode: 400 }), true);
  assert.equal(isRetryableAgentFailure({ ...error, statusCode: 403 }), true);
  assert.equal(isRetryableAgentFailure({ ...error, statusCode: 404 }), true);
  assert.equal(isRetryableAgentFailure({ code: "INVALID_REQUEST", message: "Unauthorized", statusCode: 401 }), false);
});

const question = (id: string) => ({ type: "interaction.opened" as const, scope: { turnId: "turn" }, data: { interactionId: id, subject: { turnId: "turn" }, request: { kind: "question" as const, prompt: "Choose" } } });

test("native questions keep one waiting execution and close on settlement", () => {
  const events = [...running(), ...line(4, question("question"), { type: "turn.paused", data: { turnId: "turn", awaiting: [{ interactionId: "question" }] } })];
  assert.equal(unresolvedInputRequests(events).length, 1);
  assert.equal(presentAgentTurn(assistant(events), events)?.status, "waiting");
  assert.equal(presentAgentTurn(assistant(events), events)?.waitingFor, "question");
  assert.equal(presentAgentTurn(assistant(events), events)?.showExecutionGroup, true);
  assert.equal(unresolvedInputRequests(events, new Set(["question"])).length, 0);
  events.push(...line(5, { type: "interaction.settled", data: { interactionId: "question", outcome: "accepted" } }));
  assert.equal(unresolvedInputRequests(events).length, 0);
});

test("consecutive questions preserve ordering and only the newest stays pending", () => {
  const events = [...running(), ...line(4, question("first")), ...line(5, { type: "interaction.settled", data: { interactionId: "first", outcome: "accepted" } }), ...line(6, question("second"))];
  assert.deepEqual(unresolvedInputRequests(events).map((request) => request.interactionId), ["second"]);
  assert.deepEqual(assistant(events).parts.filter((part) => part.type === "interaction").map((part) => part.interactionId), ["first", "second"]);
});

test("root approvals are attached to their tool once", () => {
  const events = [...running(), ...tool(), ...line(5, { type: "interaction.opened", scope: { turnId: "turn" }, data: { interactionId: "approval", subject: { callId: "call" }, request: { kind: "approval", prompt: "Approve?" } } })];
  const message = assistant(events);
  assert.equal(message.parts.filter((part) => part.type === "interaction").length, 0);
  assert.equal(message.parts.find((part) => part.type === "tool")?.interaction?.interactionId, "approval");
});

test("steering stays between the assistant content produced before and after admission", () => {
  const events = [...running(), ...line(4, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "before", runId: "turn:run", kind: "text", phase: "narration", value: "Before" } }),
    ...line(5, { type: "delivery.admitted", data: { deliveryId: "steer", source: { channel: "eve" } } }),
    ...line(6, { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer", turnId: "turn", parts: [{ kind: "text", text: "Adjust" }] } }),
    ...line(7, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "after", runId: "turn:run", kind: "text", phase: "reply", value: "After" } })];
  const messages = conversationOf(events).messages;
  assert.deepEqual(messages.map((message) => message.id), ["delivery:user", "turn:assistant", "steer:user", "turn:steer:assistant"]);
  const first = messages[1]!; const last = messages[3]!;
  assert.ok(eventsForAssistantSegment(first, events).settledAt);
  assert.equal(eventsForAssistantSegment(last, events).events.some((event) => event.type === "content.completed" && event.data.partId === "before"), false);
  assert.equal(presentAgentTurn(first, events)?.finalPart, undefined);
  assert.equal(presentAgentTurn(last, events)?.finalPart?.text, "After");
});

test("compaction notices stay with their original segment when later history loads", () => {
  const events = [...running(), ...line(4,
    { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "before", runId: "turn:run", kind: "text", phase: "narration", value: "Before" } },
    { type: "context.started", data: { changeId: "automatic", kind: "compaction", turnId: "turn" } },
  ), ...line(5,
    { type: "context.settled", scope: { turnId: "turn" }, data: { changeId: "automatic", kind: "compaction", outcome: "completed" } },
    { type: "delivery.admitted", data: { deliveryId: "steer", source: { channel: "eve" } } },
    { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer", turnId: "turn", parts: [{ kind: "text", text: "Adjust" }] } },
  ), ...reply(6, "turn", "delivery", "After"), ...line(7,
    { type: "context.started", data: { changeId: "manual", kind: "compaction" } },
    { type: "context.settled", data: { changeId: "manual", kind: "compaction", outcome: "completed" } },
  ), ...startTurn(8, "next", "next-delivery", "Continue", "turn")];
  const messages = conversationOf(events).messages;
  const notices = placeContextCompactions(events, messages);
  assert.deepEqual([...notices.beforeReply], [["turn:assistant", [{ id: "automatic", status: "completed" }]]]);
  assert.deepEqual([...notices.beforeUser], [["next-delivery:user", [{ id: "manual", status: "completed" }]]]);
  assert.deepEqual(notices.tail, []);
  const withoutStart = events.filter((event) => event.type !== "context.started" || event.data.changeId !== "automatic");
  assert.deepEqual(placeContextCompactions(withoutStart, messages), notices);
});

test("a stopped compaction keeps its stopped notice if the summary abort is reported as a failure", () => {
  const events = [...running(), ...line(4,
    { type: "context.started", data: { changeId: "first", kind: "compaction", turnId: "turn" } },
    { type: "context.settled", data: { changeId: "first", kind: "compaction", outcome: "completed" } },
    { type: "context.started", data: { changeId: "automatic", kind: "compaction", turnId: "turn" } },
  ), ...line(5, { type: "context.settled", data: { changeId: "automatic", kind: "compaction", outcome: "failed" } })];
  const messages = conversationOf(events).messages.map((message) => message.role === "assistant"
    ? { ...message, metadata: { ...message.metadata, localStopStreamIndex: 5 } }
    : message);
  assert.deepEqual(placeContextCompactions(events, messages).beforeReply.get("turn:assistant"), [
    { id: "first", status: "completed" },
    { id: "automatic", status: "interrupted" },
  ]);
});

test("steered thinking keeps the full turn's step index and never reinserts earlier reasoning", () => {
  const events = [...running(), ...line(4,
    { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "old-thought", runId: "turn:run", kind: "reasoning", phase: "narration", value: "Earlier thought" } },
    { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "interrupted" } },
  ), ...line(5,
    { type: "delivery.admitted", data: { deliveryId: "steer", source: { channel: "eve" } } },
    { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer", turnId: "turn", parts: [{ kind: "text", text: "Correction" }] } },
    { type: "model.requested", scope: { turnId: "turn" }, data: { runId: "corrected-run", owner: { turnId: "turn" } } },
    { type: "model.started", scope: { turnId: "turn" }, data: { runId: "corrected-run", modelId: "test", attempt: 0 } },
  )];
  const before = conversationOf(events).messages[1]!;
  assert.deepEqual(withThinkingPlaceholder(before, events), before.parts);
  assert.deepEqual(withThinkingPlaceholder(assistant(events), events), [{ type: "reasoning", state: "streaming", stepIndex: 1, text: "" }]);
  events.push(...line(6, { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "new-thought", runId: "corrected-run", kind: "reasoning", phase: "narration", value: "Corrected thought" } }));
  const after = assistant(events);
  assert.deepEqual(withThinkingPlaceholder(after, events), after.parts);
  assert.deepEqual(after.parts.map((part) => [part.type, "text" in part ? part.text : "", part.stepIndex]), [["reasoning", "Corrected thought", 1]]);
});

test("later tools, approval, and failure cannot change an earlier segment's presentation", () => {
  const events = [...running(), ...line(4,
    { type: "content.completed", scope: { turnId: "turn" }, data: { partId: "before", runId: "turn:run", kind: "text", phase: "narration", value: "Before correction" } },
    { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "completed" } },
  ), ...line(5,
    { type: "delivery.admitted", data: { deliveryId: "steer", source: { channel: "eve" } } },
    { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer", turnId: "turn", parts: [{ kind: "text", text: "Correction" }] } },
    { type: "model.requested", scope: { turnId: "turn" }, data: { runId: "next-run", owner: { turnId: "turn" } } },
    { type: "model.started", scope: { turnId: "turn" }, data: { runId: "next-run", modelId: "test", attempt: 0 } },
  ), ...line(6,
    { type: "call.requested", scope: { turnId: "turn" }, data: { callId: "next-call", owner: { runId: "next-run" }, capability: { kind: "tool", name: "bash" }, input: { command: "printf ok" } } },
    { type: "interaction.opened", scope: { turnId: "turn" }, data: { interactionId: "next-approval", subject: { callId: "next-call" }, request: { kind: "approval", prompt: "Allow?" } } },
  )];
  const first = conversationOf(events).messages[1]!;
  const before = presentAgentTurn(first, events);
  assert.equal(before?.status, "completed");
  assert.equal(before?.showExecutionGroup, false);
  assert.equal(before?.waitingFor, undefined);
  assert.equal(presentAgentTurn(assistant(events), events)?.status, "waiting");
  assert.equal(presentAgentTurn(assistant(events), events)?.showExecutionGroup, true);
  events.push(...line(7, { type: "turn.settled", data: { turnId: "turn", outcome: "failed", error } }));
  assert.deepEqual(presentAgentTurn(first, events), before);
  assert.equal(presentAgentTurn(assistant(events), events)?.status, "failed");
});

test("coalesced corrections before output anchor the root assistant to the latest user", () => {
  const events = [...running(), ...line(4,
    { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "interrupted" } },
    { type: "delivery.admitted", data: { deliveryId: "steer-1", source: { channel: "eve" } } },
    { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer-1", turnId: "turn", parts: [{ kind: "text", text: "First correction" }] } },
    { type: "delivery.admitted", data: { deliveryId: "steer-2", source: { channel: "eve" } } },
    { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer-2", turnId: "turn", parts: [{ kind: "text", text: "Second correction" }] } },
    { type: "model.requested", scope: { turnId: "turn" }, data: { runId: "next-run", owner: { turnId: "turn" } } },
  ), ...line(5, { type: "model.started", scope: { turnId: "turn" }, data: { runId: "next-run", modelId: "test", attempt: 0 } })];
  const message = assistant(events);
  assert.equal(message.id, "turn:assistant");
  const segment = eventsForAssistantSegment({ ...message, id: "pending:assistant" }, events);
  assert.ok(segment.events[0]?.type === "delivery.consumed");
  assert.equal(segment.events[0]?.data.deliveryId, "steer-2");
  assert.equal(segment.settledAt, undefined);
  assert.equal(presentAgentTurn(message, events)?.status, "running");
  assert.deepEqual(withThinkingPlaceholder(message, events).map((part) => part.stepIndex), [1]);
});

test("steering leaves an earlier background call and its approval live until that call settles", () => {
  const events = [...running(), ...tool(), ...line(5,
    { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "completed" } },
    { type: "delivery.admitted", data: { deliveryId: "steer", source: { channel: "eve" } } },
    { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer", turnId: "turn", parts: [{ kind: "text", text: "Continue with another task" }] } },
    { type: "model.requested", scope: { turnId: "turn" }, data: { runId: "next-run", owner: { turnId: "turn" } } },
  )];
  const first = () => conversationOf(events).messages[1]!;
  assert.equal(presentAgentTurn(first(), events)?.status, "running");
  assert.equal(presentAgentTurn(first(), events)?.endedAt, undefined);
  events.push(...line(6, { type: "interaction.opened", scope: { turnId: "turn" }, data: {
    interactionId: "earlier-approval", subject: { callId: "call" }, request: { kind: "approval", prompt: "Allow the earlier task?" },
  } }));
  assert.equal(presentAgentTurn(first(), events)?.status, "waiting");
  assert.equal(presentAgentTurn(assistant(events), events)?.waitingFor, undefined);
  events.push(...line(7,
    { type: "interaction.settled", data: { interactionId: "earlier-approval", outcome: "accepted" } },
    { type: "call.settled", scope: { turnId: "turn" }, data: { callId: "call", outcome: "completed", output: "Complete" } },
  ));
  assert.equal(presentAgentTurn(first(), events)?.status, "completed");
  assert.equal(presentAgentTurn(first(), events)?.endedAt, Date.parse(events.at(-1)!.meta.at));
});

test("subagent call lifecycle uses the durable child id", () => {
  const events = [...running(), ...line(4,
    { type: "call.requested", scope: { turnId: "turn" }, data: { callId: "child-call", owner: { runId: "turn:run" }, capability: { kind: "agent", name: "researcher" }, input: { message: "Investigate" } } },
    { type: "child.opened", scope: { turnId: "turn" }, data: { sessionId: "child", owner: { callId: "child-call" }, name: "researcher", stream: "/sessions/child/stream" } })];
  assert.equal(presentSubagentCall(events, "child-call").childSessionId, "child");
  assert.equal(mergeSubagentSessions(events)[0]?.task, "Investigate");
  const durable = [{ childSessionId: "child", name: "researcher", nickname: "代码审查", status: "completed" as const }];
  assert.equal(mergeSubagentSessions(events, durable)[0]?.nickname, "代码审查");
  assert.equal(mergeSubagentSessions([], durable)[0]?.nickname, "代码审查");
  events.push(...line(5, { type: "call.settled", scope: { turnId: "turn" }, data: { callId: "child-call", outcome: "interrupted" } }));
  assert.equal(presentSubagentCall(events, "child-call").status, "cancelled");
});

test("continued agent tasks keep their child and original role without duplicating the list", () => {
  const events = [...running(), ...line(4,
    { type: "call.requested", scope: { turnId: "turn" }, data: { callId: "first", owner: { runId: "turn:run" }, capability: { kind: "agent", name: "agent" }, input: { message: "Review", nickname: "代码审查" } } },
    { type: "task.started", data: { taskId: "review-task", kind: "agent", name: "agent", startedBy: { callId: "first" } } },
    { type: "call.started", data: { callId: "first", taskId: "review-task" } },
    { type: "child.opened", data: { sessionId: "review-child", owner: { taskId: "review-task" }, name: "agent", stream: "/sessions/review-child/stream" } },
    { type: "call.settled", data: { callId: "first", outcome: "completed", output: "Done" } }),
    ...line(5,
      { type: "call.requested", scope: { turnId: "turn" }, data: { callId: "continue", owner: { runId: "turn:run" }, capability: { kind: "agent", name: "agent" }, input: { taskId: "review-task", message: "Review again", nickname: "Changed" } } },
      { type: "call.started", data: { callId: "continue", taskId: "review-task" } }),
  ];
  const continued = presentSubagentCall(events, "continue");
  assert.equal(continued.childSessionId, "review-child");
  assert.equal(continued.nickname, "代码审查");
  const children = mergeSubagentSessions(events);
  assert.equal(children.length, 1);
  assert.equal(children[0]?.task, "Review again");
});

test("terminal session boundaries remain distinct from settled live sessions", () => {
  const events = [...running(), ...reply(4, "turn", "delivery", "Done")];
  assert.equal(hasTerminalSessionBoundary(events), false);
  assert.equal(hasSettledLatestTurn(events), true);
  events.push(...line(5, { type: "session.ended", data: { outcome: "completed" } }));
  assert.equal(hasTerminalSessionBoundary(events), true);
});

test("pending admissions never alias a prior turn from timestamp proximity", () => {
  const events = running();
  assert.equal(activeTurnIdAfterPendingSubmission(events, { eventCountAtSubmission: events.length, submittedAt: 0 }), undefined);
  assert.equal(activeTurnIdAfterPendingSubmission(events, { eventCountAtSubmission: 0, submittedAt: 0 }), "turn");
});

test("edit prefix ends before the latest turn and retains earlier complete commits", () => {
  const first = [...running(), ...reply(4, "turn", "delivery", "Done")];
  const events = [...first, ...startTurn(5, "next", "next-delivery", "Edit", "turn")];
  const prefix = eventsBeforeLastUserTurn(events);
  assert.deepEqual(prefix, [...first, events[first.length]!]); // admitted, but not consumed
  assert.equal(prefix.at(-1)?.meta.endOfLine, undefined);
});

test("streamed text only changes usage when the provider reports it", () => {
  const events = [...running(), ...line(4, { type: "content.delta", scope: { turnId: "turn", runId: "turn:run" }, data: { partId: "answer", kind: "text", delta: "x".repeat(400) } })];
  assert.equal(summarizeUsage(events).contextInputTokens, undefined);
  assert.equal(summarizeUsage(events).outputTokens, 0);
  events.push(...line(5, { type: "usage.recorded", data: { kind: "model", owner: { runId: "turn:run" }, usage: { inputTokens: 200, outputTokens: 100, cacheReadTokens: 50, cacheWriteTokens: 0, costUsd: 0.01 } } }));
  assert.equal(summarizeUsage(events).contextInputTokens, 200);
  assert.equal(summarizeUsage(events).outputTokens, 100);
});

test("delegation and summary spend count toward totals without replacing the model input", () => {
  const usage = (inputTokens: number, outputTokens = 0, cacheReadTokens = 0) => ({
    inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens: 0,
  });
  const events = [...running(),
    ...line(4, { type: "usage.recorded", data: { kind: "model", owner: { runId: "turn:run" }, usage: usage(305_857, 100, 280_000) } }),
    ...line(5, { type: "usage.recorded", data: { kind: "model", owner: { callId: "child" }, usage: usage(12_000, 30) } }),
    ...line(6, { type: "usage.recorded", data: { kind: "delegated-late", usage: usage(500) } }),
    ...line(7, { type: "model.requested", data: { runId: "summary", owner: { changeId: "compact" } } }),
    ...line(8, { type: "usage.recorded", data: { kind: "model", owner: { runId: "summary" }, usage: usage(200_000, 200) } }),
    ...line(9, { type: "context.settled", data: { changeId: "compact", kind: "compaction", outcome: "failed" } }),
  ];
  assert.deepEqual(summarizeUsage(events), {
    cacheReadTokens: 280_000, cacheWriteTokens: 0, contextInputTokens: 305_857,
    costUsd: 0, inputTokens: 518_357, outputTokens: 330, steps: 4,
  });
  events.push(...line(10, { type: "context.settled", data: { changeId: "compact-again", kind: "compaction", outcome: "completed" } }));
  assert.equal(summarizeUsage(events).contextInputTokens, undefined);
  events.push(...line(11, { type: "usage.recorded", data: { kind: "model", owner: { runId: "next-model" }, usage: usage(8_000) } }));
  assert.equal(summarizeUsage(events).contextInputTokens, 8_000);
  events.push(...line(12, { type: "context.settled", data: { changeId: "clear", kind: "clear", outcome: "completed", selects: null } }));
  assert.equal(summarizeUsage(events).contextInputTokens, undefined);
  assert.equal(summarizeUsage(events).inputTokens, 526_357);
});
