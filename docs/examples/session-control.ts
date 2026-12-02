import { createAgentSessionControlClient } from "@oworker/open-agent-client/session-control";
import type { AgentSessionSteerRequest } from "@oworker/open-agent-contracts/agent-session";

export async function steerActiveTurn(input: {
  baseUrl: string;
  getAccessToken: () => Promise<string>;
  sessionId: string;
  expectedTurnId: string;
  operationId: string;
  clientMessageId: string;
  preferences: AgentSessionSteerRequest["preferences"];
}) {
  const control = createAgentSessionControlClient(input);
  const receipt = await control.steer(input.sessionId, {
    // 从权威会话快照或事件取得当前 turnId。
    expectedTurnId: input.expectedTurnId,
    // 在宿主创建业务操作时生成并保存；重试同一请求继续使用原 id 与内容。
    operationId: input.operationId,
    clientMessageId: input.clientMessageId,
    message: "请先处理最高优先级问题。",
    // 从发布的 Runtime Config 和当前选择取得完整快照。
    preferences: input.preferences,
  });
  // queued 仅表示耐久入队，模型使用以权威消费事件为准。
  return receipt;
}
