import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSkillPackage } from "../../node_modules/eve/dist/src/shared/skill-package.js";

import {
  AGENT_RUNTIME_CONFIG_CONTRACT_VERSION,
  parseAgentRuntimeConfigSnapshot,
} from "@oworker/open-agent-contracts/runtime-config";
import {
  DEFAULT_AGENT_RUNTIME_CONFIG,
  readDeploymentAgentRuntimeConfig,
  runtimeDefinitionLimits,
} from "../../lib/agent-runtime-config.ts";
import { readAgentModelMaxOutputTokens } from "../../lib/agent-profile.ts";
import { definePublishedSkill } from "../../agent/lib/published-skill.ts";
import { resolveAgentModelContextWindow } from "../../agent/lib/runtime-config.ts";
import { createAgentUiConfig } from "../../lib/agent-ui-config.ts";

test("standalone defaults expose the GPT-6 family and select GPT-6.1 Sol", () => {
  assert.equal(DEFAULT_AGENT_RUNTIME_CONFIG.defaultModelId, "gpt-6.1-sol");
  assert.equal(DEFAULT_AGENT_RUNTIME_CONFIG.models[0]?.contextWindowTokens, 256_000);
  assert.equal(DEFAULT_AGENT_RUNTIME_CONFIG.models[0]?.maxOutputTokens, 128_000);
  assert.deepEqual(
    DEFAULT_AGENT_RUNTIME_CONFIG.models.map((model) => model.id),
    [
      "gpt-6.1-sol",
      "gpt-6-astra",
      "gpt-6.1-terra",
      "gpt-6-luna",
      "gpt-6-sol",
      "gpt-5.6-sol",
      "gpt-5.6-terra",
    ],
  );
  assert.deepEqual(DEFAULT_AGENT_RUNTIME_CONFIG.models[0]?.reasoningLevels, ["low", "medium", "high", "xhigh", "max"]);
  assert.deepEqual(DEFAULT_AGENT_RUNTIME_CONFIG.models[2]?.reasoningLevels, ["none", "low", "medium", "high", "xhigh", "max"]);
  assert.equal(DEFAULT_AGENT_RUNTIME_CONFIG.models[5]?.contextWindowTokens, 272_000);
  assert.equal(DEFAULT_AGENT_RUNTIME_CONFIG.compaction.thresholdPercent, 0.9);
});

test("GPT-6 model options preserve model-specific reasoning capabilities", () => {
  const ui = createAgentUiConfig();
  assert.equal(ui.defaultPreferences.modelId, "gpt-6.1-sol");
  assert.equal(ui.models.find((model) => model.id === "gpt-6.1-sol")?.contextWindowTokens, 256_000);
  assert.deepEqual(
    ui.models.find((model) => model.id === "gpt-6.1-sol")?.reasoningLevels,
    ["low", "medium", "high", "xhigh", "max"],
  );
  assert.deepEqual(
    ui.models.find((model) => model.id === "gpt-6-luna")?.reasoningLevels,
    ["none", "low", "medium", "high", "xhigh", "max"],
  );
  assert.deepEqual(ui.reasoningLevels, ["low", "medium", "high", "xhigh", "max", "none"]);
});

test("resumed standalone sessions use the displayed deployment window while host snapshots retain theirs", () => {
  const deployment = DEFAULT_AGENT_RUNTIME_CONFIG;
  const previousModel = { ...deployment.models[0]!, contextWindowTokens: 1_050_000 };
  const standalone = { authenticator: "standalone-cookie" };
  const host = { authenticator: "host-jwt" };
  assert.equal(resolveAgentModelContextWindow(
    { session: { auth: { initiator: standalone, current: null } } },
    previousModel,
    deployment,
  ), 256_000);
  assert.equal(resolveAgentModelContextWindow(
    { session: { auth: { initiator: host, current: host } } },
    previousModel,
    deployment,
  ), 1_050_000);
  assert.equal(resolveAgentModelContextWindow(
    { session: { auth: { initiator: standalone, current: standalone } } },
    { ...previousModel, providerModelId: "previous-provider-model" },
    deployment,
  ), 1_050_000);
});

test("default model output budget stays bounded while the catalog records provider capability", () => {
  assert.equal(readAgentModelMaxOutputTokens({}), 4_096);
  assert.equal(readAgentModelMaxOutputTokens({ AGENT_MODEL_MAX_OUTPUT_TOKENS: "8192" }), 8_192);
});

test("standalone session budgets are independent from the model context window", () => {
  const limits = runtimeDefinitionLimits(DEFAULT_AGENT_RUNTIME_CONFIG);
  assert.equal(limits.sessionTimeoutMs, false);
  assert.equal(limits.sessionUsage!({ total: usage(90_000_000, 90_000_000), window: usage(90_000_000, 90_000_000) }), false);
});

test("host snapshots can explicitly uncap lifetime token budgets", () => {
  const config = parseAgentRuntimeConfigSnapshot({
    ...DEFAULT_AGENT_RUNTIME_CONFIG,
    limits: { maxInputTokens: false, maxOutputTokens: false },
  });
  const limits = runtimeDefinitionLimits(config);
  assert.equal(limits.sessionTimeoutMs, false);
  assert.equal(limits.sessionUsage!({ total: usage(90_000_000, 90_000_000), window: usage(90_000_000, 90_000_000) }), false);
});

test("numeric host lifetime budgets remain available for billing policies", () => {
  const config = parseAgentRuntimeConfigSnapshot({
    ...DEFAULT_AGENT_RUNTIME_CONFIG,
    limits: { maxInputTokens: 2_000_000, maxOutputTokens: 200_000 },
  });
  const limits = runtimeDefinitionLimits(config);
  const exceeds = (input: number, output: number) => limits.sessionUsage!({ total: usage(input, output), window: usage(input, output) });
  assert.equal(limits.sessionTimeoutMs, false);
  assert.equal(exceeds(1_999_999, 199_999), false);
  assert.equal(exceeds(2_000_000, 0), true);
  assert.equal(exceeds(0, 200_000), true);
  assert.equal(limits.sessionUsage!({ total: usage(4_000_000, 400_000), window: usage(1, 1) }), false);
});

function usage(inputTokens: number, outputTokens: number) {
  return { inputTokens, outputTokens, cacheReadTokens: 0, cacheWriteTokens: 0 };
}

test("accepts a credential-free host runtime snapshot and projects its UI catalog", () => {
  const config = parseAgentRuntimeConfigSnapshot({
    ...DEFAULT_AGENT_RUNTIME_CONFIG,
    contractVersion: AGENT_RUNTIME_CONFIG_CONTRACT_VERSION,
    id: "third-party-host",
    version: "2.1.0",
    defaultModelId: "fast",
    models: [{
      id: "fast",
      providerModelId: "provider/private-model",
      label: "Fast",
      contextWindowTokens: 64_000,
      maxOutputTokens: 8_192,
      reasoningLevels: ["low", "medium"],
      defaultReasoning: "medium",
    }],
  });
  const ui = createAgentUiConfig(config);
  assert.deepEqual(ui.models, [{
    id: "fast",
    label: "Fast",
    contextWindowTokens: 64_000,
    defaultReasoning: "medium",
    reasoningLevels: ["low", "medium"],
  }]);
  assert.deepEqual(ui.defaultPreferences, { modelId: "fast", reasoning: "medium" });
  assert.deepEqual(ui.reasoningLevels, ["low", "medium"]);
});

test("parses an optional compiled tool policy and enforces profile defaults", () => {
  const config = parseAgentRuntimeConfigSnapshot({
    ...DEFAULT_AGENT_RUNTIME_CONFIG,
    profile: {
      ...DEFAULT_AGENT_RUNTIME_CONFIG.profile,
      allowedTools: ["web_fetch", "host_invoke"],
      defaultTools: ["web_fetch"],
    },
  });
  assert.deepEqual(config.profile.allowedTools, ["host_invoke", "web_fetch"]);
  assert.deepEqual(config.profile.defaultTools, ["web_fetch"]);
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      profile: {
        ...DEFAULT_AGENT_RUNTIME_CONFIG.profile,
        allowedTools: ["web_fetch"],
        defaultTools: ["bash"],
      },
    }),
    /defaulted but not allowed/,
  );
});

test("rejects credentials, duplicate models, and unsupported defaults", () => {
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      apiKey: "secret",
    }),
    /unknown field apiKey/,
  );
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      models: [DEFAULT_AGENT_RUNTIME_CONFIG.models[0], DEFAULT_AGENT_RUNTIME_CONFIG.models[0]],
    }),
    /duplicated/,
  );
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      defaultModelId: "missing",
    }),
    /defaultModelId/,
  );
});

test("loads a deployment snapshot without exposing provider credentials", () => {
  const config = readDeploymentAgentRuntimeConfig({
    AGENT_RUNTIME_CONFIG_JSON: JSON.stringify(DEFAULT_AGENT_RUNTIME_CONFIG),
    OPENAI_API_KEY: "must-not-appear",
  });
  assert.equal(JSON.stringify(config).includes("must-not-appear"), false);
});

test("accepts host-published Skill content but rejects credentials and insecure MCP endpoints", () => {
  const skill = { id: "research", version: "1.0.0" };
  const config = parseAgentRuntimeConfigSnapshot({
    ...DEFAULT_AGENT_RUNTIME_CONFIG,
    profile: {
      ...DEFAULT_AGENT_RUNTIME_CONFIG.profile,
      allowedSkills: [skill],
      defaultSkills: [skill],
    },
    extensions: [{
      ...skill,
      kind: "skill",
      label: "Research",
      description: "Research procedure",
      skill: { markdown: "Use sources before answering." },
    }],
  });
  assert.equal(config.extensions?.[0]?.skill?.markdown, "Use sources before answering.");
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      extensions: [{
        id: "remote",
        version: "1.0.0",
        kind: "mcp",
        label: "Remote",
        description: "Remote MCP",
        mcp: { endpoint: "http://remote.example/mcp" },
      }],
    }),
    /HTTPS/,
  );
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      extensions: [{
        id: "leak",
        version: "1.0.0",
        kind: "skill",
        label: "Leak",
        description: "Contains a secret",
        skill: { markdown: "token=secret" },
        apiKey: "secret",
      }],
    }),
    /unknown field apiKey/,
  );
});

test("accepts a bounded standard Skill package with text and binary files", () => {
  const skill = { id: "research", version: "1.0.0" };
  const config = parseAgentRuntimeConfigSnapshot({
    ...DEFAULT_AGENT_RUNTIME_CONFIG,
    profile: {
      ...DEFAULT_AGENT_RUNTIME_CONFIG.profile,
      allowedSkills: [skill],
      defaultSkills: [skill],
    },
    extensions: [{
      ...skill,
      kind: "skill",
      label: "Research",
      description: "Research procedure",
      skill: {
        markdown: "Use the checklist.",
        files: {
          "references/checklist.md": "# Checklist",
          "scripts/pixel.bin": { encoding: "base64", data: "AAEC" },
        },
        license: "MIT",
        metadata: { owner: "research" },
      },
    }],
  });
  assert.deepEqual(config.extensions?.[0]?.skill, {
    markdown: "Use the checklist.",
    files: {
      "references/checklist.md": "# Checklist",
      "scripts/pixel.bin": { encoding: "base64", data: "AAEC" },
    },
    license: "MIT",
    metadata: { owner: "research" },
  });
});

test("converts a host Skill package to Eve's native package shape", () => {
  const published = definePublishedSkill({
    id: "research",
    version: "1.0.0",
    kind: "skill",
    label: "Research",
    description: "Research procedure",
    skill: {
      markdown: "Use the checklist.",
      files: {
        "references/checklist.md": "# Checklist",
        "assets/icon.bin": { encoding: "base64", data: "AAEC" },
      },
      license: "MIT",
      metadata: { owner: "research" },
    },
  });
  assert.equal(published.description, "Research procedure");
  assert.equal(published.content, "Use the checklist.");
  assert.equal(published.files?.["references/checklist.md"], "# Checklist");
  assert.ok(published.files?.["assets/icon.bin"] instanceof Uint8Array);
  assert.deepEqual(
    [...(published.files?.["assets/icon.bin"] as Uint8Array)],
    [0, 1, 2],
  );
  assert.equal(published.license, "MIT");
  assert.deepEqual(published.metadata, { owner: "research" });

  const normalized = normalizeSkillPackage({ ...published, name: "research" });
  assert.deepEqual(normalized.files.map((file) => file.relativePath), [
    "SKILL.md",
    "assets/icon.bin",
    "references/checklist.md",
  ]);
  assert.equal(normalized.files[1]?.content.toString("hex"), "000102");
});

test("rejects unsafe or oversized Skill package files", () => {
  const skill = { id: "research", version: "1.0.0" };
  const base = {
    ...DEFAULT_AGENT_RUNTIME_CONFIG,
    profile: {
      ...DEFAULT_AGENT_RUNTIME_CONFIG.profile,
      allowedSkills: [skill],
      defaultSkills: [skill],
    },
  };
  const withFile = (files: unknown) => parseAgentRuntimeConfigSnapshot({
    ...base,
    extensions: [{
      ...skill,
      kind: "skill",
      label: "Research",
      description: "Research procedure",
      skill: { markdown: "Use the checklist.", files },
    }],
  });
  assert.throws(() => withFile({ "../escape.sh": "bad" }), /file path .*invalid/);
  assert.throws(() => withFile({ "scripts/\u0000run.sh": "bad" }), /file path .*invalid/);
  assert.throws(() => withFile({ "SKILL.md": "duplicate" }), /must not contain/);
  const prototypeKeyConfig = withFile({ ["__proto__"]: "safe script name" });
  const prototypeKeyFiles = prototypeKeyConfig.extensions?.[0]?.skill?.files;
  assert.equal(Object.prototype.hasOwnProperty.call(prototypeKeyFiles, "__proto__"), true);
  assert.equal(Object.getPrototypeOf(prototypeKeyFiles), Object.prototype);
  assert.throws(() => withFile({ "scripts/run.sh": { encoding: "base64", data: "%%%" } }), /valid base64/);
  assert.throws(() => withFile({ "scripts/run.sh": "x".repeat(256 * 1024 + 1) }), /exceeds/);
  const oversizedFiles = Object.fromEntries(
    Array.from({ length: 5 }, (_, index) => [`references/overflow-${index}.txt`, "x".repeat(220 * 1024)]),
  );
  assert.throws(() => withFile(oversizedFiles), /package exceeds/);
});

test("rejects extension identifiers that cannot become Eve names", () => {
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      extensions: [{
        id: "unsafe/name",
        version: "1.0.0",
        kind: "skill",
        label: "Unsafe",
        description: "Unsafe",
        skill: { markdown: "Procedure" },
      }],
    }),
    /extension\.id is invalid/,
  );
  assert.throws(
    () => parseAgentRuntimeConfigSnapshot({
      ...DEFAULT_AGENT_RUNTIME_CONFIG,
      extensions: [{
        id: "safe",
        version: "latest",
        kind: "skill",
        label: "Unsafe",
        description: "Unsafe",
        skill: { markdown: "Procedure" },
      }],
    }),
    /extension\.version is invalid/,
  );
});
