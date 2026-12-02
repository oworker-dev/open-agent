import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { SandboxSession } from "eve/sandbox";
import { dockerConnection, DEFAULT_AGENT_SANDBOX_IMAGE } from "../../agent/lib/docker-sandbox-provider.ts";
import { createFilesystemAgentSkillStore } from "../../server/data/agent-skill-store.ts";
import { definePublishedSkill } from "../../agent/lib/published-skill.ts";
import { normalizeSkillPackage, writeSkillPackageToSandbox } from "../../node_modules/eve/dist/src/shared/skill-package.js";

const execute = promisify(execFile);
test("stored Skill files use Eve's native Docker preparation path and CLI search", { skip: process.env.AGENT_SKILL_SANDBOX_TEST !== "1", timeout: 60_000 }, async () => {
  const name = `open-agent-skill-test-${randomUUID()}`;
  const directory = await mkdtemp(join(tmpdir(), "skill-sandbox-"));
  const docker = (args: string[]) => execute("docker", args, { timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
  const bytes = "Knowledge paragraph for native search.\n".repeat(50_000) + "unique-skill-proof-20261117\n";
  const scope = { hostId: "test-only", tenantId: "test-only", issuer: "test-only" };
  const store = createFilesystemAgentSkillStore(directory);
  const ref = await store.publish(scope, { markdown: "Search references/manual.md before answering.", files: { "references/manual.md": bytes } });
  const skill = await store.load(scope, ref);
  let connection: ReturnType<typeof dockerConnection> | undefined;
  try {
    await docker(["run", "-d", "--name", name, "--network", "none", "--memory", "256m", "--memory-swap", "256m", "--cpus", "0.5", "--pids-limit", "128", "--entrypoint", "/bin/sh", DEFAULT_AGENT_SANDBOX_IMAGE, "-c", "sleep 120"]);
    await docker(["exec", "--user", "root", name, "sh", "-ec", "mkdir -p /workspace; chown vercel-sandbox /workspace"]);
    connection = dockerConnection(name);
    const run = async ({ command }: { command: string }) => {
      const process = await connection!.spawn({ command, workingDirectory: "/workspace", env: {} });
      const [result, stdout, stderr] = await Promise.all([process.wait(), new Response(process.stdout).text(), new Response(process.stderr).text()]);
      return { ...result, stdout, stderr };
    };
    // Test Eve's actual normalization, HOME resolution and file writer against our byte provider.
    const sandbox = { run, resolvePath: (path: string) => `/workspace/${path}`, writeFiles: connection.writeFiles.bind(connection) } as unknown as SandboxSession;
    await writeSkillPackageToSandbox({ sandbox, skill: normalizeSkillPackage({ ...definePublishedSkill({ id: "knowledge", version: "1.0.0", kind: "skill", label: "Knowledge", description: "Search knowledge", skill }), name: "knowledge" }) });
    const home = (await run({ command: "printf '%s' \"$HOME\"" })).stdout.trim();
    const prepared = await connection.readFile({ path: `${home}/.agents/skills/knowledge/references/manual.md` });
    assert.ok(prepared instanceof Uint8Array);
    assert.equal(Buffer.from(prepared).toString(), bytes);
    const found = await run({ command: 'grep -n "unique-skill-proof-20261117" "$HOME/.agents/skills/knowledge/references/manual.md"' });
    assert.equal(found.exitCode, 0);
    assert.match(found.stdout, /50001:unique-skill-proof-20261117/);
    console.log("Native Skill sandbox proof: >1 MiB source, exact bytes and CLI retrieval passed (256 MiB container, no network).");
  } finally {
    await connection?.close?.();
    await docker(["rm", "-f", name]).catch(() => undefined);
    await rm(directory, { recursive: true, force: true });
  }
});
