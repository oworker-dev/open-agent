import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { projectConversationMessages, mergeThreadEventSnapshots } from "@oworker/open-agent-ui/agent-workspace";
import { conversationOf, type SessionStreamEvent } from "eve/client";
import { openInteractions } from "eve/events";
import { eveEventsCursor } from "../../lib/eve-stream.ts";
import { closeAgentDatabasePools, getAgentDatabasePool, quoteIdentifier } from "../../server/data/agent-database.ts";
import { createPostgresThreadCollectionStore } from "../../server/data/thread-collection-store.ts";
import { createSessionConfigurationStore } from "../../server/data/session-configuration-store.ts";
import { createRuntimeConfigStore } from "../../server/data/runtime-config-store.ts";
import { DEFAULT_AGENT_RUNTIME_CONFIG } from "../../lib/agent-runtime-config.ts";
import { createPostgresSessionOwnershipStore } from "../../server/data/session-ownership-store.ts";
import { line, reply, startTurn } from "../helpers/session-events.ts";

test("PostgreSQL orders late recovery facts by source position with contiguous pagination", {
  skip: !process.env.AGENT_TEST_DATABASE_URL,
}, async (t) => {
  const config = { connectionString: process.env.AGENT_TEST_DATABASE_URL!, maxPoolSize: 2,
    schema: `test_event_order_${randomUUID().replaceAll("-", "")}` };
  const pool = getAgentDatabasePool(config);
  const schema = quoteIdentifier(config.schema);
  await pool.query(`create schema ${schema}`);
  t.after(async () => {
    try { await pool.query(`drop schema ${schema} cascade`); }
    finally { await closeAgentDatabasePools(); }
  });
  for (const file of ["0001_agent_service.sql", "0003_agent_subagents.sql", "0010_thread_event_log.sql", "0029_session_configuration.sql", "0030_runtime_config_versions.sql"]) {
    const sql = await readFile(new URL(`../../server/data/migrations/${file}`, import.meta.url), "utf8");
    await pool.query(sql.replaceAll('"__AGENT_SCHEMA__"', schema));
  }
  const store = createPostgresThreadCollectionStore(config);
  const event = (position: number) => line(position, { type: "delivery.admitted", data: {
    deliveryId: `delivery-${position}`, source: { channel: "eve" },
  } });
  const first = event(0), last = event(3);
  const saved = await store.save("tenant", "user", "workspace", 0, {
    version: 2, threads: [{ id: "thread", events: [...first, ...last], status: "ready" }],
  });
  assert.equal(saved.status, "saved");
  if (saved.status !== "saved") throw new Error("Fixture save failed");
  const middle = line(1,
    { type: "delivery.admitted", data: { deliveryId: "middle", source: { channel: "eve" } } },
    { type: "delivery.settled", data: { deliveryId: "middle", outcome: "ignored" } });
  const arrivals = [...event(2), ...last, ...middle, ...middle];
  let revision = saved.record.revision;
  for (let replay = 0; replay < 2; replay++) {
    const result = await store.patch!("tenant", "user", "workspace", revision, {
      deletedThreadIds: [], upsertThreads: [], eventAppends: [{ threadId: "thread", events: arrivals }],
    });
    assert.equal(result.status, "saved");
    if (result.status !== "saved") throw new Error("Fixture patch failed");
    revision = result.record.revision;
    const rows = await pool.query(`select event_index::int, event from ${schema}.agent_thread_events order by event_index`);
    assert.deepEqual(rows.rows.map((row) => row.event_index), [0, 1, 2, 3, 4]);
    assert.deepEqual(rows.rows.map((row) => row.event.meta.position), [
      { line: 0, index: 0 }, { line: 1, index: 0 }, { line: 1, index: 1 },
      { line: 2, index: 0 }, { line: 3, index: 0 },
    ]);
    const tail = await store.loadThreadWindow!("tenant", "user", "workspace", "thread", { limit: 2 });
    const prefix = await store.loadThreadWindow!("tenant", "user", "workspace", "thread", { before: 3, limit: 3 });
    assert.deepEqual(tail?.window, { startIndex: 3, endIndex: 5, total: 5, hasMoreBefore: true });
    assert.deepEqual(prefix?.window, { startIndex: 0, endIndex: 3, total: 5, hasMoreBefore: false });
  }

  const session = [
    ...line(0, { type: "session.started", data: {} }),
    ...startTurn(1, "turn", "delivery", "Edit a file"),
    ...line(4, { type: "call.input", scope: { turnId: "turn", runId: "turn:run" },
      data: { callId: "edit", name: "bash", kind: "tool", delta: '{"file":' } }),
    ...line(5, { type: "call.input", data: { callId: "edit", delta: '"test.txt"}' } }),
    ...line(6,
      { type: "call.requested", scope: { turnId: "turn" }, data: { callId: "edit", owner: { runId: "turn:run" }, capability: { kind: "tool", name: "bash" }, input: { file: "test.txt" } } },
      { type: "call.settled", data: { callId: "edit", outcome: "completed", output: "Updated" } }),
    ...reply(7, "turn", "delivery", "Edit complete"),
    ...startTurn(8, "next", "next-delivery", "Review it", "turn"),
    ...line(11, { type: "call.input", scope: { turnId: "next", runId: "next:run" },
      data: { callId: "review", name: "bash", kind: "tool", delta: '{"command":' } }),
    ...line(12, { type: "call.input", data: { callId: "review", delta: '"cat test.txt"' } }),
  ];
  const stored = await store.save("tenant", "user", "workspace", revision, {
    version: 2, threads: [
      { id: "compact", events: session },
      { id: "gap", events: session.filter(event => event.meta.position.line !== 5) },
    ],
  });
  assert.equal(stored.status, "saved");
  const load = async (id: string, before?: number, limit?: number) => {
    const page = await store.loadThreadWindow!("tenant", "user", "workspace", id, { compact: true, before, limit });
    assert.ok(page);
    return { window: page.window, events: (page.thread as { events: SessionStreamEvent[] }).events };
  };
  const compact = await load("compact");
  assert.deepEqual(compact.events, session.filter(event => event.meta.position.line !== 5));
  assert.deepEqual(conversationOf(compact.events).messages, conversationOf(session).messages);
  assert.equal(eveEventsCursor(compact.events), 13);
  const tail = await load("compact", undefined, 7);
  assert.equal(tail.window.endIndex, session.length);
  assert.equal(tail.window.hasMoreBefore, true);
  const prefix = await load("compact", tail.window.startIndex);
  assert.equal(prefix.window.endIndex, tail.window.startIndex);
  assert.deepEqual([...prefix.events, ...tail.events], compact.events);
  assert.deepEqual((await load("compact", 0)).events, []);
  const gap = await load("gap", undefined, 7);
  assert.equal(gap.window.compacted, false);
  assert.deepEqual(gap.events, session.slice(-7));

  await t.test("a bounded page preserves whole turns and retrieves original output", async () => {
    const output = "tool output\n".repeat(20_000);
    const events = [
      ...line(0, { type: "session.started", data: {} }),
      ...startTurn(1, "older", "older-delivery", "Read the report"),
      ...line(4,
        { type: "call.requested", scope: { turnId: "older" }, data: { callId: "read", owner: { runId: "older:run" }, capability: { kind: "tool", name: "bash" }, input: { command: "cat report" } } },
        { type: "call.settled", data: { callId: "read", outcome: "completed", output } },
      ),
      ...reply(5, "older", "older-delivery", "Old reply " + "文".repeat(40_000)),
      ...startTurn(6, "newest", "new-delivery", "Summarize it", "older"),
      ...reply(9, "newest", "new-delivery", "Latest reply"),
    ];
    assert.equal((await store.save("tenant", "user", "bounded", 0, { version: 2, threads: [{ id: "history", events }] })).status, "saved");
    const load = async (options: Parameters<NonNullable<typeof store.loadThreadWindow>>[4]) => {
      const page = await store.loadThreadWindow!("tenant", "user", "bounded", "history", { compact: true, bounded: true, ...options });
      assert.ok(page);
      return { ...page, events: (page.thread as { events: SessionStreamEvent[] }).events };
    };
    const first = await load({});
    assert.ok(Buffer.byteLength(JSON.stringify(first.thread)) <= 112 * 1024);
    assert.equal(first.events.find(event => event.type === "delivery.consumed")?.data.deliveryId, "new-delivery");
    assert.equal(first.window.hasMoreBefore, true);
    const tinyLimit = await load({ limit: 2 });
    assert.deepEqual(conversationOf(tinyLimit.events).messages.map(message => message.role), ["user", "assistant"]);
    const previous = await load({ before: first.window.startIndex });
    assert.equal(previous.window.endIndex, first.window.startIndex);
    const settled = previous.events.find(event => event.type === "call.settled");
    assert.deepEqual(settled?.data.output, { __openAgentDeferredToolOutput: "position:4:1", callId: "read" });
    const custom = await load({ before: first.window.startIndex, inlineToolOutputs: ["bash"] });
    assert.equal(custom.events.find(event => event.type === "call.settled")?.data.output, output);
    const detail = (principal: string, id: string, callId: string) => store.loadToolOutput!("tenant", principal, "bounded", "history", id, callId);
    assert.deepEqual(await detail("user", "position:4:1", "read"), { output });
    assert.equal(await detail("another-user", "position:4:1", "read"), undefined);
    assert.equal(await detail("user", "position:4:1", "another-call"), undefined);
    await assert.rejects(store.patch!("tenant", "user", "bounded", 1, {
      deletedThreadIds: [], upsertThreads: [{ id: "copy" }],
      eventAppends: [{ threadId: "copy", events: [settled!] }],
    }), /deferred tool result/);
    assert.deepEqual(await detail("user", "position:4:1", "read"), { output });
  });

  await t.test("long first pages render directly with or without source coverage and projection", async () => {
    const delivery = "queued-delivery";
    const turn = "long-turn";
    const start = [
      ...line(0, { type: "session.started", data: {} }),
      ...line(1,
        { type: "delivery.admitted", data: { deliveryId: delivery, source: { channel: "eve" } } },
        { type: "delivery.admitted", data: { deliveryId: "follow-up", source: { channel: "eve" } } },
      ),
      ...line(2,
        { type: "delivery.admitted", data: { deliveryId: "ignored", source: { control: "cancel" } } },
        { type: "delivery.settled", data: { deliveryId: "ignored", outcome: "ignored" } },
      ),
      ...startTurn(2, turn, delivery, "Build the report").slice(1),
    ];
    const calls = Array.from({ length: 405 }, (_, index) => {
      const callId = `read-${index}`;
      return line(5 + index,
        { type: "call.requested", scope: { turnId: turn }, data: { callId, owner: { runId: `${turn}:run` }, capability: { kind: "tool", name: "read_file" }, input: { path: "report.txt" } } },
        { type: "call.settled", data: { callId, outcome: "completed", output: "Report data" } },
      );
    }).flat();
    const inProgress = [...start, ...calls,
      ...line(410, { type: "delivery.consumed", scope: { turnId: turn }, data: { deliveryId: "follow-up", turnId: turn, parts: [{ kind: "text", text: "Include totals" }] } }),
    ];
    const settled = [...inProgress, ...reply(411, turn, delivery, "Report done")];
    const waiting = [...inProgress, ...line(411,
      { type: "call.requested", scope: { turnId: turn }, data: { callId: "publish", owner: { runId: `${turn}:run` }, capability: { kind: "tool", name: "bash" }, input: { command: "publish" } } },
      { type: "interaction.opened", scope: { turnId: turn }, data: { interactionId: "approve-publish", subject: { callId: "publish" }, request: { kind: "approval", prompt: "Publish the report?" } } },
    )];
    const rows = [
      { id: "long", events: settled },
      { id: "long-gap", events: settled.filter(event => event.meta.position.line !== 40) },
      { id: "pending-approval", events: waiting },
    ];
    assert.ok(settled.length > 3 * 256);
    assert.equal((await store.save("tenant", "user", "long-history", 0, { version: 2, threads: rows })).status, "saved");
    const load = async (id: string, bounded: boolean, before?: number) => {
      const page = await store.loadThreadWindow!("tenant", "user", "long-history", id, { compact: true, bounded, before });
      assert.ok(page);
      return { window: page.window, events: (page.thread as { events: SessionStreamEvent[] }).events };
    };

    for (const { id, events } of rows) {
      const expected = conversationOf(events);
      const messages = projectConversationMessages(expected.messages, events);
      assert.equal(messages.filter(message => message.role === "user").length, 2);
      for (const bounded of [false, true]) {
        const first = await load(id, bounded);
        const snapshot = conversationOf(first.events);
        assert.deepEqual(projectConversationMessages(snapshot.messages, first.events), messages, `${id} projection=${bounded}`);
        assert.deepEqual(openInteractions(snapshot.view), openInteractions(expected.view));
        assert.equal(eveEventsCursor(first.events), 412);
        assert.equal(first.window.compacted, id !== "long-gap");
        assert.equal(first.window.total, events.length);
        assert.equal(first.window.hasMoreBefore, true);
        const earlier = await load(id, bounded, first.window.startIndex);
        assert.equal(earlier.window.endIndex, first.window.startIndex);
        assert.equal(earlier.window.hasMoreBefore, false);
        assert.deepEqual(mergeThreadEventSnapshots(earlier.events, first.events), events);
      }
    }
  });

  await t.test("session configuration revisions are scoped, idempotent and monotonic", async () => {
    const owners = createPostgresSessionOwnershipStore(config);
    const configs = createSessionConfigurationStore(config)!;
    const owner = { tenantId: "tenant", principalId: "user", principalType: "user", issuer: "host" } as const;
    await owners.claim("host-session", owner);
    const request = { limits: {}, modelWindows: [{ id: "model", providerModelId: "model-v1", contextWindowTokens: 256_000 }] };
    const foreign = { ...owner, issuer: "other-host" };
    assert.equal((await configs.read("host-session", owner))?.configuration_revision, 0);
    assert.equal(await configs.request("host-session", foreign, request), undefined);
    assert.equal((await configs.request("host-session", owner, request))?.configuration_revision, 1);
    assert.equal((await configs.request("host-session", owner, request))?.configuration_revision, 1);
    const request2 = { ...request, limits: { maxTurns: 50 } };
    assert.equal((await configs.request("host-session", owner, request2))?.configuration_revision, 2);
    for (const revision of [2, 1, 3]) await configs.observeApplied("host-session", owner, revision);
    assert.deepEqual(await configs.read("host-session", owner), {
      configuration_revision: 2, applied_configuration_revision: 2, requested_configuration: request2,
      applied_runtime_config_ref: null, runtime_config_host_id: null,
    });
  });

  await t.test("registered configuration versions are immutable and isolated", async () => {
    const versions = createRuntimeConfigStore(config)!;
    const namespace = { issuer: "issuer", hostId: "studio", tenantId: "team" };
    const first = { ...DEFAULT_AGENT_RUNTIME_CONFIG, metadata: { a: 1, b: 2 } };
    const second = { ...first, compaction: { thresholdPercent: 0.75 } };
    const firstRef = await versions.register(namespace, first);
    const secondRef = await versions.register(namespace, second);
    assert.notEqual(firstRef, secondRef);
    assert.equal(await versions.register(namespace, { ...first, metadata: { b: 2, a: 1 } }), firstRef);
    assert.deepEqual(await versions.read(namespace, firstRef), first);
    for (const foreign of [{ issuer: "other" }, { hostId: "other" }, { tenantId: "other" }]) {
      assert.equal(await versions.read({ ...namespace, ...foreign }, firstRef), undefined);
    }

    const owners = createPostgresSessionOwnershipStore(config);
    const configs = createSessionConfigurationStore(config)!;
    const owner = { tenantId: namespace.tenantId, principalId: "tester", principalType: "user", issuer: namespace.issuer };
    const sessionId = "reference-session";
    await owners.claim(sessionId, owner);
    await configs.bindInitial(sessionId, owner, namespace.hostId, firstRef);
    const update = { hostId: namespace.hostId, limits: {}, runtimeConfigRef: secondRef };
    assert.equal(await configs.request(sessionId, owner, update, "other"), undefined);
    assert.equal((await configs.request(sessionId, owner, update, namespace.hostId))?.applied_runtime_config_ref, firstRef);
    assert.equal((await configs.request(sessionId, owner, update, namespace.hostId))?.configuration_revision, 1);
    assert.equal(await configs.request(sessionId, owner, { limits: {}, modelWindows: [] }, namespace.hostId), undefined);
    await configs.observeApplied(sessionId, owner, 1, { hostId: namespace.hostId, ref: secondRef });
    assert.equal((await configs.read(sessionId, owner))?.applied_runtime_config_ref, secondRef);
  });
});
