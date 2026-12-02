import assert from "node:assert/strict";
import test from "node:test";
import { trace, type Attributes } from "@opentelemetry/api";

import {
  createProviderFetch,
  readProviderHttpTimeoutMs,
} from "../../lib/provider-http.ts";

test("parses a bounded provider HTTP timeout", () => {
  assert.equal(readProviderHttpTimeoutMs({}), 600_000);
  assert.equal(readProviderHttpTimeoutMs({ AGENT_PROVIDER_HTTP_TIMEOUT_MS: "45000" }), 45_000);
  assert.throws(
    () => readProviderHttpTimeoutMs({ AGENT_PROVIDER_HTTP_TIMEOUT_MS: "999" }),
    /from 1000 to 900000/,
  );
});

test("aborts a pending provider request at the configured timeout", async () => {
  const observed: { signal?: AbortSignal } = {};
  const pendingFetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.signal) observed.signal = init.signal;
    return new Promise<Response>((_resolve, reject) => {
      // AbortSignal.timeout() does not keep Node's event loop alive. This
      // fallback keeps the fixture alive and fails with the wrong error if the
      // provider timeout is ever lost.
      const fixtureTimeout = setTimeout(
        () => reject(new Error("Provider timeout signal was not delivered.")),
        200,
      );
      observed.signal?.addEventListener("abort", () => reject(observed.signal?.reason), { once: true });
      observed.signal?.addEventListener("abort", () => clearTimeout(fixtureTimeout), { once: true });
    });
  }) as typeof fetch;
  const providerFetch = createProviderFetch(20, pendingFetch);

  await assert.rejects(providerFetch("https://provider.test/v1/responses"), (error) =>
    error instanceof DOMException && error.name === "TimeoutError",
  );
  assert.equal(observed.signal?.aborted, true);
});

test("combines caller cancellation with the provider timeout", async () => {
  const caller = new AbortController();
  const pendingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
    })) as typeof fetch;
  const providerFetch = createProviderFetch(60_000, pendingFetch);
  const request = providerFetch("https://provider.test/v1/responses", {
    signal: caller.signal,
  });

  caller.abort(new DOMException("Cancelled by caller.", "AbortError"));

  await assert.rejects(request, (error) =>
    error instanceof DOMException && error.name === "AbortError",
  );
});

test("cache diagnostics correlate matching prefixes without changing requests or reading the stream", async (t) => {
  const span = trace.wrapSpanContext({ traceId: "a".repeat(32), spanId: "b".repeat(16), traceFlags: 1 });
  const startSpan = t.mock.fn(() => span);
  t.mock.method(trace, "getTracer", () => ({ startSpan }));
  t.mock.method(span, "isRecording", () => true);
  const setAttributes = t.mock.method(span, "setAttributes");
  const end = t.mock.method(span, "end");
  const body = "provider stream";
  const observedBodies: unknown[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    observedBodies.push(init?.body);
    return new Response(body, { headers: { "x-request-id": "gateway-42", "x-upstream-request-id": "upstream-7" } });
  };
  const providerFetch = createProviderFetch(60_000, fetchImpl, true);
  const disabledFetch = createProviderFetch(60_000, fetchImpl, false);
  const base = { model: "gpt-6.1-sol", prompt_cache_key: "private-key", instructions: "private-instructions" };
  const first = JSON.stringify({ ...base, input: ["private-message"] });
  const second = JSON.stringify({ ...base, input: ["private-message", "new input"] });
  const third = JSON.stringify({ ...base, instructions: "changed instructions", input: ["changed message"] });
  const otherCaller = JSON.stringify({ ...base, safety_identifier: "private-caller", input: ["private-message"] });

  for (const [fetch, request] of [
    [providerFetch, first], [providerFetch, second], [providerFetch, third],
    [providerFetch, otherCaller], [disabledFetch, first],
  ] as const) {
    const response = await fetch("https://provider.test/v1/responses", { body: request, method: "POST" });
    assert.equal(response.bodyUsed, false);
    assert.equal(await response.text(), body);
  }

  assert.deepEqual(observedBodies, [first, second, third, otherCaller, first]);
  assert.equal(startSpan.mock.callCount(), 4);
  assert.equal(end.mock.callCount(), 4);
  assert.equal(setAttributes.mock.callCount(), 8);
  const [a, response, b, , c, , d] = setAttributes.mock.calls.map(({ arguments: [attributes] }) => attributes as Attributes);
  assert.equal(response["open_agent.provider.request_id"], "gateway-42");
  assert.equal(response["open_agent.provider.upstream_request_id"], "upstream-7");
  const prefixes = "open_agent.provider.input_prefixes";
  assert.deepEqual(a[prefixes], (b[prefixes] as string[]).slice(0, 1));
  assert.notDeepEqual(a[prefixes], c[prefixes]);
  const envelope = "open_agent.provider.envelope_fingerprint";
  assert.equal(a[envelope], b[envelope]);
  assert.notEqual(a[envelope], c[envelope]);
  assert.notEqual(a[envelope], d[envelope]);
  assert.equal(a["open_agent.provider.fingerprint_scope"], d["open_agent.provider.fingerprint_scope"]);
  assert.equal(a["open_agent.provider.cache_key_fingerprint"], b["open_agent.provider.cache_key_fingerprint"]);
  assert.doesNotMatch(JSON.stringify([a, b, c, d]), /private-|new input|changed message/);
});
