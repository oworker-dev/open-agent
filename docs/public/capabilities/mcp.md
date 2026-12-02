---
title: MCP 连接
description: 使用编译期审核的 adapter 和私有凭据 broker 接入外部工具。
---

# MCP 连接

MCP 与 Host Capability 是不同扩展面：前者适配远端 MCP 工具，后者让宿主直接暴露受控业务操作。默认独立应用不导入 MCP adapter，不会因为 Runtime Config 中写了 endpoint 就联网注册工具。

## 部署接入

在 `agent/connections/company.ts` 使用 `@oworker/open-agent-mcp-adapter`：

<!-- example: mcp.ts -->
```ts
import { createBrokeredMcpConnection } from "@oworker/open-agent-mcp-adapter";

// 部署源码 agent/connections/company.ts；不要放进浏览器 bundle。
export default createBrokeredMcpConnection({
  adapter: { id: "company-mcp", version: "1.0.0" },
  broker: {
    getServiceToken: () => process.env.AGENT_MCP_BROKER_TOKEN!,
    url: "https://host.example.invalid/internal/agent-credentials",
  },
  connection: {
    description: "企业知识检索与受控发布。", displayName: "企业工具",
    endpoint: "https://mcp.example.invalid/mcp",
    tools: { allow: ["search", "publish_document"], requireApproval: ["publish_document"] },
  },
});
```
<!-- /example -->

部署者还需在 `lib/agent-extension-catalog.ts` 的 AGENT_EXTENSION_CATALOG 注册**同一 adapter id/version**，kind=mcp、status=published，按凭据需求配置 credentialMode，并明确 defaultTenantStatus。然后配置租户启用状态，在 profile.allowedMcpConnections/defaultMcpConnections 和运行 policy.mcpConnections 授予精确版本。文件名形成 Eve namespace。requireApproval 必须属于 allow，不接受重复工具。连接与 broker 必须 HTTPS，loopback 开发地址例外。

Runtime Config 中连接元数据只描述审核过的能力，不能改写 adapter 的 endpoint、allowlist、批准逻辑或授权代码。接入后重新构建与部署。

## 凭据 Broker

adapter 先验证 session 身份、租户连续性和发起策略中的精确 id/version，然后私下请求 broker：

```json
{
  "adapter": { "id": "company-mcp", "version": "1.0.0" },
  "contractVersion": "0.1.0",
  "sessionId": "session-id",
  "subject": { "actorType": "user", "principalId": "issuer:user-42", "tenantId": "tenant-42" }
}
```

broker 通过私有 Authorization service token 验证调用方，再按租户安装状态和权限解析 credentialRef，返回 `{ "token": "short-lived-token", "expiresAt": 1794902400000 }`。expiresAt 可省略；提供时是未来的 Unix **毫秒**。示例数值须运行时计算，响应不超过 16 KiB。

credentialRef、service token 与供应商 token 都不进入模型上下文、工具参数、事件或沙箱。浏览器不应持有 broker secret。401/403 表示撤销或拒绝，5xx/网络失败表示暂时不可用，adapter 会将错误简化为稳定原因。

## 验收

验证工具只来自 allowlist，写工具批准/拒绝/恢复正确、撤销后新使用失败、跨租户不可复用、日志和流中无凭据。仓库 `npm run verify:mcp-conformance` 使用真实 Streamable HTTP 服务与 broker 验证这些边界；第三方 OAuth 安装、刷新和供应商行为仍需独立验收。
