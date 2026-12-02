alter table "__AGENT_SCHEMA__"."agent_session_owners"
  add column if not exists requested_configuration jsonb,
  add column if not exists configuration_revision integer not null default 0,
  add column if not exists applied_configuration_revision integer not null default 0;
