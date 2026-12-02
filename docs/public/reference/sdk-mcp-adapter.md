---
title: MCP Adapter SDK 类型
description: 公开包入口和 TypeScript 声明，以当前源码编译结果为准。
---

# MCP Adapter SDK 类型

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

包：`@oworker/open-agent-mcp-adapter`，工作区版本：`0.1.0-alpha.20`。以 package exports 为导入边界。下方相对 import 仅说明声明模块之间的引用，不是额外的宿主导入入口。

## 公开入口

| Import | 声明模块 |
| --- | --- |
| `@oworker/open-agent-mcp-adapter` | `index.d.ts` |

## Peer Dependencies

- `eve`: `>=0.85.0 <0.86.0`

## index

Import：`@oworker/open-agent-mcp-adapter`

```ts
import type { SessionContext } from "eve/context";
import { z } from "zod";
export type ServiceTokenResolver = () => string | Promise<string>;
declare const adapterConfigSchema: z.ZodObject<{
    adapter: z.ZodObject<{
        id: z.ZodString;
        version: z.ZodString;
    }, z.core.$strict>;
    broker: z.ZodObject<{
        getServiceToken: z.ZodCustom<ServiceTokenResolver, ServiceTokenResolver>;
        timeoutMs: z.ZodDefault<z.ZodNumber>;
        url: z.ZodString;
    }, z.core.$strict>;
    connection: z.ZodObject<{
        description: z.ZodString;
        displayName: z.ZodString;
        endpoint: z.ZodString;
        tools: z.ZodObject<{
            allow: z.ZodArray<z.ZodString>;
            requireApproval: z.ZodDefault<z.ZodArray<z.ZodString>>;
        }, z.core.$strict>;
    }, z.core.$strict>;
}, z.core.$strict>;
export type McpAdapterConfig = z.input<typeof adapterConfigSchema>;
export type AdapterRef = {
    readonly id: string;
    readonly version: string;
};
export type CredentialBrokerSubject = {
    readonly actorType: string;
    readonly principalId: string;
    readonly tenantId: string;
};
export type CredentialBrokerRequest = {
    readonly adapter: AdapterRef;
    readonly contractVersion: "0.1.0";
    readonly sessionId: string;
    readonly subject: CredentialBrokerSubject;
};
export declare function createBrokeredMcpConnection(input: McpAdapterConfig): import("eve/connections").McpClientConnectionDefinition;
export declare function authorizeMcpSession(ctx: SessionContext, adapter: AdapterRef): CredentialBrokerRequest;
export declare function approvalForMcpTool(qualifiedToolName: string, toolsRequiringApproval: readonly string[]): "not-applicable" | "user-approval";
export declare function resolveBrokeredCredential(input: {
    readonly getServiceToken: ServiceTokenResolver;
    readonly request: CredentialBrokerRequest;
    readonly timeoutMs: number;
    readonly url: string;
}): Promise<{
    readonly expiresAt?: number;
    readonly token: string;
}>;
export {};
```
