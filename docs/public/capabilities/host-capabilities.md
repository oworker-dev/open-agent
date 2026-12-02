---
title: 宿主业务能力
description: 用签名网关让智能体读取和修改宿主业务，保持权限和业务数据由宿主负责。
---

# 宿主业务能力

Host Capability 是服务间调用：Agent 先通过 `host_capabilities` 发现本次允许的能力，再用 `host_invoke` 调用。宿主负责参数验证、成员授权、业务事务和幂等；Open Agent 不直接连接宿主业务数据库。

## 最小闭环

1. 宿主实现 `GET <gateway>/capabilities` 和 `POST <gateway>/invoke`。
2. 部署配置 `AGENT_HOST_TOOLS_URL`、`AGENT_HOST_TOOLS_SECRET`。
3. 宿主签名 JWT 中的 `agentRunPolicy` 授予 capability 名称；需要时也授予两个工具。
4. 模型发现目录后调用，宿主验证签名和资源权限再执行。
5. 调用成功后宿主刷新业务视图，或由用户明确采用结果。

```json
{
  "tools": ["host_capabilities", "host_invoke"],
  "hostCapabilities": ["project.describe"]
}
```

这是 policy 片段。没有显式 hostCapabilities grant 或没有匹配网关时，这组工具不会自动开放。

## 宿主网关示例

<!-- example: host-gateway.ts -->
```ts
import {
  createAgentHostCapabilityRegistry,
  verifyAgentHostCapabilityRequest,
} from "@oworker/open-agent-host";
import { AGENT_HOST_CAPABILITY_CONTRACT_VERSION } from "@oworker/open-agent-contracts/host-capability";
import type { AgentHostInvocationIdentity } from "@oworker/open-agent-contracts/host";
import type { JsonValue } from "@oworker/open-agent-contracts/agent-run";

export function createProjectGateway(dependencies: {
  secret: string;
  authorize: (identity: AgentHostInvocationIdentity, permission: string) => Promise<boolean>;
  readProject: (identity: AgentHostInvocationIdentity) => Promise<JsonValue>;
}) {
  const registry = createAgentHostCapabilityRegistry<AgentHostInvocationIdentity>([{
    descriptor: {
      name: "project.describe", version: "1.0.0",
      description: "读取当前授权项目的摘要。",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      requiredPermissions: ["project:read"], sideEffect: "none",
    },
    validate: (value): value is Record<string, JsonValue> =>
      !!value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0,
    invoke: (_input, identity) => dependencies.readProject(identity),
  }]);
  return async (request: Request): Promise<Response> => {
    const body = request.method === "GET" ? "" : await request.text();
    let identity: AgentHostInvocationIdentity;
    try {
      identity = verifyAgentHostCapabilityRequest({
        body, headers: request.headers, method: request.method,
        url: request.url, secret: dependencies.secret,
      });
    } catch { return Response.json({ error: "Invalid signature" }, { status: 401 }); }
    if (!await dependencies.authorize(identity, "project:read")) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    const path = new URL(request.url).pathname;
    if (request.method === "GET" && path.endsWith("/capabilities")) {
      return Response.json({ contractVersion: AGENT_HOST_CAPABILITY_CONTRACT_VERSION, capabilities: registry.list() });
    }
    if (request.method !== "POST" || !path.endsWith("/invoke")) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    try {
      const input = JSON.parse(body) as Record<string, unknown>;
      if (input.capability !== "project.describe") throw new Error("Unknown capability");
      const output = await registry.invoke(input.capability, input.input, identity);
      return Response.json({ contractVersion: AGENT_HOST_CAPABILITY_CONTRACT_VERSION, capability: input.capability, output });
    } catch { return Response.json({ error: "Invalid capability request" }, { status: 400 }); }
  };
}
```
<!-- /example -->

将此 handler 接入宿主选定路径。示例仅演示一个只读能力；生产入口还要限制请求体与速率、处理超时、记录关联 id。authorize 必须按签名身份检查 tenant、principal、scope 中项目与权限；readProject 必须只读该授权项目，不能信任模型传来的任意项目 id。

## 签名与协议

Host 包在服务端使用 HMAC-SHA256，签名版本 `0.2.0`，包含时间戳、方法、pathname、规范化身份/scope 和**原始 body 字符串**。默认时钟容差 60 秒，校验端允许配置 1–300 秒。先读原始 body 并验签，再解析 JSON；反向代理不能改写双方用于签名的路径。query 不属于签名身份或授权范围，不能把权限依据放在未签名 query 中。

请求身份头为 `x-agent-host-tenant/principal/actor-type/scope/timestamp/signature`。不要手写签名，使用 `signAgentHostCapabilityRequest()` / `verifyAgentHostCapabilityRequest()`。验签只能证明来源，时间窗口内仍需业务幂等，不能宣称天然防重放事务。

描述符必须包含 name、version、description、inputSchema、requiredPermissions、sideEffect。sideEffect 为 none / project-write / external。Registry 不自动执行 JSON Schema 验证或 requiredPermissions 授权；示例通过 validate 与 authorize 显式实现。

invoke 请求含 capability、input、runId、sessionId，可带 correlationId；成功返回 `{ contractVersion: "0.1.0-draft", capability, output }`。响应只放必要 JSON，不返回凭据。完整类型见 [Host SDK](../reference/sdk-host.md)。

## 交付宿主成品

宿主可在已注册能力的成功响应中加入 `deliverables`。Open Agent 从完成的工具调用记录关联实际会话和回复，实时界面与历史会话从同一记录恢复交付区。

```json
{
  "contractVersion": "0.1.0-draft",
  "capability": "report.deliver",
  "output": { "status": "delivered" },
  "deliverables": [
    {
      "id": "report-42",
      "version": "2",
      "title": "项目报告",
      "mediaType": "application/pdf",
      "url": "/api/reports/42/versions/2",
      "downloadUrl": "/api/reports/42/versions/2?download=1"
    }
  ]
}
```

每次调用登记 1–24 件成品。使用不可变的资产 ID，或用 `id` 和 `version` 共同标识版本。可选的 `thumbnailUrl` 和 `description` 用于自定义卡片。同一回复内重复的 ID 与版本只显示一次，其他回复仍可交付同一版本。

资源地址支持同源根相对路径和 HTTPS。相对路径按 UI 所在源打开。宿主应在打开、预览和下载时校验权限。请使用能长期解析到相应版本的地址，按访问请求签发短期链接。模型接收 `output` 中的业务结果，交付元数据由会话界面读取。

React 宿主可用 `turnDeliverableRenderer` 接收 `sessionId`、`turnId` 和该条回复的 `deliverables`。省略渲染器时使用原生卡，`onOpenHostDeliverable` 可接管宿主资源的打开动作。卡片与执行过程的折叠状态独立。参见 [React 集成](../integrations/react.md)。

## 写入、批准和取消

用户身份的非只读或未知副作用能力要求批准；service 身份不走此人类批准分支，但宿主仍必须授权。批准不是授权替代，也不是写入完成。对外写入使用稳定业务操作键、数据库唯一约束或供应商幂等键；超时/取消后先对账，不能盲重发。

## 多宿主

`AGENT_HOST_GATEWAYS_JSON` 是部署维护的 hostId → 网关配置，签名 JWT 的 hostId 选择已审核条目；不能让浏览器提交 URL 选择内部网络目标。单宿主可使用全局 URL/secret。

hostScope 是公开领域概念；传入运行认证时使用 `agentHostScope` JSON 字符串，最终转换为网关 identity.scope。项目不解释 scope 中业务字段，宿主负责维护其语义与授权。
