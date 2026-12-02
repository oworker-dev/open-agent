# @oworker/open-agent-contracts

> 文档入口：[公共契约与类型](../../docs/public/reference/sdk-contracts.md) · [完整开发者指南](../../docs/public/index.md) · [安装与版本限制](../../docs/public/installation.md)。API 与示例以当前源码 revision 为准，同包号旧归档不保证包含工作区新增能力。

Versioned, host-neutral TypeScript contracts for AgentRun, Agent embed, and
Host Capability integrations.

This package contains no Agent runtime, React UI, provider, database, or Muses
canvas implementation. It remains private while the repository-wide open-source
license decision is pending.

The `runtime-config` contract includes credential-free, versioned host extension
metadata. Skills may carry a standard `SKILL.md` plus bounded relative text or
base64 files; the Open Agent runtime materializes those files only in the
corresponding Eve session sandbox. Runtime Config cannot inject tools, MCP
adapters, credentials, network access, or approval authority. Hosts should keep
inline packages small because the snapshot may travel in authenticated session
attributes or a JWT; larger packages should use an immutable object-store
reference when that transport is added.
