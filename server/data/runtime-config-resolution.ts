import { ForbiddenError } from "eve/channels/auth";
import type { SessionAuthContext } from "eve/context";
import { resolveAgentRuntimeConfig } from "../../lib/agent-runtime-config.ts";
import { agentSkillNamespace } from "../../lib/agent-skill-packages.ts";
import { createRuntimeConfigStore } from "./runtime-config-store.ts";

export function runtimeConfigReference(auth: SessionAuthContext | null | undefined): string | undefined {
  if (!auth) return;
  const ref = auth.attributes.agentRuntimeConfigRef;
  if (ref === undefined) return;
  if (auth.authenticator !== "host-jwt" || auth.attributes.agentRuntimeConfig !== undefined ||
      typeof ref !== "string" || !/^rcfg_[a-f0-9]{64}$/u.test(ref)) {
    throw new ForbiddenError({
      code: "host_runtime_config_invalid",
      message: "Use a valid Host runtime config reference or an inline snapshot.",
    });
  }
  return ref;
}

export function runtimeConfigNamespace(auth: SessionAuthContext) {
  try {
    if (auth.authenticator !== "host-jwt" || !auth.issuer) throw new Error();
    return agentSkillNamespace(auth);
  } catch {
    throw new ForbiddenError({
      code: "host_runtime_config_namespace_required",
      message: "A signed issuer, hostId, and tenantId are required for registered runtime configurations.",
    });
  }
}

export async function readRegisteredRuntimeConfig(auth: SessionAuthContext, ref: string) {
  const namespace = runtimeConfigNamespace(auth);
  const snapshot = await createRuntimeConfigStore()?.read(namespace, ref);
  if (!snapshot) {
    throw new ForbiddenError({
      code: "host_runtime_config_unavailable",
      message: "The runtime configuration version is unavailable in this host and tenant.",
    });
  }
  return snapshot;
}

export async function resolveAuthenticatedRuntimeConfig(auth: SessionAuthContext) {
  const ref = runtimeConfigReference(auth);
  if (ref) return readRegisteredRuntimeConfig(auth, ref);
  try {
    return resolveAgentRuntimeConfig(auth.attributes);
  } catch {
    throw new ForbiddenError({
      code: "host_runtime_config_invalid",
      message: "The Host token contains an invalid Agent Runtime Config snapshot.",
    });
  }
}
