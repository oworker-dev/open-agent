# @oworker/open-agent-client

> 文档入口：[会话与 Headless 集成](../../docs/public/integrations/index.md) · [完整开发者指南](../../docs/public/index.md) · [安装与版本限制](../../docs/public/installation.md)。API 与示例以当前源码 revision 为准，同包号旧归档不保证包含工作区新增能力。

Framework-neutral TypeScript client for the Headless AgentRun HTTP contract.

The package supports dynamic short-lived bearer tokens, idempotent run starts,
incremental event cursors, inspection, cancellation, structured HTTP errors,
and response contract validation. It has no React or Muses product dependency.

The root entry point exports only the framework-neutral AgentRun and session-control
clients. It never loads Eve.

`@oworker/open-agent-client/eve-session` is the explicit Eve 0.85.x adapter for
the host-neutral AgentSession cursor, streaming, stable-ID follow-ups,
cancellation, and reset interfaces. Eve is an optional peer dependency so
Headless AgentRun hosts do not install a Harness client they do not use.

`session.reset()` confirms the target reset receipt or the session's terminal
event before clearing its local cursor. It does not wait for a model-turn
result. Failed controls or unconfirmed retirement reject and preserve the
session handle; successful reset makes the next `send()` create a new session.
