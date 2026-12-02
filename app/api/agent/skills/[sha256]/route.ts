import { inspectAgentSkill } from "@/server/http/agent-skill-routes";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ sha256: string }> }): Promise<Response> {
  return inspectAgentSkill(request, (await context.params).sha256);
}
