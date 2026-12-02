import type { Pool, PoolClient } from "pg";
import { eventIdentity, isThreadEvent } from "@oworker/open-agent-ui/agent-workspace";
import {
  getAgentDatabasePool,
  quoteIdentifier,
  readAgentDatabaseConfig,
  type AgentDatabaseConfig,
} from "./agent-database.ts";

export type StoredThreadCollection<TCollection> = {
  readonly collection: TCollection;
  readonly revision: number;
};

export type StoredThread<TThread = unknown> = {
  readonly thread: TThread;
  readonly revision: number;
};

/** A bounded, ordered slice of the append-only transcript. Indexes are
 * collection-event indexes (zero-based, end exclusive), not an arbitrary
 * retention limit and not the Eve runtime cursor. */
export type StoredThreadWindow<TThread = unknown> = StoredThread<TThread> & {
  readonly window: {
    readonly compacted?: boolean;
    readonly endIndex: number;
    readonly hasMoreBefore: boolean;
    readonly startIndex: number;
    readonly total: number;
  };
};

export type ThreadWindowOptions = {
  readonly before?: number;
  readonly compact?: boolean;
  readonly limit?: number;
  readonly bounded?: boolean;
  readonly inlineToolOutputs?: readonly string[];
};

type IndexedHistoryEvent = readonly [index: number, event: Record<string, unknown>];
const HISTORY_WINDOW_BYTES = 112 * 1024;
const EAGER_TOOL_OUTPUT_BYTES = 8 * 1024;
const DEFERRED_TOOL_DETAIL = "__openAgentDeferredToolOutput";

export type ThreadCollectionWriteResult<TCollection> =
  | { readonly record: StoredThreadCollection<TCollection>; readonly status: "saved" }
  | { readonly currentRevision: number; readonly status: "conflict" };

/**
 * Raised when a client attempts to replace an existing transcript with a
 * snapshot that cannot be proven to be the durable prefix. Callers should
 * surface this as a retryable client error; the existing event log is left
 * untouched.
 */
export class UnsafeThreadTranscriptReplacementError extends Error {
  constructor(message = "The thread transcript is incomplete; reload it before editing.") {
    super(message);
    this.name = "UnsafeThreadTranscriptReplacementError";
  }
}

/** The transport-neutral shape used by the HTTP thread PATCH contract. */
export type ThreadCollectionPatchRecord = {
  /** Undefined preserves the stored selection; null explicitly clears it. */
  readonly activeThreadId?: string | null;
  readonly deletedThreadIds: readonly string[];
  readonly eventAppends: readonly {
    readonly events: readonly unknown[];
    readonly replaceFrom?: number;
    readonly threadId: string;
  }[];
  readonly upsertThreads: readonly Record<string, unknown>[];
};

export interface AgentThreadCollectionStore<TCollection = unknown> {
  load(
    tenantId: string,
    principalId: string,
    storageKey: string,
  ): Promise<StoredThreadCollection<TCollection> | undefined>;
  /** Reads only the collection revision. Used to answer conditional GETs
   * without materializing the thread index when the caller is already current. */
  readRevision?(
    tenantId: string,
    principalId: string,
    storageKey: string,
  ): Promise<number | undefined>;
  /** Reads only thread metadata for the sidebar; event payloads stay in Postgres. */
  loadIndex?(
    tenantId: string,
    principalId: string,
    storageKey: string,
  ): Promise<StoredThreadCollection<TCollection> | undefined>;
  /** Reads one bounded tail window for legacy callers. Older pages are loaded
   * through loadThreadWindow; this method must never aggregate an unbounded
   * event log into one JSON response. The returned thread carries its
   * transcriptWindow marker when more history exists. */
  loadThread?(
    tenantId: string,
    principalId: string,
    storageKey: string,
    threadId: string,
  ): Promise<StoredThread | undefined>;
  /** Reads one bounded transcript window without materializing older events. */
  loadThreadWindow?(
    tenantId: string,
    principalId: string,
    storageKey: string,
    threadId: string,
    options?: ThreadWindowOptions,
  ): Promise<StoredThreadWindow | undefined>;
  loadToolOutput?(
    tenantId: string, principalId: string, storageKey: string, threadId: string,
    eventId: string, callId: string,
  ): Promise<{ readonly output: unknown } | undefined>;
  /** Applies normal append-only stream checkpoints without loading history. */
  patch?(
    tenantId: string,
    principalId: string,
    storageKey: string,
    expectedRevision: number,
    patch: ThreadCollectionPatchRecord,
  ): Promise<ThreadCollectionWriteResult<TCollection>>;
  save(
    tenantId: string,
    principalId: string,
    storageKey: string,
    expectedRevision: number,
    collection: TCollection,
  ): Promise<ThreadCollectionWriteResult<TCollection>>;
}

export function createPostgresThreadCollectionStore<TCollection = unknown>(
  config: AgentDatabaseConfig,
  pool: Pool = getAgentDatabasePool(config),
): AgentThreadCollectionStore<TCollection> {
  const table = `${quoteIdentifier(config.schema)}."agent_thread_collections"`;
  const eventTable = `${quoteIdentifier(config.schema)}."agent_thread_events"`;
  return postgresThreadCollectionStore<TCollection>(pool, table, eventTable);
}

export function createPostgresThreadCollectionStoreFromEnvironment<TCollection = unknown>(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): AgentThreadCollectionStore<TCollection> | undefined {
  const config = readAgentDatabaseConfig(environment);
  return config ? createPostgresThreadCollectionStore<TCollection>(config) : undefined;
}

function postgresThreadCollectionStore<TCollection>(
  pool: Pool,
  table: string,
  eventTable: string,
): AgentThreadCollectionStore<TCollection> {
  const load = async (
    tenantId: string,
    principalId: string,
    storageKey: string,
  ): Promise<StoredThreadCollection<TCollection> | undefined> => {
    assertScope(tenantId, principalId, storageKey);
    const result = await pool.query<{ collection: TCollection; revision: string }>(
      `select collection, revision::text
         from ${table}
        where tenant_id = $1 and principal_id = $2 and storage_key = $3`,
      [tenantId, principalId, storageKey],
    );
    const row = result.rows[0];
    return row
      ? { collection: row.collection, revision: parseRevision(row.revision) }
      : undefined;
  };

  const loadIndex = async (
    tenantId: string,
    principalId: string,
    storageKey: string,
  ): Promise<StoredThreadCollection<TCollection> | undefined> => {
    assertScope(tenantId, principalId, storageKey);
    const result = await pool.query<{ collection: TCollection; revision: string }>(
      `select jsonb_build_object(
                'activeThreadId', collection->'activeThreadId',
                'threads', coalesce((
                  select jsonb_agg(jsonb_build_object(
                    'closedInputRequestIds', '[]'::jsonb,
                    'createdAt', thread->'createdAt',
                    'events', '[]'::jsonb,
                    'hydration', 'summary',
                    'id', thread->'id',
                    'inputResponseSubmissions', thread->'inputResponseSubmissions',
                    'pendingTurn', thread->'pendingTurn',
                    'preferences', thread->'preferences',
                    'queuedTurns', coalesce(thread->'queuedTurns', '[]'::jsonb),
                    'revision', thread->'revision',
                    'session', thread->'session',
                    'status', thread->'status',
                    'transcriptCoverage', thread->'transcriptCoverage',
                    'title', thread->'title',
                    'updatedAt', thread->'updatedAt'
                  ) order by coalesce((thread->>'updatedAt')::double precision, 0) desc)
                  from jsonb_array_elements(coalesce(collection->'threads', '[]'::jsonb)) as thread
                ), '[]'::jsonb),
                'version', coalesce(collection->'version', '2'::jsonb)
              ) as collection,
              revision::text
         from ${table}
        where tenant_id = $1 and principal_id = $2 and storage_key = $3`,
      [tenantId, principalId, storageKey],
    );
    const row = result.rows[0];
    return row
      ? { collection: row.collection, revision: parseRevision(row.revision) }
      : undefined;
  };

  const loadThread = async (
    tenantId: string,
    principalId: string,
    storageKey: string,
    threadId: string,
  ): Promise<StoredThread | undefined> => {
    const bounded = await loadThreadWindow(tenantId, principalId, storageKey, threadId, { limit: 256 });
    return bounded
      ? {
          revision: bounded.revision,
          thread: isRecordValue(bounded.thread)
            ? { ...bounded.thread, transcriptWindow: bounded.window }
            : bounded.thread,
        }
      : undefined;
  };

  const loadThreadWindow = async (
    tenantId: string,
    principalId: string,
    storageKey: string,
    threadId: string,
    options: ThreadWindowOptions = {},
  ): Promise<StoredThreadWindow | undefined> => {
    assertScope(tenantId, principalId, storageKey);
    assertText(threadId, "threadId", 200);
    const limit = boundedWindowInteger(options.limit, 256, 1, 1_000, "limit");
    const before = options.before === undefined
      ? undefined
      : boundedWindowInteger(options.before, 0, 0, Number.MAX_SAFE_INTEGER, "before");
    const preserveTurn = options.compact && (options.bounded || before === undefined);
    // The bounds are computed in the same SQL snapshot as the selected rows.
    // This keeps pagination monotonic when a live turn appends events between
    // requests and avoids jsonb_agg over the whole transcript.
    const result = await pool.query<{
      compacted?: boolean;
      end_index: string;
      revision: string;
      start_index: string;
      thread: unknown;
      total: string;
      history_events: IndexedHistoryEvent[];
      history_admissions?: IndexedHistoryEvent[] | null;
      required_turn_index?: string | null;
    }>(
      `with target as (
       select
           (thread - 'events' - 'hydration' - 'transcriptWindow') as metadata,
           thread->'events' as legacy_events,
           collection_row.revision::text as revision
           from ${table} collection_row,
                lateral jsonb_array_elements(coalesce(collection_row.collection->'threads', '[]'::jsonb)) as thread
          where collection_row.tenant_id = $1
            and collection_row.principal_id = $2
            and collection_row.storage_key = $3
            and thread->>'id' = $4
          limit 1
       ), counts as (
         select coalesce((
           select max(event_index) + 1
             from ${eventTable}
            where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4
         ), jsonb_array_length(coalesce(target.legacy_events, '[]'::jsonb)), 0)::text as total
           from target
       )${options.compact ? `, ${compactTranscriptWindowSql(eventTable)}` : ""}, bounds as (
         select
           total,
           least(total::bigint, coalesce($5::bigint, total::bigint)) as end_index,
           greatest(0::bigint, least(total::bigint, coalesce($5::bigint, total::bigint)) - $6::bigint) as start_index
           from counts
       ), page_tail as (
         ${options.compact ? `
         select candidate.event_index, entry.event
           from compact_events candidate
           join ${eventTable} entry on entry.event_index = candidate.event_index
            and entry.tenant_id = $1 and entry.principal_id = $2 and entry.storage_key = $3 and entry.thread_id = $4,
                bounds, compact_coverage
          where compact_coverage.valid and candidate.event_index < bounds.end_index
          order by candidate.event_index desc
          limit $6
         ` : `
         select entry.event_index, entry.event
           from ${eventTable} entry, bounds
          where entry.tenant_id = $1 and entry.principal_id = $2
            and entry.storage_key = $3 and entry.thread_id = $4
            and entry.event_index >= bounds.start_index and entry.event_index < bounds.end_index
          order by entry.event_index asc
          limit $6
         `}
       ), tail_bounds as (
         select bounds.total, bounds.end_index,
           ${options.compact ? `case when compact_coverage.valid
             then case when (select count(*) from page_tail) >= $6
                       then (select min(event_index) from page_tail) else 0 end
             else bounds.start_index end` : "bounds.start_index"} as start_index
           ${options.compact ? ", compact_coverage.valid as compacted" : ""}
           from bounds ${options.compact ? "cross join compact_coverage" : ""}
       )${preserveTurn ? `, ${turnHistoryWindowSql(eventTable)}` : ""}
       select
         target.metadata as thread,
         coalesce((
             select jsonb_agg(jsonb_build_array(windowed.event_index, windowed.event) order by windowed.event_index asc)
               from ${preserveTurn ? "turn_page" : "page_tail"} as windowed
           ), ${options.compact && !preserveTurn ? `(
             select jsonb_agg(jsonb_build_array(entry.event_index, entry.event) order by entry.event_index)
               from ${eventTable} entry
              where not bounds.compacted
                and entry.tenant_id = $1 and entry.principal_id = $2
                and entry.storage_key = $3 and entry.thread_id = $4
                and entry.event_index >= bounds.start_index and entry.event_index < bounds.end_index
           ), ` : ""}coalesce((
             select jsonb_agg(jsonb_build_array(legacy.ordinality - 1, legacy.value) order by legacy.ordinality)
               from jsonb_array_elements(coalesce(target.legacy_events, '[]'::jsonb)) with ordinality as legacy(value, ordinality)
              where legacy.ordinality > bounds.start_index
                and legacy.ordinality <= bounds.end_index
                ${options.compact ? "and not bounds.compacted" : ""}
           ), '[]'::jsonb)) as history_events,
         target.revision,
         bounds.total,
         bounds.start_index,
         bounds.end_index
         ${options.compact ? ", bounds.compacted" : ""}
         ${preserveTurn ? `, bounds.required_turn_index::text,
           (select jsonb_agg(jsonb_build_array(entry.event_index, entry.event) order by entry.event_index)
              from prefix_admissions entry) as history_admissions` : ""}
         from target cross join ${preserveTurn ? "turn_bounds" : "tail_bounds"} bounds`,
      [tenantId, principalId, storageKey, threadId, before ?? null, limit],
    );
    const row = result.rows[0];
    if (!row) return undefined;
    const total = parseRevision(row.total);
    const initialStart = parseRevision(row.start_index);
    const endIndex = parseRevision(row.end_index);
    const metadata = isRecordValue(row.thread) ? row.thread : {};
    const { events, startIndex } = preserveTurn && options.bounded
      ? boundHistoryPage(row.history_events, metadata, initialStart,
        row.required_turn_index == null ? undefined : parseRevision(row.required_turn_index), options.inlineToolOutputs)
      : { events: row.history_events.map(([, event]) => event), startIndex: initialStart };
    const history = preserveTurn
      ? includeHistoryAdmissions(events, row.history_admissions ?? [], row.history_events, startIndex)
      : events;
    return {
      thread: { ...metadata, events: history },
      revision: parseRevision(row.revision),
      window: { ...(options.compact ? { compacted: row.compacted === true } : {}), endIndex, hasMoreBefore: startIndex > 0, startIndex, total },
    };
  };

  return {
    load,
    async readRevision(tenantId, principalId, storageKey) {
      assertScope(tenantId, principalId, storageKey);
      const result = await pool.query<{ revision: string }>(
        `select revision::text
           from ${table}
          where tenant_id = $1 and principal_id = $2 and storage_key = $3`,
        [tenantId, principalId, storageKey],
      );
      const row = result.rows[0];
      return row ? parseRevision(row.revision) : undefined;
    },
    loadIndex,
    loadThread,
    loadThreadWindow,
    async loadToolOutput(tenantId, principalId, storageKey, threadId, eventId, callId) {
      assertScope(tenantId, principalId, storageKey);
      const result = await pool.query<{ output: unknown }>(
        `select event #> '{data,output}' as output from ${eventTable}
          where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4
            and event_id = $5 and event->>'type' = 'call.settled'
            and event #>> '{data,callId}' = $6 and (event->'data') ? 'output'`,
        [tenantId, principalId, storageKey, threadId, eventId, callId],
      );
      return result.rows[0];
    },
    async patch(tenantId, principalId, storageKey, expectedRevision, input) {
      assertScope(tenantId, principalId, storageKey);
      assertRevision(expectedRevision);
      assertThreadPatch(input);

      const connection = await pool.connect();
      try {
        await connection.query("begin");
        const locked = await connection.query<{ collection: Record<string, unknown>; revision: string }>(
          `select collection, revision::text
             from ${table}
            where tenant_id = $1 and principal_id = $2 and storage_key = $3
            for update`,
          [tenantId, principalId, storageKey],
        );
        const row = locked.rows[0];
        if (expectedRevision !== (row ? parseRevision(row.revision) : 0)) {
          await connection.query("rollback");
          return {
            currentRevision: row ? parseRevision(row.revision) : 0,
            status: "conflict",
          };
        }

        const current = isRecordValue(row?.collection)
          ? row.collection
          : { threads: [], version: 2 };
        const currentThreads = Array.isArray(current.threads)
          ? current.threads.filter(isRecordValue)
          : [];
        const currentById = new Map(
          currentThreads.flatMap((thread) => typeof thread.id === "string" ? [[thread.id, thread] as const] : []),
        );
        const deleted = new Set(input.deletedThreadIds);
        const replacements = new Map(input.upsertThreads.flatMap((thread) =>
          typeof thread.id === "string" ? [[thread.id, thread] as const] : []));
        const nextThreads: Record<string, unknown>[] = [];
        for (const existing of currentThreads) {
          const id = typeof existing.id === "string" ? existing.id : undefined;
          if (!id || deleted.has(id)) continue;
          const replacement = replacements.get(id);
          const next = replacement
            ? replacement.hydration === "summary"
              ? mergeSummaryThread(existing, replacement)
              : replacement
            : existing;
          nextThreads.push({ ...next, events: [] });
        }
        for (const [id, replacement] of replacements) {
          if (!currentById.has(id) && !deleted.has(id)) nextThreads.push({ ...replacement, events: [] });
        }
        const requestedActiveThreadId = input.activeThreadId === undefined
          ? typeof current.activeThreadId === "string" ? current.activeThreadId : undefined
          : input.activeThreadId ?? undefined;
        const nextCollection = normalizeJsonbValue({
          ...(requestedActiveThreadId ? { activeThreadId: requestedActiveThreadId } : {}),
          threads: nextThreads,
          version: 2,
        });
        const serialized = JSON.stringify(nextCollection);
        if (serialized === undefined) throw new Error("Thread patch must be JSON serializable.");

        if (!row) {
          const inserted = await connection.query(
            `insert into ${table}
              (tenant_id, principal_id, storage_key, revision, collection)
             values ($1, $2, $3, 1, $4::jsonb)
             on conflict (tenant_id, principal_id, storage_key) do nothing
             returning revision::text`,
            [tenantId, principalId, storageKey, serialized],
          );
          if (inserted.rows.length === 0) {
            await connection.query("rollback");
            const current = await load(tenantId, principalId, storageKey);
            return { currentRevision: current?.revision ?? 0, status: "conflict" };
          }
        } else {
          await connection.query(
            `update ${table}
                set collection = $4::jsonb,
                    revision = revision + 1,
                    updated_at = now()
              where tenant_id = $1 and principal_id = $2 and storage_key = $3`,
            [tenantId, principalId, storageKey, serialized],
          );
        }

        for (const threadId of input.deletedThreadIds) {
          await connection.query(
            `delete from ${eventTable}
              where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4`,
            [tenantId, principalId, storageKey, threadId],
          );
        }

        // A full event array is only sent for a new or edited thread. Normal
        // streaming checkpoints use eventAppends and never copy old history.
        for (const thread of input.upsertThreads) {
          if (typeof thread.id !== "string") continue;
          const events = threadEvents(thread);
          if (events.length === 0 && !isExplicitTranscriptReplacement(thread)) continue;
          await replaceThreadEvents(
            connection,
            eventTable,
            tenantId,
            principalId,
            storageKey,
            thread.id,
            events,
          );
        }
        for (const append of input.eventAppends) {
          await appendThreadEvents(connection, eventTable, tenantId, principalId, storageKey, append);
        }

        await connection.query("commit");
        return {
          record: { collection: nextCollection as TCollection, revision: expectedRevision + 1 },
          status: "saved",
        };
      } catch (error) {
        await connection.query("rollback").catch(() => undefined);
        throw error;
      } finally {
        connection.release();
      }
    },
    async save(tenantId, principalId, storageKey, expectedRevision, collection) {
      assertScope(tenantId, principalId, storageKey);
      assertRevision(expectedRevision);
      const normalized = normalizeJsonbValue(collection);
      const serialized = JSON.stringify(normalized);
      if (serialized === undefined) throw new Error("Thread collection must be JSON serializable.");

      // Full snapshots are used for edits and legacy callers. Keep the
      // collection revision update and any transcript replacement in one
      // transaction; otherwise a concurrent append-only checkpoint can commit
      // between these operations and then be deleted by replaceThreadEvents.
      // Test/fallback pools without connect() retain the original single-query
      // behavior below.
      if (typeof (pool as Pool & { connect?: unknown }).connect === "function") {
        const connection = await pool.connect();
        try {
          await connection.query("begin");
          const result = expectedRevision === 0
            ? await connection.query<{ collection: TCollection; revision: string }>(
                `insert into ${table}
                  (tenant_id, principal_id, storage_key, revision, collection)
                 values ($1, $2, $3, 1, $4::jsonb)
                 on conflict (tenant_id, principal_id, storage_key) do nothing
                 returning collection, revision::text`,
                [tenantId, principalId, storageKey, serialized],
              )
            : await connection.query<{ collection: TCollection; revision: string }>(
                `update ${table}
                    set collection = $5::jsonb,
                        revision = revision + 1,
                        updated_at = now()
                  where tenant_id = $1 and principal_id = $2 and storage_key = $3
                    and revision = $4
                 returning collection, revision::text`,
                [tenantId, principalId, storageKey, expectedRevision, serialized],
              );

          const saved = result.rows[0];
          if (!saved) {
            await connection.query("rollback");
            const current = await load(tenantId, principalId, storageKey);
            return { currentRevision: current?.revision ?? 0, status: "conflict" };
          }

          const persistedThreads = isRecordValue(normalized) && Array.isArray(normalized.threads)
            ? normalized.threads.filter(isRecordValue)
            : [];
          for (const thread of persistedThreads) {
            const events = threadEvents(thread);
            if (typeof thread.id === "string" &&
                (events.length > 0 || isExplicitTranscriptReplacement(thread))) {
              await replaceThreadEvents(
                connection,
                eventTable,
                tenantId,
                principalId,
                storageKey,
                thread.id,
                events,
              );
            }
          }
          await connection.query("commit");
          return {
            record: { collection: saved.collection, revision: parseRevision(saved.revision) },
            status: "saved",
          };
        } catch (error) {
          await connection.query("rollback").catch(() => undefined);
          throw error;
        } finally {
          connection.release();
        }
      }

      const result = expectedRevision === 0
        ? await pool.query<{ collection: TCollection; revision: string }>(
            `insert into ${table}
              (tenant_id, principal_id, storage_key, revision, collection)
             values ($1, $2, $3, 1, $4::jsonb)
             on conflict (tenant_id, principal_id, storage_key) do nothing
             returning collection, revision::text`,
            [tenantId, principalId, storageKey, serialized],
          )
        : await pool.query<{ collection: TCollection; revision: string }>(
            `update ${table}
                set collection = $5::jsonb,
                    revision = revision + 1,
                    updated_at = now()
              where tenant_id = $1 and principal_id = $2 and storage_key = $3
                and revision = $4
             returning collection, revision::text`,
            [tenantId, principalId, storageKey, expectedRevision, serialized],
          );

      const saved = result.rows[0];
      if (saved) {
        const persistedThreads = isRecordValue(normalized) && Array.isArray(normalized.threads)
          ? normalized.threads.filter(isRecordValue)
          : [];
        // Full snapshots are reserved for edits/legacy callers. Keep the
        // append-only log authoritative for any thread that carries an
        // explicit transcript; summary-only metadata saves leave its history
        // untouched.
        if (typeof (pool as Pool & { connect?: unknown }).connect === "function") {
          for (const thread of persistedThreads) {
            const events = threadEvents(thread);
            if (typeof thread.id === "string" &&
                (events.length > 0 || isExplicitTranscriptReplacement(thread))) {
              await replaceThreadEvents(
                pool,
                eventTable,
                tenantId,
                principalId,
                storageKey,
                thread.id,
                events,
              );
            }
          }
        }
        return {
          record: { collection: saved.collection, revision: parseRevision(saved.revision) },
          status: "saved",
        };
      }

      const current = await load(tenantId, principalId, storageKey);
      return { currentRevision: current?.revision ?? 0, status: "conflict" };
    },
  };
}

/** Keep the first delta (display order and start time) and the final fact
 * for completed parts and validated calls. The raw log remains the cursor
 * space for pagination, including when a later page contains the final fact. */
function compactTranscriptWindowSql(eventTable: string): string {
  return `
    source_events as materialized (
      select event_index, event->>'type' as type,
        case when event->>'type' in ('delivery.admitted', 'delivery.consumed')
          then event #>> '{data,deliveryId}' end as delivery_id,
        case when event->>'type' = 'turn.started' then event #>> '{data,turnId}'
             when event->>'type' = 'context.settled' and event #>> '{data,outcome}' = 'completed'
             then event #>> '{data,selects,turnId}' end as turn_id,
        event->>'type' = 'context.settled' and event #>> '{data,outcome}' = 'completed'
          and (event->'data') ? 'selects' as selects_turn,
        case jsonb_typeof(event #> '{meta,position,line}')
          when 'number' then (event #>> '{meta,position,line}')::numeric end as line,
        case jsonb_typeof(event #> '{meta,position,index}')
          when 'number' then (event #>> '{meta,position,index}')::numeric end as fact,
        case jsonb_typeof(event #> '{meta,next}')
          when 'number' then (event #>> '{meta,next}')::numeric end as next_line,
        event #>> '{meta,endOfLine}' is distinct from 'false' as complete,
        case event->>'type'
          when 'content.delta' then 'part:' || (event #>> '{data,partId}')
          when 'content.completed' then 'part:' || (event #>> '{data,partId}')
          when 'call.input' then 'call:' || (event #>> '{data,callId}')
          when 'call.requested' then 'call:' || (event #>> '{data,callId}')
        end as part_key,
        case event->>'type'
          when 'content.completed' then jsonb_typeof(event #> '{data,value}') = 'string'
          when 'call.requested' then (event->'data') ? 'input'
        end as has_final_value
      from ${eventTable}
      where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4
    ), source_positions as (
      select event_index, type, line, fact, next_line, complete,
        lag(event_index) over source_order as previous_index,
        lag(line) over source_order as previous_line,
        lag(next_line) over source_order as previous_next_line,
        lag(fact) over source_order as previous_fact,
        lag(complete) over source_order as previous_complete
      from source_events
      window source_order as (order by event_index)
    ), compact_coverage as (
      select coalesce(bool_and((line >= 0 and line = trunc(line)
        and fact >= 0 and fact = trunc(fact)
        and (next_line is null or (complete and next_line > line and next_line = trunc(next_line)))
        and case
        when event_index = 0 then type = 'session.started' and line = 0 and fact = 0
        else event_index = previous_index + 1 and case
          when previous_complete then line = coalesce(previous_next_line, previous_line + 1) and fact = 0
          else line = previous_line and fact = previous_fact + 1
        end
      end) is true), false) as valid
      from source_positions
    ), completed_parts as (
      select part_key, min(event_index) filter (where type in ('content.delta', 'call.input')) as first_delta,
        max(event_index) filter (where has_final_value) as final_event
      from source_events
      where part_key is not null
      group by part_key
    ), compact_events as materialized (
      select entry.event_index
      from source_events entry left join completed_parts part using (part_key)
      where entry.type not in ('content.delta', 'call.input') or part.final_event is null
        or not entry.complete or entry.fact <> 0
        or entry.event_index = part.first_delta or entry.event_index >= part.final_event
    )`;
}

// Coverage determines whether deltas can be elided. The display boundary must
// still work for a saved transcript with an unrelated gap in its source lines.
function turnHistoryWindowSql(eventTable: string): string {
  return `
    selected_turn as (
      select entry.turn_id
        from source_events entry, tail_bounds bounds
       where entry.event_index < bounds.end_index
         and (entry.type = 'turn.started' or entry.selects_turn)
       order by entry.event_index desc limit 1
    ), required_turn as (
      select entry.event_index, entry.line
        from source_events entry join selected_turn selected using (turn_id), tail_bounds bounds
       where entry.type = 'turn.started' and entry.event_index < bounds.end_index
       order by entry.event_index desc limit 1
    ), turn_bounds as (
      select bounds.total, bounds.end_index, bounds.compacted,
             required.event_index as required_turn_index,
             least(bounds.start_index, required.event_index, first_fact.event_index) as start_index
        from tail_bounds bounds left join required_turn required on true
        left join lateral (
          select min(event_index) as event_index from source_events where line = required.line
        ) first_fact on true
    ), turn_page as (
      select entry.event_index, entry.event
        from ${eventTable} entry cross join turn_bounds bounds
       where entry.tenant_id = $1 and entry.principal_id = $2 and entry.storage_key = $3 and entry.thread_id = $4
         and entry.event_index >= bounds.start_index and entry.event_index < bounds.end_index
         and (not bounds.compacted or entry.event_index in (select event_index from compact_events))
    ), admission_lines as materialized (
      select distinct admitted.line
        from turn_bounds bounds
        join source_events consumed on consumed.type = 'delivery.consumed'
         and consumed.event_index >= bounds.start_index and consumed.event_index < bounds.end_index
        join source_events admitted on admitted.type = 'delivery.admitted'
         and admitted.delivery_id = consumed.delivery_id and admitted.event_index < bounds.start_index
    ), prefix_admissions as (
      select entry.event_index, entry.event
        from admission_lines admitted join source_events source using (line)
        join ${eventTable} entry using (event_index), turn_bounds bounds
       where entry.tenant_id = $1 and entry.principal_id = $2 and entry.storage_key = $3 and entry.thread_id = $4
         and entry.event_index < bounds.start_index
    )
  `;
}

// Page at turn boundaries so a settled turn's user/reply facts are restored
// together. A single turn with large user/assistant text may exceed the target.
function boundHistoryPage(
  indexed: readonly IndexedHistoryEvent[],
  metadata: Record<string, unknown>,
  initialStart: number,
  requiredTurnIndex?: number,
  inlineToolOutputs: readonly string[] = [],
) {
  const toolNames = new Map<string, string>();
  const openInteractions = new Map<string, number>();
  const starts: number[] = [];
  let requiredStart: number | undefined;
  let sourceLine: number | undefined;
  let lineStart = 0;
  const events = indexed.map(([index, event], offset) => {
    const data = isRecordValue(event.data) ? event.data : {};
    const line = isThreadEvent(event) ? event.meta.position.line : undefined;
    if (line === undefined || line !== sourceLine) lineStart = offset;
    sourceLine = line;
    if (event.type === "turn.started") {
      starts.push(lineStart);
      if (index === requiredTurnIndex) requiredStart = lineStart;
    }
    if (event.type === "interaction.opened" && typeof data.interactionId === "string") {
      openInteractions.set(data.interactionId, offset);
    }
    if (event.type === "interaction.settled" && typeof data.interactionId === "string") openInteractions.delete(data.interactionId);
    if (event.type === "call.requested" && typeof data.callId === "string" && isRecordValue(data.capability)) {
      if (typeof data.capability.name === "string") toolNames.set(data.callId, data.capability.name);
    }
    if (event.type !== "call.settled" || typeof data.callId !== "string" || data.output === undefined) return event;
    // These built-ins keep their identity and summary in the request facts.
    // Host tool results, published media/deliverables and approvals stay inline.
    const toolName = toolNames.get(data.callId);
    if (!toolName || !LAZY_HISTORY_TOOLS.has(toolName) || inlineToolOutputs.includes(toolName) ||
        jsonBytes(data.output) <= EAGER_TOOL_OUTPUT_BYTES || !isThreadEvent(event)) return event;
    return { ...event, data: { ...data, output: { [DEFERRED_TOOL_DETAIL]: eventIdentity(event), callId: data.callId } } };
  });
  let bytes = jsonBytes(metadata) + 180;
  requiredStart ??= starts.at(-1) ?? 0;
  for (const offset of openInteractions.values()) {
    requiredStart = Math.min(requiredStart, starts.findLast((start) => start <= offset) ?? 0);
  }
  for (let offset = events.length - 1; offset >= 0; offset--) {
    bytes += jsonBytes(events[offset]) + 1;
    if (bytes > HISTORY_WINDOW_BYTES) {
      const start = starts.find((candidate) => candidate > offset) ?? requiredStart;
      const selected = Math.min(start, requiredStart);
      if (selected > 0) return { events: events.slice(selected), startIndex: indexed[selected]![0] };
      break;
    }
  }
  const firstTurn = starts[0];
  return initialStart > 0 && firstTurn !== undefined && firstTurn > 0
    ? { events: events.slice(firstTurn), startIndex: indexed[firstTurn]![0] }
    : { events, startIndex: initialStart };
}

// Eve only renders a consumed delivery if its admission was observed. A
// queued message can have been admitted long before the turn it starts. Keep
// the original facts and positions, without paging through the intervening
// older turn. The raw cursor remains the boundary of the contiguous range.
function includeHistoryAdmissions(
  events: readonly Record<string, unknown>[],
  prefix: readonly IndexedHistoryEvent[],
  indexed: readonly IndexedHistoryEvent[],
  startIndex: number,
) {
  const earlier = [...prefix, ...indexed.filter(([index]) => index < startIndex)];
  if (earlier.length === 0) return events;
  const consumed = new Set(events.flatMap((event) =>
    event.type === "delivery.consumed" && isRecordValue(event.data) ? [event.data.deliveryId] : [],
  ));
  const admissionLines = new Set(earlier.flatMap(([, event]) =>
    isThreadEvent(event) && event.type === "delivery.admitted" && consumed.has(event.data.deliveryId)
      ? [event.meta.position.line] : [],
  ));
  return [
    ...earlier.flatMap(([, event]) => isThreadEvent(event) && admissionLines.has(event.meta.position.line) ? [event] : []),
    ...events,
  ];
}

const LAZY_HISTORY_TOOLS = new Set(["bash", "grep", "glob", "read_file", "write_file", "apply_patch", "web_fetch"]);

function jsonBytes(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value));
}

export function normalizeJsonbValue<T>(value: T): T {
  if (typeof value === "string") {
    return value.toWellFormed().replaceAll("\u0000", "\uFFFD") as T;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => normalizeJsonbValue(entry)) as T;
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, normalizeJsonbValue(entry)]),
    ) as T;
  }
  return value;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertScope(tenantId: string, principalId: string, storageKey: string): void {
  assertText(tenantId, "tenantId", 512);
  assertText(principalId, "principalId", 512);
  assertText(storageKey, "storageKey", 200);
}

function assertText(value: string, name: string, maximum: number): void {
  if (value.trim().length === 0 || value.length > maximum) {
    throw new Error(`${name} must contain between 1 and ${maximum} characters.`);
  }
}

function assertRevision(revision: number): void {
  if (!Number.isSafeInteger(revision) || revision < 0) {
    throw new Error("expectedRevision must be a non-negative safe integer.");
  }
}

function parseRevision(value: string): number {
  const revision = Number(value);
  if (!Number.isSafeInteger(revision) || revision < 0) {
    throw new Error("Stored thread collection revision exceeds the supported range.");
  }
  return revision;
}

function boundedWindowInteger(
  value: number | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
  name: string,
): number {
  const candidate = value ?? fallback;
  if (!Number.isSafeInteger(candidate) || candidate < minimum || candidate > maximum) {
    throw new Error(`${name} must be an integer from ${minimum} to ${maximum}.`);
  }
  return candidate;
}

function isRecordValue(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type ThreadEventQueryExecutor = Pick<Pool, "query"> | Pick<PoolClient, "query">;

function assertThreadPatch(input: ThreadCollectionPatchRecord): void {
  if (!isRecordValue(input) || !Array.isArray(input.deletedThreadIds) ||
      !Array.isArray(input.eventAppends) || !Array.isArray(input.upsertThreads)) {
    throw new Error("Invalid thread collection patch.");
  }
  if (
    input.activeThreadId !== undefined && input.activeThreadId !== null &&
    (typeof input.activeThreadId !== "string" || !input.activeThreadId.trim() || input.activeThreadId.length > 200)
  ) {
    throw new Error("Invalid active thread id.");
  }
}

function threadEvents(thread: Record<string, unknown>): readonly Record<string, unknown>[] {
  return Array.isArray(thread.events) ? thread.events.filter(isRecordValue) : [];
}

function isExplicitTranscriptReplacement(thread: Record<string, unknown>): boolean {
  if (thread.hydration === "summary") return false;
  const pending = isRecordValue(thread.pendingTurn) ? thread.pendingTurn : undefined;
  return pending?.operation === "edit";
}

/** Keep summary metadata authoritative, including explicit clearing of
 * optional browser transaction state such as pendingTurn. */
function mergeSummaryThread(
  current: Record<string, unknown>,
  replacement: Record<string, unknown>,
): Record<string, unknown> {
  const next: Record<string, unknown> = {
    ...current,
    closedInputRequestIds: replacement.closedInputRequestIds,
    inputResponseSubmissions: replacement.inputResponseSubmissions,
    preferences: replacement.preferences,
    queuedTurns: replacement.queuedTurns,
    revision: replacement.revision,
    session: replacement.session,
    status: replacement.status,
    title: replacement.title,
    updatedAt: replacement.updatedAt,
  };
  for (const key of ["draftRestore", "interruptedTurns", "inputResponseSubmissions", "pendingTurn", "retainedContext"] as const) {
    if (Object.prototype.hasOwnProperty.call(replacement, key)) next[key] = replacement[key];
    else delete next[key];
  }
  delete next.transcriptWindow;
  const replacementCoverage = isRecordValue(replacement.transcriptCoverage)
    ? replacement.transcriptCoverage
    : undefined;
  const currentCoverage = isRecordValue(current.transcriptCoverage)
    ? current.transcriptCoverage
    : undefined;
  if (replacementCoverage?.authoritative === true) {
    next.transcriptCoverage = replacementCoverage;
  } else if (Object.prototype.hasOwnProperty.call(replacement, "transcriptCoverage") && replacementCoverage) {
    if (currentCoverage?.authoritative === true) {
      next.transcriptCoverage = currentCoverage;
    } else {
      next.transcriptCoverage = replacementCoverage;
    }
  } else if (Object.prototype.hasOwnProperty.call(replacement, "transcriptCoverage") && !replacement.transcriptCoverage) {
    if (currentCoverage) next.transcriptCoverage = currentCoverage;
    else delete next.transcriptCoverage;
  } else if (currentCoverage) {
    next.transcriptCoverage = currentCoverage;
  } else {
    delete next.transcriptCoverage;
  }
  return next;
}

async function replaceThreadEvents(
  connection: ThreadEventQueryExecutor,
  eventTable: string,
  tenantId: string,
  principalId: string,
  storageKey: string,
  threadId: string,
  events: readonly Record<string, unknown>[],
): Promise<void> {
  await assertReplacementPrefix(
    connection,
    eventTable,
    tenantId,
    principalId,
    storageKey,
    threadId,
    events,
  );
  await connection.query(
    `delete from ${eventTable}
      where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4`,
    [tenantId, principalId, storageKey, threadId],
  );
  await insertThreadEvents(connection, eventTable, tenantId, principalId, storageKey, threadId,
    events.map((event, index) => ({ event, eventIndex: index })));
}

/**
 * Validate an edit snapshot against the currently locked durable event log
 * before deleting anything. Stable Eve event ids let us prove that the
 * submitted events are the exact prefix the edit intends to retain. A stale
 * bounded tail (or reordered snapshot) therefore fails closed instead of
 * truncating earlier turns.
 */
async function assertReplacementPrefix(
  connection: ThreadEventQueryExecutor,
  eventTable: string,
  tenantId: string,
  principalId: string,
  storageKey: string,
  threadId: string,
  events: readonly Record<string, unknown>[],
): Promise<void> {
  const countResult = await connection.query<{ total: string }>(
    `select coalesce(max(event_index) + 1, 0)::text as total
       from ${eventTable}
      where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4`,
    [tenantId, principalId, storageKey, threadId],
  );
  const total = parseRevision(countResult.rows[0]?.total ?? "0");
  if (total === 0) return;
  if (events.length === 0) {
    // An edit must always prove the retained prefix. An empty snapshot cannot
    // prove that the browser saw the earlier turns, even when the edit marker
    // is present; accepting it would delete durable history on a stale or
    // partially hydrated client. A genuinely new thread has total === 0 and
    // remains valid above.
    throw new UnsafeThreadTranscriptReplacementError();
  }
  if (events.length > total) throw new UnsafeThreadTranscriptReplacementError();

  const prefixResult = await connection.query<{ event_id: string; event_index: string }>(
    `select event_index::text, event_id
       from ${eventTable}
      where tenant_id = $1 and principal_id = $2 and storage_key = $3
        and thread_id = $4 and event_index < $5
      order by event_index asc`,
    [tenantId, principalId, storageKey, threadId, events.length],
  );
  if (prefixResult.rows.length !== events.length) {
    throw new UnsafeThreadTranscriptReplacementError();
  }
  for (let index = 0; index < events.length; index += 1) {
    const eventId = threadEventIdentity(events[index]);
    const stored = prefixResult.rows[index];
    if (!stored || parseRevision(stored.event_index) !== index ||
      stored.event_id !== eventId) {
      throw new UnsafeThreadTranscriptReplacementError();
    }
  }
}

async function appendThreadEvents(
  connection: ThreadEventQueryExecutor,
  eventTable: string,
  tenantId: string,
  principalId: string,
  storageKey: string,
  append: ThreadCollectionPatchRecord["eventAppends"][number],
): Promise<void> {
  const replaceFrom = append.replaceFrom;
  const validEvents = append.events.filter(isRecordValue);
  if (validEvents.length === 0 && replaceFrom === undefined) return;

  let nextIndex = replaceFrom;
  let tailPosition: { line: number; index: number } | undefined;
  if (nextIndex === undefined) {
    const tail = await connection.query<{ next_index: string; tail_position: typeof tailPosition }>(
      `select (event_index + 1)::text as next_index, event #> '{meta,position}' as tail_position
         from ${eventTable}
        where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4
        order by event_index desc limit 1`,
      [tenantId, principalId, storageKey, append.threadId],
    );
    nextIndex = parseRevision(tail.rows[0]?.next_index ?? "0");
    tailPosition = tail.rows[0]?.tail_position;
    // An old cache must be rebuilt from Eve before current facts are added.
    if (nextIndex > 0 && !tailPosition) throw new UnsafeThreadTranscriptReplacementError();
  }
  if (replaceFrom !== undefined) {
    await connection.query(
      `delete from ${eventTable}
        where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4 and event_index >= $5`,
      [tenantId, principalId, storageKey, append.threadId, replaceFrom],
    );
  }
  const candidates = validEvents.map((rawEvent) => {
    if (!isThreadEvent(rawEvent)) throw new TypeError("Thread events must carry a v27 source position.");
    const eventId = eventIdentity(rawEvent);
    return { event: rawEvent, eventId, position: rawEvent.meta.position };
  }).sort((a, b) => a.position.line - b.position.line || a.position.index - b.position.index);
  if (candidates.length === 0) return;

  // Reconnects can resend a suffix that is already durable. Filter those
  // identities before assigning indexes; relying on INSERT ... ON CONFLICT
  // alone would leave holes when an early duplicate causes a later event to
  // retain its old offset. A contiguous event log is required by absolute
  // transcript pagination and recovery cursors.
  const existing = await connection.query<{ event_id: string }>(
    `select event_id
       from ${eventTable}
      where tenant_id = $1 and principal_id = $2 and storage_key = $3
        and thread_id = $4 and event_id = any($5::text[])`,
    [tenantId, principalId, storageKey, append.threadId, candidates.map((candidate) => candidate.eventId)],
  );
  const existingIds = new Set(existing.rows.map((row) => row.event_id));
  const seenIds = new Set<string>();
  const fresh = candidates.filter((candidate) => {
    if (existingIds.has(candidate.eventId) || seenIds.has(candidate.eventId)) return false;
    seenIds.add(candidate.eventId);
    return true;
  });
  if (fresh.length === 0) return;
  await insertThreadEvents(
    connection,
    eventTable,
    tenantId,
    principalId,
    storageKey,
    append.threadId,
    fresh.map(({ event }, offset) => ({ event, eventIndex: nextIndex + offset })),
  );
  const first = fresh[0]!.position;
  if (tailPosition && (first.line < tailPosition.line ||
    (first.line === tailPosition.line && first.index < tailPosition.index))) {
    // A bounded recovery page can arrive after newer live facts. Array offsets
    // must follow source order too, or pagination persists the interleaving.
    // Move above the occupied range before assigning contiguous offsets so
    // the immediate primary-key constraint cannot collide during the update.
    const scope = [tenantId, principalId, storageKey, append.threadId];
    await connection.query(
      `update ${eventTable} set event_index = event_index + $5
        where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4`,
      [...scope, nextIndex + fresh.length],
    );
    await connection.query(
      `with ranked as (
         select event_id, row_number() over (
           order by (event #>> '{meta,position,line}')::bigint,
                    (event #>> '{meta,position,index}')::bigint
         ) - 1 as source_index
         from ${eventTable}
         where tenant_id = $1 and principal_id = $2 and storage_key = $3 and thread_id = $4
       )
       update ${eventTable} e set event_index = ranked.source_index from ranked
        where e.tenant_id = $1 and e.principal_id = $2 and e.storage_key = $3
          and e.thread_id = $4 and e.event_id = ranked.event_id`,
      scope,
    );
  }
}

async function insertThreadEvents(
  connection: ThreadEventQueryExecutor,
  eventTable: string,
  tenantId: string,
  principalId: string,
  storageKey: string,
  threadId: string,
  entries: readonly { readonly event: Record<string, unknown>; readonly eventIndex: number }[],
): Promise<void> {
  if (entries.length === 0) return;
  const records = entries.map(({ event, eventIndex }) => {
    if (event.type === "call.settled" && isRecordValue(event.data) && isRecordValue(event.data.output) &&
        typeof event.data.output[DEFERRED_TOOL_DETAIL] === "string") {
      throw new UnsafeThreadTranscriptReplacementError("A deferred tool result cannot be written as a transcript event.");
    }
    const eventId = threadEventIdentity(event);
    return {
      event: normalizeJsonbValue(event),
      eventId,
      eventIndex,
    };
  });
  await connection.query(
    `insert into ${eventTable}
      (tenant_id, principal_id, storage_key, thread_id, event_index, event_id, event)
     select $1, $2, $3, $4, item.event_index, item.event_id, item.event
       from jsonb_to_recordset($5::jsonb) as item(event_index bigint, event_id text, event jsonb)
      where not exists (
        select 1
          from ${eventTable} existing
         where existing.tenant_id = $1
           and existing.principal_id = $2
           and existing.storage_key = $3
           and existing.thread_id = $4
           and existing.event_id = item.event_id
      )
     on conflict do nothing`,
    [tenantId, principalId, storageKey, threadId, JSON.stringify(records.map((record) => ({
      event: record.event,
      event_id: record.eventId,
      event_index: record.eventIndex,
    })))],
  );
}

function threadEventIdentity(event: unknown): string {
  if (!isThreadEvent(event)) throw new TypeError("Thread events must carry a v27 source position.");
  return eventIdentity(event);
}
