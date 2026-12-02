---
title: 环境变量参考
description: 从示例配置和运行源码提取变量，绝不读取本地环境凭据。
---

# 环境变量参考

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

配置优先级、生产约束与启动方式见 [配置](../operations/configuration.md)。示例值不代表生产推荐值；空白表示需要自行配置或按具体功能启用。敏感项只显示占位提示。测试/容量变量仅在隔离环境使用。

## .env.example 变量

| 变量 | 示例值 | 紧邻配置说明 |
| --- | --- | --- |
| `OPENAI_API_KEY` | 服务端敏感配置 | Model provider. Use a server-side provider credential, or the private credential/endpoint of a host-owned Responses-compatible broker. |
| `OPENAI_BASE_URL` | 空 | 同组配置；见功能指南 |
| `AGENT_PROVIDER_MODE` | `live` | Use mock only for deterministic local verification. Production must use live. |
| `AGENT_MODEL_ID` | `gpt-6.1-sol` | 同组配置；见功能指南 |
| `AGENT_MODEL_MAX_OUTPUT_TOKENS` | 服务端敏感配置 | Maximum tokens requested from the Provider for one model step. Keep this separate from AgentRun/session cumulative token budgets. |
| `AGENT_PROVIDER_HTTP_TIMEOUT_MS` | `120000` | End-to-end deadline for one direct Provider HTTP/SSE request. Eve owns the outer observable transient retry loop; this bounds hung sockets and streams. |
| `AGENT_PROVIDER_CACHE_DIAGNOSTICS` | `0` | Set to 1 temporarily to export sampled prompt-cache diagnostics to the configured HTTP OTLP trace endpoint. |
| `AGENT_PROVIDER_CACHE_DIAGNOSTICS_KEY` | 空 | Optional shared 32-byte random hex key for comparing fingerprints across Eve workers. |
| `AGENT_SANDBOX_COMMAND_TIMEOUT_MS` | `1800000` | Maximum wall-clock time for one foreground sandbox bash command. Commands that exceed this limit are aborted through Eve's normal turn cancellation. |
| `AGENT_SANDBOX_NETWORK_MODE` | `isolated` | Sandbox egress mode: isolated (deny-all), standard (dependency registries and source hosts on Vercel), or trusted (explicit allow-all). |
| `AGENT_SANDBOX_NETWORK_ALLOWLIST` | 空 | Extra domains for standard mode, comma-separated. Keep this empty unless the deployment has reviewed the additional egress destinations. |
| `AGENT_EVAL_CONTEXT_WINDOW_TOKENS` | 服务端敏感配置 | Test-only context-window override used by deterministic compaction evals. Never configure this or AGENT_EVAL_FIXTURE_MODEL in production. |
| `AGENT_BASH_APPROVAL_MODE` | `risky` | High-impact shell commands require durable user approval. Production accepts risky or always; never is intentionally rejected by the production doctor. |
| `AGENT_PUBLIC_BASE_URL` | `http://127.0.0.1:3100` | Signed static previews published from an Agent session. The URL is a bearer link with a bounded lifetime; keep this secret outside the repository. |
| `AGENT_ARTIFACT_PUBLIC_BASE_URL` | 空 | Optional HTTPS origin for signed file delivery when sites use a separate origin. |
| `AGENT_PREVIEW_SIGNING_SECRET` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_PREVIEW_TTL_SECONDS` | `86400` | 同组配置；见功能指南 |
| `AGENT_PREVIEW_STORAGE_PATH` | `.eve/previews` | Standalone/local fallback when AGENT_DATABASE_URL is not configured. Production uses the database-backed preview store and rejects an implicit local store. |
| `AGENT_ARTIFACT_STORAGE_PATH` | `.eve/artifacts` | 同组配置；见功能指南 |
| `AGENT_ASSET_STORAGE_BACKEND` | `filesystem` | Host-neutral user asset storage. `filesystem` is development-only. Production may use the built-in PostgreSQL metadata + S3-compatible object adapter, or inject a custom host AssetStore at bootstrap. |
| `AGENT_ASSET_STORAGE_PATH` | `.eve/assets` | 同组配置；见功能指南 |
| `AGENT_ASSET_S3_ENDPOINT` | 空 | 同组配置；见功能指南 |
| `AGENT_ASSET_S3_REGION` | `us-east-1` | 同组配置；见功能指南 |
| `AGENT_ASSET_S3_BUCKET` | 空 | 同组配置；见功能指南 |
| `AGENT_ASSET_S3_ACCESS_KEY_ID` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_ASSET_S3_SECRET_ACCESS_KEY` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_ASSET_S3_FORCE_PATH_STYLE` | `true` | 同组配置；见功能指南 |
| `AGENT_ASSET_S3_PREFIX` | `open-agent` | 同组配置；见功能指南 |
| `AGENT_ASSET_UPLOAD_URL_TTL_SECONDS` | `900` | Short-lived browser-to-object-store multipart URLs. The bucket CORS policy must allow PUT from the Web origin and expose the ETag response header. |
| `AGENT_ASSET_MAX_BYTES` | `10GiB` | 同组配置；见功能指南 |
| `AGENT_ASSET_QUOTA_BYTES` | 空 | Aggregate quota per authenticated tenant/principal. Set this explicitly for production S3 deployments; the per-object limit above remains independent. |
| `AGENT_ASSET_SCAN_MODE` | `disabled` | Content scanning is host-provided for untrusted production assets. Use `disabled` only for local development/tests; production defaults to required and fails closed unless configureAssetScanner() registers an adapter. |
| `AGENT_ASSET_CLAMAV_HOST` | 空 | Optional standalone production scanner. When scan mode is `required`, the reference Web server registers this clamd INSTREAM adapter at Node startup. A host embedding the kernel may instead inject its own AssetScanner. |
| `AGENT_ASSET_CLAMAV_PORT` | `3310` | 同组配置；见功能指南 |
| `AGENT_ASSET_CLAMAV_TIMEOUT_MS` | `120000` | 同组配置；见功能指南 |
| `AGENT_ASSET_CLEANUP_LIMIT` | `100` | Run `npm run reap:assets` from a scheduled worker. The command deletes expired completed objects and aborts expired multipart uploads; it is intentionally separate from request handling so cleanup cannot block user uploads. |
| `AGENT_ASSET_CLEANUP_INTERVAL_MS` | `3600000` | 同组配置；见功能指南 |
| `AGENT_ASSET_LOAD_BASE_URL` | `http://127.0.0.1:3100` | Staged multipart capacity gate (npm run verify:asset-load). Keep the default 100 MiB fixture and bounded concurrency for a release regression baseline. |
| `AGENT_ASSET_LOAD_CONCURRENCY` | `2` | 同组配置；见功能指南 |
| `AGENT_ASSET_LOAD_TOTAL_UPLOADS` | `2` | 同组配置；见功能指南 |
| `AGENT_ASSET_LOAD_SIZE_BYTES` | `100MiB` | 同组配置；见功能指南 |
| `AGENT_ASSET_LOAD_EVIDENCE_PATH` | 空 | 同组配置；见功能指南 |
| `AGENT_ASSET_PRODUCTION_EVIDENCE_PATH` | 空 | 同组配置；见功能指南 |
| `AGENT_LOCAL_PRODUCTION_PUBLIC_ORIGIN` | 空 | Optional extra browser origin for the reproducible local MinIO CORS fixture. |
| `AGENT_STREAM_LOAD_BASE_URL` | `http://127.0.0.1:3100` | Authenticated reconnectable stream capacity gate. Scale TOTAL through 100/1k/5k/10k on the selected production topology. |
| `AGENT_STREAM_LOAD_TOTAL` | `100` | 同组配置；见功能指南 |
| `AGENT_STREAM_LOAD_CONCURRENCY` | `100` | 同组配置；见功能指南 |
| `AGENT_STREAM_LOAD_HOLD_MS` | `5000` | 同组配置；见功能指南 |
| `AGENT_STREAM_LOAD_HANDSHAKE_DEADLINE_MS` | `30000` | 同组配置；见功能指南 |
| `AGENT_STREAM_LOAD_MAX_ERROR_RATE` | `0` | 同组配置；见功能指南 |
| `AGENT_STREAM_LOAD_P95_HANDSHAKE_MS` | `5000` | 同组配置；见功能指南 |
| `AGENT_STREAM_LOAD_SESSION_COUNT` | 空 | Durable sessions used by the stream pool (default: ceil(TOTAL/128)); this avoids treating a single-session fan-out limit as server-wide capacity. |
| `AGENT_STREAM_LOAD_EVIDENCE_PATH` | 空 | 同组配置；见功能指南 |
| `AGENT_STREAM_LOAD_TARGET_METRICS_URL` | 空 | Optional protected deployment metrics endpoint. When set, the load gate records before/after server-side snapshots (Web/Eve/DB/Workflow/sandbox). |
| `AGENT_STREAM_LOAD_TARGET_METRICS_TOKEN` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_STREAM_RECOVERY_BASE_URL` | `http://127.0.0.1:3100` | Destructive-network-only recovery gate for one synthetic Agent session. It deliberately drops two SSE connections, resumes by absolute cursor, compares the recovered event ids with finite canonical replay, then resets the session. |
| `AGENT_STREAM_RECOVERY_DISCONNECT_MS` | `500` | 同组配置；见功能指南 |
| `AGENT_STREAM_RECOVERY_DEADLINE_MS` | `180000` | 同组配置；见功能指南 |
| `AGENT_STREAM_RECOVERY_EVIDENCE_PATH` | `.tmp/stream-recovery-evidence.json` | 同组配置；见功能指南 |
| `AGENT_CAPACITY_STREAM_LEVELS` | `1000,5000,10000` | Sequential single-server capacity matrix. The runner reuses bounded load verifiers, stops at the first failed level, and never deletes test fixtures. Default production qualification matrix. Override for a smaller local run. |
| `AGENT_CAPACITY_RUN_LEVELS` | `10,25,50,100` | 同组配置；见功能指南 |
| `AGENT_CAPACITY_STREAM_WORKERS` | `100` | 同组配置；见功能指南 |
| `AGENT_CAPACITY_BATCH_TIMEOUT_MS` | `900000` | 同组配置；见功能指南 |
| `AGENT_CAPACITY_STOP_ON_FAILURE` | `1` | 同组配置；见功能指南 |
| `AGENT_CAPACITY_EVIDENCE_DIR` | `.tmp/capacity` | 同组配置；见功能指南 |
| `AGENT_CAPACITY_EVIDENCE_PATH` | 空 | 同组配置；见功能指南 |
| `AGENT_CAPACITY_MIN_FREE_DISK_BYTES` | `2GiB` | Refuse a capacity run when the host has less free disk than this margin. A load test must never be the reason a Workflow database exhausts its volume. |
| `AGENT_LOAD_COMPLETION_SLO_MODE` | `observe` | The capacity matrix observes Provider completion latency while its pass/fail gate uses local admission/error/throughput dimensions. Standalone SLO tests may set this to `enforce` and configure AGENT_LOAD_P95_COMPLETION_MS. |
| `AGENT_LOAD_P95_COMPLETION_MS` | `60000` | 同组配置；见功能指南 |
| `AGENT_LOAD_TARGET_METRICS_URL` | 空 | 同组配置；见功能指南 |
| `AGENT_LOAD_TARGET_METRICS_TOKEN` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_METRICS_SECRET` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_MIXED_BASE_URL` | `http://127.0.0.1:3100` | Mixed single-server capacity gate. This runs the idle-stream and AgentRun verifiers concurrently against the same deployment and writes one combined report plus each verifier's redacted evidence. It does not infer user count. |
| `AGENT_MIXED_STREAM_TOTAL` | `100` | 同组配置；见功能指南 |
| `AGENT_MIXED_STREAM_CONCURRENCY` | `100` | 同组配置；见功能指南 |
| `AGENT_MIXED_STREAM_HOLD_MS` | `10000` | 同组配置；见功能指南 |
| `AGENT_MIXED_RUN_TOTAL` | `2` | 同组配置；见功能指南 |
| `AGENT_MIXED_RUN_CONCURRENCY` | `2` | 同组配置；见功能指南 |
| `AGENT_MIXED_RUN_DEADLINE_MS` | `120000` | 同组配置；见功能指南 |
| `AGENT_MIXED_CHILD_TIMEOUT_MS` | `900000` | 同组配置；见功能指南 |
| `AGENT_MIXED_EVIDENCE_DIR` | `.tmp/capacity` | 同组配置；见功能指南 |
| `AGENT_MIXED_EVIDENCE_PATH` | 空 | 同组配置；见功能指南 |
| `AGENT_MIXED_TARGET_METRICS_URL` | 空 | 同组配置；见功能指南 |
| `AGENT_MIXED_TARGET_METRICS_TOKEN` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_MIXED_RUN_COMPLETION_SLO_MODE` | `observe` | 同组配置；见功能指南 |
| `WORKFLOW_POSTGRES_SCHEMA` | `workflow` | Workflow retention is audit-only. Destructive deletion is disabled; setting WORKFLOW_RETENTION_APPLY/CONFIRM fails closed. Use verified archive workflows. |
| `WORKFLOW_RETENTION_MAX_RUNS` | `100` | 同组配置；见功能指南 |
| `WORKFLOW_RETENTION_OLDER_THAN_MS` | `604800000` | 同组配置；见功能指南 |
| `WORKFLOW_RETENTION_SCAN_LIMIT` | `10000` | 同组配置；见功能指南 |
| `WORKFLOW_RETENTION_EVIDENCE_PATH` | `.tmp/workflow-retention-evidence.json` | 同组配置；见功能指南 |
| `AGENT_HOST_JWT_SECRET` | 服务端敏感配置 | Production host authentication. The host signs short-lived JWTs containing sub, tenantId, optional actorType (user or service), and optional hostId. |
| `AGENT_HOST_JWT_ISSUER` | 空 | 同组配置；见功能指南 |
| `AGENT_HOST_JWT_AUDIENCE` | 空 | 同组配置；见功能指南 |
| `AGENT_HOST_JWT_ALGORITHM` | `HS256` | 同组配置；见功能指南 |
| `AGENT_HOST_JWT_CLOCK_SKEW_SECONDS` | `30` | 同组配置；见功能指南 |
| `AGENT_EMBED_ALLOWED_ORIGINS` | `http://localhost:4730,http://127.0.0.1:4730` | Comma-separated exact origins allowed to frame /embed. |
| `AGENT_DEV_ALLOWED_ORIGINS` | 空 | Development only: extra exact hostnames/IPs allowed to load Next dev assets. A remote preview launcher should discover its current address and inject it at startup. |
| `AGENT_HOST_TOOLS_URL` | 空 | Optional host-owned capability bridge. Leave unset when running this Agent as a standalone product. Use the host gateway base URL (before /capabilities and /invoke) and the same HMAC secret on both services. |
| `AGENT_HOST_TOOLS_SECRET` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_HOST_TOOLS_TIMEOUT_MS` | `120000` | 同组配置；见功能指南 |
| `AGENT_HOST_GATEWAYS_JSON` | 空 | Optional multi-host registry. A signed JWT `hostId` selects one server-side gateway; browser-provided URLs and secrets are ignored. Example: {"project-host":{"url":"https://host.example.invalid/api/agent-tools","secret":"...","timeoutMs":120000}} |
| `AGENT_DATABASE_URL` | 空 | Agent product data: session ownership, thread indexes, and headless run records. This may share the host application's database because it uses an independent schema and migration lifecycle. It must not point at the Eve Workflow World database configured below. |
| `AGENT_DATABASE_SCHEMA` | `open_agent` | 同组配置；见功能指南 |
| `AGENT_DATABASE_MAX_POOL_SIZE` | `10` | 同组配置；见功能指南 |
| `AGENT_DATABASE_CONNECTION_TIMEOUT_MS` | `10000` | Bound database outages and release idle clients on quiet replicas. |
| `AGENT_DATABASE_IDLE_TIMEOUT_MS` | `30000` | 同组配置；见功能指南 |
| `AGENT_DATABASE_QUERY_TIMEOUT_MS` | `15000` | 同组配置；见功能指南 |
| `WORKFLOW_POSTGRES_CONNECTION_TIMEOUT_MS` | `10000` | Optional Workflow metrics pool controls. The runtime itself may use the Workflow World's own pool; these settings only bound the protected metrics sampler connection used for queue/active-run observations. |
| `WORKFLOW_POSTGRES_IDLE_TIMEOUT_MS` | `30000` | 同组配置；见功能指南 |
| `WORKFLOW_POSTGRES_QUERY_TIMEOUT_MS` | `15000` | 同组配置；见功能指南 |
| `AGENT_MAX_ACTIVE_RUNS_TOTAL` | 空 | Durable admission limits. Keep 0/empty only for development; tune from measured Provider, Workflow, database, and sandbox capacity evidence. |
| `AGENT_MAX_ACTIVE_RUNS_PER_TENANT` | 空 | 同组配置；见功能指南 |
| `AGENT_DOCKER_MEMORY_LIMIT_BYTES` | `2GiB` | Physical limits applied to each explicit Docker sandbox after creation. Production requires all three values; development falls back to 2GiB/2 CPU/512 PIDs. |
| `AGENT_DOCKER_CPU_LIMIT` | `2` | 同组配置；见功能指南 |
| `AGENT_DOCKER_PIDS_LIMIT` | `512` | 同组配置；见功能指南 |
| `AGENT_SANDBOX_IDLE_TIMEOUT_MS` | `1800000` | Stop idle sandbox compute after a durable checkpoint. The workspace and Eve session remain reattachable; this is not session expiry. The legacy AGENT_DOCKER_IDLE_TIMEOUT_MS name remains accepted during migration. |
| `AGENT_SANDBOX_MAX_ACTIVE` | `2` | Bound live sandbox compute independently from durable session count. A saturated host queues new sandbox sessions FIFO until this timeout. |
| `AGENT_SANDBOX_MAX_QUEUED` | `1024` | 同组配置；见功能指南 |
| `AGENT_SANDBOX_ADMISSION_TIMEOUT_MS` | `30000` | 同组配置；见功能指南 |
| `AGENT_HOST_REQUIRE_DOCKER_LIMITS` | `0` | Optional host gate: fail doctor:host if running Eve Docker sandboxes have unlimited or mismatched memory/CPU/PID settings. Set to 1 in production after the Docker limits above are configured. |
| `AGENT_HOST_MAX_DOCKER_SANDBOX_CONTAINERS` | 空 | Optional host doctor gates. Total stopped sandboxes consume disk even though they consume no CPU/RAM; set these from measured host storage and run limits. |
| `AGENT_HOST_MAX_RUNNING_DOCKER_SANDBOXES` | 空 | 同组配置；见功能指南 |
| `AGENT_RUNTIME_URL` | 空 | Headless AgentRun API connection to the independently deployed Eve runtime. Use the origin/base path before /eve/v1; Eve Client appends that route prefix. |
| `AGENT_RUNTIME_HOST_HEADER` | 空 | 同组配置；见功能指南 |
| `AGENT_RUNTIME_REQUEST_TIMEOUT_MS` | `15000` | 同组配置；见功能指南 |
| `AGENT_MAILBOX_WORKER_SECRET` | 服务端敏感配置 | Server-owned follow-up mailbox. Use two independent 32-byte secrets: the worker credential protects the Web dispatcher route, while the dispatch signature authenticates Web-to-Eve admission requests. |
| `AGENT_MAILBOX_DISPATCH_SECRET` | 服务端敏感配置 | 同组配置；见功能指南 |
| `AGENT_MAILBOX_WORKER_INTERVAL_MS` | `1000` | 同组配置；见功能指南 |
| `AGENT_RUN_RECONCILE_INTERVAL_MS` | `60000` | Reconcile only stale pre-Eve reservations; never resets an active Eve turn. |
| `AGENT_RUN_RECONCILE_LIMIT` | `100` | 同组配置；见功能指南 |
| `AGENT_RUN_SUBMISSION_STALE_MS` | `120000` | 同组配置；见功能指南 |
| `AGENT_WEB_INTERNAL_URL` | `http://127.0.0.1:3100` | Required only by the separate mailbox worker process. |
| `AGENT_RUN_CANCELLATION_GRACE_MS` | `1000` | Give Eve cooperative cancellation a bounded window before an exclusive Headless AgentRun session is terminally reset. |
| `WORKFLOW_TARGET_WORLD` | `@workflow/world-postgres` | Self-hosted durable Workflow World. Set these during both `eve build` and `eve start`; omit them to keep the local development world. This must be a physically separate database from the host Workflow and AGENT_DATABASE_URL. |
| `WORKFLOW_POSTGRES_URL` | 空 | 同组配置；见功能指南 |
| `WORKFLOW_POSTGRES_JOB_PREFIX` | `open_agent_` | 同组配置；见功能指南 |
| `WORKFLOW_POSTGRES_WORKER_CONCURRENCY` | `20` | 同组配置；见功能指南 |
| `WORKFLOW_POSTGRES_MAX_POOL_SIZE` | `22` | 同组配置；见功能指南 |
| `AGENT_DEPLOYMENT_TENANCY` | `single-tenant` | Trust boundary for the deployment. Multi-tenant production rejects the Eve Docker backend because it lacks the required microVM and resource controls. |
| `AGENT_SANDBOX_BACKEND` | `auto` | Production builds must pin one backend. Local development may use `auto`. |
| `AGENT_SANDBOX_IMAGE` | 空 | Production must use an immutable digest for the reviewed runtime image. |
| `AGENT_SANDBOX_WORKSPACE_QUOTA_BYTES` | `10GiB` | Logical per-session reservation for assets materialized into /workspace by import_asset. Keep this at or below the physical sandbox disk quota. |
| `EVE_SANDBOX_RETENTION_HOURS` | `168` | Docker keeps one persistent container per durable session. Production Docker deployments must define and schedule an explicit retention policy. Session ids listed here are never selected by the operator reaper. |
| `EVE_SANDBOX_REAPER_MAX_REMOVALS` | `50` | 同组配置；见功能指南 |
| `EVE_SANDBOX_PROTECTED_SESSION_IDS` | 空 | 同组配置；见功能指南 |
| `AGENT_SANDBOX_CLEANUP_INTERVAL_MS` | `900000` | The cleanup worker consumes only owner-authorized deletion tombstones. It never treats a completed AgentRun as permission to retire a durable session. |
| `AGENT_SANDBOX_CLEANUP_MAX_SESSIONS` | `25` | 同组配置；见功能指南 |
| `AGENT_SANDBOX_CLEANUP_REAPER_TIMEOUT_MS` | `60000` | 同组配置；见功能指南 |
| `EVE_NEXT_PRODUCTION_PORT` | `4275` | Baked into the Next production rewrite; keep it equal to the Eve start port. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 空 | Standard OpenTelemetry export. Use the host's trusted collector. Synchronous hops share W3C context; durable Agent turns link to their originating span. Vercel deployments may use the platform collector instead. |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` | 同组配置；见功能指南 |
| `OTEL_EXPORTER_OTLP_HEADERS` | 服务端敏感配置 | 同组配置；见功能指南 |
| `OTEL_TRACES_SAMPLER` | `parentbased_traceidratio` | 同组配置；见功能指南 |
| `OTEL_TRACES_SAMPLER_ARG` | `1` | 同组配置；见功能指南 |
| `AGENT_REVOKED_EXTENSIONS` | 空 | Comma-separated, version-pinned emergency revocation list, for example: AGENT_REVOKED_EXTENSIONS=software-task@1.0.0 |

## 源码补充索引

以下静态环境访问在示例文件中未列出，包含实验、测试与运维开关，不能整表照抄到生产。索引提取 process.env、environment、env 的具名访问和显式环境读取辅助函数；动态拼接名称不在自动覆盖范围，新增正式配置仍应同步 .env.example 和配置指南。

| 名称 | 引用位置（最多三个） |
| --- | --- |
| `AGENT_ASSET_TRANSFER_STRATEGY` | `server/data/asset-store.ts` |
| `AGENT_CAPACITY_MIXED_LEVELS` | `scripts/verify-single-server-capacity.mjs` |
| `AGENT_CAPACITY_REQUIRE_PRODUCTION_EVIDENCE` | `scripts/verify-single-server-capacity.mjs` |
| `AGENT_CAPACITY_TARGET_METRICS_TOKEN` | `scripts/verify-single-server-capacity.mjs` |
| `AGENT_CAPACITY_TARGET_METRICS_URL` | `scripts/verify-single-server-capacity.mjs` |
| `AGENT_DOCKER_IDLE_TIMEOUT_MS` | `lib/production-config.ts`、`scripts/run-production-preview.mjs` |
| `AGENT_EVAL_FIXTURE_MODEL` | `agent/agent.ts`、`lib/agent-runtime-status.ts`、`lib/production-config.ts` |
| `AGENT_HOST_MIN_FREE_DISK_BYTES` | `scripts/doctor-host-resources.mjs` |
| `AGENT_HOST_MIN_FREE_MEMORY_BYTES` | `scripts/doctor-host-resources.mjs` |
| `AGENT_LIVE_E2E_BASE_URL` | `scripts/verify-live-autonomy.mjs` |
| `AGENT_LIVE_E2E_PREVIEW_ORIGIN` | `scripts/verify-live-autonomy.mjs` |
| `AGENT_LOAD_BASE_URL` | `scripts/verify-agent-run-load.mjs`、`scripts/verify-mixed-capacity.mjs`、`scripts/verify-single-server-capacity.mjs` |
| `AGENT_LOAD_DEADLINE_MS` | `scripts/verify-single-server-capacity.mjs` |
| `AGENT_LOAD_EVIDENCE_PATH` | `scripts/verify-agent-run-load.mjs` |
| `AGENT_LOAD_PROVIDER_DEBUG_URL` | `scripts/verify-agent-run-load.mjs` |
| `AGENT_LOAD_REQUIRE_SANDBOX` | `scripts/verify-agent-run-load.mjs` |
| `AGENT_RUN_TEST_BASE_URL` | `scripts/verify-agent-run-api.mjs` |
| `AGENT_RUN_TEST_EXPECT_USAGE` | `scripts/verify-agent-run-api.mjs` |
| `AGENT_RUN_TEST_JWT_AUDIENCE` | `scripts/verify-agent-run-api.mjs` |
| `AGENT_RUN_TEST_JWT_ISSUER` | `scripts/verify-agent-run-api.mjs` |
| `AGENT_RUN_TEST_JWT_SECRET` | `scripts/verify-agent-run-api.mjs` |
| `AGENT_RUN_TEST_MESSAGE` | `scripts/verify-agent-run-api.mjs` |
| `AGENT_RUN_TEST_OUTPUT_SCHEMA` | `scripts/verify-agent-run-api.mjs` |
| `AGENT_RUNTIME_CONFIG_JSON` | `lib/agent-runtime-config.ts` |
| `AGENT_SKILL_STORAGE_PATH` | `server/data/agent-skill-store.ts` |
| `AGENT_VISION_MODEL_IDS` | `agent/lib/image-input.ts` |
| `EVE_DOCKER_PATH` | `agent/lib/docker-sandbox-provider.ts`、`scripts/doctor-host-resources.mjs`、`scripts/reap-docker-sandboxes.mjs` |
| `EVE_DOCKER_REAPER_TEST_IMAGE` | `scripts/verify-sandbox-reaper.mjs` |
| `EVE_SANDBOX_IMAGE_TAG` | `agent/lib/vercel-sandbox-provider.ts`、`agent/sandbox.ts` |
| `FIXED_EVAL_SANDBOX_BACKEND` | `scripts/run-fixed-evals.mjs` |
| `FIXED_EVAL_SANDBOX_IMAGE` | `scripts/run-fixed-evals.mjs` |
| `MCP_FIXTURE_BROKER_TOKEN` | `scripts/verify-mcp-conformance.mjs` |
| `MINIO_ROOT_PASSWORD` | `scripts/setup-local-production-infrastructure.mjs` |
| `MINIO_ROOT_USER` | `scripts/setup-local-production-infrastructure.mjs` |
| `MOCK_MUSES_DEPLOYMENT_ID` | `scripts/mock-openai-responses.mjs` |
| `MOCK_MUSES_WORKFLOW_INPUT_ID` | `scripts/mock-openai-responses.mjs` |
| `MOCK_OPENAI_PORT` | `scripts/mock-openai-responses.mjs` |
| `MOCK_OTLP_PORT` | `scripts/mock-otlp-json.mjs` |
| `MOCK_PROVIDER_STALL_MS` | `scripts/mock-openai-responses.mjs` |
| `MUSES_AGENT_HOST_JWT_AUDIENCE` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_AGENT_HOST_JWT_ISSUER` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_AGENT_HOST_JWT_SECRET` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_AGENT_SERVICE_URL` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_AGENT_NODE_ID` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_CANVAS_ID` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_DEPLOYMENT_ID` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_PROJECT_ID` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_RUNTIME_CONFIG_JSON` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_USER_ID` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_WORKFLOW_INPUT_ID` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_WORKFLOW_MESSAGE` | `scripts/verify-muses-host-e2e.mjs` |
| `MUSES_E2E_WORKSPACE_ID` | `scripts/verify-muses-host-e2e.mjs` |
| `NEXT_RUNTIME` | `instrumentation.ts` |
| `NODE_ENV` | `agent/lib/session-ownership-auth.ts`、`app/embed/page.tsx`、`lib/production-config.ts` |
| `OPEN_AGENT_NEXT_DIST_DIR` | `scripts/run-production-preview.mjs`、`scripts/verify-embed-build.mjs`、`next.config.ts` |
| `OPEN_AGENT_PREVIEW_NODE_ENV` | `scripts/run-production-preview.mjs` |
| `OPEN_AGENT_PREVIEW_PROXY_MAX_SOCKETS` | `scripts/production-preview-gateway.mjs` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `agent/instrumentation/provider-cache.ts`、`lib/production-config.ts` |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | `agent/instrumentation/provider-cache.ts` |
| `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL` | `agent/instrumentation/provider-cache.ts` |
| `OTEL_TEST_COLLECTOR_URL` | `scripts/verify-otel-export.mjs` |
| `OTEL_TEST_PRIVATE_PROBE` | `scripts/verify-otel-export.mjs` |
| `POSTGRES_DB` | `scripts/setup-local-production-infrastructure.mjs` |
| `POSTGRES_PASSWORD` | `scripts/setup-local-production-infrastructure.mjs` |
| `POSTGRES_USER` | `scripts/setup-local-production-infrastructure.mjs` |
| `RUN_SANDBOX_DOCKER_EVAL` | `scripts/verify-sandbox-docker.mjs` |
| `S3_ACCESS_KEY_ID` | `lib/production-config.ts`、`server/data/asset-store.ts` |
| `S3_BUCKET` | `lib/production-config.ts`、`server/data/asset-store.ts` |
| `S3_ENDPOINT` | `server/data/agent-skill-store.ts`、`server/data/asset-store.ts` |
| `S3_REGION` | `server/data/agent-skill-store.ts`、`server/data/asset-store.ts` |
| `S3_SECRET_ACCESS_KEY` | `lib/production-config.ts`、`server/data/asset-store.ts` |
| `VERCEL` | `agent/sandbox.ts`、`scripts/run-production-preview.mjs` |
| `VERCEL_OIDC_TOKEN` | `agent/lib/vercel-sandbox-provider.ts` |
| `VERCEL_ORG_ID` | `agent/lib/vercel-sandbox-provider.ts` |
| `VERCEL_OTEL_ENDPOINTS` | `lib/production-config.ts` |
| `VERCEL_PROJECT_ID` | `agent/lib/vercel-sandbox-provider.ts` |
| `VERCEL_TEAM_ID` | `agent/lib/vercel-sandbox-provider.ts` |
| `VERCEL_TOKEN` | `agent/lib/vercel-sandbox-provider.ts` |
| `VERIFY_CANCELLATION_BUDGET_MS` | `scripts/verify-cancellation.mjs` |
| `VERIFY_CANCELLATION_SCENARIOS` | `scripts/verify-cancellation.mjs` |
| `VERIFY_EVE_BUILT_RUNTIME` | `scripts/verify-cancellation.mjs`、`scripts/verify-provider-failures.mjs` |
| `WORKFLOW_ARCHIVE_CREATED_AT` | `scripts/archive-workflow-roots.mjs` |
| `WORKFLOW_ARCHIVE_DISCOVERY_LIMIT` | `lib/production-config.ts`、`server/workflow-archive/config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_ENABLED` | `lib/production-config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_INPUT` | `scripts/restore-workflow-archive.mjs`、`scripts/verify-workflow-archive.mjs` |
| `WORKFLOW_ARCHIVE_INTERVAL_MS` | `lib/production-config.ts`、`server/workflow-archive/config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_LEASE_MS` | `lib/production-config.ts`、`server/workflow-archive/config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_MAX_RECORDS` | `scripts/restore-workflow-archive.mjs` |
| `WORKFLOW_ARCHIVE_MAX_ROOTS` | `lib/production-config.ts`、`server/workflow-archive/config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_OLDER_THAN_MS` | `lib/production-config.ts`、`server/workflow-archive/config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_OUTPUT` | `scripts/archive-workflow-roots.mjs`、`scripts/download-workflow-archive.mjs` |
| `WORKFLOW_ARCHIVE_QUERY_TIMEOUT_MS` | `lib/production-config.ts`、`server/workflow-archive/config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_RESTORE_CONFIRM` | `scripts/restore-workflow-archive.mjs` |
| `WORKFLOW_ARCHIVE_RESTORE_SCHEMA` | `scripts/restore-workflow-archive.mjs` |
| `WORKFLOW_ARCHIVE_RESTORE_URL` | `scripts/restore-workflow-archive.mjs` |
| `WORKFLOW_ARCHIVE_RETRY_BASE_MS` | `lib/production-config.ts`、`server/workflow-archive/config.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_ROOT_ID` | `scripts/download-workflow-archive.mjs` |
| `WORKFLOW_ARCHIVE_ROOT_IDS` | `scripts/archive-workflow-roots.mjs` |
| `WORKFLOW_ARCHIVE_S3_ACCESS_KEY_ID` | `lib/production-config.ts` |
| `WORKFLOW_ARCHIVE_S3_BUCKET` | `lib/production-config.ts` |
| `WORKFLOW_ARCHIVE_S3_PREFIX` | `server/data/workflow-archive-object-store.ts`、`scripts/run-production-preview.mjs` |
| `WORKFLOW_ARCHIVE_S3_SECRET_ACCESS_KEY` | `lib/production-config.ts` |
| `WORKFLOW_ARCHIVE_SPOOL_DIRECTORY` | `server/workflow-archive/config.ts` |
| `WORKFLOW_RETENTION_APPLY` | `scripts/reap-workflow-runs.mjs` |
| `WORKFLOW_RETENTION_CONFIRM` | `scripts/reap-workflow-runs.mjs` |
