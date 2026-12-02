import { createHash } from "node:crypto";
import {
  AGENT_STORED_SKILL_LIMITS,
  parseAgentRuntimeSkillPackage,
  type AgentRuntimeSkillPackage,
} from "@oworker/open-agent-contracts/runtime-config";

export type AgentSkillNamespace = { readonly issuer: string; readonly hostId: string; readonly tenantId: string };

/** Never accept a namespace from a request body or a Skill reference. */
export function agentSkillNamespace(auth: {
  readonly issuer?: string;
  readonly attributes?: Readonly<Record<string, unknown>>;
} | null | undefined): AgentSkillNamespace {
  const hostId = auth?.attributes?.hostId;
  const tenantId = auth?.attributes?.tenantId;
  if (typeof hostId !== "string" || !hostId.trim() || typeof tenantId !== "string" || !tenantId.trim()) {
    throw new Error("Stored Skills require an authenticated hostId and tenantId.");
  }
  return { issuer: auth?.issuer ?? "", hostId: hostId.trim(), tenantId: tenantId.trim() };
}

export function agentSkillObjectKey(namespace: AgentSkillNamespace, sha256: string): string {
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error("Invalid Skill digest.");
  const scope = createHash("sha256").update(JSON.stringify([namespace.issuer, namespace.hostId, namespace.tenantId])).digest("hex");
  return `skill-packages/v1/${scope}/${sha256}.json`;
}

export function encodeAgentSkillPackage(value: unknown) {
  const skill = parseAgentRuntimeSkillPackage(value, "stored");
  const sorted = (record: Readonly<Record<string, unknown>>) => Object.fromEntries(Object.entries(record).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  const bytes = Buffer.from(JSON.stringify({
    markdown: skill.markdown,
    ...(skill.files ? { files: sorted(Object.fromEntries(Object.entries(skill.files).map(([path, file]) => [path,
      typeof file === "string" ? file : { encoding: "base64", data: Buffer.from(file.data, "base64").toString("base64") },
    ]))) } : {}),
    ...(skill.license ? { license: skill.license } : {}),
    ...(skill.metadata ? { metadata: sorted(skill.metadata) } : {}),
  }));
  if (bytes.length > AGENT_STORED_SKILL_LIMITS.requestBytes) throw new Error("Encoded Skill exceeds the request limit.");
  return { bytes, sha256: createHash("sha256").update(bytes).digest("hex"), skill };
}

export function decodeAgentSkillPackage(bytes: Uint8Array, sha256: string): AgentRuntimeSkillPackage {
  if (bytes.byteLength > AGENT_STORED_SKILL_LIMITS.requestBytes || createHash("sha256").update(bytes).digest("hex") !== sha256) {
    throw new Error("Stored Skill checksum verification failed.");
  }
  return parseAgentRuntimeSkillPackage(JSON.parse(Buffer.from(bytes).toString("utf8")), "stored");
}
