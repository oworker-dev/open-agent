import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createS3AgentSkillStore } from "../../server/data/agent-skill-store.ts";
import { agentSkillObjectKey } from "../../lib/agent-skill-packages.ts";

test("immutable Skill sources survive an S3 store restart and reject another tenant", { skip: process.env.AGENT_SKILL_S3_TEST !== "1", timeout: 60_000 }, async () => {
  const value = (name: string, fallback: string) => process.env[name] || process.env[fallback];
  const bucket = value("AGENT_ASSET_S3_BUCKET", "S3_BUCKET");
  assert.ok(bucket, "Configure the asset S3 bucket before running this integration check.");
  const client = new S3Client({
    endpoint: value("AGENT_ASSET_S3_ENDPOINT", "S3_ENDPOINT"),
    region: value("AGENT_ASSET_S3_REGION", "S3_REGION") || "us-east-1",
    forcePathStyle: process.env.AGENT_ASSET_S3_FORCE_PATH_STYLE !== "false",
    credentials: { accessKeyId: value("AGENT_ASSET_S3_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID")!, secretAccessKey: value("AGENT_ASSET_S3_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY")! },
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
  });
  const scope = { issuer: "skill-integration-test", hostId: `test-${randomUUID()}`, tenantId: "isolated-proof" };
  const content = { markdown: "Search references/manual.md", files: { "references/manual.md": "Native S3 Skill knowledge.\n".repeat(60_000) } };
  let key: string | undefined;
  try {
    const store = createS3AgentSkillStore(bucket, client);
    const reference = await store.publish(scope, content);
    key = agentSkillObjectKey(scope, reference.sha256);
    assert.deepEqual(await store.publish(scope, content), reference, "conditional immutable retries must succeed");
    const cold = createS3AgentSkillStore(bucket, client);
    assert.deepEqual(await cold.load(scope, reference), content);
    await assert.rejects(cold.load({ ...scope, tenantId: "another-tenant" }, reference));
    console.log("S3 Skill proof: >1 MiB source, immutable retry, cold reload and tenant isolation passed.");
  } finally {
    if (key) await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    client.destroy();
  }
});
