import type { AgentRunLimits } from "@oworker/open-agent-contracts/agent-run";
import { getAgentDatabasePool, quoteIdentifier, readAgentDatabaseConfig } from "./agent-database.ts";
import type { AgentSessionOwner } from "./session-ownership-store.ts";

export type SessionConfiguration = { readonly limits: AgentRunLimits } & ({
  readonly runtimeConfigRef: string;
  readonly hostId: string;
} | {
  readonly modelWindows: readonly {
    readonly id: string;
    readonly providerModelId: string;
    readonly contextWindowTokens: number;
  }[];
});

type ConfigurationRow = {
  readonly configuration_revision: number;
  readonly applied_configuration_revision: number;
  readonly requested_configuration: SessionConfiguration | null;
  readonly applied_runtime_config_ref: string | null;
  readonly runtime_config_host_id: string | null;
};

export function usesRegisteredRuntimeConfig(row: ConfigurationRow | undefined): boolean {
  const requested = row?.requested_configuration;
  return Boolean(row?.applied_runtime_config_ref || (requested && "runtimeConfigRef" in requested));
}

export function createSessionConfigurationStore(config = readAgentDatabaseConfig()) {
  if (!config) return undefined;
  const pool = getAgentDatabasePool(config);
  const schema = quoteIdentifier(config.schema);
  const table = `${schema}."agent_session_owners"`;
  const ownership = `session_id = $1 and tenant_id = $2 and principal_id = $3
    and principal_type = $4 and issuer is not distinct from $5
    and not exists (select 1 from ${schema}."agent_subagent_sessions" where child_session_id = $1)`;
  const fields = "configuration_revision, applied_configuration_revision, requested_configuration, applied_runtime_config_ref, runtime_config_host_id";
  const identity = (id: string, owner: AgentSessionOwner) =>
    [id, owner.tenantId, owner.principalId, owner.principalType, owner.issuer ?? null];

  return {
    async read(id: string, owner: AgentSessionOwner) {
      return (await pool.query<ConfigurationRow>(
        `select ${fields} from ${table} where ${ownership}`, identity(id, owner),
      )).rows[0];
    },
    async request(id: string, owner: AgentSessionOwner, configuration: SessionConfiguration, hostId?: string) {
      return (await pool.query<ConfigurationRow>(
        `update ${table} set
           configuration_revision = configuration_revision + case when requested_configuration is distinct from $6::jsonb then 1 else 0 end,
           requested_configuration = $6::jsonb
         where ${ownership}
           and (runtime_config_host_id is null or runtime_config_host_id = $7)
           and ($6::jsonb ? 'runtimeConfigRef' or (applied_runtime_config_ref is null
                and requested_configuration->>'runtimeConfigRef' is null))
         returning ${fields}`,
        [...identity(id, owner), JSON.stringify(configuration), "hostId" in configuration ? configuration.hostId : hostId ?? null],
      )).rows[0];
    },
    async bindInitial(id: string, owner: AgentSessionOwner, hostId: string, ref: string | undefined) {
      await pool.query(
        `update ${table}
           set runtime_config_host_id = $6, applied_runtime_config_ref = $7
         where ${ownership} and runtime_config_host_id is null`,
        [...identity(id, owner), hostId, ref ?? null],
      );
    },
    async observeApplied(id: string, owner: AgentSessionOwner, revision: number, binding?: { hostId: string; ref: string }) {
      await pool.query(
        `update ${table} set applied_configuration_revision = $6,
             runtime_config_host_id = coalesce($7, runtime_config_host_id),
             applied_runtime_config_ref = coalesce($8, applied_runtime_config_ref)
         where ${ownership} and applied_configuration_revision < $6 and configuration_revision >= $6`,
        [...identity(id, owner), revision, binding?.hostId ?? null, binding?.ref ?? null],
      );
    },
  };
}
