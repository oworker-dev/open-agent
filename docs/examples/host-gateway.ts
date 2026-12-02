import {
  createAgentHostCapabilityRegistry,
  verifyAgentHostCapabilityRequest,
} from "@oworker/open-agent-host";
import { AGENT_HOST_CAPABILITY_CONTRACT_VERSION } from "@oworker/open-agent-contracts/host-capability";
import type { AgentHostInvocationIdentity } from "@oworker/open-agent-contracts/host";
import type { JsonValue } from "@oworker/open-agent-contracts/agent-run";

export function createProjectGateway(dependencies: {
  secret: string;
  authorize: (identity: AgentHostInvocationIdentity, permission: string) => Promise<boolean>;
  readProject: (identity: AgentHostInvocationIdentity) => Promise<JsonValue>;
}) {
  const registry = createAgentHostCapabilityRegistry<AgentHostInvocationIdentity>([{
    descriptor: {
      name: "project.describe", version: "1.0.0",
      description: "读取当前授权项目的摘要。",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      requiredPermissions: ["project:read"], sideEffect: "none",
    },
    validate: (value): value is Record<string, JsonValue> =>
      !!value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0,
    invoke: (_input, identity) => dependencies.readProject(identity),
  }]);
  return async (request: Request): Promise<Response> => {
    const body = request.method === "GET" ? "" : await request.text();
    let identity: AgentHostInvocationIdentity;
    try {
      identity = verifyAgentHostCapabilityRequest({
        body, headers: request.headers, method: request.method,
        url: request.url, secret: dependencies.secret,
      });
    } catch { return Response.json({ error: "Invalid signature" }, { status: 401 }); }
    if (!await dependencies.authorize(identity, "project:read")) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    const path = new URL(request.url).pathname;
    if (request.method === "GET" && path.endsWith("/capabilities")) {
      return Response.json({ contractVersion: AGENT_HOST_CAPABILITY_CONTRACT_VERSION, capabilities: registry.list() });
    }
    if (request.method !== "POST" || !path.endsWith("/invoke")) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    try {
      const input = JSON.parse(body) as Record<string, unknown>;
      if (input.capability !== "project.describe") throw new Error("Unknown capability");
      const output = await registry.invoke(input.capability, input.input, identity);
      return Response.json({ contractVersion: AGENT_HOST_CAPABILITY_CONTRACT_VERSION, capability: input.capability, output });
    } catch { return Response.json({ error: "Invalid capability request" }, { status: 400 }); }
  };
}
