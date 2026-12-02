import type { AgentToolRendererProps, AgentToolRenderers } from "@oworker/open-agent-ui";

function HostOperation({ part, defaultContent }: AgentToolRendererProps) {
  if (part.interaction) return defaultContent;
  return <section aria-label="宿主操作">
    <strong>{part.label} · {part.state}</strong>
    <pre>{part.state === "streaming"
      ? part.inputText
      : JSON.stringify(part.error ?? part.output ?? part.input, null, 2)}</pre>
  </section>;
}

export const toolRenderers: AgentToolRenderers = { host_invoke: HostOperation };
