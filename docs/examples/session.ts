import { createEveAgentSessionClient } from "@oworker/open-agent-client/eve-session";
import type { AgentSessionCursor } from "@oworker/open-agent-contracts/agent-session";

export async function converse(input: {
  baseUrl: string;
  getAccessToken: () => Promise<string>;
  savedCursor?: AgentSessionCursor;
  saveCursor: (cursor: AgentSessionCursor) => Promise<void>;
}) {
  const client = createEveAgentSessionClient(input);
  const session = client.session(input.savedCursor);
  const turn = await session.send("请先概述这个项目需要哪些资料。");
  for await (const event of turn) {
    // UI 应按 position / callId 合并投影，不能把每个事件当成一条消息。
    console.log(event.type, event.position);
  }
  const result = await turn.result();
  await input.saveCursor(session.cursor);
  if (result.status === "waiting") {
    const question = result.inputRequests.find((item) => item.status === "open");
    if (question) {
      // 实际 UI 收集用户答案后再发送，不能自动替用户批准。
      return { session, question };
    }
  }
  return { session, result };
}
