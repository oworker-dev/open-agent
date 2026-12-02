import assert from "node:assert/strict";
import test from "node:test";
import type { SessionReader } from "eve/sessions";
import type { SessionStreamEvent } from "eve/client";
import { inspectMailboxBoundary, MailboxBoundaryInspectionTimeoutError, resetMailboxSession } from "../../agent/lib/mailbox-boundary.ts";
import { line, reply, startTurn } from "../helpers/session-events.ts";

function reader(id: string, events: readonly SessionStreamEvent[], onRead?: (index: number) => void): SessionReader {
  return { id, async *stream(options) {
    onRead?.(options?.startIndex ?? 0);
    assert.equal(options?.follow, false);
    for (const event of events) if (event.meta.position.line >= (options?.startIndex ?? 0)) yield event;
  } };
}

test("mailbox inspection folds complete multi-fact commits and resumes by source line", async () => {
  const events = [...line(0, { type: "session.started", data: {} }), ...startTurn(1, "t", "d", "Run"), ...reply(4, "t", "d", "Done")];
  const starts: number[] = [];
  const source = reader("boundary-resume", events, (start) => starts.push(start));
  assert.deepEqual(await inspectMailboxBoundary(source), { state: "waiting", tailIndex: 4 });
  assert.deepEqual(await inspectMailboxBoundary(source), { state: "waiting", tailIndex: 4 });
  assert.deepEqual(starts, [0, 5]);
});

test("delivery settlement does not declare idleness while the turn is active", async () => {
  const events = [...line(0, { type: "session.started", data: {} }), ...startTurn(1, "t", "d", "Run"), ...line(4, { type: "delivery.settled", data: { deliveryId: "d", turnId: "t", outcome: "awaiting-input" } })];
  const result = await inspectMailboxBoundary(reader("boundary-busy", events));
  assert.equal(result.state, "running");
  assert.equal(result.state === "running" && result.turnId, "t");
});

test("a read deadline also bounds a reader that ignores its abort signal", async () => {
  let signal: AbortSignal | undefined;
  await assert.rejects(inspectMailboxBoundary({ id: "boundary-timeout", stream(options) {
    signal = options?.signal;
    return { [Symbol.asyncIterator]() { return { next: () => new Promise(() => {}) }; } };
  } }, 20), MailboxBoundaryInspectionTimeoutError);
  assert.equal(signal?.aborted, true);
});

test("a failed partial read never contaminates the cached committed boundary", async () => {
  const base = line(0, { type: "session.started", data: {} });
  const commit = startTurn(1, "t", "d", "Run");
  const source = reader("boundary-partial", base);
  await inspectMailboxBoundary(source);
  const partial = reader(source.id, [...base, ...commit.slice(0, 2)]);
  await assert.rejects(inspectMailboxBoundary(partial), /inside a commit/);
  let start: number | undefined;
  assert.equal((await inspectMailboxBoundary(reader(source.id, [...base, ...commit], (value) => { start = value; }))).state, "running");
  assert.equal(start, 1);
});

test("terminal state and missing history remain distinct from an idle live session", async () => {
  const events = [...line(0, { type: "session.started", data: {} }), ...line(1, { type: "session.ended", data: { outcome: "failed", error: { code: "FAIL", message: "Unavailable" } } })];
  assert.deepEqual(await inspectMailboxBoundary(reader("boundary-terminal", events)), { state: "terminal", tailIndex: 1, terminalStatus: "failed" });
  await assert.rejects(inspectMailboxBoundary(reader("boundary-missing", [])), /no recorded history/);
});

for (const failedAt of ["admission", "follow"] as const) {
  test(`reset reconciles a lost ${failedAt} response only after recorded session termination`, async () => {
    const transportError = new Error("The stream ended before the accepted delivery settled.");
    let events = line(0, { type: "session.started", data: {} });
    const session = {
      ...reader(`reset-lost-${failedAt}`, events),
      async *stream(options: { startIndex?: number; follow?: boolean } = {}) {
        if (options.follow && failedAt === "follow") throw transportError;
        yield* events.filter(event => event.meta.position.line >= (options.startIndex ?? 0));
      },
      async reset() {
        if (events.length > 1) throw new Error("Session is no longer active");
        events = [...events, ...line(1, { type: "session.ended", data: { outcome: "completed" } })];
        if (failedAt === "admission") throw transportError;
        return { deliveryId: "reset" };
      },
    } as unknown as Parameters<typeof resetMailboxSession>[0];
    await inspectMailboxBoundary(session);
    assert.deepEqual(await resetMailboxSession(session), { status: "no_active_session" });
    assert.deepEqual(await resetMailboxSession(session), { status: "no_active_session" });
  });
}

for (const history of ["waiting", "missing", "unreadable"] as const) {
  test(`reset preserves the original error when history is ${history}`, async () => {
    const transportError = new Error("Reset acknowledgement was lost");
    const session = {
      ...reader(`reset-unconfirmed-${history}`, history === "waiting" ? line(0, { type: "session.started", data: {} }) : []),
      ...(history === "unreadable" ? { async *stream() { throw new Error("Storage unavailable"); } } : {}),
      async reset() { throw transportError; },
    } as unknown as Parameters<typeof resetMailboxSession>[0];
    await assert.rejects(resetMailboxSession(session), error => error === transportError);
  });
}

test("reset follows a delayed retirement commit instead of consuming the non-following receipt", async () => {
  let confirmed = false;
  const session = {
    id: "reset-delayed-commit",
    async reset(options: { reason?: string }) {
      assert.equal(options.reason, "closed-by-owner");
      return { deliveryId: "reset", async result() { throw new Error("Receipt tail precedes retirement"); } };
    },
    async *stream(options: { startIndex: number; follow: boolean; signal: AbortSignal }) {
      assert.equal(options.startIndex, -1);
      assert.equal(options.follow, true);
      assert.ok(options.signal);
      yield* line(0, { type: "delivery.settled", data: { deliveryId: "unrelated", outcome: "applied" } });
      await new Promise(resolve => setImmediate(resolve));
      confirmed = true;
      yield* line(1,
        { type: "delivery.settled", data: { deliveryId: "reset", outcome: "applied" } },
        { type: "session.ended", data: { outcome: "completed" } },
      );
    },
  } as unknown as Parameters<typeof resetMailboxSession>[0];
  assert.deepEqual(await resetMailboxSession(session, "closed-by-owner"), { status: "reset" });
  assert.equal(confirmed, true);
});

test("reset reads the whole commit before accepting retirement and preserves an explicit failure", async () => {
  const session = {
    id: "reset-failed-commit",
    async reset() { return { deliveryId: "reset" }; },
    async *stream() {
      yield* line(1,
        { type: "session.ended", data: { outcome: "completed" } },
        { type: "delivery.settled", data: { deliveryId: "reset", outcome: "failed" } },
      );
    },
  } as unknown as Parameters<typeof resetMailboxSession>[0];
  assert.deepEqual(await resetMailboxSession(session), {
    status: "failed",
    error: { code: "session_reset_failed", message: "The Agent session reset was failed." },
  });
});

for (const history of ["applied-only", "unrelated", "partial"] as const) {
  test(`reset requires committed retirement when following history is ${history}`, async () => {
    const events = history === "partial"
      ? line(1, { type: "session.ended", data: { outcome: "completed" } }, { type: "delivery.settled", data: { deliveryId: "reset", outcome: "applied" } }).slice(0, 1)
      : line(1, { type: "delivery.settled", data: { deliveryId: history === "unrelated" ? "other" : "reset", outcome: "applied" } });
    const session = {
      ...reader(`reset-unconfirmed-${history}`, [ ...line(0, { type: "session.started", data: {} }), ...events ]),
      async reset() { return { deliveryId: "reset" }; },
      async *stream() { yield* line(0, { type: "session.started", data: {} }); yield* events; },
    } as unknown as Parameters<typeof resetMailboxSession>[0];
    await assert.rejects(resetMailboxSession(session), /without confirming session retirement/);
  });
}
