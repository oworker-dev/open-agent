"use client";

import { useMemo } from "react";
import {
  AgentWorkspace,
  createHttpAgentMailbox,
  createHttpAgentThreadStorage,
} from "@oworker/open-agent-ui";
import type { AgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";
import "@oworker/open-agent-ui/styles.css";

export function ProjectAgent(props: {
  serviceUrl: string;
  storageKey: string;
  runtimeConfig: AgentRuntimeConfigSnapshot;
  getAccessToken: () => Promise<string>;
}) {
  const { serviceUrl, storageKey, runtimeConfig, getAccessToken } = props;
  const adapters = useMemo(() => ({
    client: { host: serviceUrl, auth: { bearer: getAccessToken } },
    threadStorage: createHttpAgentThreadStorage({
      endpoint: `${serviceUrl}/api/agent/thread-collections`, getAccessToken,
    }),
    mailbox: createHttpAgentMailbox({
      endpoint: `${serviceUrl}/api/agent/mailbox`,
      sessionEndpoint: `${serviceUrl}/api/agent/sessions`, getAccessToken,
    }),
  }), [serviceUrl, getAccessToken]);
  const model = runtimeConfig.models.find((item) => item.id === runtimeConfig.defaultModelId)!;
  return <AgentWorkspace
    {...adapters}
    agentName="general-agent"
    productName="项目助手"
    storageKey={storageKey}
    models={runtimeConfig.models}
    reasoningLevels={model.reasoningLevels}
    defaultPreferences={{ modelId: model.id, reasoning: model.defaultReasoning }}
    welcome={{ title: "今天要完成什么？", suggestions: ["梳理本周项目风险"] }}
  />;
}
