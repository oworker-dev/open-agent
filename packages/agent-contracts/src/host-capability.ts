import type { JsonValue } from "./agent-run.js";

export const AGENT_HOST_CAPABILITY_CONTRACT_VERSION = "0.1.0-draft" as const;

export type AgentHostCapabilitySideEffect = "none" | "project-write" | "external";

export type AgentHostCapabilityDescriptor = {
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, JsonValue>>;
  readonly requiredPermissions: readonly string[];
  readonly sideEffect: AgentHostCapabilitySideEffect;
};

export type AgentHostCapabilitiesResponse = {
  readonly contractVersion: typeof AGENT_HOST_CAPABILITY_CONTRACT_VERSION;
  readonly capabilities: readonly AgentHostCapabilityDescriptor[];
};

export type AgentHostCapabilityInvokeRequest = {
  readonly capability: string;
  readonly input: Readonly<Record<string, JsonValue>>;
  readonly runId: string;
  readonly sessionId: string;
  readonly correlationId?: string;
};

export type AgentHostCapabilityInvokeResponse = {
  readonly contractVersion: typeof AGENT_HOST_CAPABILITY_CONTRACT_VERSION;
  readonly capability: string;
  readonly output: JsonValue;
  readonly deliverables?: readonly AgentHostDeliverable[];
};

/** A versioned result owned and served by the authenticated host. */
export type AgentHostDeliverable = {
  readonly id: string;
  readonly title: string;
  readonly mediaType: string;
  readonly url: string;
  readonly version?: string;
  readonly description?: string;
  readonly thumbnailUrl?: string;
  readonly downloadUrl?: string;
};

export function parseAgentHostDeliverables(value: unknown): readonly AgentHostDeliverable[] | undefined {
  if (!Array.isArray(value) || !value.length || value.length > 24) return undefined;
  const items: AgentHostDeliverable[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return undefined;
    const id = boundedText(item.id, 240);
    const title = boundedText(item.title, 255);
    const mediaType = boundedText(item.mediaType, 127);
    const url = resourceUrl(item.url);
    const version = boundedText(item.version, 120);
    const description = boundedText(item.description, 500);
    const thumbnailUrl = resourceUrl(item.thumbnailUrl);
    const downloadUrl = resourceUrl(item.downloadUrl);
    if (!id || !title || !mediaType || !/^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/u.test(mediaType) || !url ||
        (item.version !== undefined && !version) || (item.description !== undefined && !description) ||
        (item.thumbnailUrl !== undefined && !thumbnailUrl) || (item.downloadUrl !== undefined && !downloadUrl)) {
      return undefined;
    }
    items.push({
      id, title, mediaType, url,
      ...(version ? { version } : {}),
      ...(description ? { description } : {}),
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      ...(downloadUrl ? { downloadUrl } : {}),
    });
  }
  return items;
}

function boundedText(value: unknown, maximum: number): string | undefined {
  return typeof value === "string" && value.length <= maximum && value.trim() ? value.trim() : undefined;
}

function resourceUrl(value: unknown): string | undefined {
  const url = boundedText(value, 1024);
  if (!url || /[\\\s\u0000-\u001f\u007f]/u.test(url)) return undefined;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) return url;
  } catch {
    return undefined;
  }
}
