import type { JsonValue } from "./agent-run.js";
export declare const AGENT_HOST_CAPABILITY_CONTRACT_VERSION: "0.1.0-draft";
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
export declare function parseAgentHostDeliverables(value: unknown): readonly AgentHostDeliverable[] | undefined;
//# sourceMappingURL=host-capability.d.ts.map