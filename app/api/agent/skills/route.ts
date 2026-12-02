import { publishAgentSkill } from "@/server/http/agent-skill-routes";
export const runtime = "nodejs";
export async function POST(request: Request): Promise<Response> {
  return publishAgentSkill(request);
}
