import { createSessionConfigurationStore } from "@/server/data/session-configuration-store";
import { authenticateHostRequest, HOST_AGENT_SCOPE, requireHostScope } from "@/server/http/host-request-auth";
import { mergeAgentRunLimits } from "@/lib/agent-extension-catalog";
import { parseAgentRunPolicy } from "@/agent/lib/run-policy";
import { runtimeConfigNamespace, runtimeConfigReference } from "@/server/data/runtime-config-resolution";

export const runtime = "nodejs";
type RouteContext = { readonly params: Promise<{ readonly sessionId: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return configuration(request, context, false);
}

export async function PUT(request: Request, context: RouteContext): Promise<Response> {
  return configuration(request, context, true);
}

async function configuration(request: Request, context: RouteContext, update: boolean): Promise<Response> {
  const auth = requireHostScope(await authenticateHostRequest(request),
    update ? HOST_AGENT_SCOPE.sessionConfigure : HOST_AGENT_SCOPE.sessionRead);
  if (!auth.ok) return auth.response;
  const store = createSessionConfigurationStore();
  if (!store) return result({ code: "agent_database_unavailable" }, 503);

  const { sessionId } = await context.params;
  const row = update ? await requestConfiguration() : await store.read(sessionId, auth.identity);
  if (row instanceof Response) return row;
  if (!row || (row.runtime_config_host_id && row.runtime_config_host_id !== auth.sessionAuth.attributes.hostId)) {
    return result({ code: "agent_session_not_found" }, 404);
  }
  const requested = row.requested_configuration;
  return result({
    requestedRevision: row.configuration_revision,
    appliedRevision: row.applied_configuration_revision,
    requestedRuntimeConfigRef: requested && "runtimeConfigRef" in requested
      ? requested.runtimeConfigRef : row.applied_runtime_config_ref,
    appliedRuntimeConfigRef: row.applied_runtime_config_ref,
  }, row.configuration_revision > row.applied_configuration_revision && update ? 202 : 200);

  async function requestConfiguration() {
    if (!auth.ok || !store) throw new Error("Missing session configuration authorization.");
    const ref = runtimeConfigReference(auth.sessionAuth);
    const hostId = auth.sessionAuth.attributes.hostId;
    if (!ref && typeof auth.sessionAuth.attributes.agentRuntimeConfig !== "string") {
      return result({ code: "host_runtime_config_required" }, 400);
    }
    if (!ref) {
      const current = await store.read(sessionId, auth.identity);
      if (current?.runtime_config_host_id && current.runtime_config_host_id !== hostId) return undefined;
      if (current?.applied_runtime_config_ref ||
          (current?.requested_configuration && "runtimeConfigRef" in current.requested_configuration)) {
        return result({ code: "host_runtime_config_reference_required" }, 409);
      }
    }
    const policy = auth.sessionAuth.attributes.agentRunPolicy;
    let limits;
    try {
      limits = mergeAgentRunLimits(auth.runtimeConfig.limits,
        typeof policy === "string" ? parseAgentRunPolicy(JSON.parse(policy)).limits : undefined);
    } catch {
      return result({ code: "host_run_policy_invalid" }, 400);
    }
    return await store.request(sessionId, auth.identity, ref ? {
      limits: limits ?? {},
      runtimeConfigRef: ref,
      hostId: runtimeConfigNamespace(auth.sessionAuth).hostId,
    } : {
      limits: limits ?? {},
      modelWindows: auth.runtimeConfig.models.map(({ id, providerModelId, contextWindowTokens }) => ({
        id, providerModelId, contextWindowTokens,
      })),
    }, typeof hostId === "string" ? hostId : undefined);
  }
}

function result(body: Record<string, unknown>, status = 200) {
  return Response.json({ ok: status < 400, ...body }, { status, headers: { "cache-control": "no-store" } });
}
