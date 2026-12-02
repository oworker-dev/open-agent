import assert from "node:assert/strict";
import test from "node:test";
import type { ModelMessage } from "ai";

import { ContextContainer } from "../../node_modules/eve/dist/src/context/container.js";
import { AuthKey, InitiatorAuthKey } from "../../node_modules/eve/dist/src/context/keys.js";
import { resolveEffectiveAgentRuntime } from "../../node_modules/eve/dist/src/execution/effective-agent-config.js";
import { createCompactionConfig } from "../../node_modules/eve/dist/src/execution/session.js";
import { getInputTokenCount, shouldCompact } from "../../node_modules/eve/dist/src/harness/compaction/engine.js";
import { estimateTokens } from "../../node_modules/eve/dist/src/harness/token-estimate.js";

test("the authenticated host can set a root session's threshold using the selected model window", () => {
  const bundle = {
    resolvedAgent: { config: { compaction: { thresholdPercent: 0.9 } } },
    turnAgent: {},
  } as Parameters<typeof resolveEffectiveAgentRuntime>[0];
  const context = new ContextContainer();
  const auth = {
    authenticator: "host",
    principalId: "host-user",
    principalType: "user",
    attributes: { agentRuntimeConfig: JSON.stringify({ compaction: { thresholdPercent: 0.82 } }) },
  };
  context.set(AuthKey, auth);
  assert.equal(resolveEffectiveAgentRuntime(bundle, context).thresholdPercent, 0.82);
  context.set(InitiatorAuthKey, auth);
  context.set(AuthKey, { ...auth, attributes: { agentRuntimeConfig: JSON.stringify({ compaction: { thresholdPercent: 0.95 } }) } });
  const { thresholdPercent } = resolveEffectiveAgentRuntime(bundle, context);
  assert.equal(createCompactionConfig({ contextWindowTokens: 128_000, thresholdPercent }).threshold, 104_960);
  assert.equal(resolveEffectiveAgentRuntime({ ...bundle, nodeId: "child" }, context).thresholdPercent, 0.9);
  context.set(InitiatorAuthKey, { ...auth, attributes: { agentRuntimeConfig: "{}" } });
  assert.equal(resolveEffectiveAgentRuntime(bundle, context).thresholdPercent, 0.9);
});

test("a large tool result crosses the threshold against measured history and current client context", () => {
  const config = {
    ...createCompactionConfig({ contextWindowTokens: 128_000, thresholdPercent: 0.82 }),
    lastKnownInputTokens: 90_000,
    lastKnownPromptMessageCount: 1,
    requestEnvelopeTokens: 4_000,
  };
  const previous: ModelMessage = { role: "user", content: "Read the source." };
  const result: ModelMessage = { role: "tool", content: [{
    type: "tool-result",
    toolCallId: "read",
    toolName: "read_file",
    output: { type: "text", value: "a".repeat(40_000) },
  }] };
  const growth = estimateTokens([result]);
  const messages = [previous, result];
  assert.equal(getInputTokenCount(messages, config, 4_000, 4_000, 6_000), 96_000 + growth);
  assert.equal(shouldCompact(messages, config, 4_000, 4_000, 6_000), true);
  assert.equal(shouldCompact(messages, config, 4_000, 4_000, 0), false);
});

test("registered compaction follows the durable configuration after a session switches versions", () => {
  const bundle = {
    resolvedAgent: { config: { compaction: { thresholdPercent: 0.9 } } },
    turnAgent: {},
  } as Parameters<typeof resolveEffectiveAgentRuntime>[0];
  const context = new ContextContainer();
  context.set(InitiatorAuthKey, {
    authenticator: "host-jwt",
    principalId: "host:user",
    principalType: "user",
    attributes: { agentRuntimeConfig: JSON.stringify({ compaction: { thresholdPercent: 0.82 } }) },
  });
  assert.equal(resolveEffectiveAgentRuntime(bundle, context).thresholdPercent, 0.82);
  context.set({ name: "open-agent.session-configuration.v1" }, {
    revision: 1, configuration: { runtimeConfigRef: "rcfg_second" },
  });
  context.set({ name: "open-agent.runtime-config.v1" }, { compaction: { thresholdPercent: 0.74 } });
  assert.equal(resolveEffectiveAgentRuntime(bundle, context).thresholdPercent, 0.74);
  assert.equal(resolveEffectiveAgentRuntime({ ...bundle, nodeId: "child" }, context).thresholdPercent, 0.9);
});
