import {
  AGENT_THREAD_STORAGE_VERSION,
  eventIdentity,
  mergeThreadEventSnapshots,
  parseThreadCollection,
  type AgentThreadCollection,
  type AgentThreadStorage,
} from "./thread-storage.js";
import type { AgentThread, AgentTranscriptWindow } from "./contracts.js";

export type HttpAgentThreadStorageOptions = {
  readonly endpoint?: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly getAccessToken?: () => string | Promise<string>;
  readonly initialThreadId?: string;
  /** Abort a storage request instead of leaving the workspace in Loading forever. */
  readonly requestTimeoutMs?: number;
  /** Retry only idempotent GET reads after transient transport/status failures. */
  readonly readRetryLimit?: number;
};

const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
const MAX_REQUEST_TIMEOUT_MS = 120_000;
const DEFAULT_READ_RETRY_LIMIT = 2;
const MAX_READ_RETRY_LIMIT = 3;

export class AgentThreadStorageConflictError extends Error {
  readonly currentRevision?: number;
  readonly expectedRevision: number;

  constructor(
    expectedRevision: number,
    currentRevision?: number,
  ) {
    super("The Agent thread collection changed in another client.");
    this.name = "AgentThreadStorageConflictError";
    this.currentRevision = currentRevision;
    this.expectedRevision = expectedRevision;
  }
}

export class AgentThreadStorageHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AgentThreadStorageHttpError";
    this.status = status;
  }
}

export class AgentThreadStorageTimeoutError extends Error {
  constructor() {
    super("The Agent history response exceeded the read deadline.");
    this.name = "AgentThreadStorageTimeoutError";
  }
}

export function createHttpAgentThreadStorage(
  options: HttpAgentThreadStorageOptions,
): AgentThreadStorage {
  const endpoint = (options.endpoint ?? "/api/agent/thread-collections").replace(/\/$/, "");
  const fetchImplementation = options.fetch ?? globalThis.fetch;
  const requestTimeoutMs = boundedInteger(
    options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
    1_000,
    MAX_REQUEST_TIMEOUT_MS,
    "requestTimeoutMs",
  );
  const readRetryLimit = boundedInteger(
    options.readRetryLimit ?? DEFAULT_READ_RETRY_LIMIT,
    0,
    MAX_READ_RETRY_LIMIT,
    "readRetryLimit",
  );
  const revisions = new Map<string, number>();
  const baselines = new Map<string, AgentThreadCollection>();
  let preferredThreadId = options.initialThreadId;

  return {
    async load(storageKey) {
      const knownRevision = revisions.get(storageKey);
      const { response, body } = await request(
        fetchImplementation,
        options,
        collectionUrl(endpoint, storageKey, {
          ...(preferredThreadId ? { threadId: preferredThreadId } : {}),
          view: "index",
        }),
        {
          ...(knownRevision === undefined ? {} : { headers: { "if-none-match": `"${knownRevision}"` } }),
          requestTimeoutMs,
          readRetryLimit,
        },
        readCollectionResponse,
      );
      if (response.status === 304) {
        const cached = baselines.get(storageKey);
        if (cached && knownRevision !== undefined) return cached;
        throw new AgentThreadStorageHttpError(304, "The Agent thread index cache is unavailable.");
      }
      await requireOk(response);
      if (!body) throw new Error("Agent thread storage returned an empty collection response.");
      revisions.set(storageKey, body.revision);
      baselines.set(storageKey, baselineAfterIndex(baselines.get(storageKey), body.collection));
      return body.collection;
    },
    async loadThread(storageKey, threadId) {
      preferredThreadId = threadId;
      const { response, body } = await request(
        fetchImplementation,
        options,
        collectionUrl(endpoint, storageKey, { threadId }),
        { requestTimeoutMs, readRetryLimit },
        readThreadResponse,
      );
      await requireOk(response);
      if (!body) throw new Error("Agent thread storage returned an empty thread response.");
      if (!Number.isSafeInteger(body.revision) || (body.revision as number) < 0) {
        throw new Error("Agent thread storage returned an invalid revision.");
      }
      revisions.set(storageKey, body.revision as number);
      if (body.thread == null) return undefined;
      const parsedThread = parseThreadCollection({
        threads: [body.thread],
        version: AGENT_THREAD_STORAGE_VERSION,
      }).threads[0];
      // `hydration: "summary"` belongs only to collection indexes. A host
      // that accidentally echoes it from the single-thread endpoint must not
      // make AgentWorkspace request the same transcript forever.
      const hydrated = parsedThread ? withoutSummaryHydration(parsedThread) : undefined;
      if (hydrated) {
        const baseline = baselines.get(storageKey);
        baselines.set(storageKey, {
          ...(baseline?.activeThreadId ? { activeThreadId: baseline.activeThreadId } : {}),
          threads: [
            ...(baseline?.threads ?? []).filter((thread) => thread.id !== hydrated.id),
            hydrated,
          ],
          version: AGENT_THREAD_STORAGE_VERSION,
        });
      }
      return hydrated;
    },
    async loadThreadWindow(storageKey, threadId, windowOptions = {}) {
      preferredThreadId = threadId;
      const query: Record<string, string> = { compact: "1", eventWindow: "1", projection: "1", threadId };
      if (windowOptions.before !== undefined) query.eventBefore = String(windowOptions.before);
      if (windowOptions.limit !== undefined) query.eventLimit = String(windowOptions.limit);
      const { response, body } = await request(
        fetchImplementation,
        options,
        collectionUrl(endpoint, storageKey, query, windowOptions.inlineToolOutputs),
        { requestTimeoutMs, readRetryLimit, signal: windowOptions.signal },
        readThreadWindowResponse,
      );
      await requireOk(response);
      if (!body) throw new Error("Agent thread storage returned an empty transcript response.");
      if (!Number.isSafeInteger(body.revision) || (body.revision as number) < 0) {
        throw new Error("Agent thread storage returned an invalid revision.");
      }
      if (body.thread == null || !isTranscriptWindow(body.eventWindow)) return undefined;
      const parsedThread = parseThreadCollection({
        threads: [body.thread],
        version: AGENT_THREAD_STORAGE_VERSION,
      }).threads[0];
      if (!parsedThread) return undefined;
      const hydrated = withoutSummaryHydration(parsedThread);
      const baseline = baselines.get(storageKey);
      const baselineThread = baseline?.threads.find((thread) => thread.id === hydrated.id);
      const readingEarlier = windowOptions.before !== undefined;
      if (readingEarlier && (!baselineThread || baselineThread.session.sessionId !== hydrated.session.sessionId)) {
        return { thread: hydrated, window: body.eventWindow };
      }
      const baselineEvents = baselineThread?.events ?? [];
      baselines.set(storageKey, {
        ...(baseline?.activeThreadId ? { activeThreadId: baseline.activeThreadId } : {}),
        threads: [
          ...(baseline?.threads ?? []).filter((thread) => thread.id !== hydrated.id),
          {
            ...(readingEarlier && baselineThread ? baselineThread : { ...hydrated, transcriptWindow: body.eventWindow }),
            // Keep previously fetched pages in the optimistic baseline so a
            // metadata checkpoint never mistakes a prepend for a truncation.
            events: mergeThreadEventSnapshots(baselineEvents, hydrated.events),
          },
        ],
        version: AGENT_THREAD_STORAGE_VERSION,
      });
      if (!readingEarlier) revisions.set(storageKey, body.revision as number);
      return { thread: hydrated, window: body.eventWindow };
    },
    async loadToolOutput(storageKey, threadId, eventId, callId, signal) {
      const { response, body } = await request(
        fetchImplementation, options,
        collectionUrl(endpoint, storageKey, { view: "tool-output", threadId, callId, eventId }),
        { requestTimeoutMs, readRetryLimit, signal },
        async (response) => await response.json() as { output: unknown },
      );
      await requireOk(response);
      if (!body || !Object.hasOwn(body, "output")) throw new Error("The Agent tool result is unavailable.");
      return body;
    },
    async repairThread(storageKey, threadId) {
      preferredThreadId = threadId;
      const { response, body } = await request(
        fetchImplementation,
        options,
        repairCollectionUrl(endpoint, storageKey, { threadId }),
        {
          headers: { "content-type": "application/json" },
          method: "POST",
          requestTimeoutMs,
          readRetryLimit: 0,
        },
        readThreadResponse,
      );
      if (response.status === 404) return undefined;
      await requireOk(response);
      if (!body) throw new Error("Agent thread storage returned an empty repair response.");
      if (!Number.isSafeInteger(body.revision) || (body.revision as number) < 0) {
        throw new Error("Agent thread storage returned an invalid revision.");
      }
      revisions.set(storageKey, body.revision as number);
      if (body.thread == null) return undefined;
      const parsedThread = parseThreadCollection({
        threads: [body.thread],
        version: AGENT_THREAD_STORAGE_VERSION,
      }).threads[0];
      const hydrated = parsedThread ? withoutSummaryHydration(parsedThread) : undefined;
      if (hydrated) {
        const baseline = baselines.get(storageKey);
        baselines.set(storageKey, {
          ...(baseline?.activeThreadId ? { activeThreadId: baseline.activeThreadId } : {}),
          threads: [
            ...(baseline?.threads ?? []).filter((thread) => thread.id !== hydrated.id),
            hydrated,
          ],
          version: AGENT_THREAD_STORAGE_VERSION,
        });
      }
      return hydrated;
    },
    async save(storageKey, collection) {
      preferredThreadId = collection.activeThreadId;
      const expectedRevision = revisions.get(storageKey);
      const baseline = baselines.get(storageKey);
      if (expectedRevision === undefined || baseline === undefined) {
        throw new Error("Agent thread storage must be loaded before it can be saved.");
      }
      // Snapshot before the asynchronous request. Live stream ingestion uses
      // mutable buffers internally; a caller that keeps appending while this
      // save is in flight must not mutate the baseline associated with the
      // request body that was already sent.
      const savedCollection = snapshotCollection(collection);
      const patch = createCollectionPatch(baseline, savedCollection);
      if (savedCollection.threads.some((thread) => thread.transcriptWindow) &&
          patch.activeThreadId === (baseline.activeThreadId ?? null) &&
          patch.deletedThreadIds.length === 0 && patch.eventAppends.length === 0 &&
          patch.upsertThreads.length === 0) return;
      const { response } = await request(
        fetchImplementation,
        options,
        collectionUrl(endpoint, storageKey),
        {
          body: JSON.stringify(patch),
          headers: {
            "content-type": "application/json",
            "if-match": `"${expectedRevision}"`,
          },
          method: "PATCH",
          requestTimeoutMs,
          readRetryLimit: 0,
        },
      );
      if (response.status === 409) {
        throw new AgentThreadStorageConflictError(
          expectedRevision,
          revisionFromEtag(response.headers.get("etag")),
        );
      }
      await requireOk(response);
      revisions.set(storageKey, await readRevisionResponse(response));
      // The server stores stream events in the append-only event table. When a
      // reconnect exposes a reordered/shorter snapshot, the patch deliberately
      // appends only event identities that were not in the previous baseline;
      // keep those durable events in the next diff baseline as well. Setting
      // the raw (incomplete) browser snapshot here would cause every following
      // checkpoint to rediscover the same history as missing and could make a
      // later edit replace the wrong prefix.
      baselines.set(storageKey, baselineAfterPatch(baselines.get(storageKey) ?? baseline, savedCollection, patch));
    },
  };
}

function baselineAfterIndex(
  previous: AgentThreadCollection | undefined,
  index: AgentThreadCollection,
): AgentThreadCollection {
  if (!previous) return index;
  const previousThreads = new Map(previous.threads.map((thread) => [thread.id, thread]));
  return {
    ...(index.activeThreadId ? { activeThreadId: index.activeThreadId } : {}),
    threads: index.threads.map((thread) => {
      const prior = previousThreads.get(thread.id);
      if (
        thread.hydration !== "summary" ||
        !prior ||
        prior.hydration === "summary" ||
        !sameTranscriptCoordinates(prior, thread)
      ) return thread;
      // An index omits event payloads by design. When its durable transcript
      // coordinates are unchanged, retain the already-loaded event baseline
      // so conflict retry does not resend every visited thread window.
      return {
        ...thread,
        events: prior.events,
        hydration: undefined,
        ...(prior.transcriptWindow ? { transcriptWindow: prior.transcriptWindow } : {}),
      };
    }),
    version: index.version,
  };
}

function sameTranscriptCoordinates(left: AgentThread, right: AgentThread): boolean {
  return left.updatedAt === right.updatedAt &&
    left.revision === right.revision &&
    left.session.sessionId === right.session.sessionId &&
    left.session.streamIndex === right.session.streamIndex;
}

function snapshotCollection(collection: AgentThreadCollection): AgentThreadCollection {
  return {
    ...(collection.activeThreadId ? { activeThreadId: collection.activeThreadId } : {}),
    // Event payloads are immutable. Copy only the mutable ownership boundaries
    // so a hot stream cannot change this save's baseline without duplicating
    // large tool output and transcript strings every checkpoint.
    threads: collection.threads.map((thread) => ({
      ...thread,
      events: [...thread.events],
    })),
    version: collection.version,
  };
}

function baselineAfterPatch(
  previous: AgentThreadCollection,
  next: AgentThreadCollection,
  patch: ReturnType<typeof createCollectionPatch>,
): AgentThreadCollection {
  const appends = new Map(patch.eventAppends.map((entry) => [entry.threadId, entry]));
  const previousThreads = new Map(previous.threads.map((thread) => [thread.id, thread]));
  const deleted = new Set(patch.deletedThreadIds);
  return {
    ...(next.activeThreadId ? { activeThreadId: next.activeThreadId } : {}),
    threads: next.threads
      .filter((thread) => !deleted.has(thread.id))
      .map((thread) => {
        const prior = previousThreads.get(thread.id);
        if (!prior) return thread;
        const append = appends.get(thread.id);
        if (!append || append.events.length === 0) {
          return { ...thread, events: [...prior.events] };
        }
        if (append.replaceFrom === undefined) {
          return { ...thread, events: mergeThreadEventSnapshots(prior.events, append.events) };
        }
        // A replacement checkpoint carried the complete local transcript (or
        // a bounded window with an absolute cursor). The browser snapshot is
        // the best baseline for that operation; the server validates its
        // prefix before applying it.
        return thread;
      }),
    version: next.version,
  };
}

function withoutSummaryHydration(thread: AgentThread): AgentThread {
  const { hydration: _summaryMarker, ...hydrated } = thread;
  return hydrated;
}

function createCollectionPatch(
  baseline: AgentThreadCollection,
  collection: AgentThreadCollection,
): {
  readonly activeThreadId: string | null;
  readonly deletedThreadIds: readonly string[];
  readonly eventAppends: readonly {
    readonly events: AgentThreadCollection["threads"][number]["events"];
    readonly replaceFrom?: number;
    readonly threadId: string;
  }[];
  readonly upsertThreads: AgentThreadCollection["threads"];
  readonly version: number;
} {
  const previousThreads = new Map(baseline.threads.map((thread) => [thread.id, thread]));
  const nextIds = new Set(collection.threads.map((thread) => thread.id));
  const eventAppends: {
    readonly events: AgentThreadCollection["threads"][number]["events"];
    readonly replaceFrom?: number;
    readonly threadId: string;
  }[] = [];
  const upsertThreads = collection.threads.flatMap((thread) => {
    const previous = previousThreads.get(thread.id);
    if (!previous) return [withoutTranscriptWindow(thread)];
    // v27 facts are immutable. Checkpoint only unseen source positions;
    // reconnects and edits preserve the complete audit log. The store places
    // late recovery facts in source order inside its collection transaction.
    const previousIds = new Set(previous.events.map(eventIdentity));
    const unseen = mergeThreadEventSnapshots(previous.events, thread.events)
      .filter((event) => !previousIds.has(eventIdentity(event)));
    if (unseen.length > 0) eventAppends.push({ events: unseen, threadId: thread.id });
    const metadata = threadCheckpointMetadata(thread);
    if (thread.transcriptWindow && unseen.length === 0) {
      const priorMetadata = threadCheckpointMetadata(previous);
      const fields = new Set([...Object.keys(metadata), ...Object.keys(priorMetadata)]) as Set<keyof AgentThread>;
      if ([...fields].every((key) => JSON.stringify(metadata[key]) === JSON.stringify(priorMetadata[key]))) return [];
    }
    return [metadata];
  });
  return {
    activeThreadId: collection.activeThreadId ?? null,
    deletedThreadIds: baseline.threads.flatMap((thread) => nextIds.has(thread.id) ? [] : [thread.id]),
    eventAppends,
    upsertThreads,
    version: collection.version,
  };
}

function threadCheckpointMetadata(thread: AgentThread): AgentThread {
  return withoutTranscriptWindow({ ...thread, events: [], hydration: "summary" });
}

function withoutTranscriptWindow(thread: AgentThread): AgentThread {
  const { transcriptWindow: _derivedWindow, ...persisted } = thread;
  return persisted;
}

async function request<T = never>(
  fetchImplementation: typeof globalThis.fetch,
  options: HttpAgentThreadStorageOptions,
  url: string,
  init?: RequestInit & {
    readonly readRetryLimit?: number;
    readonly requestTimeoutMs?: number;
  },
  read?: (response: Response) => Promise<T>,
): Promise<{ readonly body?: T; readonly response: Response }> {
  const method = (init?.method ?? "GET").toUpperCase();
  const retryLimit = method === "GET"
    ? init?.readRetryLimit ?? options.readRetryLimit ?? DEFAULT_READ_RETRY_LIMIT
    : 0;
  const timeoutMs = init?.requestTimeoutMs ?? options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const accessToken = await resolveAccessToken(options.getAccessToken, timeoutMs);
  if (accessToken !== undefined && !accessToken.trim()) {
    throw new Error("Agent thread storage access token is empty.");
  }
  const { readRetryLimit: _readRetryLimit, requestTimeoutMs: _requestTimeoutMs, ...requestInit } = init ?? {};
  let attempt = 0;
  for (;;) {
    const callerSignal = requestInit.signal;
    callerSignal?.throwIfAborted();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new AgentThreadStorageTimeoutError()), timeoutMs);
    let delayHeader: string | undefined;
    try {
      const response = await fetchImplementation(url, {
        ...requestInit,
        credentials: "same-origin",
        headers: {
          ...requestInit.headers,
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        },
        signal: callerSignal ? AbortSignal.any([callerSignal, controller.signal]) : controller.signal,
      });
      if (attempt >= retryLimit || !isRetryableReadStatus(response.status)) {
        if (read && response.ok) return { body: await read(response), response };
        return { response };
      }
      await response.body?.cancel().catch(() => undefined);
      delayHeader = response.headers.get("retry-after") ?? undefined;
    } catch (error) {
      callerSignal?.throwIfAborted();
      const failure = controller.signal.aborted ? controller.signal.reason : error;
      if (attempt >= retryLimit || !isRetryableReadError(failure)) throw failure;
    } finally {
      clearTimeout(timeout);
    }
    attempt += 1;
    await sleepWithRetryAfter(delayHeader, attempt);
  }
}

async function resolveAccessToken(
  getter: HttpAgentThreadStorageOptions["getAccessToken"],
  timeoutMs: number,
): Promise<string | undefined> {
  if (!getter) return undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(getter),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Agent thread storage access token timed out.")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function boundedInteger(value: number, minimum: number, maximum: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer from ${minimum} to ${maximum}.`);
  }
  return value;
}

function isRetryableReadStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function isRetryableReadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  // A truncated chunked body can surface as TypeError in fetch implementations
  // or SyntaxError when response.json() sees an incomplete JSON document.
  return error instanceof AgentThreadStorageTimeoutError || error instanceof TypeError || error instanceof SyntaxError ||
    error.name === "AbortError" || error.name === "TimeoutError";
}

async function sleepWithRetryAfter(header: string | null | undefined, attempt: number): Promise<void> {
  const retryAfterSeconds = header ? Number(header) : NaN;
  const serverDelay = Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0
    ? Math.min(5_000, retryAfterSeconds * 1_000)
    : 0;
  const exponential = Math.min(2_000, 250 * 2 ** Math.max(0, attempt - 1));
  const delay = Math.max(serverDelay, exponential) + Math.floor(Math.random() * 100);
  await new Promise<void>((resolve) => setTimeout(resolve, delay));
}

async function requireOk(response: Response): Promise<void> {
  if (response.ok) return;
  let message = `Agent thread storage request failed with status ${response.status}.`;
  try {
    const body = await response.json() as { error?: unknown };
    if (typeof body.error === "string") message = body.error;
  } catch {
    // Preserve the status-based message when the server did not return JSON.
  }
  throw new AgentThreadStorageHttpError(response.status, message);
}

async function readRevisionResponse(response: Response): Promise<number> {
  const body = await response.json() as { revision?: unknown };
  if (!Number.isSafeInteger(body.revision) || (body.revision as number) < 0) {
    throw new Error("Agent thread storage returned an invalid revision.");
  }
  return body.revision as number;
}

type ThreadResponse = { revision?: unknown; thread?: unknown };
type ThreadWindowResponse = { eventWindow?: unknown; revision?: unknown; thread?: unknown };

async function readThreadResponse(response: Response): Promise<ThreadResponse> {
  return await response.json() as ThreadResponse;
}

async function readThreadWindowResponse(response: Response): Promise<ThreadWindowResponse> {
  return await response.json() as ThreadWindowResponse;
}

async function readCollectionResponse(response: Response): Promise<{
  readonly collection: AgentThreadCollection;
  readonly revision: number;
}> {
  const body = await response.json() as { collection?: unknown; revision?: unknown };
  if (!Number.isSafeInteger(body.revision) || (body.revision as number) < 0) {
    throw new Error("Agent thread storage returned an invalid revision.");
  }
  const collection = parseThreadCollection(body.collection);
  return { collection, revision: body.revision as number };
}

function isTranscriptWindow(value: unknown): value is AgentTranscriptWindow {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const startIndex = candidate.startIndex;
  const endIndex = candidate.endIndex;
  const total = candidate.total;
  return Number.isSafeInteger(startIndex) && (startIndex as number) >= 0 &&
    Number.isSafeInteger(endIndex) && (endIndex as number) >= (startIndex as number) &&
    Number.isSafeInteger(total) && (total as number) >= (endIndex as number) &&
    typeof candidate.hasMoreBefore === "boolean";
}

function collectionUrl(
  endpoint: string,
  storageKey: string,
  query?: Readonly<Record<string, string>>,
  inlineToolOutputs?: readonly string[],
): string {
  const url = `${endpoint}/${encodeURIComponent(storageKey)}`;
  if (!query) return url;
  const search = new URLSearchParams(query);
  for (const name of inlineToolOutputs ?? []) search.append("inlineToolOutput", name);
  return `${url}?${search.toString()}`;
}

function repairCollectionUrl(
  endpoint: string,
  storageKey: string,
  query?: Readonly<Record<string, string>>,
): string {
  const url = `${endpoint}/${encodeURIComponent(storageKey)}/repair`;
  if (!query) return url;
  const search = new URLSearchParams(query);
  return `${url}?${search.toString()}`;
}

function revisionFromEtag(value: string | null): number | undefined {
  const match = value ? /^(?:W\/)?"(\d+)"$/.exec(value.trim()) : undefined;
  const revision = match?.[1] ? Number(match[1]) : undefined;
  return Number.isSafeInteger(revision) ? revision : undefined;
}
