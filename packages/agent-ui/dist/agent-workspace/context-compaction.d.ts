import type { SessionStreamEvent } from "eve/client";
import type { DisplayEveMessage } from "./turn-presentation.js";
type CompactionSettlement = Extract<SessionStreamEvent, {
    type: "context.settled";
}>;
export type ContextCompaction = {
    readonly id: string;
    status: CompactionSettlement["data"]["outcome"] | "running";
};
export declare function placeContextCompactions(events: readonly SessionStreamEvent[], messages: readonly DisplayEveMessage[]): {
    beforeUser: Map<string, ContextCompaction[]>;
    afterUser: Map<string, ContextCompaction[]>;
    beforeReply: Map<string, ContextCompaction[]>;
    tail: ContextCompaction[];
};
export {};
//# sourceMappingURL=context-compaction.d.ts.map