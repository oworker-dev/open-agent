# Architecture

> 历史与专题资料：本文保留实现背景和当时证据，可能包含旧版本行为。当前使用方式见[开发者文档](public/index.md)，维护与发布见[内部手册](internal/index.md)，当前任务状态见 APCC。

The implementation order and current completion status are tracked in
[Production Roadmap](./production-roadmap.md). Large-file and visual-input
contracts are defined in [Assets, Uploads, And Vision](./assets-and-vision.md).

## Product boundary

`open-agent` is a general-purpose autonomous Agent product and integration
kernel. It must be able to run without Muses and must not encode a canvas,
presentation, image, video, music, or workflow-specific execution sequence.

The system is split into three ownership layers:

1. **Agent runtime**: Eve session durability, model loop, tools, skills,
   connections, approvals, sandbox, subagents, limits, and compaction.
2. **Agent Web client**: session list, conversation projection, composer,
   reasoning and tool UI, usage, cancellation, recovery, and localization.
3. **Host adapter**: authentication, account storage, entitlement and billing,
   host tools, client context, branding, and navigation supplied by Muses or any
   future host.

Canvas control belongs to layer 3. Muses can expose canvas query, patch, run, and
approval tools to the Agent. The Agent core must remain useful when those tools
do not exist.

## Result delivery boundary

User-visible results leave a session only through an authenticated publication
tool. `publish_preview` is for a completed static website: it enumerates a
bounded `/workspace` tree, requires an entrypoint, and stores immutable files.
`publish_artifact` is for one bounded output file such as a Python report,
image, audio/video render, PDF, archive, or build log. Both use PostgreSQL in
production, retain tenant/principal/session ownership, and return HMAC-signed
links with a finite TTL. A bearer link is not an authorization substitute for
the Agent APIs; it can be revoked by expiry or database deletion and never
reveals the underlying sandbox path.

This release intentionally supports static result delivery only. It does not
claim that `npm run dev`, a Python HTTP server, a WebSocket process, or any
arbitrary sandbox port is publicly reachable. A Preview Gateway remains a
separate release gate: it must own process registration, health checks, port
mapping, idle shutdown, WebSocket/HTTP proxying, sandbox restart behavior,
tenant/session authorization, and abuse limits before dynamic previews are
enabled.

## Durable session contract

One Web thread maps to one Eve durable session. The session is the isolation and
continuation boundary; a user, account, project, or canvas may own many sessions.
Do not use user-wide or canvas-wide state as the implicit Agent history.

Eve exposes one stable `sessionId` handle for messages, controls, and the durable
event stream. No operation follows or replaces that identity implicitly.

The v27 `turn.settled` and session projection describe durable readiness;
model or reasoning completion alone does not settle a turn. Active-turn steering is a separate
operation: it targets an already durable `turnId` and becomes user input inside
that same turn at a model-step boundary rather than opening a second turn.

The authoritative browser cursor is `session.streamIndex`, the next complete
source line in Eve's v27 stream. Several facts may share one atomic line, so
the cursor advances only when that line is complete. The UI preserves the raw
ordered events and deduplicates by source position; progress records contain
new deltas, not cumulative snapshots that can replace earlier records.
Progress notifications are coalesced before message projection, and immutable
snapshots share one cached fold. See [UI streaming fixes](./ui-runtime-streaming-2026-11-13.md).
During an active request, the workspace promptly persists an
accepted `sessionId`. Normal turns use one Eve-managed live stream; Eve owns its
transport backoff. Recovery first performs one bounded ordered catch-up from the
persisted cursor so it cannot skip durable model or tool events. Only when that
range is empty may one tail-relative lookup repair a previous browser that
persisted a cursor past a missing final UI boundary. If the session is still
active, recovery then attaches one live following stream from the resulting
cursor. Browser supervision measures the last event React actually observed;
a half-open transport is replaced from that cursor, not from a reader-local
index that the UI may never have rendered.

Stopping immediately freezes the target turn's displayed output and marks its
unfinished tools stopped. The browser keeps consuming durable events while
requesting cancellation for that exact turn and observes `turn.settled` before
clearing its cancellation marker. The composer remains available; a message
sent during settlement uses queue policy. An unadmitted optimistic user message
remains editable as an `interrupted` row. Display overlays never rewrite the
authoritative event log or cancel a newer turn implicitly.

Eve remains the source of truth for normal conversation history and automatic
compaction. The browser adds a recovery checkpoint only because Eve excludes an
unsettled cancelled turn from the next model history. That checkpoint follows
the same budget shape: the default GPT-6.1 Sol model window is 1.05m tokens,
automatic compaction starts at 90%, recent recovery context is capped at 20k
approximate tokens, and one tool observation at 10k. Smaller Host models scale
the recovery allowance down with their declared context window. Tool reducers
retain actionable state instead of blindly slicing JSON: Shell keeps the exact
command, exit status, and output tail; file writes keep the path and payload
statistics so the Agent re-reads authoritative workspace state; file reads,
searches, and Web fetches keep their source metadata and bounded observations.
Oversized observations preserve both head and tail with an omission marker.
The full durable event remains stored separately and is never replaced by this
model-facing checkpoint.

The standalone runtime explicitly disables lifetime input/output token caps
(`false` in the runtime snapshot). The 272K model context window remains
usable through compaction, and Open Agent disables Eve's default 30-day
session-age timeout. Hosts that meter usage may publish numeric lifetime
budgets without changing the kernel or storage protocol. These budgets are
independent of HTTP payload size and event-log size; a large or long-lived
thread is handled through the compact append-only transcript rather than by
sending the complete conversation on every checkpoint.

The reference app stores thread data in `localStorage` through the default
`AgentThreadStorage`. That is a UX cache, not production persistence. Hosts can
inject an authenticated database adapter without forking the workspace. The
bundled PostgreSQL adapter scopes every collection by verified
`tenantId + principalId + storageKey`. Its first response contains lightweight
thread metadata; selecting another thread hydrates only a bounded tail window.
Older history is fetched with an absolute event window cursor, so opening a
long conversation never materializes its entire event log in one SQL aggregate.
The legacy single-thread endpoint is likewise bounded to a recent tail window
and returns a window marker; older hosts cannot accidentally trigger an
unbounded JSON aggregation.
Child-agent views use the same contract and storage adapter as root threads;
they do not call Eve `snapshot()` when a bounded host adapter is available.
This keeps parent and child navigation consistent while ensuring a long-lived
child cannot trigger an index-zero replay or a second unbounded SSE reader.
AgentRun startup treats runtime acceptance and durable attachment as separate
boundaries. After Eve accepts a session, the service retries the database
attachment with a small bounded budget. If attachment still fails, it resets
that exact Eve session before releasing the reservation as ambiguous. If reset
or settlement cannot be confirmed, the reservation remains `submitting` and
continues to consume an admission slot; this prevents an accepted Eve turn and
its sandbox from becoming an untracked orphan.
The attachment operation is idempotent for the exact `(runId, sessionId)` pair,
so a lost database response can be retried without resetting a session that was
already durably bound.
Writes are serialized `PATCH` requests that
carry changed threads and deleted IDs rather than every conversation history.
Pending messages, accepted session IDs, input pauses, errors, and turn/session
boundaries are persisted promptly; streaming-only deltas use a periodic
checkpoint because Eve can replay their absolute cursor after refresh. Every
patch requires `If-Match`; a `409` reloads the current index, merges by thread
revision/update time, and retries at most three times instead of overwriting a
newer client indefinitely.

The PostgreSQL Workflow World is read through bounded pages. Its stream reader
never selects an entire `workflow_stream_chunks` history into Node memory; a
settled transcript repair also stops at the inspected Eve tail and closes the
response. A completed thread opens from the stored event log only after the
server has written an `authoritative` transcript coverage marker. An older
browser checkpoint is never allowed to claim completeness from its cursor alone;
the repair endpoint reads Eve's finite transcript once, compacts it, verifies
the tail did not move, and then marks the thread covered. Subsequent opens do
not inspect or follow the settled Eve stream.

The Postgres World does not provide general run retention. Open Agent therefore
ships `reap:workflow` as a read-only operator boundary. It audits complete root
trees, relation bytes, stream payload bytes, chunk distribution, active roots,
and retained Hooks. It has no destructive apply path. Hot rows may only be
purged by a future archive lifecycle after the complete root tree has a
versioned manifest and checksum and an isolated restore/replay drill has passed.
It is intentionally independent from UI transcript compaction: no retention
task may delete or rewrite the authoritative event projection used for session
recovery, and no event or payload-size ceiling substitutes for archival.

Agent product queries use a bounded PostgreSQL pool. Connection checkout and
idle-client timeouts are configurable per deployment, while AgentRun admission
uses partial indexes over non-terminal statuses. This keeps a growing terminal
history from turning every new run into an unbounded database wait or a full
table scan.

### Transcript ordering invariant

The UI transcript is a compact projection, not a second event source. Eve's
cumulative `reasoning.appended`, `message.appended`, and
`action.input.partial` events are replaced by their `(turn, step, call)` key at
the position of the first event. They must never be moved to the array tail
when a tool event is interleaved. `reasoning.completed` and
`message.completed` are lifecycle boundaries and remain separate from their
visual anchors; Eve is allowed to emit them after action results. The same
keyed compactor is used by live checkpoints, recovery, settled repair, and
hydration so a reconnect cannot create false consecutive thinking rows or
reorder narration around tools.

The durable approval projection consumes authoritative `approval.settled` and
`input.resolved` outcomes, including when an approved Host tool fails before
emitting a terminal action result. An observed response submission or rejected
responder candidate does not settle the shared request. Projection updates are
session-bound and monotonic: replaying `input.requested` cannot turn an approved
or rejected request back into a pending one.

Storage conflicts are resolved against hydrated remote transcripts. An index
summary with `events: []` is metadata only and can never replace a local or
remote complete event log. Normal append races retain the remote order and
merge only unseen event identities; only an explicit edit/resubmit may replace
history. This prevents an older React snapshot from erasing persisted steps.

### Follow-up mailbox

Eve accepts ID-addressed follow-ups but does not provide the product-level FIFO,
client idempotency, and delivery audit required by a multi-client Web product.
Eve 0.85.0 supplies native steering through `turnPolicy: "steer"`. Open Agent
uses an application-owned `agent_mailbox_items` table when a host provides
`AgentWorkspaceMailbox`. A follow-up is accepted by the Web API with a
stable `clientMessageId`, then a separate mailbox worker leases one item and
inspects the current durable session boundary.

When the session is running, only a steer addressed to its exact active turn
or a structured interaction response can pass the dispatcher. Ordinary sends
and edits wait. HITL keeps its turn active while parked, so responses must not
wait for an idle boundary; Eve still validates the interaction and responder.
A waiting session receives `turnPolicy: "queue"`. `delivery.consumed` identifies the
durable turn that received the input. The official HTTP handler owns admission
and turn-scoped client context. No Eve runtime patch is required.

The mailbox is strictly ordered per session. A later item cannot be leased while
an earlier item is queued, delivering, accepted, failed, or
`submission-ambiguous`; only `committed` or `cancelled` predecessors unblock the
next item. The five-item limit counts every non-terminal item, including failed
items that still require an explicit retry or cancellation. Leases make worker
crashes recoverable before admission begins. Once admission begins, a lost
response is recorded as `submission-ambiguous` and is never blindly replayed.

The internal Eve route authenticates the worker request with a separate HMAC
secret and verifies the session's tenant, principal, principal type, and issuer.
Host enqueue routes persist a bounded snapshot of verified caller metadata in
the mailbox payload: the raw JWT subject, opaque Host scope, gateway identity,
runtime config, and run policy. Browser body fields cannot supply this snapshot;
bearer credentials and arbitrary JWT attributes are excluded. Dispatch restores
the snapshot as `auth.current` for both approval responses and ordinary
follow-ups, preserving the caller's authenticator, issuer, principal type, and
principal id. Eve compares these fields before accepting an approval. Internal
mailbox bookkeeping uses `agentMailboxDispatch` and `agentMailboxItemId`
attributes without replacing that identity. Eve
records `delivery.consumed` durably before running `agent/hooks/mailbox-commit.ts`,
which marks the item `committed`; the dispatcher tolerates this hook winning the
race with its HTTP response. The hook retries transient product-database
failures with bounded exponential backoff. Because the durable event is the
authoritative admission proof, its commit may promote a previously
`submission-ambiguous` row to `committed`; it never replays the message. A
persistent database failure still fails closed and leaves the item blocking
FIFO instead of guessing. The hook is bookkeeping for delivery certainty, not a
replacement for Eve's model loop.

A structured response commits at durable HTTP admission because it resumes a
parked turn without a new `delivery.consumed` hook. This proves delivery, not
approval: `response.settled` can still refuse the answer. The UI uses those
authoritative facts to display the reason and restore controls for the still
open interaction; only `interaction.settled` confirms its decision.

The browser removes one queued item only when `delivery.consumed` carries its
exact `clientMessageId`. This keeps multiple steered messages distinct and
preserves strict FIFO across refreshes. A closed tab or a second browser observes
the same server queue and cannot submit another Eve message directly. Without a
mailbox, the SDK sends directly to the stable session ID; that mode is intended
for the standalone single-client product and does not claim server-side queue
durability.

## Headless AgentRun contract

The public host boundary has two independent projections:

- `AgentWorkspace` is the reusable Web UI projection over Eve sessions.
- `AgentRunClient` (exported from `@oworker/open-agent-client`) is the headless service
  projection used by servers and durable Workflow steps.

Both use the same Host JWT identity. Neither interface imports Muses domain
types, owns host billing, or gives browser-supplied metadata authorization
meaning. Eve session identifiers remain internal harness details behind stable
AgentRun ids and events.

`open-agent` exposes a host-facing run API without making hosts depend on Eve's
session protocol. `runId` is the durable public identity; Eve `sessionId` remains
an internal harness handle. The API currently supports start, inspection,
incremental event reads, and cancellation under the draft contract version
`0.1.0-draft`.

Start is reserved in PostgreSQL before Eve submission. The unique scope is
`tenantId + principalId + idempotencyKey`, and the request fingerprint excludes
transport-only correlation and idempotency fields. A replay never submits a
second model turn. A network or 5xx outcome during submission is recorded as
`submission-ambiguous` and is never automatically retried; a definitive Eve
4xx rejection is recorded as `failed`.

Parent lineage is explicit and bounded to depth eight. Only service principals
may submit child runs, and the referenced parent, depth, and root run are
validated against the same tenant and principal. This keeps Workflow and Agent
delegation auditable without giving an ordinary user an implicit child-run
authority.

The event endpoint uses a non-negative cursor and projects Eve's stream into a
framework-neutral event union. PostgreSQL stores the latest status, result,
failure, event count, and usage projection. `inputTokens`, `outputTokens`,
`cacheReadTokens`, `cacheWriteTokens`, and `costUsd` are preserved when the
runtime provides them. Cancellation first records `cancellationRequestedAt`
after Eve accepts the cooperative request. The service consumes the stream for
a bounded grace period; a normal `turn.cancelled` boundary wins without further
action. If Eve does not settle, the service terminally resets that Headless
AgentRun's exclusive durable session by its stable ID and then atomically marks
the run cancelled. Projection freezes ordinary completed or
failed terminal states while cancellation is pending, so late provider output
can contribute usage but cannot publish a result or reverse user intent.
Inspection and event reads run the same idempotent reconciliation to recover an
interrupted cancellation request. A `no_active_turn` response is synchronized
first so a turn that completed before the stop request remains completed.

The API is deliberately not a billing ledger. Per-run credit reservation,
provider pricing reconciliation, deployed trace retention, and deletion policies
must be added before the Muses adapter can be promoted from integration preview.

## Host Capability protocol

Host capabilities are a separate contract from AgentRun transport. The Agent
discovers a versioned descriptor list and invokes only registered names through
`host_capabilities` and `host_invoke`. Both tools are dynamically absent when a
host bridge is not configured. This preserves standalone behavior and prevents
Muses concepts from becoming Agent compile-time dependencies.

The bridge signs timestamp, method, path, and body with a shared HMAC secret.
Muses then verifies replay age, signature, tenant membership, actor type,
Workspace role, and authoritative Project scope before dispatching into its
operation gateway. The raw JWT subject, not Eve's issuer-qualified principal
identifier, is used for Muses membership checks. Viewer actors can discover and
read but cannot mutate or invoke external capabilities. Every invocation uses
the Eve tool call id as its idempotency correlation.

The first capability set covers canvas inspection/placement, one real
`image.generate` media operation, and Workflow list/inspect/invoke/draft/validate/publish.
The image capability performs the durable Muses Workflow, persists the Asset,
and places it through the Operation Gateway before returning. Agent profiles are independently
versioned: `general-purpose@0.1.0` remains host-neutral and
`muses-platform@0.1.0` carries Muses host behavior. A Workflow `agent-run` node
stores only the profile ref, schemas, permissions, budget, and output mode; Eve
session identifiers and provider details stay outside the Workflow DSL.

The Agent Host capability client defaults to a bounded 120-second request
timeout, which covers the current synchronous image generation slice while
remaining below the public 120-second maximum. Video, music, and other longer
media operations must use an accepted durable operation plus a server-side wait
or continuation instead of increasing this timeout without bound.

Eve's Workflow spec 5 World is a separate infrastructure boundary from the
Muses Workflow spec 4 World. They must use different PostgreSQL databases, not
merely different application schemas: both runtimes own the `workflow` schema
and background queue, and a shared database can replay runs with an incompatible
runtime generation. Agent product records may still live in the Muses database
under `open_agent`; only the durable Workflow World is physically isolated.

## Model routing

The browser sends validated model and reasoning preferences as channel headers.
The Eve channel projects those values into authenticated session attributes; a
dynamic model resolver reads them at each `step.started` event.

The model uses Eve's dynamic resolver for the selected provider model and wraps
the resolved AI SDK model with `defaultSettingsMiddleware` so OpenAI Responses
always receives the effective reasoning setting and `store: false`.

`store: false` is required because Eve owns durable history and the configured
OpenAI-compatible endpoint may not persist response items. Relying on
`previous_response_id` produced multi-turn `Item not found` failures. Provider
history must never become the source of truth.

Model catalog, credentials, context windows, pricing, and availability must move
to a host-controlled model registry. The standalone kernel should consume a
validated model capability descriptor rather than import Muses administration
code. The standalone fallback catalog includes the generally available GPT-6
API models and retains the GPT-5.6 options. GPT-6.1 Sol is the default with its
documented 1.05m context window; an authenticated Host snapshot can replace the
catalog for a Provider with different limits. GPT-6-Cyber requires approved
organization access and remains Host-configured.

## Sandbox boundary

Eve provides one sandbox per durable session. Locally, `defaultBackend()` selected
Docker in verification; `/workspace` persisted across turns of that session.
Different durable sessions do not intentionally share a workspace. Subagents use
independent sandboxes. A session that only chats does not allocate a sandbox:
Eve opens it lazily when a built-in sandbox tool or authored `ctx.getSandbox()`
first runs.

Local development may use Eve's availability-aware backend selection. Production
must set `AGENT_SANDBOX_BACKEND` to `docker` or `vercel`; the
production doctor rejects implicit selection and requires
`AGENT_SANDBOX_IMAGE` pinned by OCI sha256 digest. The reviewed
`sandbox/Dockerfile` pins Eve's base image and adds Node/npm, Python, Git,
FFmpeg, ImageMagick, ripgrep, and Playwright/Chromium. The authored policy applies
2 vCPU/2048 MiB limits where supported, writes a session marker into the
session-owned `/workspace`, and applies the configured network mode at backend
creation and session start. `isolated` is deny-all, `standard` is a bounded
dependency/source allow-list on Vercel, and `trusted` is
explicit allow-all for a trusted single-tenant deployment. Docker enforces only
the coarse allow-all/deny-all forms; Vercel receives the
fine-grained policy through Eve's network-policy API.

`AGENT_DEPLOYMENT_TENANCY` makes the trust model explicit. The managed Docker
provider is accepted only for a trusted single-tenant alpha/staging deployment. The
production doctor rejects Docker for mutually untrusted multi-tenant traffic;
that topology must select a reviewed microVM backend and pass physical
isolation tests there. Single-tenant Docker deployments also require
`EVE_SANDBOX_RETENTION_HOURS` and
`EVE_SANDBOX_REAPER_MAX_REMOVALS`, plus explicit finite
`AGENT_DOCKER_MEMORY_LIMIT_BYTES`, `AGENT_DOCKER_CPU_LIMIT`, and
`AGENT_DOCKER_PIDS_LIMIT` values and a finite
`AGENT_SANDBOX_IDLE_TIMEOUT_MS`. The provider configures resource limits when
creating Docker compute and verifies them when reconnecting.
Every backend also uses `AGENT_SANDBOX_MAX_ACTIVE` and
`AGENT_SANDBOX_ADMISSION_TIMEOUT_MS` to bound live handles in one Eve process,
plus `AGENT_SANDBOX_MAX_QUEUED` to bound waiting sessions and memory during a
burst. A full queue fails before a backend is allocated; it is not a
conversation or event-history limit.
The authored `bash` wrapper also applies `AGENT_SANDBOX_COMMAND_TIMEOUT_MS`
(30 minutes by default, bounded to one hour) to each foreground command. It
composes that deadline with Eve's turn `AbortSignal`, so user cancellation and
timeout both terminate the current command through the backend's normal kill
path. This is a command safety bound, not a sandbox idle timer: a command that
is still running is never considered idle.
After each durable sandbox checkpoint, the idle timer stops compute but
preserves the container filesystem and reconnect metadata. A later sandbox call
reattaches the same `/workspace` and reacquires a FIFO permit. These are
single-process/per-container limits, not a distributed capacity guarantee;
multi-replica hosts require an external scheduler adapter, and Docker hosts
must configure daemon-level disk/inode quotas separately. The
operator reaper is dry-run by default,
owns only stopped containers carrying Eve's exact session labels and naming
convention, honors a protected-session list, revalidates a candidate before
deletion, and caps each invocation. A running container can be selected only by
an explicit exact session id plus `--include-running`. This makes cleanup
available without changing Eve's durable reattachment semantics.

Physical deletion is authorized by the Agent product database, not by a
completed AgentRun, Docker label, or age alone. The authenticated Web session
deletion route verifies the
immutable session owner, terminally retires Eve by its stable session ID, and
then creates one idempotent `agent_sandbox_deletions` record. The reaper claims
that record with a short lease, revalidates the container, removes it, and marks
the record completed; failures return to a retryable state. Missing ownership,
cross-tenant requests, or a failed Eve reset leave the sandbox intact. The
cleanup worker consumes only these existing tombstones; it never resets a
resumable session as a side effect of retention.

Production still requires evidence on the selected deployment backend. Remaining gates are:

- an explicitly selected backend and resource limits;
- deny-all or allow-listed egress by default;
- credential brokering instead of secrets inside the sandbox;
- deployed reaper scheduling, product-authorized deletion, timeout, and durable audit policies;
- adversarial isolation tests across users and sessions.
- website/Python/media task evals that build or process a real fixture and
  verify the returned preview or artifact URL, file bytes, and ownership;
- a dynamic Preview Gateway with bounded process/port lifecycle before
  promising long-running server previews.

Large user uploads and visual understanding are specified separately in
[Assets, Uploads, And Vision](./assets-and-vision.md). In particular, the
result-delivery `ArtifactStore` is not an upload store: it remains bounded and
is only a compatibility projection for completed outputs. Production uploads
use the host-replaceable `AssetStore`, object-store multipart transfers, and
session-scoped sandbox mounts. Conversation events carry asset references, not
file bytes.

Skills add instructions; they do not add authority. MCP connections and tools
must be scoped by the current principal, session, and approval policy.

Host-published Skill manifests and bounded standard Skill packages may be carried
in the credential-free `AgentRuntimeConfigSnapshot.extensions` field. A package
contains validated `SKILL.md` content and optional relative files. The Agent pins
the exact version at session start and Eve materializes the package only inside
that session's sandbox. Package scripts run only through tools already granted to
the AgentRun; a Skill cannot add tools, credentials, network access, or approval
authority. Hosts should use immutable versions and limit package content to the
trusted host's own sessions. The parser caps one package at 1 MiB, but hosts
should keep inline packages small because Runtime Config travels through
authenticated session attributes and may be carried in a JWT. Larger packages
need a future immutable object-store reference rather than a JWT claim.

MCP entries may be declared as HTTPS endpoint metadata only; the runtime never
turns that metadata into network code. A deployment must explicitly author a
compiled connection with the reviewed `@oworker/open-agent-mcp-adapter` factory,
and its exact id/version must also exist in the deployment catalog.

The authenticated Runtime Config sets the automatic compaction threshold for
the root session as a fraction of the selected model's context window. Eve
checks it before each model call, including after tool execution and approval.
The check applies the latest reported model input to the retained history and
accounts for the current turn's client context. Eve keeps that context available
to the model while compacting the durable history. The cumulative input budget
is enforced independently and includes cached input.

The extension control plane separates four facts that must not be conflated:

1. the effective deployment catalog merges reviewed, immutable built-in
   adapters with versioned manifests from the authenticated Runtime Config;
2. a Profile declares the maximum extensions one Run may request;
3. a tenant installation enables or revokes a catalog version and stores only
   an opaque credential reference where one is required;
4. the Run records the exact narrowed snapshot it requested.

The Agent API and Eve dynamic resolvers re-check tenant state before execution.
Only JWT principals with `agent.extensions.manage` may change installations.
Every enable/revoke mutation is appended to `agent_extension_audit_events`;
credential references and values are excluded from audit state. A revocation
takes effect on the next Run or continuation boundary, not retroactively on a
completed external side effect. Runtime Config Skill packages resolve dynamically
after the same lifecycle check. MCP manifest metadata can enter the lifecycle
catalog, but Eve connections are still build-time authored capabilities; a
manifest cannot create an unreviewed network adapter, and AgentRun policy
resolution fails closed when no same-version compiled adapter exists. The
standalone deployment publishes one built-in Skill and intentionally imports no
MCP connection. The reusable connection factory and deterministic conformance
gate now prove a private broker, exact Run grant, tenant continuity, compiled
allowlist, durable write approval, next-boundary revocation, and secret-free
events. A consuming deployment still owns the concrete endpoint and catalog,
and real third-party OAuth remains a separate release gate.

## Authentication and authorization

Local development uses Eve's local development auth. Vercel OIDC supports
trusted service calls. Production hosts can now sign short-lived HMAC JWTs;
the Eve channel verifies issuer, audience, signature, expiry and the required
`tenantId` before a run starts. The host JWT adapter is generic and does not
import Muses identity code.

Eve route auth does not natively enforce session ownership. The Agent service
therefore records the verified `tenantId + principalId` in its own PostgreSQL
table from the durable `session.started` hook. The Host JWT auth wrapper checks
that immutable owner on every session-specific message, stream, cancel, reset,
file, and callback path. Creation is allowed before a session id exists; the
first subscription waits briefly for the durable ownership claim to remove the
create/stream race, then fails closed. Model preference headers remain untrusted
until validated and projected by the authenticated channel.

## Web integration contract

### Integration status (2026-08)

The Muses Studio reference integration currently has two separate surfaces:

- The browser workspace is mounted through the optional `/embed` iframe. The
  `agent.embed.*` `postMessage` contract carries initialization, lifecycle, and
  host-capability events; it is a UI transport, not the Agent runtime or an
  SDK requirement.
- Server-side hosts and Workflow nodes use the framework-neutral AgentRun HTTP
  API (`/api/agent/runs`). The Agent-to-host canvas bridge uses the signed
  `host_capabilities`/`host_invoke` protocol.

The repository now builds `@oworker/open-agent-contracts@0.1.0-alpha.13`,
`@oworker/open-agent-client@0.1.0-alpha.13`, `@oworker/open-agent-host@0.1.0-alpha.13`,
`@oworker/open-agent-ui@0.1.0-alpha.13`, and
`@oworker/open-agent-mcp-adapter@0.1.0-alpha.13` as real ESM/declaration packages
with stable exports. A conformance command packs all five tarballs, installs them
in an empty consumer, and imports their public entrypoints, an assistant-ui
surface, and the stylesheet export. The compiled ESM, declarations, source
maps, and stylesheet are committed with each release so pnpm consumers can pin
an exact Git commit plus package subdirectory without running a build or
persisting an expiring release-asset URL. CI rejects any drift between those
committed artifacts and a clean SDK build. The packages remain private while
the open-source license decision and stable registry release pipeline are
pending. Versioned GitHub prerelease tarballs remain installable by npm and
pnpm consumers, but the packages remain npm-private. Therefore the current
state is **optional iframe +
native React UI + custom UI SDK paths backed by open HTTP/protocol contracts and
public alpha artifacts**. It is no longer iframe-only, but it is not yet a
public production-stable release.

On 2026-08-03 the Muses Host conformance slice also completed one real media
outcome through the public protocol: the standalone Web Agent discovered
`image.generate`, invoked it with a natural-language request, received a real
OpenAI image Asset, inspected the authoritative canvas, and projected token
usage. The Host-side acceptance additionally verified object bytes, Asset and
Workflow receipts, credit settlement, and a fresh canvas read. This proves the
first Muses outcome path; it does not close the remaining sandbox, OAuth, load,
SLO, billing reconciliation, licensing, or public-release gates.

The release boundary is intentionally split so the Agent remains host-neutral:

1. `@oworker/open-agent-contracts`: versioned AgentRun, event, Host Capability, and
   embed schemas.
2. `@oworker/open-agent-client`: headless HTTP AgentRun client for Workflow and other
   backends plus an optional `eve-session` adapter implementing the
   host-neutral interactive AgentSession surface. The root entrypoint imports
   neither React nor Eve.
3. `@oworker/open-agent-host`: server-side capability registration/signing and host
   adapter primitives; Muses provides the first implementation.
4. `@oworker/open-agent-ui`: host-neutral React workspace exports based on the
   shared assistant-ui components. The iframe remains an adapter built on this
   package, not its dependency.
5. `@oworker/open-agent-mcp-adapter`: host-neutral compiled Eve MCP connection
   factory with tenant/Run authorization, private broker resolution, allowlists,
   and per-tool approval.

All five package boundaries and their artifact-installation check are now
implemented. `AgentWorkspace` receives its model catalog, defaults, storage,
transport, branding, locale behavior, and Host slots through public inputs; it
does not import the application model profile or Muses state. The standalone
page and `/embed` consume the same package. The precompiled CSS export follows
host theme variables with safe light fallbacks and does not require host
Tailwind processing. The Agent runtime consumes the Host client rather than
owning a duplicate signer.

The non-iframe `examples/custom-host-react` consumer imports no Agent UI. It
uses the Eve AgentSession adapter with a dynamic token provider and proves the
custom presentation path for streaming, continuation, approval, cancellation,
and persisted recovery. The packages become public only after semantic
versioning policy, self-hosted setup, license approval, and cross-host
capability conformance tests are shipped. Until then, external integrations
must treat these alpha packages and the documented HTTP/protocol contracts as
draft.

The current `AgentWorkspace` is the reference shell. The reusable package
surface now exposes:

- `AgentClient`: typed session creation, continuation, cancellation, and event
  persistence interfaces;
- `AgentWorkspace`: assistant-ui based UI with injectable storage, transport, locale,
  branding, and host slots;
- Host Capability signing, verification, client, and registry primitives;
- versioned headless events from which hosts can build their own presentation
  projection without importing React or the iframe.

The reference workspace now accepts Eve host, auth, rotating headers, redirect
policy, and `prepareSend` injection through `AgentWorkspaceClientConfig`. This is
the first Host SDK boundary: Muses can attach authenticated transport and
ephemeral canvas context while reusing the same session and assistant-ui UI.

No package may import Muses canvas state directly. Muses integration should be a
separate adapter package and a set of permissioned canvas tools.

### Verification snapshot (2026-08-16)

The current local evidence is 310 deterministic unit tests, successful SDK
type-checking, a successful Next production build, and a passing `/embed` CSP
manifest check when `AGENT_EMBED_ALLOWED_ORIGINS` is supplied. Asset, sandbox,
browser, Provider, OTel, and load verifiers are present, but their production
claims require the corresponding external services and credentials; a missing
gate configuration is not treated as a pass.

The remaining release evidence is external by design: a real Muses Host JWT,
Provider broker, Workspace/Project/Canvas identifiers, target object store,
telemetry collector, and deployed sandbox quotas are required for the Muses
Host E2E. The repository does not invent those credentials or mark that gate
green without them.

## Observability

Eve events already expose step usage, cache reads and writes, provider metadata,
tool results, failures, and turn boundaries. The Web client currently summarizes
input tokens, output tokens, cache reads, cost, steps, and duration.

The Agent Web API and Eve runtime now register the same standard OpenTelemetry
export path and propagate W3C trace context only to configured Runtime and Host
origins. Synchronous HTTP hops keep parent-child context. The Eve Workflow queue
is a durable asynchronous boundary, so `open_agent.turn.accepted` records a
Span Link to the originating Web request and stays in the Agent execution trace.
Eve spans carry AgentRun, correlation, session, Profile, Project and Canvas ids
while full prompts and outputs remain disabled. A local Postgres World
conformance run proved the link and proved a private prompt probe was not
exported, including the Provider-failure exception path: raw SDK error messages
and causes are discarded before the durable error reaches telemetry. Production
still needs a deployed collector conformance run, billing
reconciliation, latency and error dashboards, and retention controls. UI
projections are not an audit log.

The root session stream is the control-plane source of truth for Web HITL.
Descendant approvals are proxied as `input.requested` with the child turn id;
the UI associates them with the current root-turn interval by event order,
rather than requiring parent and child turn ids to match. An unresolved request
keeps the root task in `waiting` until a later root `turn.started` event. This
preserves Eve's native pause/resume behavior while preventing a completed parent
boundary from hiding a blocked child.

Delegated work is projected from Eve's native `call.requested`, `child.opened`,
`task.started`, and correlated `call.settled` / `task.ended` events. The parent task
shows starting, running, stopped, failed, and returned-result states with
elapsed time. Parent cancellation and terminal sessions explicitly close an
otherwise orphaned child timer. Eve's built-in `agent` copy shares the root
sandbox; declared specialists have their own sandbox boundary. The UI does not
invent child reasoning or tool progress: those details belong to the child
session stream identified by `childSessionId`. Tool cards show the durable
nickname and open that independent stream in the right-side workspace, keeping
the parent conversation mounted. The side-view list owns child-session closure;
closing a content tab only hides the view. A confirmed `closed` record is terminal
even if an earlier inspection or historical event replay arrives later. Closed
children remain readable with their composer hidden. This makes a quiet parent
stream understandable without pretending that unavailable child events were observed.

The `child.opened` hook registers the parent/child association and stable nickname
under the authenticated owner, independently of browser checkpointing. The UI
fetches durable children on session entry and polls while any child is active.
The authored `agent` tool extends the official input with an optional `nickname`
for a new child's role. It preserves Eve's dispatch metadata and executor, so
root-only availability, parallel tasks, continuation and cancellation remain
framework-owned. Continuing an existing `taskId` preserves its registered name.

The side-view publication list merges successful publish results from loaded
history with the live registry; current registry URLs take priority. Expired
publications remain visible but cannot be opened. Their history does not restore
files already removed by retention cleanup.

### Supervisor boundary

Eve 0.85.0 owns parent waiting, recursive cancellation, child task results, and
durable child sessions. A subagent call returns a `taskId` receipt immediately;
the parent can continue working and receives the child's reply as a task result.
Later calls continue the child through that same `taskId`. Web messages use
Eve's native steering policy. The UI projects the official task and child
events and leaves execution ownership with Eve.

Browser recovery is evidence-driven. A live stream with no new events may mean
either a slow Provider or a stale transport. The UI supervises its observed-event
timestamp, replaces a half-open stream when that timestamp expires, performs a
bounded ordered catch-up from the observed cursor, and resumes live following.
It never skips directly to the tail when the ordered range contains events.
Provider retry remains owned by Eve; UI elapsed-time messages describe waiting
and durability without claiming an unobserved retry attempt.

History restoration shows a loading skeleton instead of the new-conversation
prompt. An intact source log can seed Eve directly only after verifying every
line and fact through the saved cursor; partial windows still replay. Initial
bottom scrolling waits until assistant-ui has committed the restored user row,
and follows subsequent history growth unless the reader scrolls away. Restoring
an existing task does not activate the send-time task anchor.

At the model-provider boundary, HTTP 403 and 404 use the existing bounded
three-attempt policy. Exhaustion fails the current turn and parks an interactive
session at `session.waiting`, preserving the normal edit and follow-up paths.
Upstream access or credit problems must not retire a whole conversation.
This classification does not apply to Open Agent's own authentication or
session authorization endpoints. Sessions already terminally closed by an
older policy are not resurrected by changing their UI state.

Recovery also inspects the server mailbox while following durable stream
boundaries. It stays attached while queued server items are admitted, whether
they enter the active turn through steering or start after `session.waiting`.
Definitive delivery failures remain retryable and ambiguous admissions remain
visible for operator resolution. This extends Eve's durable driver with a small
turn-boundary input lane; it does not branch conversations or replace the Eve
model loop.

## Release gates

The implementation has deterministic coverage for the AgentRun, mailbox,
approval, subagent, asset, SSRF, recovery, and production-config contracts.
Eve/Next production builds are reproducible under Node 24. Cancellation prefers Eve's cooperative boundary
and uses an exclusive-session reset when the installed preview runtime accepts
the signal without settling the provider turn.

The project must not be called production-complete until all of these are done:

- physical sandbox/network-isolation tests on the selected deployment backend;
- real third-party MCP OAuth consent, refresh, denial, and revocation against a
  staged provider, plus deployed adversarial execution evidence (the compiled
  brokered adapter and shared lifecycle control plane exist);
- Host SDK and Muses adapter published with a versioned capability conformance suite;
- public Contracts/Client/Host/UI/MCP adapter packages, license, registry release, and release provenance;
- provider registry, credential routing, quota, billing, and failover;
- deployed collector dashboards, trace retention, and cost reconciliation;
- protocol and UI conformance suites across supported hosts;
- production identity, authorization, abuse protection, retention, and deletion;
- deployment validation on the selected hosting topology.

The headless AgentRun API has deterministic coverage for PostgreSQL World, Host
JWT authentication, structured output, event cursors, idempotency, isolation,
and bounded cancellation reconciliation. The Eve 0.85.0 release requires a
fresh deployed production conformance run and real-Provider sandbox/preview
evidence before release; unit and local build evidence do not waive the
remaining gates above.
