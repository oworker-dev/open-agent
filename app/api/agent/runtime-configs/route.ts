import { registerHostRuntimeConfig } from "@/server/http/runtime-config-routes";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  return registerHostRuntimeConfig(request);
}
