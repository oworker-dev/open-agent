import assert from "node:assert/strict";
import test from "node:test";
import {
  parseSessionDeliverables,
  hostDeliverablesForMessage,
  loadSessionDeliverables,
  mergeSessionDeliverables,
  resolveSessionDeliverableEndpoint,
  splitSessionDeliverables,
  publicationVersionLabel,
  sessionPublicationsFromEvents,
} from "../../packages/agent-ui/src/agent-workspace/session-deliverables.ts";
import { conversationOf } from "eve/client";
import { line, reply, startTurn } from "../helpers/session-events.ts";

test("host references attach to their owning replies, with versions and replay deduplicated", () => {
  const reference = { id: "poster", title: "Poster", mediaType: "image/png", url: "/assets/poster" };
  const hostCall = (position: number, turnId: string, id: string, version: string, name = "host_invoke") => line(position,
    { type: "call.requested", scope: { turnId }, data: { callId: id, owner: { runId: `${turnId}:run` }, capability: { kind: "tool", name }, input: {} } },
    { type: "call.settled", scope: { turnId }, data: { callId: id, outcome: "completed", output: {
      deliverables: [{ ...reference, version }, { ...reference, version }, { ...reference, id: "large-video", mediaType: "video/mp4" }],
    } } });
  const events = [
    ...line(0, { type: "session.started", data: {} }),
    ...startTurn(1, "first", "first-request", "First"),
    ...hostCall(4, "first", "first-call", "1"),
    ...hostCall(5, "first", "other-tool", "ignored", "other_tool"),
    ...reply(6, "first", "first-request", "First ready"),
    ...startTurn(7, "second", "second-request", "Revise", "first"),
    ...hostCall(10, "second", "second-call", "2"),
    ...reply(11, "second", "second-request", "Revision ready"),
  ];
  const assistant = conversationOf(events).messages.filter((message) => message.role === "assistant");
  assert.deepEqual(assistant.map((message) => hostDeliverablesForMessage(message).map(({ id, version }) => [id, version])), [
    [["poster", "1"], ["large-video", undefined]],
    [["poster", "2"], ["large-video", undefined]],
  ]);
});

test("a host result that settles after steering still belongs to the call's original reply", () => {
  const call = (callId: string, runId: string) => ({
    type: "call.requested" as const, scope: { turnId: "turn" },
    data: { callId, owner: { runId }, capability: { kind: "tool" as const, name: "host_invoke" }, input: {} },
  });
  const settled = (callId: string) => ({
    type: "call.settled" as const, scope: { turnId: "turn" }, data: { callId, outcome: "completed" as const,
      output: { deliverables: [{ id: callId, title: callId, mediaType: "text/plain", url: "/report/" + callId }] },
    },
  });
  const messages = conversationOf([
    ...line(0, { type: "session.started", data: {} }),
    ...startTurn(1, "turn", "request", "Report"),
    ...line(4, call("original", "turn:run")),
    ...line(5,
      { type: "model.settled", scope: { turnId: "turn" }, data: { runId: "turn:run", outcome: "completed", finishReason: "tool-calls" } },
      { type: "delivery.admitted", data: { deliveryId: "steer", source: { channel: "eve" } } },
      { type: "delivery.consumed", scope: { turnId: "turn" }, data: { deliveryId: "steer", turnId: "turn", parts: [{ kind: "text", text: "Also export" }] } },
      { type: "model.requested", scope: { turnId: "turn" }, data: { runId: "steer:run", owner: { turnId: "turn" } } },
    ),
    ...line(6, { type: "model.started", scope: { turnId: "turn" }, data: { runId: "steer:run", modelId: "test", attempt: 0 } }),
    ...line(7, call("additional", "steer:run")),
    ...line(8, settled("original"), settled("additional")),
  ]).messages.filter((message) => message.role === "assistant");
  assert.deepEqual(messages.map((message) => hostDeliverablesForMessage(message).map(({ id }) => id)), [["original"], ["additional"]]);
});

test("historical publications survive registry cleanup and partial source windows", () => {
  const result = { artifactId: "art_expired", kind: "artifact", filename: "report.txt", version: "v2", url: "/api/artifacts/art_expired?token=old", expiresAt: "2020-01-01T00:00:00.000Z" };
  const events = line(20,
    { type: "call.settled", data: { callId: "expired", outcome: "completed", output: result } },
    { type: "call.settled", data: { callId: "failed", outcome: "failed", output: result } },
    { type: "call.settled", data: { callId: "unsafe", outcome: "completed", output: { ...result, artifactId: "unsafe", url: "javascript:alert(1)" } } },
  );
  const publications = sessionPublicationsFromEvents(events);
  assert.equal(publications.length, 1);
  assert.equal(publications[0]?.id, "art_expired");
  assert.equal(publications[0]?.expiresAt, result.expiresAt);
  assert.equal(publications[0]?.createdAt, events[0]?.meta.at);
  assert.equal(publicationVersionLabel(publications[0]?.version), "v2");
  assert.equal(publicationVersionLabel("2"), "v2");
  assert.equal(publicationVersionLabel(" release-beta "), "release-beta");
});

test("session deliverable parser accepts bounded host-neutral records", () => {
  assert.deepEqual(parseSessionDeliverables({ deliverables: [{
    createdAt: "2029-01-01T00:00:00.000Z",
    expiresAt: "2029-01-02T00:00:00.000Z",
    fileCount: 4,
    id: "prv_1",
    kind: "website-preview",
    mediaType: "text/html",
    sizeBytes: "2048",
    title: "index.html",
    url: "/api/previews/prv_1/index.html?token=signed",
    alias: "Marketing site",
    version: "2",
  }] }), [{
    alias: "Marketing site",
    createdAt: "2029-01-01T00:00:00.000Z",
    expiresAt: "2029-01-02T00:00:00.000Z",
    fileCount: 4,
    id: "prv_1",
    kind: "website-preview",
    mediaType: "text/html",
    sizeBytes: 2048,
    title: "index.html",
    url: "/api/previews/prv_1/index.html?token=signed",
    version: "2",
  }]);
  assert.deepEqual(parseSessionDeliverables({ deliverables: [
    { createdAt: "now", id: "x", kind: "unknown", sizeBytes: 1, title: "bad", url: "javascript:alert(1)" },
    { createdAt: "now", id: "y", kind: "asset", sizeBytes: -1, title: "bad", url: "/asset" },
  ] }), [{
    createdAt: "now",
    id: "y",
    kind: "asset",
    title: "bad",
    url: "/asset",
  }]);
});

test("session deliverable endpoints support query and route templates", () => {
  assert.equal(resolveSessionDeliverableEndpoint("/api/deliverables", "session/a"), "/api/deliverables?sessionId=session%2Fa");
  assert.equal(resolveSessionDeliverableEndpoint("/host/{sessionId}/outputs", "session/a"), "/host/session%2Fa/outputs");
  assert.equal(resolveSessionDeliverableEndpoint((sessionId) => `/custom/${sessionId}`, "session-1"), "/custom/session-1");
});

test("legacy assets supplement an empty unified deliverable registry", () => {
  const assets = [{
    assetId: "asset-1",
    filename: "hero.png",
    mediaType: "image/png",
    sizeBytes: 12,
  }];
  assert.deepEqual(mergeSessionDeliverables([], assets), [{
    createdAt: "1970-01-01T00:00:00.000Z",
    id: "asset-1",
    kind: "asset",
    mediaType: "image/png",
    sizeBytes: 12,
    title: "hero.png",
    url: "/api/assets/asset-1",
  }]);
  const unified = {
    createdAt: "2029-01-01T00:00:00.000Z",
    id: "asset-1",
    kind: "asset" as const,
    mediaType: "image/png",
    sizeBytes: 12,
    title: "renamed.png",
    url: "/api/deliverables/asset-1",
  };
  assert.deepEqual(mergeSessionDeliverables([unified], assets), [unified]);
});

test("session deliverables separate uploaded assets from published outputs", () => {
  const groups = splitSessionDeliverables([
    { createdAt: "now", id: "asset-1", kind: "asset", title: "upload.txt", url: "/assets/1" },
    { createdAt: "now", id: "artifact-1", kind: "artifact", title: "result.txt", url: "/artifacts/1" },
    { createdAt: "now", id: "preview-1", kind: "website-preview", title: "index.html", url: "/previews/1" },
  ]);
  assert.deepEqual(groups.assets.map((item) => item.id), ["asset-1"]);
  assert.deepEqual(groups.publications.map((item) => item.id), ["artifact-1", "preview-1"]);
});

test("session deliverable loader applies host bearer auth and rejects unsafe endpoints", async () => {
  let request: Request | undefined;
  const deliverables = await loadSessionDeliverables({
    client: {
      auth: { bearer: async () => "host-token" },
      headers: { "x-agent-profile-id": "default" },
      host: "https://agent.test/service/",
    },
    endpoint: "/api/deliverables",
    fetcher: async (input, init) => {
      request = new Request(input, init);
      return Response.json({ deliverables: [{
        createdAt: "2029-01-01T00:00:00.000Z",
        id: "art_1",
        kind: "artifact",
        sizeBytes: 10,
        title: "result.txt",
        url: "/api/artifacts/art_1?token=signed",
      }] });
    },
    sessionId: "session-1",
  });
  assert.equal(request?.url, "https://agent.test/api/deliverables?sessionId=session-1");
  assert.equal(request?.headers.get("authorization"), "Bearer host-token");
  assert.equal(request?.headers.get("x-agent-profile-id"), "default");
  assert.equal(deliverables[0]?.id, "art_1");
  await assert.rejects(
    loadSessionDeliverables({ endpoint: "javascript:alert(1)", fetcher: async () => Response.json({}), sessionId: "session-1" }),
    /HTTP\(S\)/,
  );
});
