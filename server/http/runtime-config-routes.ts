import { parseAgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";
import { resolveAgentRunPolicy } from "../../lib/agent-extension-catalog.ts";
import { AssetStoreError } from "../data/asset-store.ts";
import { createRuntimeConfigStore } from "../data/runtime-config-store.ts";
import { runtimeConfigNamespace } from "../data/runtime-config-resolution.ts";
import { problem, readBoundedRequestBody } from "./asset-upload-response.ts";
import { authenticateHostRequest, HOST_AGENT_SCOPE, requireHostScope } from "./host-request-auth.ts";

const MAX_CONFIG_BYTES = 1024 * 1024;

export async function registerHostRuntimeConfig(request: Request): Promise<Response> {
  const auth = requireHostScope(await authenticateHostRequest(request), HOST_AGENT_SCOPE.runtimeConfigWrite);
  if (!auth.ok) return auth.response;
  let namespace;
  try {
    namespace = runtimeConfigNamespace(auth.sessionAuth);
  } catch {
    return problem(403, "host_runtime_config_namespace_required", "A signed issuer, hostId, and tenantId are required.");
  }
  const store = createRuntimeConfigStore();
  if (!store) return problem(503, "agent_database_unavailable", "The Agent database is unavailable.");

  let snapshot;
  try {
    const body = await readBoundedRequestBody(request, MAX_CONFIG_BYTES);
    snapshot = parseAgentRuntimeConfigSnapshot(JSON.parse(new TextDecoder().decode(body)));
    if (snapshot.extensions?.some((extension) => extension.skill)) {
      return problem(400, "host_runtime_config_skill_reference_required", "Publish Skill content first and register its skillRef.");
    }
    resolveAgentRunPolicy({ profileId: snapshot.profile.id, version: snapshot.profile.version }, {}, undefined, snapshot);
  } catch (error) {
    return error instanceof AssetStoreError
      ? problem(413, "host_runtime_config_too_large", "The runtime configuration exceeds 1 MiB.")
      : problem(400, "host_runtime_config_invalid", "The runtime configuration snapshot or its defaults are invalid.");
  }
  try {
    const runtimeConfigRef = await store.register(namespace, snapshot);
    return Response.json({ ok: true, runtimeConfigRef }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch {
    return problem(503, "host_runtime_config_store_unavailable", "The runtime configuration store is unavailable.");
  }
}
