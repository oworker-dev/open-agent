import assert from "node:assert/strict";
import test from "node:test";
import { createAgentSessionControlClient } from "@oworker/open-agent-client/session-control";
import type { AgentSessionSteerRequest } from "@oworker/open-agent-contracts/agent-session";
import { DEFAULT_AGENT_RUNTIME_CONFIG } from "../../lib/agent-runtime-config.ts";
import { enqueueAgentMailboxHttpRequest } from "../../server/agent-mailbox/http.ts";
import type { AgentMailboxItem, AgentMailboxStore } from "../../server/data/agent-mailbox-store.ts";

const steerRequest: AgentSessionSteerRequest = {
  clientMessageId: "client-1",
  expectedTurnId: "turn-1",
  message: "Continue",
  operationId: "operation-1",
  preferences: {
    executionMode: "standard",
    modelId: DEFAULT_AGENT_RUNTIME_CONFIG.defaultModelId,
    reasoning: "high",
  },
};

test("session control client uses absolute cursors and preserves cancellation", async () => {
  const requests: Array<{ body?: string; method?: string; url: string }> = [];
  const client = createAgentSessionControlClient({
    baseUrl: "https://agent.example/",
    getAccessToken: () => "token",
  }, async (input, init) => {
    const url = String(input);
    requests.push({ body: typeof init?.body === "string" ? init.body : undefined, method: init?.method, url });
    if (init?.method === "GET") {
      return Response.json({
        events: [],
        hasMore: false,
        nextCursor: 3,
        session: {
          cursor: { streamIndex: 3, sessionId: "session-1" },
          sessionId: "session-1",
          status: "waiting",
        },
      });
    }
    return Response.json({
      ok: true,
      sessionId: "session-1",
      status: "accepted",
    }, { status: 202 });
  });

  const history = await client.history("session-1", { after: 3, limit: 10 });
  assert.equal(history.nextCursor, 3);
  assert.equal((await client.cancel("session-1")).status, "accepted");
  assert.match(requests[0]?.url ?? "", /after=3&limit=10/);
  assert.deepEqual(JSON.parse(requests[1]?.body ?? "{}"), {
    action: "cancel",
    sessionId: "session-1",
  });
});

test("steer crosses the real mailbox parser and preserves idempotent admission receipts", async () => {
  const { client, items, requests, statuses } = mailboxClient();
  const receipt = await client.steer("session-1", steerRequest);
  assert.deepEqual(receipt, {
    clientMessageId: "client-1",
    itemId: "mail-1",
    ok: true,
    operationId: "operation-1",
    status: "queued",
  });
  assert.deepEqual(await requests[0]!.json(), {
    action: "steer",
    ...steerRequest,
    operationKind: "steer",
    sessionId: "session-1",
  });
  assert.deepEqual(items[0]?.payload.operation, {
    expectedTurnId: "turn-1",
    kind: "steer",
    operationId: "operation-1",
  });
  assert.deepEqual(items[0]?.payload.preferences, steerRequest.preferences);
  assert.deepEqual(await client.steer("session-1", steerRequest), receipt);
  assert.deepEqual(statuses, [202, 200]);
  assert.equal(items.length, 1);
  await assert.rejects(client.steer("session-1", { ...steerRequest, message: "Changed" }), /another payload/);
  assert.equal(statuses.at(-1), 409);
  assert.equal(items.length, 1);
});

test("steer retains target-turn and published-preference validation without enqueueing invalid requests", async () => {
  const { client, items, statuses } = mailboxClient();
  // Exercise untyped callers as well as the required fields in the SDK contract.
  await assert.rejects(client.steer("session-1", {
    ...steerRequest,
    expectedTurnId: undefined,
  } as unknown as AgentSessionSteerRequest), /expectedTurnId is required/);
  await assert.rejects(client.steer("session-1", {
    ...steerRequest,
    preferences: undefined,
  } as unknown as AgentSessionSteerRequest), /preference snapshot is required/);
  await assert.rejects(client.steer("session-1", {
    ...steerRequest,
    preferences: { ...steerRequest.preferences, modelId: "unpublished-model" },
  }), /not published/);
  assert.deepEqual(statuses, [400, 400, 400]);
  assert.equal(items.length, 0);
});

test("steer replays durable mailbox states and maps ambiguous admission to the public operation state", async () => {
  const { client, items } = mailboxClient();
  await client.steer("session-1", steerRequest);
  for (const status of ["delivering", "accepted", "committed", "failed", "cancelled", "submission-ambiguous"] as const) {
    items[0] = { ...items[0]!, status };
    const receipt = await client.steer("session-1", steerRequest);
    assert.equal(receipt.status, status === "submission-ambiguous" ? "ambiguous" : status);
    assert.equal(receipt.itemId, "mail-1");
  }
});

test("steer rejects malformed or mismatched successful receipts", async () => {
  const validItem = {
    clientMessageId: steerRequest.clientMessageId,
    itemId: "mail-1",
    operationId: steerRequest.operationId,
    status: "queued",
  };
  for (const body of [
    { ok: true },
    { ok: false, item: validItem },
    { ok: true, item: { ...validItem, itemId: "" } },
    { ok: true, item: { ...validItem, status: "unexpected" } },
    { ok: true, item: { ...validItem, clientMessageId: "another-message" } },
    { ok: true, item: { ...validItem, operationId: "another-operation" } },
  ]) {
    const client = createAgentSessionControlClient({
      baseUrl: "https://agent.example",
      getAccessToken: () => "token",
    }, async () => Response.json(body, { status: 202 }));
    await assert.rejects(client.steer("session-1", steerRequest), /invalid.*receipt/i);
  }
});

test("session control client validates cursors locally", async () => {
  const client = createAgentSessionControlClient({
    baseUrl: "https://agent.example",
    getAccessToken: () => "token",
  });
  await assert.rejects(client.history("session-1", { after: -1 }), RangeError);
});

function mailboxClient() {
  const owner = { principalId: "user-1", principalType: "user", tenantId: "tenant-1" };
  const items: AgentMailboxItem[] = [];
  const requests: Request[] = [];
  const statuses: number[] = [];
  const store: Pick<AgentMailboxStore, "enqueue"> = {
    async enqueue(input) {
      const existing = items.find((item) => item.clientMessageId === input.clientMessageId);
      if (existing) {
        return { item: existing, status: existing.payloadFingerprint === input.payloadFingerprint ? "replay" : "conflict" };
      }
      const timestamp = "2026-11-17T00:00:00.000Z";
      const item: AgentMailboxItem = {
        ...input,
        ...input.owner,
        attemptCount: 0,
        availableAt: timestamp,
        createdAt: timestamp,
        itemId: `mail-${items.length + 1}`,
        status: "queued",
        updatedAt: timestamp,
      };
      items.push(item);
      return { item, status: "created" };
    },
  };
  const client = createAgentSessionControlClient({
    baseUrl: "https://agent.example",
    getAccessToken: () => "token",
  }, async (input, init) => {
    const request = new Request(String(input), init);
    assert.equal(request.url, "https://agent.example/api/agent/sessions/session-1");
    assert.equal(request.headers.get("authorization"), "Bearer token");
    requests.push(request.clone());
    const response = await enqueueAgentMailboxHttpRequest({
      owner,
      request,
      runtimeConfig: DEFAULT_AGENT_RUNTIME_CONFIG,
      store: store as AgentMailboxStore,
    });
    statuses.push(response.status);
    return response;
  });
  return { client, items, requests, statuses };
}
