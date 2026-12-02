create table if not exists "__AGENT_SCHEMA__"."agent_runtime_config_versions" (
  issuer text not null,
  host_id text not null,
  tenant_id text not null,
  ref text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  primary key (issuer, host_id, tenant_id, ref)
);

alter table "__AGENT_SCHEMA__"."agent_session_owners"
  add column if not exists runtime_config_host_id text,
  add column if not exists applied_runtime_config_ref text;
