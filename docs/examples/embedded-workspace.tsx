"use client";
import { useRef } from "react";
import { AgentWorkspace, type AgentWorkspaceHandle, type AgentApprovalRendererProps } from "@oworker/open-agent-ui";

function ApprovalSummary({ request, defaultContent }: AgentApprovalRendererProps) {
  if (request.toolName !== "host_invoke") return defaultContent;
  // Use host-owned presentation data to summarize the exact requested operation.
  return <div><strong>请确认业务操作</strong><p>{request.prompt}</p></div>;
}

export function EmbeddedWorkspace(props: Omit<Parameters<typeof AgentWorkspace>[0], "ref">) {
  const workspace = useRef<AgentWorkspaceHandle>(null);
  return <div style={{ height: 600, display: "flex", flexDirection: "column" }}>
    <nav><button onClick={() => workspace.current?.createThread()}>新建会话</button></nav>
    <div style={{ flex: 1, minHeight: 0 }}>
      <AgentWorkspace {...props} ref={workspace}
        layout={{ height: "container", sidebar: "hidden" }}
        composerPlaceholder="描述你的运营目标"
        approvalRenderer={ApprovalSummary}
        hostSlots={{ ...props.hostSlots, threadHeaderStart: <span>运营助手</span> }} />
    </div>
  </div>;
}
