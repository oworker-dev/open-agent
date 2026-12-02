import { infrastructureErrorDetails } from "../../lib/infrastructure-error.ts";
import { randomUUID } from "node:crypto";
import { AGENT_STORED_SKILL_LIMITS, parseAgentRuntimeSkillPackage, parseAgentRuntimeSkillReference } from "@oworker/open-agent-contracts/runtime-config";
import { agentSkillNamespace } from "../../lib/agent-skill-packages.ts";
import { type AgentSkillStore, agentSkillStoreFromEnvironment } from "../data/agent-skill-store.ts";
import { authenticateHostRequest, requireHostScope, type HostRequestAuthentication } from "./host-request-auth.ts";
import { readBoundedRequestBody, problem } from "./asset-upload-response.ts";
import { AssetStoreError } from "../data/asset-store.ts";

export type AgentSkillRouteDependencies = {
  readonly authenticate?: (request: Request) => Promise<HostRequestAuthentication>;
  readonly store?: AgentSkillStore;
};
let publishing = false;

/** Trusted host backend only: the token must carry agent.extensions.manage. */
export async function publishAgentSkill(request: Request, dependencies: AgentSkillRouteDependencies = {}): Promise<Response> {
  const authenticated = requireHostScope(await (dependencies.authenticate ?? authenticateHostRequest)(request), "agent.extensions.manage");
  if (!authenticated.ok) return authenticated.response;
  let namespace;
  try { namespace = agentSkillNamespace(authenticated.sessionAuth); } catch {
    return problem(403, "skill_namespace_required", "Stored Skills require signed hostId and tenantId attributes.");
  }
  if (publishing) return problem(429, "skill_publish_busy", "Another Skill publication is in progress; retry shortly.");
  publishing = true;
  try {
    let skill;
    try {
      const body = await readBoundedRequestBody(request, AGENT_STORED_SKILL_LIMITS.requestBytes);
      skill = parseAgentRuntimeSkillPackage(JSON.parse(Buffer.from(body).toString("utf8")), "stored");
    } catch (error) {
      return problem(error instanceof AssetStoreError ? 413 : 400, "invalid_skill_package", "The Skill package is invalid or exceeds its size limit.");
    }
    try {
      const skillRef = await (dependencies.store ?? agentSkillStoreFromEnvironment()).publish(namespace, skill);
      return Response.json({ ok: true, skillRef, status: "available" }, { status: 201, headers: { "cache-control": "no-store" } });
    } catch (error) { return storageFailure(error); }
  } finally { publishing = false; }
}

/** Check source availability before issuing a session token. Never returns the package body. */
export async function inspectAgentSkill(request: Request, sha256: string, dependencies: AgentSkillRouteDependencies = {}): Promise<Response> {
  const authenticated = requireHostScope(await (dependencies.authenticate ?? authenticateHostRequest)(request), "agent.extensions.manage");
  if (!authenticated.ok) return authenticated.response;
  let namespace;
  try { namespace = agentSkillNamespace(authenticated.sessionAuth); } catch {
    return problem(403, "skill_namespace_required", "Stored Skills require signed hostId and tenantId attributes.");
  }
  let reference;
  try { reference = parseAgentRuntimeSkillReference({ sha256 }); } catch {
    return problem(400, "invalid_skill_reference", "The Skill digest is invalid.");
  }
  try {
    const skill = await (dependencies.store ?? agentSkillStoreFromEnvironment()).load(namespace, reference);
    return Response.json({ ok: true, skillRef: reference, status: "available", fileCount: Object.keys(skill.files ?? {}).length + 1 }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    const failure = error as { code?: string; name?: string; $metadata?: { httpStatusCode?: number } };
    if (failure.code !== "ENOENT" && failure.name !== "NoSuchKey" && failure.$metadata?.httpStatusCode !== 404) return storageFailure(error);
    // Do not disclose whether this digest exists in another tenant/host namespace.
    return problem(404, "skill_unavailable", "The Skill package is unavailable in this host and tenant namespace.");
  }
}

function storageFailure(error: unknown): Response {
  const errorId = randomUUID();
  console.error(JSON.stringify({ event: "skill_store_failed", errorId, error: infrastructureErrorDetails(error) }));
  return Response.json({ ok: false, code: "skill_store_failed", error: "The Skill storage operation could not be completed.", errorId }, { status: 503, headers: { "cache-control": "no-store", "x-error-id": errorId } });
}
