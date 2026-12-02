---
title: API 与类型参考
description: 公开包入口、HTTP 方法、配置目录与精确 TypeScript 声明。
---

# API 与类型参考

先按[集成路径](../integrations/index.md)完成一条端到端流程，再用本节查字段与边界。类型由当前源码生成，示例使用公开入口编译校验；生成参考不代表该字段已存在于历史同号归档。

## 包与入口

| 包 | 用途 | 特殊入口 |
| --- | --- | --- |
| [Contracts](sdk-contracts.md) | 无框架公开契约、parser、资产与答案编码 | agent-run、agent-session、client-context、embed、host、host-capability、runtime-config、asset |
| [Client](sdk-client.md) | Headless 与 Session 控制 | 根入口不加载 Eve；`/eve-session` 为显式适配器 |
| [Host](sdk-host.md) | 服务端网关签名、client、registry | `/client`、`/registry`、`/signature` |
| [UI](sdk-ui.md) | AgentWorkspace、消息投影、存储/上传适配器 | `/agent-workspace`、`/styles.css` |
| [UI 组件](sdk-ui-components.md) | 通用 React / assistant-ui 组件 | `/ui/*`、`/assistant-ui/*`，仅导出的路径可用 |
| [MCP Adapter](sdk-mcp-adapter.md) | 经审核的编译期 MCP 工厂 | 服务端连接源码 |

包名前缀均为 `@oworker/open-agent-`。无论目录里是否存在源码文件，宿主只从 package exports 访问。

## HTTP 与配置

- [HTTP 用法](http.md)：认证、请求/响应、状态码与重试。
- [全部产品路由](routes.md)：自动枚举 app/api，区分 Host、standalone 与内部入口。
- [环境变量](environment.md)：从 .env.example 与运行源码提取；不会读取本地凭据。
- [命令](commands.md)：从 package.json 生成，说明运行与验证边界。

原生 Eve `/eve/v1` 由框架挂载，独立于 Next 产品路由表。不要把其 NDJSON 事件与 AgentRun JSON 事件混用。契约版本、包版本与部署 revision 是三个维度，见[安装](../installation.md)。

## 契约限制

Run / Session / Host Capability 当前仍为 draft。升级时应对照服务与 SDK 同批 revision 验证，不承诺跨任意版本的兼容。类型里的 optional 不表示任何部署都支持该能力；例如 MCP 需要编译 adapter，子代理 spawn 需要适配，HTTP 数据接口需要 PostgreSQL。
