import { defineState, type SessionContext } from "eve/context";
import { createSessionConfigurationStore, type SessionConfiguration } from "../../server/data/session-configuration-store.ts";
import { sessionOwnerFromAuth } from "./session-ownership-auth.ts";
import { readRegisteredRuntimeConfig, runtimeConfigReference } from "../../server/data/runtime-config-resolution.ts";
import { runtimeConfigState } from "./runtime-config.ts";
import { parseAgentRunPolicy, readAgentRunPolicy, registeredRunPolicy } from "./run-policy.ts";
import { extensionRefKey, resolveAgentRunPolicy } from "../../lib/agent-extension-catalog.ts";
import { resolveAgentRuntimeConfig } from "../../lib/agent-runtime-config.ts";

const store = createSessionConfigurationStore();
export const sessionConfigurationState = defineState<{
  readonly revision: number;
  readonly configuration: SessionConfiguration;
} | null>("open-agent.session-configuration.v1", () => null);
export const registeredTurnPreferences = defineState<{ modelId?: unknown; reasoning?: unknown } | null>(
  "open-agent.registered-turn-preferences.v1",
  () => null,
);

type ConfigurationContext = { readonly session: Pick<SessionContext["session"], "id" | "auth" | "parent"> };

function configurationOwner(ctx: ConfigurationContext) {
  const initiator = ctx.session.auth.initiator;
  if (!ctx.session.parent && initiator?.authenticator === "host-jwt") return sessionOwnerFromAuth(initiator);
}

export async function applyRequestedSessionConfiguration(ctx: ConfigurationContext) {
  const owner = configurationOwner(ctx);
  if (!owner || !store) return;
  const row = await store.read(ctx.session.id, owner);
  const initiator = ctx.session.auth.initiator!;
  const hostId = initiator.attributes.hostId;
  if (row && !row.runtime_config_host_id && typeof hostId === "string") {
    await store.bindInitial(ctx.session.id, owner, hostId, runtimeConfigReference(initiator));
  }
  const configuration = row?.requested_configuration;
  if (configuration && row.configuration_revision > (sessionConfigurationState.get()?.revision ?? 0)) {
    if ("runtimeConfigRef" in configuration) {
      if (hostId !== configuration.hostId) return;
      const snapshot = await readRegisteredRuntimeConfig(initiator, configuration.runtimeConfigRef);
      const previousPolicy = readAgentRunPolicy(ctx);
      const overrides = initiator.attributes.agentRunPolicyOverrides;
      const originalProfile = typeof overrides !== "string"
        ? resolveAgentRuntimeConfig(initiator.attributes).profile : undefined;
      const original = typeof overrides === "string" ? parseAgentRunPolicy(JSON.parse(overrides)) : previousPolicy;
      const profile = snapshot.profile;
      const available = (list: typeof profile.allowedSkills) => new Set(list.map(extensionRefKey));
      const skillKeys = available(profile.allowedSkills);
      const mcpKeys = available(profile.allowedMcpConnections);
      const policy = resolveAgentRunPolicy({ profileId: profile.id, version: profile.version }, {
        executionMode: previousPolicy.executionMode,
        hostCapabilities: previousPolicy.hostCapabilities,
        // Legacy grants contain materialized defaults. Replace those defaults
        // when switching versions and keep explicitly narrowed selections.
        skills: selection(original.skills, originalProfile?.defaultSkills, extensionRefKey)?.filter((ref) => skillKeys.has(extensionRefKey(ref))),
        mcpConnections: selection(original.mcpConnections, originalProfile?.defaultMcpConnections, extensionRefKey)?.filter((ref) => mcpKeys.has(extensionRefKey(ref))),
        tools: selection(original.tools, originalProfile?.defaultTools ?? originalProfile?.allowedTools, (name) => name)
          ?.filter((name) => !profile.allowedTools || profile.allowedTools.includes(name)),
      }, undefined, snapshot);
      runtimeConfigState.update(() => snapshot);
      registeredRunPolicy.update(() => policy);
    }
    sessionConfigurationState.update(() => ({
      revision: row.configuration_revision,
      configuration,
    }));
  }
  if (row?.applied_runtime_config_ref || (configuration && "runtimeConfigRef" in configuration) ||
      runtimeConfigReference(initiator)) {
    const attributes = ctx.session.auth.current?.attributes;
    registeredTurnPreferences.update(() => ({ modelId: attributes?.agentModelId, reasoning: attributes?.agentReasoning }));
  }
}

function selection<T>(requested: readonly T[] | undefined, defaults: readonly T[] | undefined, key: (item: T) => string) {
  if (requested && defaults && requested.length === defaults.length) {
    const defaultKeys = new Set(defaults.map(key));
    if (requested.every((item) => defaultKeys.has(key(item)))) return undefined;
  }
  return requested;
}

export async function observeSessionConfiguration(ctx: ConfigurationContext) {
  const current = sessionConfigurationState.get();
  const owner = current && configurationOwner(ctx);
  if (current && owner && store) {
    const config = current.configuration;
    const binding = "runtimeConfigRef" in config ? { hostId: config.hostId, ref: config.runtimeConfigRef } : undefined;
    await store.observeApplied(ctx.session.id, owner, current.revision, binding).catch((error: unknown) => {
      console.warn("Could not acknowledge the applied Agent session configuration", { sessionId: ctx.session.id, error });
    });
  }
}
