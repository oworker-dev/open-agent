"use client";
import { createContext, type ComponentType } from "react";
import type { AgentApprovalRendererProps, AgentWorkspaceHostSlots } from "./contracts.js";

export const AgentHostPresentationContext = createContext<{
  readonly composerPlaceholder?: string;
  readonly approvalRenderer?: ComponentType<AgentApprovalRendererProps>;
  readonly composerAttachment?: AgentWorkspaceHostSlots["composerAttachment"];
  readonly composerModel?: AgentWorkspaceHostSlots["composerModel"];
  readonly loadToolOutput?: (eventId: string, callId: string, signal: AbortSignal) => Promise<{ readonly output: unknown }>;
}>({});
