---
title: iframe 集成
description: 配置握手、来源校验、令牌续期与不丢失会话的嵌入方式。
---

# iframe 集成

将固定服务地址的 `/embed` 加入 iframe，等待 ready，再通过 postMessage 发送 configure。部署方必须在 `AGENT_EMBED_ALLOWED_ORIGINS` 配置可信宿主 origin；不允许通配来源。

## 握手示例

在 iframe 导航前安装监听器，避免漏掉 ready。configuration 包含 accessToken、expiresAt（ISO 日期）、serviceUrl、storageKey 和 profile `{ id, version }`；可带 runtimeConfig、runPolicy、clientContext、locale、theme。

<!-- example: embed.ts -->
```ts
import {
  AGENT_EMBED_CONTRACT_VERSION,
  parseAgentEmbedEvent,
  type AgentEmbedConfigureMessage,
} from "@oworker/open-agent-contracts/embed";

// iframe 的 src 由宿主设置为固定服务地址的 /embed。
export function connectAgentFrame(
  frame: HTMLIFrameElement,
  configuration: Omit<AgentEmbedConfigureMessage, "type" | "contractVersion" | "requestId">,
) {
  const origin = new URL(configuration.serviceUrl).origin;
  let current = configuration;
  let ready = false;
  const configure = () => frame.contentWindow?.postMessage({
    ...current, type: "agent.embed.configure",
    contractVersion: AGENT_EMBED_CONTRACT_VERSION,
    requestId: crypto.randomUUID(),
  } satisfies AgentEmbedConfigureMessage, origin);
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    const message = parseAgentEmbedEvent(event.data);
    if (!message) return;
    if (message.type === "agent.embed.ready") { ready = true; configure(); }
    if (message.type === "agent.embed.error") console.error(message.code, message.message);
  };
  window.addEventListener("message", onMessage);
  return {
    // 在收到 ready 前安装监听器；令牌刷新只更新配置，不更改 iframe key/src。
    refreshToken(accessToken: string, expiresAt: string) {
      current = { ...current, accessToken, expiresAt };
      if (ready) configure();
    },
    dispose() { window.removeEventListener("message", onMessage); },
  };
}
```
<!-- /example -->

设置示例配置：

```json
{
  "serviceUrl": "https://agent.example.invalid",
  "accessToken": "short-lived-host-jwt",
  "expiresAt": "2026-11-17T12:05:00.000Z",
  "storageKey": "project-assistant:account-scope",
  "profile": { "id": "general-purpose", "version": "0.1.0" },
  "locale": "zh-CN",
  "theme": "system"
}
```

日期和 token 都是占位值，运行时使用实际签发结果。UI 的 runtimeConfig 只是目录提示，不能替代 JWT 中授权配置。

## 消息契约

版本 `0.1.0`。宿主发送 `agent.embed.configure`；子页面发 ready、configured（回显 requestId）、error，以及 turn-started/completed/failed/cancelled 与 host-capability-completed。用 Contracts parser 校验，不假定所有 message 都可信。

必须同时检查 `event.origin` 与 `event.source`，发送时指定精确 targetOrigin。业务输出仍需服务端验证，不能把收到 capability-completed 当成新授权。

## 续期与切换身份

同一用户 token 刷新时复用 iframe DOM、src、storageKey 和 profile，只重新 configure。刷新不能通过随机 React key 强制重挂载，否则会丢失前端会话状态。切换账号/租户或配置身份时明确创建新作用域。

宿主自行在过期前续期，处理 configured/error 回执；签发端错误应可见，不要不断重建 iframe 掩盖。React 工具组件、welcome.icon 等不可序列化字段不属于 iframe 协议；需要深度 UI 扩展时使用 [React](react.md)。

## 部署检查

代理保留 referrer/origin 安全约定和 `frame-ancestors` 响应策略。检查 HTTPS、frame 允许来源、资源 CSP、流式响应未缓冲、身份续期不会重置会话、宿主卸载时移除 message 监听器。跨站 cookie 限制下仍使用明确 Bearer 身份，不依赖第三方匿名 cookie。
