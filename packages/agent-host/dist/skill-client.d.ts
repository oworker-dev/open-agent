import { type AgentRuntimeSkillPackage, type AgentRuntimeSkillReference } from "@oworker/open-agent-contracts/runtime-config";
export type AgentSkillClientOptions = {
    readonly baseUrl: string;
    /** Server-only token with agent.extensions.manage, signed hostId and tenantId. */
    readonly token: string | (() => string | Promise<string>);
    readonly fetch?: typeof globalThis.fetch;
};
export declare function createAgentSkillClient(options: AgentSkillClientOptions): {
    /** Package bytes are sent once to the service, never through the session JWT. */
    publish(skill: AgentRuntimeSkillPackage, requestOptions?: {
        readonly signal?: AbortSignal;
    }): Promise<AgentRuntimeSkillReference>;
    inspect(reference: AgentRuntimeSkillReference, requestOptions?: {
        readonly signal?: AbortSignal;
    }): Promise<{
        readonly status: "available";
        readonly skillRef: AgentRuntimeSkillReference;
    }>;
};
export declare class AgentSkillHttpError extends Error {
    readonly status: number;
    readonly code?: string | undefined;
    readonly errorId?: string | undefined;
    constructor(status: number, code?: string | undefined, errorId?: string | undefined);
}
/** Read a reviewed standard Skill directory. Reject links, special files and oversized packages. */
export declare function readAgentSkillDirectory(directory: string): Promise<AgentRuntimeSkillPackage>;
//# sourceMappingURL=skill-client.d.ts.map