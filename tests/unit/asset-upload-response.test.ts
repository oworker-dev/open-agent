import assert from "node:assert/strict";
import test from "node:test";
import { AssetStoreError } from "../../server/data/asset-store.ts";
import { storeProblem } from "../../server/http/asset-upload-response.ts";
import { infrastructureErrorDetails } from "../../lib/infrastructure-error.ts";

test("unexpected asset errors correlate response and log without exposing dependency secrets", async (t) => {
  const original = console.error;
  const logs: string[] = [];
  console.error = (value) => logs.push(value);
  t.after(() => { console.error = original; });
  const error = Object.assign(new Error("https://user:password@storage.example?signature=secret"), {
    name: "StorageFull", $metadata: { httpStatusCode: 507 },
    cause: Object.assign(new Error("Bearer secret"), { code: "ENOSPC" }),
  });
  const response = storeProblem(error);
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.match(body.errorId, /^[0-9a-f-]{36}$/u);
  assert.equal(response.headers.get("x-error-id"), body.errorId);
  assert.equal(body.code, "asset_store_failed");
  assert.equal(logs.length, 1);
  const log = JSON.parse(logs[0]!);
  assert.equal(log.errorId, body.errorId);
  assert.deepEqual(log.error, { name: "StorageFull", status: 507, cause: { name: "Error", code: "ENOSPC" } });
  assert.doesNotMatch(JSON.stringify({ body, logs }), /password|signature|secret|Bearer/u);
});

test("expected asset validation errors retain their public status and code", async () => {
  const response = storeProblem(new AssetStoreError("quota", "The asset is too large."));
  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), { code: "asset_quota", error: "The asset is too large.", ok: false });
});

test("dependency classification bounds cyclic and aggregate causes", () => {
  const error = new Error("sensitive");
  error.cause = error;
  const result = infrastructureErrorDetails(new AggregateError([error], "sensitive"));
  assert.ok(JSON.stringify(result).length < 300);
  assert.doesNotMatch(JSON.stringify(result), /sensitive/u);
});
