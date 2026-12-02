---
title: 运维与故障处理
description: 观察、诊断、数据库迁移、归档恢复和安全清理的维护规程。
---

# 运维与故障处理

部署者使用[公开部署指南](../public/operations/deployment.md)；本页补充内部故障边界与数据生命周期。历史大规模测量见[容量报告](../capacity-report.md)，不能当作当前实例承诺。

## 观测与分层诊断

trace-correlation hook 与 OTel instrumentation 关联同步请求和耐久执行；durable turn 可能使用 span link，不应只按同一 trace 的父子关系找因果。保护 `/api/internal/metrics`，没有权限/DB 连接失败时标记 unavailable，不能报 0 backlog。

先记录版本/时间/稳定 id，再测 browser→Web→Eve→PG/provider/sandbox/Host。大量增量延迟要分别记录服务端事实时间、网络到达和 React 提交，避免把 UI 拥塞误判为模型仍在执行。日志脱敏，带 token 的资源 URL 不粘贴到公开 issue。

### 模型缓存命中下降

在 Eve 服务上临时启用 `AGENT_PROVIDER_CACHE_DIAGNOSTICS=1`，并配置 HTTP OTLP trace 端点。采样的 `open_agent.provider.cache` span 记录模型名、缓存键和请求配置的指纹、输入条数及前缀指纹。比较同一 `open_agent.provider.fingerprint_scope` 下相同输入条数的指纹。检查点覆盖 1、2、4、8 等条数和末尾八个长度。跨 worker 比对时，在同一部署的 Eve 进程设置相同的 `AGENT_PROVIDER_CACHE_DIAGNOSTICS_KEY`，使用 `openssl rand -hex 32` 生成密钥。省略密钥时，每个进程生成自己的随机密钥。诊断 span 只记录指纹和用量等元数据。

用 trace ID 和 parent span ID 关联 `open_agent.provider.cache`、`open_agent.provider.cache_usage` 和父级模型 span。模型 span 提供 SDK 归一化后的输入和缓存读取用量。完成调用的 `cache_usage` span 用 `open_agent.provider.cached_tokens_reported` 标明接口是否提供了有效计数，`open_agent.provider.cached_tokens` 保留计数本身。接口省略计数时，SDK 也可能将缓存读取记为零。通过响应头中的 `x-request-id` 和 `x-upstream-request-id` 向网关核对实际渠道、上游模型及转发后的请求。排查结束后关闭诊断开关。

2026-11-25 抽查的长会话中，有三次超过 100k 输入的请求从至少 70% 的缓存读取降到低于 20%。三次都发生在同一模型的新轮次首个请求，期间没有上下文清理或压缩。其中一次距上轮结束 16 秒，上游兼容接口报零缓存读取，下一调用读回约 137k。已有记录缺少对应的请求指纹和网关请求 ID。后续复现时应采集上轮末次、新轮首次及随后一次调用，核对前缀、配置和上游路由。

同日使用站点配置的 Responses 网关运行三个三轮合成会话，覆盖工具调用和加密思考内容。每次请求完整保留前一次的输入前缀，会话缓存键和其余请求配置相同。以下数值来自网关的原始用量。

- 约 80k 输入的会话在冷启动后的续调读回 5,939 / 80,406，16 秒后的下一轮读回 80,077 / 80,464。网关请求 ID 分别为 `876826cd-2c34-4a6b-8af3-e9bb9673964a` 和 `c1cfaacc-2fd6-4058-ae8c-e29e02a66d21`。
- 约 120k 输入的会话在 190 秒间隔后读回 120,013 / 120,275。网关请求 ID 为 `82e82774-0647-4088-9e7c-bf590785aad3`。约 210k 输入的会话在 16 秒间隔后读回 175,794 / 209,014。网关请求 ID 为 `b7695c2e-e51d-41d9-8410-50d27c6f0d3e`。
- 约 100k 输入的两组逐字节重放在预热后均超过 99%，其中一组额外传了 `session-id`。272,443 输入的逐字节重放在预热后连续三次读回 272,179。最后一次的网关请求 ID 为 `e430f5cd-53e3-4eb8-99c9-5b6bc5b84a41`。

合成样本未出现预热后从高命中骤降的情况。网关响应只提供请求 ID，历史样本仍需要与网关记录对齐，确认是否发生渠道切换、请求改写或上游缓存未命中。排查期间保留现有请求参数和缓存策略。

2026-11-25 已上线用量修正与缓存诊断，发布目录为 `/root/projects/open-agent-releases/cache-diagnostics-20261125`。首次切换的 Eve 产物跳过了沙箱准备，真实工具探针发现 `bash` 无法打开沙箱，随即回滚。用完整 `eve build` 生成与上一版相同的 Docker 模板后重新切换。生产预览启动前会检查根 Agent 的沙箱产物。回滚配置保存在 `/root/projects/open-agent-deployment/release.before-cache-diagnostics-20261125.conf`。临时观测仅发往本机收集器，最多保留 512 批或 16 MiB，以先达到的限制为准。重启会清空内存记录。

线上独立会话使用 `gpt-6.1-sol` 完成四轮，每轮执行一次真实 `bash`。冷启动轮的两次调用均明确报告零缓存读取。往后三轮的首调分别读回 184,729 / 185,003、184,729 / 185,187 和 185,139 / 185,371，网关请求 ID 分别是 `bb0124cd-982d-40a3-8665-3f6330739fa3`、`0bb1822b-41d9-412a-95ab-304be3ddb534` 和 `097110eb-1ce1-4f8c-b4ef-3b1500b6b893`。八次调用的缓存键和请求配置指纹一致，每次请求均完整保留前一次输入前缀。实际渠道与上游请求 ID 仍需网关的路由日志。

## 诊断职责

- doctor:host：资源阈值与 Docker inventory，默认只读。
- doctor:production：配置、Node 版本和编译 manifest，不证明 DB/模型活着。
- doctor:runtime：DB 临时写入回滚 + 自有资产真实闭环；失败时保留脱敏代码，不输出 secret。
- health/info：协议就绪与编译目录，不等于业务健康。

参考 [scripts/doctor-runtime.ts](../../scripts/doctor-runtime.ts) 了解探针具体副作用与清理。诊断失败不要自动改配置、关扫描或重启所有服务。

## 数据库变更

产品迁移见 [server/data/migrations](../../server/data/migrations)。迁移 runner 按文件名排序应用 SQL，不能假设具有跨所有文件的整批事务。审查幂等、索引建立代价、锁、超时和回滚；缺号不代表可以随意重排历史。

跨版本 Eve/Workflow 升级时保留独立 World，明确旧 session 处理。产品 DB、Eve World 与宿主 World 不能靠 schema 共享隔离。备份必须含恢复步骤；仅看到备份文件不代表单个会话可恢复。

## 数据生命周期

| 对象 | 动作与约束 |
| --- | --- |
| idle sandbox compute | durable checkpoint 后关闭 compute，workspace 与 session 仍可恢复 |
| owner 删除会话 | 写 tombstone，cleanup worker 只处理授权对象 |
| 上传/资产 | 过期 multipart abort、完成对象与元数据删除；失败保留可对账信息 |
| Artifact / Preview | 独立有界发布与签名过期，不等于用户长期档案 |
| Workflow root tree | 保留重放事实；归档完整根树并验证 checksum 与恢复路径 |

`npm run reap:sandboxes` 默认只审计；--apply 仍需 DB 删除授权。不要以容器 stopped 或 Run completed 就删除对应耐久 workspace。`npm run reap:workflow` 当前**只审计**，设置 RETENTION_APPLY/CONFIRM 反而拒绝；不存在绕过归档的热行删除捷径。

## Workflow 归档与恢复

归档服务位于 [server/workflow-archive](../../server/workflow-archive)，记录元数据、lease、重试和对象校验。按完整 root 及后代导出，不能只备份 stream 表。archive worker 使用 WORKFLOW_ARCHIVE_*；对象存储凭据可独立配置，与用户附件逻辑前缀分开。

手动 `archive:workflow` 需要 root ids 和 output。`download:workflow-archive` 验证对象。`restore:workflow-archive -- <archive>` 默认仅验证格式、记录数和 checksum；真正写入需 --execute、WORKFLOW_ARCHIVE_RESTORE_CONFIRM=1 和独立已迁移、版本匹配的 target World。不得直接对在线 World 执行恢复试验。

归档副本不等于自动删除热库，不宣称已具备透明冷会话唤醒；以对应 service 和恢复验收结果为准。外部业务副作用不通过 Workflow 重放自动恢复。

## 资源紧张

按证据评估磁盘与内存。优先清理明确无用的构建缓存、临时证据、可重建镜像/容器，保留最新源码、未提交改动、DB 卷、对象与运行中产物。不使用无差别 `docker system prune --volumes`。

执行大脚本前确认准入和并发，从小批次开始。进程 OOM 时先减少并发，不同时启动三套重构建/负载。服务重启或停止其他项目须有授权，不能为本项目便利停掉无关业务。

## 事故与回退

限制新接纳、保存脱敏证据、确认副作用、选择兼容回退。未确认 admission 的消息不盲重放；已有 Run reconcile 只处理没有 Eve 句柄的过期 submitting。修复后用原最小场景验证，再恢复流量。记录根因、受影响层、恢复方式及新增回归，不以多加一个 UI 条件结束复盘。
