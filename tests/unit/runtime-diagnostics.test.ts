import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createFilesystemAssetStore } from "../../server/data/asset-store.ts";
import { probeAssetStore } from "../../scripts/doctor-runtime.ts";
import type { AssetStore, AssetUpload } from "@oworker/open-agent-contracts/asset";

async function fixture(t: { after(fn: () => Promise<void>): void }) {
  const root = await mkdtemp(join(tmpdir(), "open-agent-doctor-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const store = createFilesystemAssetStore({ root, scanMode: "disabled" });
  let upload: AssetUpload | undefined;
  const wrapped: AssetStore = { ...store, async createUpload(input) {
    upload = await store.createUpload(input);
    return upload;
  } };
  return { root, store: wrapped, upload: () => {
    assert.ok(upload); return upload;
  } };
}

test("runtime asset diagnostic verifies real bytes and removes its own completed asset", async (t) => {
  const { store, upload } = await fixture(t);
  await probeAssetStore(store);
  const created = upload();
  assert.equal(await store.findAsset(created.assetId, created.owner), undefined);
  assert.equal(await store.openReadStream(created.assetId, created.owner), undefined);
});

test("runtime asset diagnostic aborts an upload after a failed part write", async (t) => {
  const { root, store } = await fixture(t);
  const failure = Object.assign(new Error("Do not disclose provider details"), { code: "StorageFull" });
  await assert.rejects(probeAssetStore({ ...store, async writePart() { throw failure; } }), (error) => error === failure);
  assert.deepEqual(await readdir(join(root, "uploads")), []);
});

test("runtime asset diagnostic detects scan failure after completion and still deletes the asset", async (t) => {
  const { store, upload } = await fixture(t);
  await assert.rejects(probeAssetStore({ ...store, async completeUpload(input) {
    return { ...await store.completeUpload(input), scanStatus: "error" };
  } }), { code: "ASSET_SCAN_UNAVAILABLE" });
  const created = upload();
  assert.equal(await store.findAsset(created.assetId, created.owner), undefined);
});

test("runtime asset diagnostic reports both readback failure and cleanup failure", async (t) => {
  const { store } = await fixture(t);
  const cleanupFailure = new Error("Delete rejected");
  await assert.rejects(probeAssetStore({ ...store,
    async openReadStream() { return { contentLength: 5, contentType: "text/plain", filename: "wrong.txt", stream: new Response("wrong").body! }; },
    async deleteAsset() { throw cleanupFailure; },
  }), (error: unknown) => {
    assert.ok(error instanceof AggregateError);
    assert.deepEqual(error.errors, [cleanupFailure]);
    assert.equal((error.cause as Error & { code: string }).code, "ASSET_READBACK_MISMATCH");
    return true;
  });
});
