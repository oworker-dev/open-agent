import assert from "node:assert/strict";
import test from "node:test";

import type { SessionStreamEvent } from "eve/client";
import {
  AgentThreadStorageConflictError,
  AgentThreadStorageHttpError,
  AgentThreadStorageTimeoutError,
  createHttpAgentThreadStorage,
} from "@oworker/open-agent-ui/agent-workspace";
import {
  AGENT_THREAD_STORAGE_VERSION,
  createAgentThread,
  type AgentThreadCollection,
} from "@oworker/open-agent-ui/agent-workspace";

test("persists a loaded collection and advances its optimistic revision", async () => {
  const server = fakeThreadServer();
  const storage = createHttpAgentThreadStorage({
    fetch: server.fetch,
    getAccessToken: () => "test-token",
  });

  const initial = await storage.load("workspace-1");
  assert.equal(initial.threads.length, 0);

  const thread = createAgentThread(100, "Persist me");
  await storage.save("workspace-1", {
    activeThreadId: thread.id,
    threads: [thread],
    version: AGENT_THREAD_STORAGE_VERSION,
  });

  assert.equal(server.revision(), 1);
  assert.equal(server.collection().threads[0]?.title, "Persist me");
});

test("an in-flight save snapshots its event baseline before the live buffer grows", async () => {
  type PatchBody = {
    readonly eventAppends?: readonly {
      readonly events: readonly SessionStreamEvent[];
      readonly threadId: string;
    }[];
    readonly upsertThreads?: readonly { readonly events: readonly SessionStreamEvent[] }[];
  };
  const patches: PatchBody[] = [];
  let releaseFirstSave: (() => void) | undefined;
  let markFirstSaveStarted: (() => void) | undefined;
  const firstSaveStarted = new Promise<void>((resolve) => {
    markFirstSaveStarted = resolve;
  });
  const firstSaveMayFinish = new Promise<void>((resolve) => {
    releaseFirstSave = resolve;
  });
  let revision = 0;
  const storage = createHttpAgentThreadStorage({
    fetch: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method !== "PATCH") {
        return Response.json({
          collection: { threads: [], version: AGENT_THREAD_STORAGE_VERSION },
          revision,
        }, { headers: { etag: `"${revision}"` } });
      }
      patches.push(JSON.parse(String(init.body)) as PatchBody);
      if (patches.length === 1) {
        markFirstSaveStarted?.();
        await firstSaveMayFinish;
      }
      revision += 1;
      return Response.json({ revision }, { headers: { etag: `"${revision}"` } });
    }) as typeof fetch,
  });

  await storage.load("workspace-live-buffer");
  const events: SessionStreamEvent[] = [];
  const thread = { ...createAgentThread(100, "Live buffer"), events };
  const collection = {
    activeThreadId: thread.id,
    threads: [thread],
    version: AGENT_THREAD_STORAGE_VERSION,
  };

  const firstSave = storage.save("workspace-live-buffer", collection);
  await firstSaveStarted;
  events.push({
    data: { runId: "live-run", modelId: "test", attempt: 0 },
    meta: { at: new Date(0).toISOString(), position: { line: 0, index: 0 } },
    type: "model.started",
  } as SessionStreamEvent);
  releaseFirstSave?.();
  await firstSave;
  await storage.save("workspace-live-buffer", collection);

  assert.deepEqual(patches[0]?.upsertThreads?.[0]?.events, []);
  assert.equal(patches[1]?.eventAppends?.[0]?.events.length, 1);
  assert.equal(patches[1]?.eventAppends?.[0]?.events[0]?.type, "model.started");
});

test("surfaces a conflict instead of overwriting another client", async () => {
  const server = fakeThreadServer();
  const first = createHttpAgentThreadStorage({ fetch: server.fetch, getAccessToken: () => "one" });
  const second = createHttpAgentThreadStorage({ fetch: server.fetch, getAccessToken: () => "two" });
  const firstCollection = await first.load("workspace-1");
  const secondCollection = await second.load("workspace-1");

  await first.save("workspace-1", firstCollection);
  await assert.rejects(
    async () => await second.save("workspace-1", secondCollection),
    (error: unknown) =>
      error instanceof AgentThreadStorageConflictError &&
      error.expectedRevision === 0 &&
      error.currentRevision === 1,
  );
});

test("supports same-origin cookie authentication without an authorization header", async () => {
  let authorization: string | null = "unexpected";
  const storage = createHttpAgentThreadStorage({
    fetch: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      authorization = new Headers(init?.headers).get("authorization");
      return Response.json({
        collection: { threads: [], version: AGENT_THREAD_STORAGE_VERSION },
        revision: 0,
      });
    }) as typeof fetch,
  });

  await storage.load("standalone");
  assert.equal(authorization, null);
});

test("bounds an access-token getter that never settles", async () => {
  const storage = createHttpAgentThreadStorage({
    getAccessToken: () => new Promise<string>(() => undefined),
    requestTimeoutMs: 1_000,
  });

  await assert.rejects(
    async () => await storage.load("token-timeout"),
    /access token timed out/u,
  );
});

test("retries transient GET failures without replaying writes", async () => {
  let calls = 0;
  const storage = createHttpAgentThreadStorage({
    fetch: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      assert.equal(init?.method, undefined);
      if (calls === 1) return Response.json({ error: "busy" }, { status: 503 });
      return Response.json({
        collection: { threads: [], version: AGENT_THREAD_STORAGE_VERSION },
        revision: 2,
      }, { headers: { etag: '"2"' } });
    }) as typeof fetch,
    readRetryLimit: 1,
  });

  const loaded = await storage.load("retry-read");
  assert.equal(loaded.threads.length, 0);
  assert.equal(calls, 2);
});

test("retries a transcript window GET when a successful body is truncated", async () => {
  let calls = 0;
  const thread = createAgentThread(100, "Truncated window");
  const storage = createHttpAgentThreadStorage({
    fetch: (async () => {
      calls += 1;
      if (calls === 1) {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"collection":'));
            controller.error(new TypeError("terminated"));
          },
        });
        return new Response(body, {
          headers: { "content-type": "application/json" },
          status: 200,
        });
      }
      return Response.json({
        eventWindow: { endIndex: 1, hasMoreBefore: false, startIndex: 0, total: 1 },
        revision: 3,
        thread,
      }, { headers: { etag: '"3"' } });
    }) as typeof fetch,
    readRetryLimit: 1,
  });

  const loaded = await storage.loadThreadWindow?.("truncated-read", thread.id);
  assert.equal(loaded?.thread.id, thread.id);
  assert.equal(loaded?.window.endIndex, 1);
  assert.equal(calls, 2);
});

test("distinguishes a stalled history response body from cancellation and HTTP errors", async () => {
  let requests = 0;
  const storage = createHttpAgentThreadStorage({
    requestTimeoutMs: 1_000, readRetryLimit: 0,
    fetch: (async (input, init) => {
      requests++;
      if (String(input).includes("threadId=unavailable")) return Response.json({}, { status: 503 });
      return new Response(new ReadableStream({
        start(controller) {
          init?.signal?.addEventListener("abort", () => controller.error(new DOMException("Aborted", "AbortError")), { once: true });
        },
      }));
    }) as typeof fetch,
  });
  await assert.rejects(storage.loadThreadWindow!("workspace", "stalled"), AgentThreadStorageTimeoutError);
  const cancel = new AbortController();
  const pending = storage.loadThreadWindow!("workspace", "stalled", { signal: cancel.signal });
  await Promise.resolve();
  cancel.abort();
  await assert.rejects(pending, (error) => error === cancel.signal.reason);
  await assert.rejects(storage.loadThreadWindow!("workspace", "unavailable"), (error) =>
    error instanceof AgentThreadStorageHttpError && error.status === 503);
  assert.equal(requests, 3);
});

test("uses a cached collection after a matching 304 response", async () => {
  let calls = 0;
  let conditional: string | null = null;
  const storage = createHttpAgentThreadStorage({
    fetch: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      conditional = new Headers(init?.headers).get("if-none-match");
      if (calls === 1) {
        return Response.json({
          collection: { threads: [], version: AGENT_THREAD_STORAGE_VERSION },
          revision: 7,
        }, { headers: { etag: '"7"' } });
      }
      return new Response(null, { status: 304, headers: { etag: '"7"' } });
    }) as typeof fetch,
  });

  const first = await storage.load("etag-read");
  const second = await storage.load("etag-read");
  assert.deepEqual(second, first);
  assert.equal(conditional, '"7"');
  assert.equal(calls, 2);
});

test("loads a lightweight thread index before fetching one transcript", async () => {
  const thread = createAgentThread(100, "Lazy thread");
  const requestedUrls: string[] = [];
  const storage = createHttpAgentThreadStorage({
    fetch: (async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      const search = new URL(url, "http://agent.test").searchParams;
      if (search.get("view") === "index") {
        return Response.json({
          collection: {
            threads: [{ ...thread, events: [], hydration: "summary" }],
            version: AGENT_THREAD_STORAGE_VERSION,
          },
          revision: 4,
        });
      }
      return Response.json({ revision: 4, thread: { ...thread, hydration: "summary" } });
    }) as typeof fetch,
  });

  const index = await storage.load("workspace-lazy");
  assert.equal(index.threads[0]?.hydration, "summary");
  const hydrated = await storage.loadThread?.("workspace-lazy", thread.id);
  assert.equal(hydrated?.title, "Lazy thread");
  assert.equal(hydrated?.hydration, undefined);
  assert.match(requestedUrls[0] ?? "", /view=index/);
  assert.match(requestedUrls[1] ?? "", new RegExp(`threadId=${thread.id}`));
});

test("loads transcript windows with an absolute before cursor", async () => {
  const thread = createAgentThread(100, "Windowed");
  const urls: string[] = [];
  const storage = createHttpAgentThreadStorage({
    fetch: (async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      return Response.json({
        eventWindow: { endIndex: 12, hasMoreBefore: true, startIndex: 8, total: 20 },
        revision: 3,
        thread: {
          ...thread,
          events: [{ type: "session.started", data: {}, meta: { position: { line: 8, index: 0 }, at: new Date(0).toISOString() } }],
        },
      });
    }) as typeof fetch,
  });

  const page = await storage.loadThreadWindow?.("workspace-window", thread.id, { before: 12, limit: 4 });

  assert.equal(page?.window.startIndex, 8);
  assert.equal(page?.window.endIndex, 12);
  assert.match(urls[0] ?? "", /compact=1/u);
  assert.match(urls[0] ?? "", /eventWindow=1/u);
  assert.match(urls[0] ?? "", /eventBefore=12/u);
  assert.match(urls[0] ?? "", /eventLimit=4/u);
});

test("reading older events preserves both the write revision and an in-flight append", async () => {
  const event = (line: number): SessionStreamEvent => ({
    type: "session.started",
    data: {},
    meta: { at: new Date(0).toISOString(), position: { line, index: 0 } },
  });
  const thread = {
    ...createAgentThread(100, "Current title"),
    events: [event(1)],
    session: { sessionId: "current-session", streamIndex: 2 },
    transcriptWindow: { startIndex: 1, endIndex: 2, total: 2, hasMoreBefore: true, compacted: true },
  };
  const patches: { revision: string | null; events: SessionStreamEvent[] }[] = [];
  const saveStarted = Promise.withResolvers<void>();
  const finishSave = Promise.withResolvers<void>();
  const storage = createHttpAgentThreadStorage({
    fetch: async (input, init) => {
      const url = new URL(String(input), "http://agent.test");
      if (init?.method === "PATCH") {
        const patch = JSON.parse(String(init.body));
        patches.push({ revision: new Headers(init.headers).get("if-match"), events: patch.eventAppends.flatMap((append: { events: SessionStreamEvent[] }) => append.events) });
        saveStarted.resolve();
        await finishSave.promise;
        return Response.json({ revision: 4 });
      }
      const earlier = url.searchParams.has("eventBefore");
      if (url.searchParams.has("eventWindow")) return Response.json({
        revision: earlier ? 9 : 3,
        thread: earlier ? { ...thread, title: "Another client's title", events: [event(0)] } : thread,
        eventWindow: earlier ? { ...thread.transcriptWindow, startIndex: 0, endIndex: 1, hasMoreBefore: false } : thread.transcriptWindow,
      });
      return Response.json({
        collection: { activeThreadId: thread.id, threads: [{ ...thread, events: [], hydration: "summary" }], version: AGENT_THREAD_STORAGE_VERSION },
        revision: 3,
      });
    },
  });
  const key = "workspace-read-only-history";
  const collection = (current: typeof thread) => ({
    activeThreadId: thread.id, threads: [current], version: AGENT_THREAD_STORAGE_VERSION,
  });
  await storage.load(key);
  await storage.loadThreadWindow?.(key, thread.id);
  const current = { ...thread, events: [...thread.events, event(2)], session: { ...thread.session, streamIndex: 3 } };
  const saving = storage.save(key, collection(current));
  await saveStarted.promise;
  try {
    await storage.loadThreadWindow?.(key, thread.id, { before: 1 });
  } finally {
    finishSave.resolve();
  }
  await saving;
  const merged = { ...current, events: [event(0), ...current.events] };
  await storage.save(key, collection(merged));
  assert.deepEqual(patches, [{ revision: '"3"', events: [event(2)] }]);
  await storage.save(key, collection({ ...merged, events: [...merged.events, event(3)] }));
  assert.deepEqual(patches[1], { revision: '"4"', events: [event(3)] });
});

test("an unchanged index refresh retains loaded event baselines", async () => {
  const event = (id: string): SessionStreamEvent => ({
    data: { runId: id, modelId: "test", attempt: 0 },
    meta: { at: new Date(0).toISOString(), position: { line: 0, index: 0 } },
    type: "model.started",
  });
  const first = {
    ...createAgentThread(100, "First"),
    events: [event("event-first")],
    id: "thread-first",
    session: { sessionId: "session-first", streamIndex: 1 },
  };
  const second = {
    ...createAgentThread(90, "Second"),
    events: [event("event-second")],
    id: "thread-second",
    session: { sessionId: "session-second", streamIndex: 1 },
  };
  let revision = 1;
  let savedPatch: {
    readonly eventAppends?: readonly { readonly events: readonly SessionStreamEvent[]; readonly threadId: string }[];
  } | undefined;
  const storage = createHttpAgentThreadStorage({
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://agent.test");
      const threadId = url.searchParams.get("threadId");
      if (init?.method === "PATCH") {
        savedPatch = JSON.parse(String(init.body)) as typeof savedPatch;
        return Response.json({ revision: revision + 1 }, { headers: { etag: `"${revision + 1}"` } });
      }
      if (url.searchParams.get("eventWindow") === "1" && threadId) {
        const thread = threadId === first.id ? first : second;
        return Response.json({
          eventWindow: { endIndex: 1, hasMoreBefore: false, startIndex: 0, total: 1 },
          revision,
          thread,
        }, { headers: { etag: `"${revision}"` } });
      }
      return Response.json({
        collection: {
          activeThreadId: first.id,
          threads: [first, second].map((thread) => ({ ...thread, events: [], hydration: "summary" })),
          version: AGENT_THREAD_STORAGE_VERSION,
        },
        revision,
      }, { headers: { etag: `"${revision}"` } });
    }) as typeof fetch,
  });

  await storage.load("workspace-index-baseline");
  await storage.loadThreadWindow?.("workspace-index-baseline", first.id);
  await storage.loadThreadWindow?.("workspace-index-baseline", second.id);
  revision = 2;
  await storage.load("workspace-index-baseline");
  await storage.save("workspace-index-baseline", {
    activeThreadId: second.id,
    threads: [first, second],
    version: AGENT_THREAD_STORAGE_VERSION,
  });

  assert.deepEqual(savedPatch?.eventAppends, []);
});

test("appends native tool deltas from a bounded transcript window", async () => {
  const thread = {
    ...createAgentThread(100, "Windowed replacement"),
    events: [{
      data: { callId: "call-1", delta: "old", name: "apply_patch", kind: "tool" as const },
      scope: { turnId: "turn-1", runId: "run-1" },
      meta: { at: new Date(0).toISOString(), position: { line: 8, index: 0 } },
      type: "call.input" as const,
    }],
    session: { sessionId: "session-1", streamIndex: 9 },
    transcriptWindow: { endIndex: 9, hasMoreBefore: true, startIndex: 8, total: 20 },
  };
  let patch: {
    readonly eventAppends?: readonly { readonly replaceFrom?: number }[];
    readonly upsertThreads?: readonly { readonly transcriptWindow?: unknown }[];
  } | undefined;
  const storage = createHttpAgentThreadStorage({
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("eventWindow=1")) {
        return Response.json({
          eventWindow: thread.transcriptWindow,
          revision: 2,
          thread,
        }, { headers: { etag: '"2"' } });
      }
      if (init?.method === "PATCH") {
        patch = JSON.parse(String(init.body)) as typeof patch;
        return Response.json({ revision: 3 }, { headers: { etag: '"3"' } });
      }
      throw new Error(`Unexpected request: ${url}`);
    }) as typeof fetch,
  });

  await storage.loadThreadWindow?.("workspace-window-replacement", thread.id);
  await storage.save("workspace-window-replacement", {
    activeThreadId: thread.id,
    threads: [{
      ...thread,
      events: [...thread.events, {
        ...thread.events[0]!,
        data: { ...thread.events[0]!.data, delta: "new" },
        meta: { ...thread.events[0]!.meta, position: { line: 9, index: 0 } },
      }],
    }],
    version: AGENT_THREAD_STORAGE_VERSION,
  });

  assert.equal(patch?.eventAppends?.[0]?.replaceFrom, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(patch?.upsertThreads?.[0] ?? {}, "transcriptWindow"), false);
});

test("a server transcript repair advances the revision used by the next metadata save", async () => {
  const thread = {
    ...createAgentThread(100, "Repair me"),
    events: [],
    hydration: "summary" as const,
    session: { sessionId: "session-repair", streamIndex: 12_803 },
  };
  const repaired = {
    ...thread,
    events: [{
      data: { turnId: "turn-repaired", outcome: "completed" as const },
      meta: { at: new Date(0).toISOString(), position: { line: 12802, index: 0 } },
      type: "turn.settled" as const,
    }],
    hydration: undefined,
    transcriptCoverage: { complete: true, endIndex: 12_803, startIndex: 0, version: 1 as const },
  };
  let savedIfMatch: string | null = null;
  let repairUrl: string | undefined;
  const storage = createHttpAgentThreadStorage({
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST" && url.includes("/workspace-repair/repair?")) {
        repairUrl = url;
        return Response.json({ revision: 5, thread: repaired }, { headers: { etag: '"5"' } });
      }
      if (init?.method === "PATCH") {
        savedIfMatch = new Headers(init.headers).get("if-match");
        return Response.json({ revision: 6 }, { headers: { etag: '"6"' } });
      }
      return Response.json({
        collection: { activeThreadId: thread.id, threads: [thread], version: 2 },
        revision: 4,
      }, { headers: { etag: '"4"' } });
    }) as typeof fetch,
  });

  await storage.load("workspace-repair");
  const hydrated = await storage.repairThread?.("workspace-repair", thread.id);
  assert.equal(hydrated?.transcriptCoverage?.complete, true);
  assert.equal(repairUrl, `/api/agent/thread-collections/workspace-repair/repair?threadId=${encodeURIComponent(thread.id)}`);
  await storage.save("workspace-repair", {
    activeThreadId: thread.id,
    threads: [{ ...hydrated!, title: "Repaired" }],
    version: 2,
  });

  assert.equal(savedIfMatch, '"5"');
});

test("a no-op transcript repair advances revision without replacing the loaded thread", async () => {
  const thread = createAgentThread(100, "Already repaired");
  let savedIfMatch: string | null = null;
  const storage = createHttpAgentThreadStorage({
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST" && url.includes("/workspace-repair-noop/repair?")) {
        return Response.json({ revision: 7, thread: null }, { headers: { etag: '"7"' } });
      }
      if (init?.method === "PATCH") {
        savedIfMatch = new Headers(init.headers).get("if-match");
        return Response.json({ revision: 8 }, { headers: { etag: '"8"' } });
      }
      return Response.json({
        collection: { activeThreadId: thread.id, threads: [thread], version: 2 },
        revision: 6,
      }, { headers: { etag: '"6"' } });
    }) as typeof fetch,
  });

  const loaded = await storage.load("workspace-repair-noop");
  const repaired = await storage.repairThread?.("workspace-repair-noop", thread.id);
  assert.equal(repaired, undefined);
  await storage.save("workspace-repair-noop", {
    ...loaded,
    threads: loaded.threads.map((candidate) => ({ ...candidate, title: "Still complete" })),
  });

  assert.equal(savedIfMatch, '"7"');
});

test("does not replace durable events with a shorter reconnect snapshot", async () => {
  const server = fakeThreadServer();
  const storage = createHttpAgentThreadStorage({
    fetch: server.fetch,
    getAccessToken: () => "test-token",
  });
  const initial = await storage.load("workspace-stale-reconnect");
  const firstEvent = {
    data: { deliveryId: "request", parts: [{ text: "request", kind: "text" as const }], turnId: "turn-0" },
    meta: { at: new Date(0).toISOString(), position: { line: 0, index: 0 } },
    type: "delivery.consumed" as const,
  } satisfies SessionStreamEvent;
  const secondEvent = {
    data: { partId: "answer", kind: "text" as const, delta: "answer" },
    scope: { turnId: "turn-0", runId: "run-0" },
    meta: { at: new Date(1).toISOString(), position: { line: 1, index: 0 } },
    type: "content.delta" as const,
  } satisfies SessionStreamEvent;
  const thread = {
    ...createAgentThread(100, "Stale reconnect"),
    events: [firstEvent, secondEvent],
  };
  await storage.save("workspace-stale-reconnect", {
    ...initial,
    activeThreadId: thread.id,
    threads: [thread],
  });

  const staleSnapshot = { ...thread, events: [secondEvent], updatedAt: 200 };
  await storage.save("workspace-stale-reconnect", {
    activeThreadId: thread.id,
    threads: [staleSnapshot],
    version: AGENT_THREAD_STORAGE_VERSION,
  });

  const patch = server.lastPatch();
  assert.equal(patch?.eventAppends?.length, 0);
  assert.deepEqual(patch?.upsertThreads?.[0]?.events, []);
});

test("does not treat a reordered snapshot as an append or replacement delta", async () => {
  const server = fakeThreadServer();
  const storage = createHttpAgentThreadStorage({
    fetch: server.fetch,
    getAccessToken: () => "test-token",
  });
  const initial = await storage.load("workspace-reordered-reconnect");
  const makeEvent = (id: string, message: string) => ({
    data: { partId: id, kind: "text" as const, delta: message },
    scope: { turnId: "turn-0", runId: "run-0" },
    meta: { at: new Date(0).toISOString(), position: { line: 0, index: 0 } },
    type: "content.delta" as const,
  });
  const first = makeEvent("event-first", "first");
  const second = {
    data: { runId: "run-1", modelId: "test", attempt: 0 },
    meta: { at: new Date(1).toISOString(), position: { line: 1, index: 0 } },
    type: "model.started" as const,
  };
  const thread = { ...createAgentThread(100, "Reordered"), events: [first, second] };
  await storage.save("workspace-reordered-reconnect", {
    ...initial,
    activeThreadId: thread.id,
    threads: [thread],
  });

  await storage.save("workspace-reordered-reconnect", {
    activeThreadId: thread.id,
    threads: [{ ...thread, events: [second, first], updatedAt: 200 }],
    version: AGENT_THREAD_STORAGE_VERSION,
  });

  const patch = server.lastPatch();
  assert.equal(patch?.eventAppends?.length, 0);
  assert.deepEqual(patch?.upsertThreads?.[0]?.events, []);
});

test("appends unseen events from a reordered reconnect snapshot instead of dropping them", async () => {
  const server = fakeThreadServer();
  const storage = createHttpAgentThreadStorage({
    fetch: server.fetch,
    getAccessToken: () => "test-token",
  });
  const initial = await storage.load("workspace-unseen-reconnect");
  const event = (id: string, line: number): SessionStreamEvent => ({
    type: "content.delta", scope: { turnId: "turn-0", runId: "run-0" },
    data: { partId: "answer", kind: "text", delta: id },
    meta: { at: new Date(0).toISOString(), position: { line, index: 0 } },
  });
  const first = event("event-first", 0);
  const second = event("event-second", 1);
  const third = event("event-third", 2);
  const thread = { ...createAgentThread(100, "Unseen reconnect"), events: [first, second, third] };
  await storage.save("workspace-unseen-reconnect", {
    ...initial,
    activeThreadId: thread.id,
    threads: [thread],
  });

  await storage.save("workspace-unseen-reconnect", {
    activeThreadId: thread.id,
    threads: [{ ...thread, events: [event("event-new", 3), third, first], updatedAt: 200 }],
    version: AGENT_THREAD_STORAGE_VERSION,
  });

  const patch = server.lastPatch();
  assert.equal(patch?.eventAppends?.length, 1);
  assert.equal(patch?.eventAppends?.[0]?.events[0]?.meta.position.line, 3);
});

function fakeThreadServer() {
  let revision = 0;
  let collection: AgentThreadCollection = { threads: [], version: AGENT_THREAD_STORAGE_VERSION };
  let lastPatch: {
    readonly eventAppends?: readonly { readonly events: readonly SessionStreamEvent[]; readonly threadId: string }[];
    readonly upsertThreads?: readonly ReturnType<typeof createAgentThread>[];
  } | undefined;

  return {
    collection: () => collection as { readonly threads: readonly ReturnType<typeof createAgentThread>[] },
    lastPatch: () => lastPatch,
    fetch: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      assert.match(new Headers(init?.headers).get("authorization") ?? "", /^Bearer /);
      if (init?.method !== "PUT" && init?.method !== "PATCH") {
        return Response.json({ collection, revision }, { headers: { etag: `"${revision}"` } });
      }
      const expected = Number((new Headers(init.headers).get("if-match") ?? "").replaceAll('"', ""));
      if (expected !== revision) {
        return Response.json(
          { code: "thread_collection_conflict", ok: false },
          { status: 409, headers: { etag: `"${revision}"` } },
        );
      }
      const body = JSON.parse(String(init.body)) as {
        activeThreadId?: string | null;
        collection?: typeof collection;
        deletedThreadIds?: readonly string[];
        upsertThreads?: readonly ReturnType<typeof createAgentThread>[];
      };
      if (init.method === "PATCH") {
        lastPatch = body;
        const deleted = new Set(body.deletedThreadIds ?? []);
        const replacements = new Map((body.upsertThreads ?? []).map((thread) => [thread.id, thread]));
        const retained = collection.threads
          .filter((thread) => !deleted.has(thread.id))
          .map((thread) => replacements.get(thread.id) ?? thread);
        const retainedIds = new Set(retained.map((thread) => thread.id));
        collection = {
          ...(body.activeThreadId ? { activeThreadId: body.activeThreadId } : {}),
          threads: [
            ...(body.upsertThreads ?? []).filter((thread) => !retainedIds.has(thread.id)),
            ...retained,
          ],
          version: AGENT_THREAD_STORAGE_VERSION,
        };
      } else {
        collection = body.collection!;
      }
      revision += 1;
      return Response.json({ collection, revision }, { headers: { etag: `"${revision}"` } });
    }) as typeof fetch,
    revision: () => revision,
  };
}
