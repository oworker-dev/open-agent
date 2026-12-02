---
title: 宿主运行配置短引用接入
description: 配置注册、短 JWT、已有会话版本切换与 Muses 验收步骤。
---

# 宿主运行配置短引用接入

Muses 可以把系统指令、对话模型目录和已发布 Skill 的引用交给 Open Agent 存储。版本引用由配置内容生成，同一宿主与租户重复提交同一配置可以复用。图像和视频规格仍由 Muses 的工具按任务提供。 [HTTP 接口](../public/reference/http.md#注册宿主配置)

## 宿主接入步骤

1. 使用现有 Skill 发布接口保存详细工作流和配套文件，在 Runtime Config 中引用 `extensions[].skillRef`。
2. Muses 后端使用包含 `agent:runtime-configs:write` 的 Host JWT，向 `POST /api/agent/runtime-configs` 提交完整 `AgentRuntimeConfigSnapshot` JSON，保存返回的 `runtimeConfigRef`。请求体上限为 1 MiB。发布权限留在宿主后端。
3. 为用户签发短期会话 JWT。保留原有身份、权限、`hostId` 和 `tenantId`，以 `agentRuntimeConfigRef` 替换内联的 `agentRuntimeConfig`。新会话使用该引用所指版本。
4. 为已有会话升级时，以原会话所有者身份签发包含目标引用和 `agent:sessions:configure` 的 token，向 `PUT /api/agent/sessions/:sessionId/configuration` 发请求。当前轮可继续接收审批或答复，下一轮开始应用新版本。用 `agent:sessions:read` 调用 GET，在该轮结算后核对 `appliedRuntimeConfigRef`。已有会话切换需要原始签发时的 `hostId` 与这次提交一致。

配置按已验证的 `issuer`、`hostId` 和 `tenantId` 查找。未知版本和跨命名空间的引用均返回 403。更换 JWT 中的引用即可为新会话选择版本，已有会话由 PUT 单独切换。共享 `3100` 服务已于 2026-12-02 切换至 `host-runtime-config-20261202`（Web Build ID `lIDNDwt4iUL9netsMML2j`），已应用 `0029_session_configuration.sql` 和 `0030_runtime_config_versions.sql`。Muses Web 仍使用内联 JWT，短引用待宿主启用后在公网复验。 [请求鉴权](../public/integrations/authentication.md)

注册令牌由宿主后端签发。下面的会话更新令牌需带目标引用和 `agent:sessions:configure`，查询令牌需带 `agent:sessions:read`。

```bash
curl --fail-with-body "$OPEN_AGENT_URL/api/agent/runtime-configs" \
  -H "Authorization: Bearer $REGISTRATION_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary @runtime-config.json

curl --fail-with-body -X PUT "$OPEN_AGENT_URL/api/agent/sessions/$SESSION_ID/configuration" \
  -H "Authorization: Bearer $CONFIGURATION_TOKEN"

curl --fail-with-body "$OPEN_AGENT_URL/api/agent/sessions/$SESSION_ID/configuration" \
  -H "Authorization: Bearer $READ_TOKEN"
```

## 验收记录

- 独立数据库 schema 与本地 Eve 验证通过。测试快照内联签发得到 28,492 字节 JWT，使用引用后为 421 字节。缺少写权限、未知版本、跨宿主或租户引用以及同时提交内联与引用均被拒绝。
- 捕获模拟模型服务收到的请求，确认系统指令和模型版本在明确切换后的下一轮生效。切换后仍收到旧对话历史，并公布新版本的 Skill。Eve 压缩回归覆盖注册版本读取阈值。
- 在一轮等待用户输入时提交新版本，使用新版本 token 经消息队列提交答复。当前轮仍用旧配置并正常结算。通过同一队列续发下一条消息后切换至新版本，配置查询可确认生效版本。
- 通过本地 Next.js HTTP 路由验证注册、查询和更新。内联配置创建的旧会话在补齐绑定后保留历史并切换至注册版本。Headless API 也验证了短令牌创建和幂等重放。
- 生产共享服务以隔离租户和真实模型验证了注册、拒绝跨命名空间引用、短令牌新建会话，以及内联旧会话显式更新后保留历史并应用新指令。该次生产测试的 JWT 从 31,195 字节降至 613 字节，两条测试会话均已关闭。

上一版 `host-context-compaction-20261129` 和 systemd 回退配置已保留。产品数据库备份位于 `open-agent-deployment/before-host-runtime-config-20261202/data.dump`。需要回退时，先暂停宿主签发短引用，使用短引用绑定的会话在恢复新版后继续。

## 同批历史体验修复

- 服务已上线约 112 KiB 的首批历史投影。最新轮次和待交互内容可按需要超出目标。Muses 安装新版 SDK 后可沿用现有历史代理，使用工具大输出按需加载与读取超时重试，并在公网限速下复测首屏、翻页和待审批状态。 [历史请求契约](../public/reference/http.md#thread-collection)
- 向上翻页时保留旧页插入前的可见消息和视口偏移。桌面 1280 px 和窄屏 390 px 的三页测试覆盖了等待请求期间继续滚动。公网媒体异步加载和边翻页边拉流仍待新版联调。
