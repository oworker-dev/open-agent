import type { SessionStreamEvent } from "eve/client";

export type AgentUsageSummary = {
  readonly cacheReadTokens: number;
  readonly cacheWriteTokens: number;
  readonly contextInputTokens: number | undefined;
  readonly costUsd: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly steps: number;
};

export function summarizeUsage(events: readonly SessionStreamEvent[]): AgentUsageSummary {
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let contextInputTokens: number | undefined;
  let costUsd = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let steps = 0;
  const contextChangeRuns = new Set<string>();

  for (const event of events) {
    if (event.type === "model.requested" && "changeId" in event.data.owner) {
      contextChangeRuns.add(event.data.runId);
    }
    if (event.type === "context.settled" && event.data.outcome === "completed" &&
      (event.data.kind === "clear" || event.data.kind === "compaction")) {
      contextInputTokens = undefined;
    }
    if (event.type !== "usage.recorded") continue;
    const { kind, owner, usage } = event.data;
    cacheReadTokens += usage.cacheReadTokens ?? 0;
    cacheWriteTokens += usage.cacheWriteTokens ?? 0;
    if (kind === "model" && owner && "runId" in owner &&
      event.scope?.changeId === undefined && !contextChangeRuns.has(owner.runId) &&
      usage.inputTokens !== undefined) {
      contextInputTokens = usage.inputTokens;
    }
    costUsd += usage.costUsd ?? 0;
    inputTokens += usage.inputTokens ?? 0;
    outputTokens += usage.outputTokens ?? 0;
    steps += 1;
  }

  return {
    cacheReadTokens,
    cacheWriteTokens,
    contextInputTokens,
    costUsd,
    inputTokens,
    outputTokens,
    steps,
  };
}

export function formatTokenCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}k`;
  return String(value);
}
