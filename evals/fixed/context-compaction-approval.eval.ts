import { defineEval } from "eve/evals";
import { equals } from "eve/evals/expect";

export default defineEval({
  description: "Compacts before the next model call after a tool approval with per-turn host context.",
  tags: ["fixed", "compaction", "hitl", "sandbox"],
  async test(t) {
    const setup = await t.send(`EVAL_COMPACTION_FILL ${"context-evidence ".repeat(600)}`);
    setup.messageIncludes("COMPACTION_FILL_ACK");

    const parked = await setup.session.send("EVAL_COMPACTION_APPROVAL run the approved action.", {
      clientContext: ["HOST_CONTEXT_FOR_APPROVAL"],
    });
    parked.awaitingInput();
    parked.session.requireInteraction({ toolName: "bash" });
    parked.notEvent("context.started", { data: { kind: "compaction" } });

    const resumed = await parked.session.respondAll("approve");
    await t.require(resumed.sessionId, equals(setup.sessionId));
    t.succeeded();
    t.calledTool("bash", { output: /APPROVED/u, status: "completed", count: 1 });
    t.event("context.started", { data: { kind: "compaction" }, count: 1 });
    t.event("context.settled", { data: { kind: "compaction", outcome: "completed" }, count: 1 });
    t.eventsSatisfy("the next turn-owned model starts after compaction", (events) => {
      const compacted = events.findIndex((event) => event.type === "context.settled" && event.data.kind === "compaction");
      const lastModelStart = events.findLastIndex((event) => event.type === "model.started" && event.scope?.turnId !== undefined);
      return compacted >= 0 && compacted < lastModelStart;
    });
    resumed.messageIncludes("COMPACTION_APPROVAL_COMPLETED");
  },
});
