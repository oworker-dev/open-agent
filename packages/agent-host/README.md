# @oworker/open-agent-host

> 文档入口：[Host Capability 接入](../../docs/public/capabilities/host-capabilities.md) · [完整开发者指南](../../docs/public/index.md) · [安装与版本限制](../../docs/public/installation.md)。API 与示例以当前源码 revision 为准，同包号旧归档不保证包含工作区新增能力。

Server-side primitives for exposing capabilities to a standalone Agent.

The package signs and verifies scoped Host Capability requests, provides a
typed capability client, and supplies a host-neutral registry. It intentionally
does not authenticate application users, query a host database, decide tenant
membership, or import Muses canvas code. Those remain host adapter concerns.

## Publish standard Skills

`createAgentSkillClient({ baseUrl, token })` publishes a bounded `AgentRuntimeSkillPackage` and returns `{ sha256 }`. `readAgentSkillDirectory(path)` reads a reviewed standard `SKILL.md` directory, preserves supporting text/binary files and rejects links. Publish from your backend using `agent.extensions.manage` with signed `hostId` and `tenantId`; store the returned reference in `extensions[].skillRef`, never the full package in JWTs. `inspect(ref)` checks source availability, not sandbox readiness.

Stored packages support 32 MiB decoded total, 16 MiB per file, 1024 supporting files and 48 MiB encoded upload. Production requires the S3 asset backend. Existing sessions pin their original reference; publish new content for new sessions. See [Skills guide](../../docs/public/capabilities/skills.md) for authorization, caching, retention and sandbox behavior.
