import type { AgentExtensionRef, AgentRunLimits, JsonValue } from "./agent-run.js";
export declare const AGENT_RUNTIME_CONFIG_CONTRACT_VERSION: "0.1.0";
export declare const AGENT_REASONING_LEVELS: readonly ["none", "low", "medium", "high", "xhigh", "max"];
export type AgentReasoningLevel = (typeof AGENT_REASONING_LEVELS)[number];
export type AgentRuntimeModel = {
    readonly id: string;
    readonly providerModelId: string;
    readonly label: string;
    readonly contextWindowTokens: number;
    readonly maxOutputTokens: number;
    readonly reasoningLevels: readonly AgentReasoningLevel[];
    readonly defaultReasoning: AgentReasoningLevel;
};
/**
 * Framework session limits published by a host. Token lifetime limits may be
 * explicitly disabled with `false`; this maps directly to Eve's
 * uncapped-session semantics and is distinct from an omitted field.
 */
export type AgentRuntimeLimits = Omit<AgentRunLimits, "maxInputTokens" | "maxOutputTokens"> & {
    readonly maxInputTokens?: number | false;
    readonly maxOutputTokens?: number | false;
};
export type AgentRuntimeProfile = {
    readonly id: string;
    readonly version: string;
    readonly label: string;
    readonly outputMode: "json" | "text";
    readonly instructions?: string;
    readonly allowedSkills: readonly AgentExtensionRef[];
    readonly defaultSkills: readonly AgentExtensionRef[];
    readonly allowedMcpConnections: readonly AgentExtensionRef[];
    readonly defaultMcpConnections: readonly AgentExtensionRef[];
    /** Optional compiled-tool allowlist. Omitted preserves the deployment default. */
    readonly allowedTools?: readonly string[];
    /** Tools selected by default for sessions using this profile. */
    readonly defaultTools?: readonly string[];
};
/**
 * A JSON-safe representation of one file in a host-provided Skill package.
 * Text is the common path for Markdown, references, and scripts. Binary
 * assets use explicit base64 so the runtime never guesses an encoding.
 */
export type AgentRuntimeSkillFile = string | {
    readonly encoding: "base64";
    readonly data: string;
};
/** Immutable, server-stored package in the authenticated host/tenant namespace. */
export type AgentRuntimeSkillReference = {
    readonly sha256: string;
};
export type AgentRuntimeSkillPackage = {
    readonly markdown: string;
    readonly files?: Readonly<Record<string, AgentRuntimeSkillFile>>;
    readonly license?: string;
    readonly metadata?: Readonly<Record<string, string>>;
};
/**
 * Host-published extension metadata. Skill content is an explicitly bounded
 * procedure package; credentials and opaque provider secrets are never valid
 * in this contract.
 */
export type AgentRuntimeExtension = AgentExtensionRef & {
    readonly kind: "mcp" | "skill";
    readonly label: string;
    readonly description: string;
    readonly skill?: AgentRuntimeSkillPackage;
    readonly skillRef?: AgentRuntimeSkillReference;
    readonly mcp?: {
        readonly endpoint: string;
        readonly authProvider?: string;
    };
};
/**
 * A credential-free, versioned execution snapshot supplied by the standalone
 * deployment or an authenticated integrator. Existing durable sessions pin the
 * exact snapshot; changing a Host default never mutates an active session.
 */
export type AgentRuntimeConfigSnapshot = {
    readonly contractVersion: typeof AGENT_RUNTIME_CONFIG_CONTRACT_VERSION;
    readonly id: string;
    readonly version: string;
    readonly defaultModelId: string;
    readonly models: readonly AgentRuntimeModel[];
    readonly profile: AgentRuntimeProfile;
    readonly compaction: {
        readonly thresholdPercent: number;
    };
    readonly limits: AgentRuntimeLimits;
    readonly extensions?: readonly AgentRuntimeExtension[];
    readonly metadata?: Readonly<Record<string, JsonValue>>;
};
export declare function parseAgentRuntimeConfigSnapshot(value: unknown): AgentRuntimeConfigSnapshot;
export declare function parseAgentRuntimeSkillReference(value: unknown): AgentRuntimeSkillReference;
/** Published packages have separate bounds; the inline JWT allowance stays small. */
export declare const AGENT_STORED_SKILL_LIMITS: {
    readonly packageBytes: number;
    readonly fileBytes: number;
    readonly fileCount: 1024;
    readonly requestBytes: number;
};
export declare function parseAgentRuntimeSkillPackage(value: unknown, storage?: "inline" | "stored"): AgentRuntimeSkillPackage;
//# sourceMappingURL=runtime-config.d.ts.map