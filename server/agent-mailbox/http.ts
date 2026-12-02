import type { AgentRuntimeConfigSnapshot } from "../../lib/agent-runtime-config.ts";
import { isBoundedAgentClientContext } from "@oworker/open-agent-contracts/client-context";
import {
  findAgentRuntimeModel,
  isAgentReasoningLevelForModel,
} from "../../lib/agent-runtime-config.ts";
import type { AgentMailboxItem } from "../data/agent-mailbox-store.ts";
import { createSessionConfigurationStore, usesRegisteredRuntimeConfig } from "../data/session-configuration-store.ts";
import type {
  AgentSessionOwner,
  AgentSessionOwnershipStore,
} from "../data/session-ownership-store.ts";
import { enqueueAgentMailboxMessage } from "./service.ts";
import type { AgentMailboxStore } from "../data/agent-mailbox-store.ts";
import type { SessionAuthContext } from "eve/context";

const MAX_REQUEST_BYTES = 128 * 1024;

export async function enqueueAgentMailboxHttpRequest(options: {
  readonly callerAuth?: SessionAuthContext;
  readonly owner: AgentSessionOwner;
  readonly ownershipStore?: AgentSessionOwnershipStore;
  readonly request: Request;
  readonly runtimeConfig: AgentRuntimeConfigSnapshot;
  readonly setCookie?: string;
  readonly store: AgentMailboxStore;
}): Promise<Response> {
  const contentLength = Number(options.request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return problem(413, "mailbox_request_too_large", "The mailbox request exceeds 128 KiB.", options.setCookie);
  }
  let value: unknown;
  try {
    value = await options.request.json();
  } catch {
    return problem(400, "invalid_json", "The mailbox request must be valid JSON.", options.setCookie);
  }
  const row = options.callerAuth?.authenticator === "host-jwt" && isRecord(value) && validText(value.sessionId)
    ? await createSessionConfigurationStore()?.read(value.sessionId, options.owner) : undefined;
  if (row?.runtime_config_host_id && row.runtime_config_host_id !== options.callerAuth?.attributes.hostId) {
    return problem(404, "agent_session_not_found", "The Agent session was not found.", options.setCookie);
  }
  const parsed = parseEnqueueRequest(value, usesRegisteredRuntimeConfig(row) ? undefined : options.runtimeConfig);
  if (!parsed.ok) {
    return problem(400, "mailbox_request_invalid", parsed.error, options.setCookie);
  }

  try {
    let result = await enqueueAgentMailboxMessage({
      ...parsed.value,
      ...(options.callerAuth ? { callerAuth: options.callerAuth } : {}),
      owner: options.owner,
      store: options.store,
    });
    if (result.status === "missing-session" && options.ownershipStore) {
      const ownership = await options.ownershipStore.waitForOwnership(
        parsed.value.sessionId,
        options.owner,
      );
      if (ownership === "owned") {
        result = await enqueueAgentMailboxMessage({
          ...parsed.value,
          ...(options.callerAuth ? { callerAuth: options.callerAuth } : {}),
          owner: options.owner,
          store: options.store,
        });
      } else if (ownership === "forbidden") {
        result = { status: "forbidden" };
      }
    }
    if (result.status === "missing-session") {
      return problem(404, "mailbox_session_not_found", "The Agent session was not found.", options.setCookie);
    }
    if (result.status === "forbidden") {
      return problem(403, "mailbox_session_forbidden", "This principal does not own the Agent session.", options.setCookie);
    }
    if (result.status === "full") {
      return problem(429, "mailbox_full", "This Agent session already has five pending messages.", options.setCookie);
    }
    if (result.status === "conflict") {
      return problem(409, "mailbox_idempotency_conflict", "This client message id was used for another payload.", options.setCookie);
    }
    if (result.status === "unsupported-edit") {
      return problem(409, "mailbox_steered_message_not_editable", "A steered message has no independent edit checkpoint. Send a new message instead.", options.setCookie);
    }
    if (!("item" in result)) {
      return problem(500, "mailbox_state_invalid", "The mailbox returned an invalid state.", options.setCookie);
    }
    return mailboxResponse(result.item, result.status, options.setCookie);
  } catch (error) {
    return problem(
      400,
      "mailbox_request_invalid",
      error instanceof Error ? error.message : "The mailbox request is invalid.",
      options.setCookie,
    );
  }
}

function parseEnqueueRequest(
  value: unknown,
  config: AgentRuntimeConfigSnapshot | undefined,
): { readonly ok: false; readonly error: string } | {
  readonly ok: true;
  readonly value: Parameters<typeof enqueueAgentMailboxMessage>[0] extends infer T
    ? Omit<T, "owner" | "store">
    : never;
} {
  if (!isRecord(value)) return { error: "The mailbox request must be an object.", ok: false };
  if (!validText(value.clientMessageId) || !validText(value.sessionId)) {
    return { error: "clientMessageId and sessionId are required.", ok: false };
  }
  if (!isRecord(value.preferences)) {
    return { error: "A validated Agent preference snapshot is required.", ok: false };
  }
  const clientContext = parseClientContext(value.clientContext);
  if (value.clientContext !== undefined && !clientContext) {
    return { error: "The mailbox client context is invalid.", ok: false };
  }
  const operationKind = value.operationKind;
  if (value.operationId !== undefined && !validText(value.operationId)) {
    return { error: "operationId must be a non-empty string.", ok: false };
  }
  if (value.expectedTurnId !== undefined && !validText(value.expectedTurnId)) {
    return { error: "expectedTurnId must be a non-empty string.", ok: false };
  }
  if (value.beforeTurnId !== undefined && !validText(value.beforeTurnId)) {
    return { error: "beforeTurnId must be a non-empty string.", ok: false };
  }
  if (operationKind !== undefined && operationKind !== "send" && operationKind !== "steer" && operationKind !== "edit" && operationKind !== "respond") {
    return { error: "operationKind must be send, steer, edit, or respond.", ok: false };
  }
  if (value.operationId !== undefined && operationKind === undefined) {
    return { error: "operationKind is required when operationId is provided.", ok: false };
  }
  if (operationKind === "steer" && !validText(value.expectedTurnId)) {
    return { error: "expectedTurnId is required for a steering operation.", ok: false };
  }
  if (operationKind === "edit" && !validText(value.beforeTurnId)) {
    return { error: "beforeTurnId is required for an edit operation.", ok: false };
  }
  const inputResponses = parseInputResponses(value.inputResponses);
  if (operationKind === "respond") {
    if (!inputResponses || value.message !== undefined) {
      return { error: "A respond operation requires inputResponses and cannot contain message.", ok: false };
    }
  } else if (!validText(value.message) || value.inputResponses !== undefined) {
    return { error: "A message operation requires message and cannot contain inputResponses.", ok: false };
  }
  const modelId = value.preferences.modelId;
  const reasoning = value.preferences.reasoning;
  const executionMode = value.preferences.executionMode;
  if (
    !validText(modelId) || modelId.length > 160 ||
    !validText(reasoning) || reasoning.length > 16 ||
    executionMode !== "automation" && executionMode !== "cautious" && executionMode !== "standard"
  ) return { error: "The Agent preference snapshot is invalid.", ok: false };
  if (config) {
    const model = findAgentRuntimeModel(config, modelId);
    if (!model || !isAgentReasoningLevelForModel(model, reasoning)) {
      return { error: "The selected Agent model or reasoning level is not published.", ok: false };
    }
  }
  return {
    ok: true,
    value: {
      clientMessageId: value.clientMessageId,
      ...(validText(value.beforeTurnId) ? { beforeTurnId: value.beforeTurnId } : {}),
      ...(clientContext ? { clientContext } : {}),
      ...(validText(value.operationId) ? { operationId: value.operationId } : {}),
      ...(validText(value.expectedTurnId) ? { expectedTurnId: value.expectedTurnId } : {}),
      ...(operationKind
        ? { operationKind }
        : {}),
      ...(inputResponses ? { inputResponses } : { message: value.message as string }),
      preferences: { executionMode, modelId, reasoning },
      sessionId: value.sessionId,
    },
  };
}

function parseInputResponses(value: unknown): readonly import("eve/events").Answer[] | undefined {
  if (!Array.isArray(value) || value.length < 1 || value.length > 16) return undefined;
  const responses: import("eve/events").Answer[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !validText(entry.interactionId)) return undefined;
    const optionId = validText(entry.optionId) ? entry.optionId : undefined;
    const text = validText(entry.text) ? entry.text : undefined;
    if (!optionId && !text) return undefined;
    responses.push({
      ...(optionId ? { optionId } : {}),
      interactionId: entry.interactionId,
      ...(text ? { text } : {}),
    });
  }
  return responses;
}

function parseClientContext(value: unknown): readonly string[] | undefined {
  if (value === undefined) return undefined;
  return isBoundedAgentClientContext(value) ? value : undefined;
}

function mailboxResponse(
  item: AgentMailboxItem,
  disposition: "created" | "replay",
  setCookie?: string,
): Response {
  return Response.json(
    {
      disposition,
      item: {
        clientMessageId: item.clientMessageId,
        ...(item.payload.operation?.beforeTurnId
          ? { beforeTurnId: item.payload.operation.beforeTurnId }
          : {}),
        itemId: item.itemId,
        ...(item.payload.operation?.expectedTurnId
          ? { expectedTurnId: item.payload.operation.expectedTurnId }
          : {}),
        ...(item.payload.operation?.kind ? { operationKind: item.payload.operation.kind } : {}),
        ...(item.payload.operation?.operationId
          ? { operationId: item.payload.operation.operationId }
          : {}),
        status: item.status,
      },
      ok: true,
    },
    {
      headers: {
        "cache-control": "no-store",
        ...(setCookie ? { "set-cookie": setCookie } : {}),
      },
      status: disposition === "created" ? 202 : 200,
    },
  );
}

function problem(status: number, code: string, error: string, setCookie?: string): Response {
  return Response.json(
    { code, error, ok: false },
    {
      headers: {
        "cache-control": "no-store",
        ...(setCookie ? { "set-cookie": setCookie } : {}),
      },
      status,
    },
  );
}

function validText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
