---
title: 配置指南
description: 理解部署环境、模型目录、会话快照与运行授权的配置边界。
---

# 配置指南

不要将所有设置放进一个可由浏览器改写的 JSON。Open Agent 分开管理部署秘密、无凭据目录、签名授权和本轮上下文。

## 四层配置

| 层 | 例子 | 谁维护 |
| --- | --- | --- |
| 部署代码与环境 | provider key、DB、沙箱、工具模块、MCP endpoint | 服务运维/维护者 |
| Runtime Config | 模型目录、profile、指令、Skills、预算 | 部署者或可信宿主服务端 |
| 签名身份与 policy | tenant、principal、scope、tools、hostCapabilities | 宿主鉴权服务 |
| 发送输入 | message、clientContext、用户选择 | 已认证用户/宿主 UI |

会话创建优先读取已签名的 `agentRuntimeConfigRef` 或内联 `agentRuntimeConfig`，其次使用部署的 `AGENT_RUNTIME_CONFIG_JSON`，最后使用内置目录。已有会话保留创建时的配置，宿主可显式请求切换到新的注册版本。配置引用不可用时返回错误。profile.allowed/default 与运行 policy 相交约束使用范围。 [HTTP 参考](../reference/http.md#注册宿主配置)

## 环境装载

仓库 `.env.example` 是开发起点，不是可直接公网启动的生产配置。Next 会处理其环境文件，但独立 worker 只读取进程环境；生产用 secret manager、容器 env 或 systemd EnvironmentFile 注入。Node 脚本本地可使用 `node --env-file=/absolute/path/to/config.env script.mjs`。不要将私密配置提交或输出到日志。

影响构建的值必须在 build 时固定：`WORKFLOW_TARGET_WORLD` 选择耐久 World，`EVE_NEXT_PRODUCTION_PORT` 烘焙到 Next rewrite，沙箱镜像按审核 digest 固定。仅重启进程不一定能改变编译结果，部署 doctor 会检查 manifest。

## 按功能配置

| 功能 | 关键变量 |
| --- | --- |
| 模型 | OPENAI_API_KEY、OPENAI_BASE_URL、AGENT_PROVIDER_MODE、AGENT_MODEL_ID、AGENT_MODEL_MAX_OUTPUT_TOKENS、AGENT_PROVIDER_HTTP_TIMEOUT_MS、AGENT_PROVIDER_CACHE_DIAGNOSTICS |
| 产品数据 | AGENT_DATABASE_URL/SCHEMA/MAX_POOL_SIZE 及 CONNECTION/IDLE/QUERY_TIMEOUT_MS |
| Workflow | WORKFLOW_TARGET_WORLD、WORKFLOW_POSTGRES_URL/SCHEMA/JOB_PREFIX/WORKER_CONCURRENCY/MAX_POOL_SIZE |
| Host 身份 | AGENT_HOST_JWT_SECRET/ISSUER/AUDIENCE/ALGORITHM/CLOCK_SKEW_SECONDS |
| 沙箱 | AGENT_SANDBOX_BACKEND/IMAGE/NETWORK_MODE/NETWORK_ALLOWLIST/MAX_ACTIVE/MAX_QUEUED/ADMISSION_TIMEOUT_MS |
| Docker 资源 | AGENT_DOCKER_MEMORY_LIMIT_BYTES/CPU_LIMIT/PIDS_LIMIT |
| mailbox | AGENT_RUNTIME_URL、AGENT_WEB_INTERNAL_URL、AGENT_MAILBOX_WORKER_SECRET/DISPATCH_SECRET/WORKER_INTERVAL_MS |
| 附件 | AGENT_ASSET_STORAGE_BACKEND、AGENT_ASSET_S3_*、AGENT_ASSET_QUOTA_BYTES、AGENT_ASSET_SCAN_MODE、AGENT_ASSET_CLAMAV_* |
| 结果 | AGENT_PUBLIC_BASE_URL、AGENT_PREVIEW_SIGNING_SECRET/TTL_SECONDS |
| 宿主工具 | AGENT_HOST_TOOLS_URL/SECRET/TIMEOUT_MS 或 AGENT_HOST_GATEWAYS_JSON |
| 观测 | OTEL_EXPORTER_OTLP_TRACES_ENDPOINT、OTEL_EXPORTER_OTLP_HEADERS、AGENT_METRICS_SECRET |

完整示例值和源码补充索引见[环境变量参考](../reference/environment.md)。不存在“配置一个 URL 就自动安装插件”的通用开关。

## 模型目录与预算

内置模型目录由源码手动维护，默认 gpt-6.1-sol；渠道不一定支持所有名字。使用自定义 Runtime Config 显式发布 id → providerModelId、窗口、推理档和输出上限，再在 UI 选择同一目录。

单次 provider maxOutputTokens、累计运行预算、最大轮/工具调用数、provider HTTP 超时、sandbox 命令超时是不同限制。超长 timeout 不能修复事件渲染拥塞；低输出上限也可能截断回复。根据真实工作负载与渠道约束设置，不照抄目录窗口作为容量保证。

已配置 HTTP OTLP 端点的 Eve 服务可临时设置 `AGENT_PROVIDER_CACHE_DIAGNOSTICS=1` 并重启采样进程。诊断 span 与模型调用关联，记录请求前缀和配置指纹、网关请求 ID 和网关回报的缓存读取计数。跨 worker 比对时，为同一部署的 Eve 进程设置相同的 `AGENT_PROVIDER_CACHE_DIAGNOSTICS_KEY`，可用 `openssl rand -hex 32` 生成。该开关默认关闭，诊断只导出指纹和请求元数据。

## 变更与回滚

活跃 session 固定 Runtime Config 快照。独立版已有会话的模型 ID 和上游名称仍与部署目录匹配时，上下文窗口跟随部署目录。部署的基础系统指令在当前 Eve 版本接管会话后生效。变更记录至少含 source revision、SDK 版本、Runtime Config id/version、镜像 digest 和数据库迁移范围。可回滚代码不代表数据库迁移或外部动作可逆。
