import { randomUUID } from "node:crypto";
import { Client } from "pg";
import type { AssetStore, AssetUpload } from "@oworker/open-agent-contracts/asset";
import { infrastructureErrorDetails } from "../lib/infrastructure-error.ts";
import { closeAgentDatabasePools } from "../server/data/agent-database.ts";
import { closeAssetStoreResources, createAssetStoreFromEnvironment } from "../server/data/asset-store.ts";

/** Checks writability as well as connectivity, without changing application tables. */
export async function probeDatabase(connectionString: string): Promise<void> {
  const client = new Client({
    connectionString,
    application_name: "open-agent-runtime-doctor",
    connectionTimeoutMillis: 5_000,
    query_timeout: 5_000,
    statement_timeout: 5_000,
  });
  let transaction = false;
  try {
    await client.connect();
    await client.query("BEGIN");
    transaction = true;
    const mode = await client.query("SHOW transaction_read_only");
    if (mode.rows[0]?.transaction_read_only !== "off") throw diagnosticError("DATABASE_READ_ONLY");
    await client.query("CREATE TEMP TABLE open_agent_doctor_probe (value text) ON COMMIT DROP");
    const value = randomUUID();
    await client.query("INSERT INTO open_agent_doctor_probe (value) VALUES ($1)", [value]);
    const result = await client.query("SELECT value FROM open_agent_doctor_probe");
    if (result.rows[0]?.value !== value) throw diagnosticError("DATABASE_READBACK_MISMATCH");
  } finally {
    try {
      if (transaction) await client.query("ROLLBACK");
    } finally {
      await client.end();
    }
  }
}

/** Uses the configured store and scanner; never reads or mutates business assets. */
export async function probeAssetStore(store: AssetStore): Promise<void> {
  const id = randomUUID();
  const assetId = `asset_doctor_${id}`;
  const owner = { tenantId: "open-agent-runtime-doctor", principalId: id };
  const content = Buffer.from(`Open Agent storage probe ${id}\n`);
  let upload: AssetUpload | undefined;
  let failure: unknown;
  try {
    upload = await store.createUpload({
      assetId, owner, filename: "runtime-doctor.txt", mediaType: "text/plain",
      sizeBytes: content.length, sessionId: `doctor_${id}`,
      expiresAt: new Date(Date.now() + 10 * 60_000),
    });
    const part = await store.writePart({ uploadId: upload.uploadId, owner, content, partNumber: 1 });
    const asset = await store.completeUpload({ uploadId: upload.uploadId, owner, parts: [part] });
    if (asset.scanStatus !== "clean" && asset.scanStatus !== "disabled") throw diagnosticError("ASSET_SCAN_UNAVAILABLE");
    const download = await store.openReadStream(assetId, owner);
    if (!download) throw diagnosticError("ASSET_READ_UNAVAILABLE");
    const received = Buffer.from(await new Response(download.stream).arrayBuffer());
    if (!received.equals(content)) throw diagnosticError("ASSET_READBACK_MISMATCH");
  } catch (error) {
    failure = error;
  }
  const cleanupErrors: unknown[] = [];
  if (upload) {
    try {
      // Completion can persist before a later scan/read fails. Inspect the
      // durable status instead of trying to abort an already completed upload.
      const current = await store.findUpload(upload.uploadId, owner);
      if (current && current.status !== "ready") await store.abortUpload({ uploadId: upload.uploadId, owner });
    } catch (error) { cleanupErrors.push(error); }
  }
  try { await store.deleteAsset({ assetId, owner }); }
  catch (error) { cleanupErrors.push(error); }
  if (cleanupErrors.length > 0) {
    throw new AggregateError(cleanupErrors, "Diagnostic asset cleanup failed.", { cause: failure });
  }
  if (failure) throw failure;
}

function diagnosticError(code: string): Error {
  return Object.assign(new Error(code), { code });
}

if (import.meta.main) {
  const checks: Array<{ name: string; ok: boolean; error?: ReturnType<typeof infrastructureErrorDetails>; hint?: string }> = [];
  let activeCheck = "startup";
  // A stuck provider must not leave an operator waiting indefinitely. The
  // probe has its own short expiry if a forced exit prevents normal cleanup.
  const deadline = setTimeout(() => {
    console.error(JSON.stringify({ ok: false, code: "DIAGNOSTIC_TIMEOUT", activeCheck, cleanup: "unconfirmed" }));
    process.exit(1);
  }, 90_000);
  deadline.unref();
  async function check(name: string, run: () => Promise<void>, hint: string) {
    activeCheck = name;
    try { await run(); checks.push({ name, ok: true }); }
    catch (error) { checks.push({ name, ok: false, error: infrastructureErrorDetails(error), hint }); }
  }
  try {
    for (const variable of ["AGENT_DATABASE_URL", "WORKFLOW_POSTGRES_URL"] as const) {
      await check(variable, async () => {
        const connectionString = process.env[variable]?.trim();
        if (!connectionString) throw diagnosticError(`MISSING_${variable}`);
        await probeDatabase(connectionString);
      }, `Verify ${variable}, database availability, read/write mode and free space on its storage volume.`);
    }
    await check("asset-store", async () => {
      await probeAssetStore(createAssetStoreFromEnvironment());
    }, "Verify asset backend configuration, metadata migrations, object-store space and scanner availability.");
  } finally {
    activeCheck = "shutdown";
    closeAssetStoreResources();
    await closeAgentDatabasePools();
    clearTimeout(deadline);
  }
  const ok = checks.every((check) => check.ok);
  console.log(JSON.stringify({ schemaVersion: "open-agent.runtime-diagnostics.v1", generatedAt: new Date().toISOString(), ok, checks }, null, 2));
  if (!ok) process.exitCode = 1;
}
