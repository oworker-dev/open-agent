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
