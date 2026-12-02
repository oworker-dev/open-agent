import type { SessionStreamEvent } from "eve/client";
import type { EveMessage } from "eve/react";
import type { DisplayEveMessage } from "./turn-presentation.js";

type CompactionSettlement = Extract<SessionStreamEvent, { type: "context.settled" }>;

export type ContextCompaction = {
  readonly id: string;
  status: CompactionSettlement["data"]["outcome"] | "running";
};

export function placeContextCompactions(events: readonly SessionStreamEvent[], messages: readonly DisplayEveMessage[]) {
  const beforeUser = new Map<string, ContextCompaction[]>();
  const afterUser = new Map<string, ContextCompaction[]>();
  const beforeReply = new Map<string, ContextCompaction[]>();
  const byChangeId = new Map<string, { notice: ContextCompaction; stop?: number }>();
  let betweenTurns: ContextCompaction[] = [];

  const users = new Map<string, EveMessage | undefined>();
  const stopByTurn = new Map<string, number>();
  for (const [index, message] of messages.entries()) {
    const turnId = message.metadata?.turnId;
    const stop = message.metadata?.localStopStreamIndex;
    if (turnId && stop !== undefined) stopByTurn.set(turnId, stop);
    if (message.role !== "user") continue;
    const next = messages[index + 1];
    users.set(message.id, next?.role === "assistant" && next.metadata?.turnId === turnId ? next : undefined);
  }

  const userByTurn = new Map<string, string>();
  for (const event of events) {
    if (event.type === "delivery.consumed" && event.data.parts.length) {
      const userId = `${event.data.deliveryId}:user`;
      userByTurn.set(event.data.turnId, userId);
      if (betweenTurns.length && users.has(userId)) {
        beforeUser.set(userId, betweenTurns);
        betweenTurns = [];
      }
    }
    if (event.type === "context.settled" && event.data.kind === "clear" &&
        event.data.outcome === "completed" && event.data.selects !== undefined) {
      betweenTurns = [];
    }
    if ((event.type !== "context.started" && event.type !== "context.settled") || event.data.kind !== "compaction") continue;
    const id = event.data.changeId;
    const existing = byChangeId.get(id);
    if (existing) {
      if (event.type === "context.settled" && (existing.stop === undefined || event.meta.position.line < existing.stop)) {
        existing.notice.status = event.data.outcome;
      }
      continue;
    }
    const turnId = event.type === "context.started" ? event.data.turnId ?? event.scope?.turnId : event.scope?.turnId;
    // An unscoped settlement on its own does not identify a chat position.
    if (event.type === "context.settled" && !turnId) continue;
    const stop = turnId ? stopByTurn.get(turnId) : undefined;
    if (stop !== undefined && event.meta.position.line >= stop) continue;
    const status = event.type === "context.settled" ? event.data.outcome : stop === undefined ? "running" : "interrupted";
    const notice: ContextCompaction = { id, status };
    byChangeId.set(id, { notice, stop });
    if (!turnId) {
      betweenTurns.push(notice);
      continue;
    }
    const userId = userByTurn.get(turnId);
    if (!userId || !users.has(userId)) continue;
    const assistant = users.get(userId);
    const anchor = assistant?.id ?? userId;
    const destination = assistant ? beforeReply : afterUser;
    const notices = destination.get(anchor) ?? [];
    notices.push(notice);
    destination.set(anchor, notices);
  }

  return { beforeUser, afterUser, beforeReply, tail: betweenTurns };
}
