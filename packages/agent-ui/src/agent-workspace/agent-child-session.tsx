"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { conversationOf, type SessionStreamEvent } from "eve/client";
import { activeTurn, session as sessionState, waiting } from "eve/events";
import { AgentThreadView } from "./agent-thread.js";
import { AgentHistoryLoading } from "./history-loading.js";
import { attachAgentSession, createAgentSession } from "./agent-client.js";
import type {
  AgentModelOption,
  AgentPromptMenuItem,
  AgentSessionDeliverable,
  AgentThread,
  AgentThreadPatch,
  AgentThreadPreferences,
  AgentWorkspaceClientConfig,
  AgentWorkspaceMailbox,
} from "./contracts.js";
import type { AgentLocale } from "./i18n.js";
import { AGENT_THREAD_STORAGE_VERSION, appendThreadEventIndexed, compactThreadEvents, eventIdentity, hasThreadEventCheckpoint, mergeTranscriptWindows, threadEventCursor, type AgentThreadCollection, type AgentThreadStorage } from "./thread-storage.js";

/**
 * Child sessions intentionally use the same thread controller and assistant-ui
 * surface as root sessions. The parent workspace owns navigation only; it must
 * not replay a child stream with a separate read-only renderer.
 */
export function AgentChildSessionView({
  client,
  commands,
  locale,
  mailbox,
  mentions,
  models,
  onEvent,
  onOpenDeliverable,
  onOpenSubagent,
  onStorageError,
  preferences,
  providerReady = true,
  readOnly = false,
  reasoningLevels,
  sessionId,
  storageKey,
  threadStorage,
}: {
  readonly client?: AgentWorkspaceClientConfig;
  readonly commands: readonly AgentPromptMenuItem[];
  readonly locale: AgentLocale;
  readonly mailbox?: AgentWorkspaceMailbox;
  readonly mentions: readonly AgentPromptMenuItem[];
  readonly models: readonly AgentModelOption[];
  readonly onEvent?: (event: SessionStreamEvent) => void;
  readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
  readonly onOpenSubagent?: (sessionId: string) => void;
  readonly onStorageError?: (error: unknown) => void;
  readonly preferences: AgentThreadPreferences;
  readonly providerReady?: boolean;
  readonly readOnly?: boolean;
  readonly reasoningLevels: readonly string[];
  readonly sessionId: string;
  /** Optional host storage for client-only child state such as queued follow-ups. */
  readonly storageKey?: string;
  readonly threadStorage?: AgentThreadStorage;
}) {
  const [thread, setThread] = useState<AgentThread>();
  const [loadError, setLoadError] = useState<string>();
  const [historyLoading, setHistoryLoading] = useState(false);
  const [following, setFollowing] = useState(false);
  const [followError, setFollowError] = useState<string>();
  const threadRef = useRef(thread);
  threadRef.current = thread;
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const followController = useRef<AbortController | undefined>(undefined);
  const pendingPersistRef = useRef<AgentThread | undefined>(undefined);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const childStorageKey = storageKey ? `${storageKey}:subagent:${sessionId}` : undefined;

  const flushPersistedChild = useCallback(() => {
    const next = pendingPersistRef.current;
    if (!next || !childStorageKey || !threadStorage) return;
    pendingPersistRef.current = undefined;
    const boundedStorage = Boolean(threadStorage.loadThreadWindow);
    const persisted: AgentThread = {
      ...next,
      // Persist event deltas through the append-only HTTP storage adapter. It
      // sends only the new suffix while retaining the full transcript in the
      // event table for bounded hydration on the next open.
      ...(boundedStorage ? { events: [...next.events], hydration: undefined as undefined, session: { ...next.session } } : {
        // Browser-only/custom legacy stores intentionally retain the old
        // summary behavior. Eve remains authoritative there and localStorage
        // must never receive an unbounded transcript copy.
        events: [],
        hydration: "summary" as const,
        session: { streamIndex: 0 },
      }),
      updatedAt: Date.now(),
    };
    const collection: AgentThreadCollection = {
      activeThreadId: sessionId,
      threads: [persisted],
      version: AGENT_THREAD_STORAGE_VERSION,
    };
    void Promise.resolve(threadStorage.save(childStorageKey, collection)).catch((error: unknown) => onStorageError?.(error));
  }, [childStorageKey, onStorageError, threadStorage]);

  const schedulePersistedChild = useCallback((next: AgentThread) => {
    if (!childStorageKey || !threadStorage) return;
    pendingPersistRef.current = next;
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    persistTimerRef.current = setTimeout(() => {
      persistTimerRef.current = undefined;
      flushPersistedChild();
    }, 120);
  }, [childStorageKey, flushPersistedChild, threadStorage]);

  const handleThreadChange = useCallback((patch: AgentThreadPatch) => {
    const current = threadRef.current;
    if (!current) return;
    const next = { ...current, ...patch, updatedAt: patch.updatedAt ?? Date.now() };
    // Recovery can be requested in the same callback, before React commits.
    threadRef.current = next;
    setThread(next);
    // The storage adapter coalesces checkpoints into append-only PATCHes.
    if (Object.keys(patch).some((key) => key !== "updatedAt")) schedulePersistedChild(next);
  }, [schedulePersistedChild]);

  const followChild = useCallback((initial: AgentThread) => {
    followController.current?.abort();
    const controller = new AbortController();
    followController.current = controller;
    setFollowing(true);
    setFollowError(undefined);
    const connection = createAgentSession(client, () => preferencesRef.current, initial.session);
    const session = attachAgentSession(connection, connection.initialSession)!;
    const events = [...initial.events];
    const ids = new Set(events.map(eventIdentity));
    let cursor = initial.session.streamIndex;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = (settled = false) => {
      if (controller.signal.aborted) return;
      if (timer) clearTimeout(timer);
      timer = undefined;
      setThread((current) => {
        if (!current || current.id !== initial.id) return current;
        const next: AgentThread = {
          ...current,
          // Earlier pages can load while recovery is running. Keep that prefix.
          events: compactThreadEvents([...current.events, ...events]),
          session: { sessionId, streamIndex: cursor },
          status: statusFromEvents(events),
          ...(settled && cursor !== initial.session.streamIndex ? { revision: (current.revision ?? 0) + 1 } : {}),
          updatedAt: Date.now(),
        };
        threadRef.current = next;
        schedulePersistedChild(next);
        return next;
      });
    };
    void (async () => {
      try {
        const read = async (follow: boolean) => {
          for await (const event of session.stream({ follow, startIndex: cursor, signal: controller.signal })) {
            if (controller.signal.aborted) return;
            const eventCursor = threadEventCursor(event);
            if (eventCursor !== undefined) cursor = Math.max(cursor, eventCursor);
            appendThreadEventIndexed(events, ids, event);
            onEvent?.(event);
            if (follow && isChildSnapshotBoundary(event)) break;
            if (!timer) timer = setTimeout(() => flush(), 50);
          }
        };
        // A persisted waiting boundary can precede later resumed work. Catch
        // up to the current tail before deciding whether to follow live events.
        await read(false);
        if (!controller.signal.aborted && (!events.length || !isChildSnapshotBoundary(events.at(-1)!))) await read(true);
        flush(true);
      } catch (error) {
        if (!controller.signal.aborted) {
          flush(true);
          setFollowError(error instanceof Error ? error.message : "The sub-agent stream could not be recovered.");
        }
      } finally {
        if (timer) clearTimeout(timer);
        if (followController.current === controller && !controller.signal.aborted) setFollowing(false);
      }
    })();
  }, [client, onEvent, schedulePersistedChild, sessionId]);

  useEffect(() => {
    let disposed = false;
    const controller = new AbortController();
    setThread(undefined);
    setLoadError(undefined);
    setHistoryLoading(false);
    setFollowing(false);
    setFollowError(undefined);
    const preferences = preferencesRef.current;
    const connection = createAgentSession(client, preferences, { sessionId, streamIndex: 0 });
    const session = attachAgentSession(connection, connection.initialSession);
    if (!session) {
      setLoadError("The sub-agent session is unavailable.");
      return () => controller.abort();
    }
    void (async () => {
      try {
        // Prefer the host's bounded transcript window. Eve snapshot() always
        // reads from index zero and becomes an unbounded browser payload for
        // long-running children. Recovery below starts at the absolute end
        // cursor; attaching useEveAgent alone does not subscribe to a stream.
        let storedThread: AgentThread | undefined;
        let storedWindow: AgentThread["transcriptWindow"];
        if (childStorageKey && threadStorage?.loadThreadWindow) {
          const windowed = await threadStorage.loadThreadWindow(childStorageKey, sessionId);
          storedThread = windowed?.thread;
          storedWindow = windowed?.window;
          // A brand-new child has no metadata row yet. Initialize the HTTP
          // storage baseline with its empty collection so the first event
          // checkpoint can create the row instead of failing with a missing
          // optimistic revision.
          if (!windowed && threadStorage.load) {
            const emptyCollection = await threadStorage.load(childStorageKey);
            storedThread = emptyCollection.threads.find((candidate) => candidate.id === sessionId);
          }
        } else if (childStorageKey && threadStorage) {
          const storedCollection = await threadStorage.load(childStorageKey);
          storedThread = storedCollection.threads.find((candidate) => candidate.id === sessionId);
        }
        const checkpoint = storedThread && storedWindow
          ? { ...storedThread, transcriptWindow: storedWindow }
          : undefined;
        const recovered = checkpoint && hasThreadEventCheckpoint(checkpoint)
          ? checkpoint
          : await session.snapshot({ signal: controller.signal });
        if (disposed) return;
        const childDefaults = storedThread?.preferences ?? preferences;
        const reusedWindow = recovered === checkpoint ? storedWindow : undefined;
        const hydratedThread: AgentThread = {
          ...createChildThread(sessionId, preferences),
          ...(storedThread ? persistedChildControls(storedThread) : {}),
          events: recovered.events,
          id: sessionId,
          preferences: childDefaults,
          ...(reusedWindow ? { transcriptWindow: reusedWindow } : {}),
          session: { ...recovered.session, sessionId },
          status: statusFromEvents(recovered.events),
          updatedAt: Date.now(),
        };
        setThread(hydratedThread);
        threadRef.current = hydratedThread;
        const lastEvent = recovered.events.at(-1);
        if (reusedWindow || !lastEvent || !isChildSnapshotBoundary(lastEvent)) followChild(hydratedThread);
        if (!reusedWindow) schedulePersistedChild(hydratedThread);
      } catch (error: unknown) {
        if (disposed || controller.signal.aborted) return;
        setLoadError(error instanceof Error ? error.message : "The sub-agent history could not be loaded.");
      }
    })();
    return () => {
      disposed = true;
      controller.abort();
      followController.current?.abort();
    };
  }, [childStorageKey, client, followChild, schedulePersistedChild, sessionId, threadStorage]);

  useEffect(() => () => {
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    persistTimerRef.current = undefined;
    flushPersistedChild();
  }, [flushPersistedChild]);

  useEffect(() => {
    setThread((current) => current && current.id === sessionId
      ? { ...current, preferences, updatedAt: Date.now() }
      : current);
  }, [preferences, sessionId]);

  const loadEarlier = useCallback(async () => {
    const current = thread;
    const window = current?.transcriptWindow;
    if (
      !current || !window?.hasMoreBefore || !childStorageKey ||
      !threadStorage?.loadThreadWindow || historyLoading
    ) return;
    setHistoryLoading(true);
    try {
      const loaded = await threadStorage.loadThreadWindow(childStorageKey, sessionId, {
        before: window.startIndex,
      });
      if (!loaded) return;
      setThread((latest) => {
        if (!latest) return latest;
        const latestWindow = latest.transcriptWindow ?? window;
        return {
          ...latest,
          events: compactThreadEvents([...loaded.thread.events, ...latest.events]),
          transcriptWindow: mergeTranscriptWindows(latestWindow, loaded.window),
          updatedAt: Date.now(),
        };
      });
    } catch (error: unknown) {
      onStorageError?.(error);
    } finally {
      setHistoryLoading(false);
    }
  }, [childStorageKey, historyLoading, onStorageError, sessionId, thread, threadStorage]);

  const recoverChild = useCallback(() => {
    if (threadRef.current) followChild(threadRef.current);
  }, [followChild]);

  if (loadError) {
    return <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-sm text-destructive" role="alert">{loadError}</div>;
  }
  if (!thread) {
    return <AgentHistoryLoading locale={locale} />;
  }

  return (
    <AgentThreadView
      client={client}
      commands={commands}
      draftStorageKey={`open-agent:child-draft:${sessionId}`}
      locale={locale}
      mailbox={mailbox}
      mentions={mentions}
      models={models}
      onChange={handleThreadChange}
      onEvent={onEvent}
      onOpenDeliverable={onOpenDeliverable}
      onOpenSubagent={onOpenSubagent}
      onRecoveryNeeded={recoverChild}
      onRetryRecovery={recoverChild}
      isRecovering={following}
      recoveryError={followError}
      providerReady={providerReady}
      readOnly={readOnly}
      reasoningLevels={reasoningLevels}
      thread={thread}
      key={`${thread.id}:${thread.revision ?? 0}`}
      historyHasMore={thread.transcriptWindow?.hasMoreBefore === true}
      historyLoading={historyLoading}
      onLoadEarlier={loadEarlier}
    />
  );
}

function persistedChildControls(thread: AgentThread): Pick<AgentThread,
  "closedInputRequestIds" | "preferences" | "queuedTurns"
> & Partial<Pick<AgentThread,
  "draftRestore" | "interruptedTurns" | "pendingTurn" | "retainedContext"
>> {
  return {
    closedInputRequestIds: thread.closedInputRequestIds,
    ...(thread.draftRestore ? { draftRestore: thread.draftRestore } : {}),
    ...(thread.interruptedTurns ? { interruptedTurns: thread.interruptedTurns } : {}),
    ...(thread.pendingTurn ? { pendingTurn: thread.pendingTurn } : {}),
    preferences: thread.preferences,
    ...(thread.retainedContext ? { retainedContext: thread.retainedContext } : {}),
    queuedTurns: thread.queuedTurns,
  };
}

function isChildSnapshotBoundary(event: SessionStreamEvent): boolean {
  return event.type === "turn.settled" || event.type === "session.ended" || event.type === "delivery.settled";
}

function createChildThread(sessionId: string, preferences: AgentThreadPreferences): AgentThread {
  const now = Date.now();
  return {
    createdAt: now,
    closedInputRequestIds: [],
    events: [],
    id: sessionId,
    preferences,
    queuedTurns: [],
    session: { sessionId, streamIndex: 0 },
    status: "ready",
    title: "Sub-agent",
    updatedAt: now,
  };
}

function statusFromEvents(events: readonly SessionStreamEvent[]): AgentThread["status"] {
  const view = conversationOf(events).view;
  const currentSession = sessionState(view);
  if (currentSession.status === "ended") return currentSession.outcome === "failed" ? "error" : "ready";
  const turn = activeTurn(view);
  if (!turn) return "ready";
  if (waiting(view, turn.turnId)) return "waiting";
  return "streaming";
}
