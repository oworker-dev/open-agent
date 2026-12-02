import { defineState } from "eve/context";
import type { SessionConfiguration } from "../../server/data/session-configuration-store.ts";
import type { SessionAuthContext } from "eve/context";
import { resolveAuthenticatedRuntimeConfig } from "../../server/data/runtime-config-resolution.ts";
import type {
  AgentRuntimeConfigSnapshot,
  AgentRuntimeModel,
} from "@oworker/open-agent-contracts/runtime-config";
import {
  findAgentRuntimeModel,
  resolveAgentRuntimeConfig,
  serializeAgentRuntimeConfig,
} from "../../lib/agent-runtime-config.ts";

export const runtimeConfigState = defineState<AgentRuntimeConfigSnapshot | null>(
  "open-agent.runtime-config.v1",
  () => null,
);

export type AgentRuntimeConfigContext = {
  readonly session: {
    readonly auth: {
      readonly current?: AgentAuthPrincipal | null;
      readonly initiator?: AgentAuthPrincipal | null;
    };
  };
};

type AgentAuthPrincipal = {
  readonly attributes?: Readonly<Record<string, unknown>>;
  readonly authenticator?: string;
};

export async function initializeAgentRuntimeConfig(ctx: {
  session: { auth: { initiator?: SessionAuthContext | null; current?: SessionAuthContext | null } };
}): Promise<void> {
  const auth = ctx.session.auth.initiator ?? ctx.session.auth.current;
  const config = auth ? await resolveAuthenticatedRuntimeConfig(auth) : resolveAgentRuntimeConfig(undefined);
  runtimeConfigState.update(() => config);
}

export function readAgentRuntimeConfig(ctx: AgentRuntimeConfigContext): AgentRuntimeConfigSnapshot {
  return runtimeConfigState.get() ??
    resolveAgentRuntimeConfig(
      ctx.session.auth.initiator?.attributes ?? ctx.session.auth.current?.attributes,
    );
}

export function resolveAgentModelContextWindow(
  ctx: AgentRuntimeConfigContext,
  model: AgentRuntimeModel,
  deploymentConfig: AgentRuntimeConfigSnapshot,
  modelWindows?: Extract<SessionConfiguration, { modelWindows: unknown }>["modelWindows"],
): number {
  const { initiator, current } = ctx.session.auth;
  if ((initiator ?? current)?.authenticator === "standalone-cookie") {
    // The standalone workspace displays the deployment window, including on resumed threads.
    const deployedModel = findAgentRuntimeModel(deploymentConfig, model.id);
    if (deployedModel?.providerModelId === model.providerModelId) {
      return deployedModel.contextWindowTokens;
    }
  }
  const updated = modelWindows?.find((candidate) =>
    candidate.id === model.id && candidate.providerModelId === model.providerModelId,
  );
  return updated?.contextWindowTokens ?? model.contextWindowTokens;
}

export function runtimeConfigFingerprint(config: AgentRuntimeConfigSnapshot): string {
  return serializeAgentRuntimeConfig(config);
}
