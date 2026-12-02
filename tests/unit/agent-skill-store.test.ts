import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAgentSkillStore, createFilesystemAgentSkillStore } from "../../server/data/agent-skill-store.ts";
import { agentSkillNamespace, agentSkillObjectKey } from "../../lib/agent-skill-packages.ts";
import { publishAgentSkill, inspectAgentSkill } from "../../server/http/agent-skill-routes.ts";
import { DEFAULT_AGENT_RUNTIME_CONFIG } from "../../lib/agent-runtime-config.ts";
import { parseAgentRuntimeConfigSnapshot, parseAgentRuntimeSkillPackage } from "@oworker/open-agent-contracts/runtime-config";
import { createAgentSkillClient, readAgentSkillDirectory } from "@oworker/open-agent-host";
import { definePublishedSkill } from "../../agent/lib/published-skill.ts";
import { normalizeSkillPackage, writeSkillPackageDirectory, skillPackageRevision } from "../../node_modules/eve/dist/src/shared/skill-package.js";
import type { HostRequestAuthentication } from "../../server/http/host-request-auth.ts";

const scope = { issuer: "https://host.test", hostId: "host-a", tenantId: "tenant-a" };
const content = { markdown: "---\ndescription: Search the knowledge files\n---\nUse references/manual.md, searching with rg before reading selected sections.", files: { "references/manual.md": "可检索知识\n".repeat(100_000), "scripts/search.sh": "rg -n -- \"$1\" references/" } };
const request = () => new Request("https://agent.test/api/agent/skills", { method: "POST", body: JSON.stringify(content) });
function auth(overrides: { hostId?: string; tenantId?: string; scopes?: readonly string[] } = {}): HostRequestAuthentication {
  return {
    ok: true, accessToken: "test-only", identity: { tenantId: overrides.tenantId ?? scope.tenantId, principalId: "publisher", principalType: "user" },
    scopes: new Set(overrides.scopes ?? ["agent.extensions.manage"]), runtimeConfig: DEFAULT_AGENT_RUNTIME_CONFIG,
    sessionAuth: { authenticator: "host-jwt", issuer: scope.issuer, principalId: "publisher", principalType: "user", attributes: { hostId: overrides.hostId ?? scope.hostId, tenantId: overrides.tenantId ?? scope.tenantId } },
  };
}

test("publishes >1 MiB once, pins references and prepares real Eve Skill files", async () => {
  const root = await mkdtemp(join(tmpdir(), "agent-skills-"));
  try {
    const store = createFilesystemAgentSkillStore(root);
    const dependencies = { store, authenticate: async () => auth() };
    const sdk = createAgentSkillClient({ baseUrl: "https://agent.test", token: "not-a-real-token", fetch: async (url, init) => publishAgentSkill(new Request(url, init), dependencies) });
    const ref = await sdk.publish(content);
    assert.deepEqual(await store.publish(scope, { files: { "scripts/search.sh": content.files["scripts/search.sh"], "references/manual.md": content.files["references/manual.md"] }, markdown: content.markdown }), ref);
    const config = parseAgentRuntimeConfigSnapshot({ ...DEFAULT_AGENT_RUNTIME_CONFIG, extensions: [{ id: "knowledge", version: "1.0.0", kind: "skill", label: "Knowledge", description: "Search knowledge", skillRef: ref }] });
    assert.ok(JSON.stringify(config).length < 8_000);
    assert.ok(!JSON.stringify(config).includes(content.files["references/manual.md"].slice(0, 300)));
    const loaded = await store.load(scope, ref);
    const extension = config.extensions![0]!;
    const normalized = normalizeSkillPackage({ ...definePublishedSkill({ ...extension, skill: loaded }), name: "knowledge" });
    await writeSkillPackageDirectory({ rootPath: join(root, "sandbox"), skill: normalized });
    assert.equal(await readFile(join(root, "sandbox/skills/knowledge/references/manual.md"), "utf8"), content.files["references/manual.md"]);
    const markdown = await readFile(join(root, "sandbox/skills/knowledge/SKILL.md"), "utf8");
    assert.equal((markdown.match(/description:/g) ?? []).length, 1);
    const changed = await store.publish(scope, { ...content, markdown: "New instructions" });
    assert.notEqual(changed.sha256, ref.sha256);
    assert.equal((await store.load(scope, ref)).markdown, content.markdown);
    assert.notEqual(skillPackageRevision(normalized), skillPackageRevision(normalizeSkillPackage({ ...definePublishedSkill({ ...extension, skill: await store.load(scope, changed) }), name: "knowledge" })));
    // A new process/store can recover the same immutable source; cache is optional.
    assert.deepEqual(await createFilesystemAgentSkillStore(root).load(scope, ref), loaded);
    assert.equal((await inspectAgentSkill(request(), ref.sha256, dependencies)).status, 200);
    for (const other of [{ tenantId: "other" }, { hostId: "other" }]) {
      assert.equal((await inspectAgentSkill(request(), ref.sha256, { store, authenticate: async () => auth(other) })).status, 404);
    }
    await assert.rejects(store.load({ ...scope, issuer: "https://other.test" }, ref));
    assert.throws(() => parseAgentRuntimeSkillPackage(content), /bytes/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("publication enforces host scope and signed namespaces before reading a body", async () => {
  const denied = await publishAgentSkill(request(), { authenticate: async () => auth({ scopes: [] }) });
  assert.equal(denied.status, 403);
  assert.throws(() => agentSkillNamespace({ attributes: { tenantId: "t" } }), /hostId/);
  for (const path of ["../escape", "/absolute", "nested/../../escape", "SKILL.md", "Skill.md"]) {
    assert.throws(() => parseAgentRuntimeSkillPackage({ markdown: "x", files: { [path]: "bad" } }, "stored"));
  }
  assert.throws(() => parseAgentRuntimeSkillPackage({ markdown: "x", files: { a: "file", "a/b": "overlap" } }, "stored"));
  assert.throws(() => parseAgentRuntimeConfigSnapshot({ ...DEFAULT_AGENT_RUNTIME_CONFIG, extensions: [{ id: "k", version: "1.0.0", kind: "skill", label: "K", description: "K", skill: { markdown: "x" }, skillRef: { sha256: "a".repeat(64) } }] }), /either/);
  assert.throws(() => agentSkillObjectKey(scope, "../escape"));
  const invalid = await publishAgentSkill(new Request("https://agent.test", { method: "POST", body: JSON.stringify({ ...content, namespace: scope }) }), { authenticate: async () => auth() });
  assert.equal(invalid.status, 400);
});

test("stored source corruption fails closed and concurrent loads coalesce", async () => {
  let bytes: Uint8Array = new Uint8Array();
  let reads = 0;
  const store = createAgentSkillStore({ put: async (_key, value) => { bytes = value; }, get: async () => { reads++; return bytes; } });
  const reference = await store.publish(scope, { markdown: "correct" });
  assert.deepEqual(await Promise.all([store.load(scope, reference), store.load(scope, reference)]), [{ markdown: "correct" }, { markdown: "correct" }]);
  assert.equal(reads, 1);
  const corrupt = createAgentSkillStore({ put: async () => {}, get: async () => Buffer.from('{"markdown":"changed"}') });
  await assert.rejects(corrupt.load(scope, reference), /checksum/);
});

test("availability distinguishes missing sources from storage failures without leaking details", async () => {
  const reference = "a".repeat(64);
  const logs: string[] = [];
  const originalError = console.error;
  console.error = (value: unknown) => { logs.push(String(value)); };
  try {
    for (const [error, expectedStatus] of [
      [Object.assign(new Error("private-source-detail"), { code: "ENOENT" }), 404],
      [Object.assign(new Error("private-source-detail"), { code: "AccessDenied" }), 503],
      [new Error("private-source-detail"), 503],
    ] as const) {
      const store = { publish: async () => ({ sha256: reference }), load: async () => { throw error; } };
      const response = await inspectAgentSkill(request(), reference, { store, authenticate: async () => auth() });
      assert.equal(response.status, expectedStatus);
      const payload = await response.json();
      assert.ok(!JSON.stringify(payload).includes("private-source-detail"));
      if (expectedStatus === 503) assert.equal(response.headers.get("x-error-id"), payload.errorId);
    }
    assert.equal(logs.length, 2);
    assert.ok(logs.every(line => !line.includes("private-source-detail")));
  } finally { console.error = originalError; }
});

test("directory publishing preserves binary files and rejects symbolic links", async () => {
  const root = await mkdtemp(join(tmpdir(), "agent-skill-dir-"));
  try {
    await writeFile(join(root, "SKILL.md"), content.markdown);
    await mkdir(join(root, "assets"));
    await writeFile(join(root, "assets/data.bin"), Buffer.from([0xff, 0x00, 0xfe]));
    const bomText = Buffer.from("\ufeff原文\r\n");
    await writeFile(join(root, "assets/original.txt"), bomText);
    const skill = await readAgentSkillDirectory(root);
    assert.deepEqual(skill.files!["assets/data.bin"], { encoding: "base64", data: "/wD+" });
    assert.deepEqual(Buffer.from(skill.files!["assets/original.txt"] as string), bomText);
    await symlink("SKILL.md", join(root, "linked.md"));
    await assert.rejects(readAgentSkillDirectory(root), /symbolic/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
