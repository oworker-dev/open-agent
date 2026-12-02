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
