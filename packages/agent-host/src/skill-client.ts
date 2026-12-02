import { lstat, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  AGENT_STORED_SKILL_LIMITS,
  parseAgentRuntimeSkillPackage,
  parseAgentRuntimeSkillReference,
  type AgentRuntimeSkillFile,
  type AgentRuntimeSkillPackage,
  type AgentRuntimeSkillReference,
} from "@oworker/open-agent-contracts/runtime-config";

export type AgentSkillClientOptions = {
  readonly baseUrl: string;
  /** Server-only token with agent.extensions.manage, signed hostId and tenantId. */
  readonly token: string | (() => string | Promise<string>);
  readonly fetch?: typeof globalThis.fetch;
};

export function createAgentSkillClient(options: AgentSkillClientOptions) {
  const baseUrl = new URL(options.baseUrl.endsWith("/") ? options.baseUrl : `${options.baseUrl}/`);
  if (!["http:", "https:"].includes(baseUrl.protocol) || baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
    throw new Error("The Skill service URL must be an HTTP(S) URL without credentials, query or fragment.");
  }
  async function request(path: string, init: RequestInit) {
    const token = typeof options.token === "function" ? await options.token() : options.token;
    const timeout = AbortSignal.timeout(120_000);
    const response = await (options.fetch ?? globalThis.fetch)(new URL(path, baseUrl), {
      ...init,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
      redirect: "error",
    });
    const payload = await response.json().catch(() => undefined) as { ok?: boolean; skillRef?: unknown; code?: string; errorId?: string } | undefined;
    if (!response.ok || payload?.ok !== true) throw new AgentSkillHttpError(response.status, payload?.code, payload?.errorId);
    return payload;
  }
  return {
    /** Package bytes are sent once to the service, never through the session JWT. */
    async publish(skill: AgentRuntimeSkillPackage, requestOptions?: { readonly signal?: AbortSignal }): Promise<AgentRuntimeSkillReference> {
      const body = JSON.stringify(parseAgentRuntimeSkillPackage(skill, "stored"));
      if (Buffer.byteLength(body) > AGENT_STORED_SKILL_LIMITS.requestBytes) throw new Error("Encoded Skill exceeds the upload limit.");
      return parseAgentRuntimeSkillReference((await request("api/agent/skills", { method: "POST", body, signal: requestOptions?.signal })).skillRef);
    },
    async inspect(reference: AgentRuntimeSkillReference, requestOptions?: { readonly signal?: AbortSignal }): Promise<{ readonly status: "available"; readonly skillRef: AgentRuntimeSkillReference }> {
      const { sha256 } = parseAgentRuntimeSkillReference(reference);
      const payload = await request(`api/agent/skills/${sha256}`, { method: "GET", signal: requestOptions?.signal });
      return { status: "available", skillRef: parseAgentRuntimeSkillReference(payload.skillRef) };
    },
  };
}

export class AgentSkillHttpError extends Error {
  constructor(readonly status: number, readonly code?: string, readonly errorId?: string) {
    super(`Skill service returned HTTP ${status}${code ? ` (${code})` : ""}.`);
    this.name = "AgentSkillHttpError";
  }
}

/** Read a reviewed standard Skill directory. Reject links, special files and oversized packages. */
export async function readAgentSkillDirectory(directory: string): Promise<AgentRuntimeSkillPackage> {
  const files: Record<string, AgentRuntimeSkillFile> = Object.create(null);
  let markdown: string | undefined;
  let total = 0;
  let count = 0;
  // Retain a text file's UTF-8 BOM so publishing preserves supporting bytes exactly.
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  async function visit(relative: string): Promise<void> {
    const path = join(directory, relative);
    const info = await lstat(path);
    if (info.isSymbolicLink()) throw new Error("Skill directories must not contain symbolic links.");
    if (info.isDirectory()) {
      for (const entry of await readdir(path)) await visit(relative ? `${relative}/${entry}` : entry);
      return;
    }
    if (!info.isFile()) throw new Error("Skill packages may contain only regular files.");
    count++;
    total += info.size;
    if (count > AGENT_STORED_SKILL_LIMITS.fileCount + 1 || info.size > AGENT_STORED_SKILL_LIMITS.fileBytes || total > AGENT_STORED_SKILL_LIMITS.packageBytes) {
      throw new Error("Skill directory exceeds its publication limits.");
    }
    const bytes = await readFile(path);
    if (bytes.byteLength !== info.size) throw new Error("Skill files changed during publication; retry from a stable directory.");
    if (relative === "SKILL.md") { markdown = decoder.decode(bytes); return; }
    try { files[relative] = decoder.decode(bytes); }
    catch { files[relative] = { encoding: "base64", data: bytes.toString("base64") }; }
  }
  await visit("");
  if (!markdown) throw new Error("A standard Skill directory must contain SKILL.md.");
  return parseAgentRuntimeSkillPackage({ markdown, files }, "stored");
}
