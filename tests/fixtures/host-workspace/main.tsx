import { createElement, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AgentWorkspace, createAgentThread, type AgentThreadStorage, type AgentTurnDeliverableRendererProps, type AgentWorkspaceHandle } from "@oworker/open-agent-ui";
import { ApprovalComposerTakeover } from "../../../packages/agent-ui/dist/agent-workspace/assistant-thread-surface.js";
import { AgentHostPresentationContext } from "../../../packages/agent-ui/dist/agent-workspace/host-presentation.js";
import { line, reply, startTurn } from "../../helpers/session-events.ts";
import "@oworker/open-agent-ui/styles.css";

const preferences = { modelId: "test-model", reasoning: "high" };
const events = [
  ...line(0, { type: "session.started", data: {} }),
  ...startTurn(1, "turn", "delivery", "Check the context"),
  ...reply(4, "turn", "delivery", "Done."),
  ...line(5, { type: "usage.recorded", data: {
    kind: "model", owner: { runId: "turn:run" },
    usage: { inputTokens: 32_100, outputTokens: 100, cacheReadTokens: 30_000, cacheWriteTokens: 0 },
  } }),
];
let loads = 0;
const paged = new URLSearchParams(location.search).has("paged");
const testDeliverables = new URLSearchParams(location.search).has("deliverables");
const testApprovals = new URLSearchParams(location.search).has("approvals");
const testComposer = new URLSearchParams(location.search).has("composer");
const testScroll = new URLSearchParams(location.search).has("scroll");
const testToolOutput = new URLSearchParams(location.search).has("tool-output");
const newThread = new URLSearchParams(location.search).has("new");
const scrollTurns = 54;
const scrollEvents = [
  ...line(0, { type: "session.started", data: {} }),
  ...Array.from({ length: scrollTurns }, (_, index) => [
    ...startTurn(index * 4 + 1, `turn-${index}`, `delivery-${index}`,
      `History request ${index}\n\n- Details for turn ${index}`, index ? `turn-${index - 1}` : null),
    ...reply(index * 4 + 4, `turn-${index}`, `delivery-${index}`, `History reply ${index}`),
  ]).flat(),
];
if (testDeliverables) {
  events.push(...startTurn(6, "delivery-turn", "delivery-request", "Export the report", "turn"));
  events.push(...line(9,
    { type: "call.requested", scope: { turnId: "delivery-turn" }, data: { callId: "host-deliver", owner: { runId: "delivery-turn:run" }, capability: { kind: "tool", name: "host_invoke" }, input: { capability: "report.deliver" } } },
    { type: "call.settled", scope: { turnId: "delivery-turn" }, data: { callId: "host-deliver", outcome: "completed", output: {
      capability: "report.deliver", output: { status: "delivered" },
      deliverables: [{ id: "report-v1", title: "Report", mediaType: "text/plain", url: "/reports/v1", version: "1" }],
    } } }));
  events.push(...reply(10, "delivery-turn", "delivery-request", "Report delivered."));
}
if (testToolOutput) {
  events.push(...startTurn(6, "tool-turn", "tool-delivery", "Read the notes", "turn"));
  events.push(...line(9,
    { type: "call.requested", scope: { turnId: "tool-turn" }, data: { callId: "read-notes", owner: { runId: "tool-turn:run" }, capability: { kind: "tool", name: "bash" }, input: { command: "cat notes.txt" } } },
    { type: "call.settled", scope: { turnId: "tool-turn" }, data: { callId: "read-notes", outcome: "completed", output: { __openAgentDeferredToolOutput: "position:9:1", callId: "read-notes" } } },
  ));
  events.push(...reply(10, "tool-turn", "tool-delivery", "The notes are ready."));
}
const storage: AgentThreadStorage = {
  async load() {
    loads++;
    if (testApprovals) return (await fetch("/fixture-thread-collection")).json();
    await new Promise(resolve => setTimeout(resolve, 250));
    return { version: 2, activeThreadId: "one", threads: [
      {
        ...createAgentThread(1, "First thread", preferences),
        id: "one",
        events: testScroll ? [] : paged ? events.slice(1) : events,
        ...(testScroll ? { hydration: "summary" as const } : {}),
        session: testDeliverables || testToolOutput ? { sessionId: "host-fixture-session", streamIndex: 11 } : { streamIndex: 6 },
        ...(paged ? { transcriptWindow: { startIndex: 1, endIndex: 6, total: 6, hasMoreBefore: true, compacted: true } } : {}),
      },
      { ...createAgentThread(2, "Second thread", preferences), id: "two" },
    ] };
  },
  ...(testScroll ? {
    async loadThreadWindow(_key: string, id: string, options?: { before?: number }) {
      const endIndex = options?.before ?? scrollEvents.length;
      const startIndex = Math.max(0, endIndex - 18 * 9);
      if (options?.before !== undefined) await fetch(`/fixture-history-delay?before=${endIndex}`);
      return {
        thread: { ...createAgentThread(1, "First thread", preferences), id,
          events: scrollEvents.slice(startIndex, endIndex), session: { streamIndex: scrollTurns * 4 + 1 } },
        window: { startIndex, endIndex, total: scrollEvents.length, compacted: true, hasMoreBefore: startIndex > 0 },
      };
    },
  } : {}),
  ...(testToolOutput ? {
    async loadToolOutput(_key: string, threadId: string, eventId: string, callId: string, signal?: AbortSignal) {
      const query = new URLSearchParams({ threadId, eventId, callId });
      const response = await fetch(`/fixture-tool-output?${query}`, { signal });
      if (!response.ok) throw new Error("Tool output unavailable");
      return response.json();
    },
  } : {}),
  save() {},
};

function ReportCards({ sessionId, turnId, deliverables, onOpenDeliverable }: AgentTurnDeliverableRendererProps) {
  return <div data-custom-delivery={`${sessionId}:${turnId}`}>
    {deliverables.map((item) =>
      <button key={item.id} onClick={() => onOpenDeliverable(item)}>Preview {item.title}</button>)}
  </div>;
}

function Fixture() {
  const ref = useRef<AgentWorkspaceHandle>(null);
  const [selected, setSelected] = useState<string>();
  const [action, setAction] = useState("");
  const [stop, setStop] = useState(false);
  const [throwDisplay, setThrowDisplay] = useState(false);
  const [customDeliverables, setCustomDeliverables] = useState(false);
  return <>
    <nav>
      <button onClick={() => ref.current?.selectThread("one")}>Host select first</button>
      <button onClick={() => ref.current?.selectThread("two")}>Host select second</button>
      <button onClick={() => ref.current?.createThread()}>Host new thread</button>
      <button onClick={() => setAction(`${ref.current?.selectThread("missing")}:${loads}`)}>Host invalid select</button>
      {testDeliverables && <button onClick={() => setCustomDeliverables((value) => !value)}>Toggle delivery renderer</button>}
      <output data-selection>{selected}</output><output data-action>{action}</output>
    </nav>
    <div style={{ height: 420 }} data-host-container>
      <AgentWorkspace
        ref={ref} models={[
          { id: "test-model", label: "Test model", contextWindowTokens: 100_000 },
          ...(testComposer ? [{ id: "other", label: "Other model", contextWindowTokens: 50_000 }] : []),
        ]}
        reasoningLevels={["high"]} defaultPreferences={preferences}
        initialThreadId={newThread ? null : "one"} threadStorage={storage} storageKey="host-fixture"
        runtimeStatus={{ provider: testApprovals || testComposer ? "ready" : "unconfigured" }} onActiveThreadChange={setSelected}
        client={testComposer ? { assetUpload: { async upload({ file }) {
          return { assetId: "fixture-local", filename: file.name, mediaType: file.type, sizeBytes: file.size };
        } } } : undefined}
        layout={{ height: "container", sidebar: "hidden" }}
        composerPlaceholder="Describe the operations goal"
        turnDeliverableRenderer={customDeliverables ? ReportCards : undefined}
        onOpenHostDeliverable={(item) => setAction(item.url)}
        approvalRenderer={testApprovals ? ({ request }) => <strong>{request.prompt}</strong> : undefined}
        hostSlots={{
          threadHeaderStart: <button>Host navigation</button>,
          ...(testComposer ? {
            composerAttachment: ({ addAsset, defaultControl, disabled }) => <>{defaultControl}<button type="button" disabled={disabled}
              onClick={() => void addAsset({ assetId: "stored-report", filename: "Stored report.txt", mediaType: "text/plain", sizeBytes: 31 })}>
              Pick library asset
            </button></>,
            composerModel: ({ preferences, onModelChange }) => <button type="button" onClick={() => onModelChange("other")}>{preferences.modelId}</button>,
          } : {}),
        }}
      />
    </div>
    <button onClick={() => setStop(true)}>Set stopping</button>
    <button onClick={() => setThrowDisplay(true)}>Break display</button>
    {!testApprovals && <AgentHostPresentationContext.Provider value={{ approvalRenderer: ({ request }) => {
      if (throwDisplay) throw new Error("fixture display error");
      return <strong>Host approval: {request.toolName}</strong>;
    } }}>
      <ApprovalComposerTakeover request={{ requestId: "approval", prompt: "Review this operation", toolName: "host_invoke", input: { privateDetails: "raw-input" } }}
        locale="en" cancellationState={stop ? "cancelling" : "idle"}
        onCancel={() => setAction("stopped")}
        onRespond={responses => { setAction(responses[0]?.optionId ?? ""); }} />
    </AgentHostPresentationContext.Provider>}
  </>;
}

createRoot(document.getElementById("root")!).render(createElement(Fixture));
