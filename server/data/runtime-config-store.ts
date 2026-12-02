import { createHash } from "node:crypto";
import type { AgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";
import type { AgentSkillNamespace } from "../../lib/agent-skill-packages.ts";
import { getAgentDatabasePool, quoteIdentifier, readAgentDatabaseConfig } from "./agent-database.ts";

export function createRuntimeConfigStore(config = readAgentDatabaseConfig()) {
  if (!config) return undefined;
  const pool = getAgentDatabasePool(config);
  const table = `${quoteIdentifier(config.schema)}."agent_runtime_config_versions"`;

  return {
    async register(namespace: AgentSkillNamespace, snapshot: AgentRuntimeConfigSnapshot): Promise<string> {
      const json = JSON.stringify(snapshot, (_, value: unknown) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
          : value,
      );
      const ref = `rcfg_${createHash("sha256").update(json).digest("hex")}`;
      await pool.query(
        `insert into ${table} (issuer, host_id, tenant_id, ref, snapshot)
         values ($1, $2, $3, $4, $5) on conflict do nothing`,
        [namespace.issuer, namespace.hostId, namespace.tenantId, ref, json],
      );
      return ref;
    },
    async read(namespace: AgentSkillNamespace, ref: string): Promise<AgentRuntimeConfigSnapshot | undefined> {
      const result = await pool.query<{ snapshot: AgentRuntimeConfigSnapshot }>(
        `select snapshot from ${table} where issuer = $1 and host_id = $2 and tenant_id = $3 and ref = $4`,
        [namespace.issuer, namespace.hostId, namespace.tenantId, ref],
      );
      return result.rows[0]?.snapshot;
    },
  };
}
