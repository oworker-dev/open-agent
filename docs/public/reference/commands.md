---
title: 命令参考
description: 从根 package.json 提取命令，区分开发、构建、检查与运维动作。
---

# 命令参考

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

运行目录为仓库根，Node 24。命令不会自动为你创建正确凭据或隔离环境。build 会覆盖产物；infra、reap、archive、restore、验证脚本可能创建/删除自己的数据或调用真实 provider，先阅读相应部署/维护指南。不能在在线构建目录随意运行整套 verify。

| npm run | 实际脚本 |
| --- | --- |
| `build` | `npm run build:sdk && next build && npm run verify:embed-build` |
| `build:sdk` | `npm run build --workspace @oworker/open-agent-contracts && npm run build --workspace @oworker/open-agent-client && npm run build --workspace @oworker/open-agent-host && npm run build --workspace @oworker/open-agent-ui && npm run build --workspace @oworker/open-agent-mcp-adapter` |
| `db:migrate` | `node scripts/migrate-agent-data.mjs` |
| `dev` | `npm run build:sdk && next dev` |
| `start` | `next start` |
| `start:preview` | `node scripts/run-production-preview.mjs` |
| `infra:local-production` | `node scripts/setup-local-production-infrastructure.mjs up` |
| `infra:local-production:status` | `node scripts/setup-local-production-infrastructure.mjs status` |
| `infra:local-production:stop` | `node scripts/setup-local-production-infrastructure.mjs stop` |
| `typecheck` | `npm run build:sdk && tsc --noEmit -p tsconfig.json` |
| `build:eve` | `npm run build:sdk && WORKFLOW_TARGET_WORLD=@workflow/world-postgres eve build` |
| `build:eve:local` | `npm run build:sdk && WORKFLOW_TARGET_WORLD= eve build` |
| `build:examples` | `npm run build --workspace @oworker/open-agent-example-custom-host-react` |
| `dev:eve` | `eve dev` |
| `doctor:production` | `node scripts/doctor-production.ts` |
| `doctor:host` | `node scripts/doctor-host-resources.mjs` |
| `doctor:runtime` | `node scripts/doctor-host-resources.mjs && node scripts/doctor-runtime.ts` |
| `eval:fixed` | `node scripts/run-fixed-evals.mjs` |
| `start:eve` | `eve start` |
| `start:mailbox-worker` | `node scripts/run-agent-mailbox-worker.mjs` |
| `start:run-reconciler` | `node scripts/run-agent-run-reconciler.mjs` |
| `start:workflow-archive` | `node scripts/run-workflow-archive-worker.mjs` |
| `test:e2e` | `playwright test` |
| `test:unit` | `npm run build:sdk && node --test tests/unit/*.test.ts` |
| `verify:ci` | `npm run typecheck && npm run docs:check && npm run test:unit && npm run verify:provider-failures && npm run verify:mcp-conformance && npm run build:eve && npm run build && npm run verify:sdk-source-distribution && npm run verify:sdk-packages && npm run verify:custom-host-example` |
| `verify:embed-build` | `node scripts/verify-embed-build.mjs` |
| `verify:agent-run-api` | `node scripts/verify-agent-run-api.mjs` |
| `verify:asset-load` | `node scripts/verify-asset-upload-load.mjs` |
| `verify:capacity` | `node scripts/verify-single-server-capacity.mjs` |
| `verify:asset-production` | `node scripts/verify-asset-production.mjs` |
| `verify:custom-host-example` | `npm run build:examples` |
| `verify:sdk-packages` | `npm run build:sdk && node scripts/verify-sdk-packages.mjs` |
| `verify:sdk-source-distribution` | `node scripts/verify-sdk-source-distribution.mjs` |
| `verify:sandbox` | `node scripts/verify-sandbox-docker.mjs` |
| `verify:sandbox-runtime` | `node scripts/verify-sandbox-runtime.mjs` |
| `verify:cancellation` | `node scripts/verify-cancellation.mjs` |
| `verify:muses-host-e2e` | `node scripts/verify-muses-host-e2e.mjs` |
| `mock:openai` | `node scripts/mock-openai-responses.mjs` |
| `mock:otlp` | `node scripts/mock-otlp-json.mjs` |
| `postinstall` | `patch-package` |
| `reap:sandboxes` | `node scripts/reap-docker-sandboxes.mjs` |
| `reap:workflow` | `node scripts/reap-workflow-runs.mjs` |
| `archive:workflow` | `node scripts/archive-workflow-roots.mjs` |
| `download:workflow-archive` | `node scripts/download-workflow-archive.mjs` |
| `restore:workflow-archive` | `node scripts/restore-workflow-archive.mjs` |
| `verify:workflow-archive` | `node scripts/verify-workflow-archive.mjs` |
| `reap:assets` | `node scripts/reap-assets.mjs` |
| `start:asset-cleanup` | `node scripts/run-asset-cleanup-worker.mjs` |
| `start:sandbox-cleanup` | `node scripts/run-sandbox-cleanup-worker.mjs` |
| `verify:otel` | `node scripts/verify-otel-export.mjs` |
| `verify:extensions` | `node scripts/verify-extension-lifecycle.mjs` |
| `verify:live-autonomy` | `node scripts/verify-live-autonomy.mjs` |
| `verify:load` | `node scripts/verify-agent-run-load.mjs` |
| `verify:mixed-capacity` | `node scripts/verify-mixed-capacity.mjs` |
| `verify:stream-recovery` | `node scripts/verify-stream-recovery.mjs` |
| `verify:stream-load` | `node scripts/verify-idle-stream-load.mjs` |
| `verify:mcp-conformance` | `node scripts/verify-mcp-conformance.mjs` |
| `verify:provider-failures` | `node scripts/verify-provider-failures.mjs` |
| `verify:sandbox-reaper` | `node scripts/verify-sandbox-reaper.mjs` |
| `docs:generate` | `node scripts/docs.mjs generate` |
| `docs:check` | `node scripts/docs.mjs check` |
| `docs:build` | `node scripts/build-public-docs.mjs` |
| `docs:dev` | `vitepress dev docs/public --host 127.0.0.1 --port 4332` |
| `docs:preview` | `vitepress preview docs/public --host 127.0.0.1 --port 4332` |

SDK 构建顺序为 Contracts → Client → Host → UI → MCP Adapter。完整 CI 与资源预算见维护者测试说明；外部部署验收见 [部署](../operations/deployment.md)。
