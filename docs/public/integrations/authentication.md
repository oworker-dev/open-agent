---
title: 身份、令牌与权限
description: 从服务端签发短期 Host JWT，按租户、主体和接口范围授权。
---

# 身份、令牌与权限

宿主登录与 Open Agent 身份是两层。先在宿主验证登录状态、租户成员关系和项目权限，再由宿主服务端签发短期 Host JWT。不能让浏览器自行传入一个 tenantId 就得到对应权限。

## 服务配置与 Claims

部署设置 `AGENT_HOST_JWT_SECRET`（至少 32 字符）、`AGENT_HOST_JWT_ISSUER`、`AGENT_HOST_JWT_AUDIENCE`。认证实现支持 HS256/HS384/HS512，但当前生产 doctor 仅接受 HS256，受支持的生产部署请使用 HS256。两端算法必须一致；默认时钟容差 30 秒，可设为 0–300 秒。

| Claim | 约定 |
| --- | --- |
| `iss`、`aud`、`sub`、`exp` | 匹配服务配置、稳定主体、短有效期 |
| `tenantId` | 必填，来自已验证的租户关系 |
| `actorType` | `user` 或 `service`，省略为 user |
| `scope` | 空格分隔或字符串数组，授予产品 HTTP 接口权限 |
| `agentRuntimeConfigRef` | 可选，后端注册得到的短版本引用，要求签名的 `hostId` |
| `agentRuntimeConfig` | 可选，内联无凭据配置快照，与短引用互斥 |
| `agentRunPolicy` | 可选，JSON 字符串，进一步约束本轮执行能力 |
| `hostId`、`agentHostScope` | 可选，选择部署侧 Host 网关并传递签名业务作用域 |

主体内部包含 issuer 前缀，owner 校验同时考虑 tenant、principal 与主体类型。不要用一个共享 service token 代替所有终端用户。

## 服务端签发示例

<!-- example: auth.ts -->
```ts
import { createHmac } from "node:crypto";
import type { AgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";

// 仅在宿主服务端使用。参数必须来自已经验证过的登录身份和租户成员关系。
export function issueAgentToken(input: {
  secret: string; issuer: string; audience: string;
  userId: string; tenantId: string; scopes: readonly string[];
  runtimeConfig: AgentRuntimeConfigSnapshot;
}) {
  if (input.secret.trim().length < 32) throw new Error("JWT secret too short");
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const payload = {
    iss: input.issuer, aud: input.audience, sub: input.userId,
    iat: now, exp: now + 300, tenantId: input.tenantId, actorType: "user",
    scope: input.scopes.join(" "),
    agentRuntimeConfig: JSON.stringify(input.runtimeConfig),
  };
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}`;
  const signature = createHmac("sha256", input.secret.trim()).update(body).digest("base64url");
  return { accessToken: `${body}.${signature}`, expiresAt: new Date((now + 300) * 1000).toISOString() };
}
```
<!-- /example -->

参数必须来自宿主的可信服务端配置。例子不提供登录接口，也不替代租户授权；成熟宿主可使用已有 JWT 库实现相同 Claims。服务收到 JWT 后仍会校验签名、issuer、audience、有效期和租户。

## 接口 Scope

| Scope | 允许 |
| --- | --- |
| `agent:runs` | Headless Run 创建、查询、事件、回答与取消 |
| `agent:sessions:read` | 会话历史 |
| `agent:sessions:write` | 会话追加与停止 |
| `agent:sessions:configure` | 请求为已拥有的根会话应用注册版本，或更新内联会话的预算与模型窗口 |
| `agent:runtime-configs:write` | 在签名身份对应的宿主与租户下注册配置，授予宿主后端 |
| `agent:sessions:delete` | 删除会话及清理流程 |
| `agent:mailbox:read` / `agent:mailbox:write` | mailbox 查询 / 接纳、取消、重试 |
| `agent:approvals:read` | 待批准记录 |
| `agent:subagents:read` / `agent:subagents:write` | 子代理读取 / 控制 |
| `asset:read` / `asset:write` | 资产读取 / 上传删除 |
| `agent.extensions.manage` | 租户扩展管理；注意使用点号 |

原生 Eve channel 校验身份与会话归属，其协议不等于以上产品路由；Thread Collection 当前做 Host JWT owner 校验，没有额外的专用 scope。不要从这里推导不存在的 `agent:*` 通配授权。精确端点见 [HTTP 参考](../reference/http.md)。

需要发送较大的宿主配置时，先由后端提交配置 JSON 到注册接口。签发会话令牌时带上同一 `hostId`、`tenantId` 和返回的 `agentRuntimeConfigRef`，省略示例里的 `agentRuntimeConfig`。注册权限只需授予发布配置的后端令牌。完整请求和已有会话的切换说明见 [注册宿主配置](../reference/http.md#注册宿主配置)。

## 轮换与失效

`getAccessToken` / `auth.bearer` 回调每次请求读取最新短期令牌。同一身份刷新 token 保持客户端、React key、storageKey、session cursor 稳定；账号或租户改变则新建作用域。401 时刷新凭据后重新读取状态；不要无条件重放业务写入。

iframe 同样通过重新 configure 刷新令牌，见 [iframe](embed.md)。standalone 的匿名 owner cookie 只是独立演示的隔离标识，不是宿主 SSO 或生产用户管理。

## 跨源部署

推荐同源反向代理，统一转发 `/eve/v1/` 和所需 `/api/` 路径。跨源时由网关显式允许可信 origin、Authorization、Content-Type、If-Match/If-None-Match 等头，并暴露 ETag 等所需响应头。iframe 的 `frame-ancestors` 白名单不等于 HTTP CORS 白名单。不得把带令牌的请求重定向到不可信地址。
