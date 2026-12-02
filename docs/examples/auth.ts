import { createHmac } from "node:crypto";
import type { AgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";

// 仅在宿主服务端使用。参数必须来自已经验证过的登录身份和租户成员关系。
export function issueAgentToken(input: {
  secret: string; issuer: string; audience: string;
  userId: string; tenantId: string; scopes: readonly string[];
  runtimeConfig: AgentRuntimeConfigSnapshot;
}) {
  if (input.secret.trim().length < 32) throw new Error("JWT secret too short");
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const payload = {
    iss: input.issuer, aud: input.audience, sub: input.userId,
    iat: now, exp: now + 300, tenantId: input.tenantId, actorType: "user",
    scope: input.scopes.join(" "),
    agentRuntimeConfig: JSON.stringify(input.runtimeConfig),
  };
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}`;
  const signature = createHmac("sha256", input.secret.trim()).update(body).digest("base64url");
  return { accessToken: `${body}.${signature}`, expiresAt: new Date((now + 300) * 1000).toISOString() };
}
