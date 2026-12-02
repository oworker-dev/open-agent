---
title: React 工作区
description: 将完整对话、附件、工具交互、历史与子代理界面嵌入宿主。
---

# React 工作区

`@oworker/open-agent-ui` 提供完整 `AgentWorkspace`，也导出消息与 assistant-ui 组件。它负责展示与 Eve 事件投影，宿主提供身份、目录、持久化适配器和业务入口。

## 完整最小接入

安装同批 Contracts、Client、UI，并满足 UI 的 React/Eve/AI SDK peers。源码依赖版本见[参考](../reference/index.md)，归档安装见[安装](../installation.md)。在客户端组件导入预编译 CSS；无需扫描本包源码生成 Tailwind。

<!-- example: react.tsx -->
```tsx
"use client";

import { useMemo } from "react";
import {
  AgentWorkspace,
  createHttpAgentMailbox,
  createHttpAgentThreadStorage,
} from "@oworker/open-agent-ui";
import type { AgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";
import "@oworker/open-agent-ui/styles.css";

export function ProjectAgent(props: {
  serviceUrl: string;
  storageKey: string;
  runtimeConfig: AgentRuntimeConfigSnapshot;
  getAccessToken: () => Promise<string>;
}) {
  const { serviceUrl, storageKey, runtimeConfig, getAccessToken } = props;
  const adapters = useMemo(() => ({
    client: { host: serviceUrl, auth: { bearer: getAccessToken } },
    threadStorage: createHttpAgentThreadStorage({
      endpoint: `${serviceUrl}/api/agent/thread-collections`, getAccessToken,
    }),
    mailbox: createHttpAgentMailbox({
      endpoint: `${serviceUrl}/api/agent/mailbox`,
      sessionEndpoint: `${serviceUrl}/api/agent/sessions`, getAccessToken,
    }),
  }), [serviceUrl, getAccessToken]);
  const model = runtimeConfig.models.find((item) => item.id === runtimeConfig.defaultModelId)!;
  return <AgentWorkspace
    {...adapters}
    agentName="general-agent"
    productName="项目助手"
    storageKey={storageKey}
    models={runtimeConfig.models}
    reasoningLevels={model.reasoningLevels}
    defaultPreferences={{ modelId: model.id, reasoning: model.defaultReasoning }}
    welcome={{ title: "今天要完成什么？", suggestions: ["梳理本周项目风险"] }}
  />;
}
```
<!-- /example -->

`runtimeConfig` 应先由服务端验证，界面目录必须与签名授权一致。`getAccessToken` 使用稳定 callback，从宿主令牌缓存或后端读取最新值。上例使用内置 HTTP 存储与 mailbox，需要数据库和 mailbox worker。先在同源代理下接入，能减少跨源配置错误。

## 身份与生命周期

- 同一个服务与账号内保持 adapter、storageKey 和 React key 稳定；不要每次 token 刷新重建整个 Workspace。
- 账号或租户切换时使用新的 key / storageKey，卸载旧作用域，避免串用草稿与历史。
- 默认恢复有效 initialThreadId 或已保存线程；`initialThreadId={null}` 明确新建。路由刷新应传入同一线程 id。
- `onActiveThreadChange` 与宿主路由同步，`onDeleteThread` 应完成服务端删除后再移除本地记录。
- 首次加载期间保留工作区的 loading/error/retry，不要把“尚未加载”当成“没有会话”。

## 自定义界面

| Prop | 用途 |
| --- | --- |
| `welcome` | 空白页 title、React icon、建议；icon null 隐藏，建议 [] 隐藏 |
| `commands`、`mentions` | 宿主注入提示菜单，点击填入输入框 |
| `hostSlots` | 侧栏、会话头部、附件和模型控件的本地 React 插槽 |
| `composerPlaceholder`、`approvalRenderer` | 原生输入提示、审批说明展示 |
| `layout`、`ref` | 容器高度/侧栏控制、明确的新建与切换方法 |
| `toolRenderers` | 精确工具名对应的 React 组件 |
| `onOpenAsset`、`onOpenDeliverable` | 交给宿主工作台打开资料 |
| `assetEndpoint`、`deliverableEndpoint` | 自定义列表 URL 或 sessionId resolver |
| `turnDeliverableRenderer` | 自定义回复下方的整组交付卡，接收会话、轮次、交付列表及打开回调 |
| `onOpenHostDeliverable` | 接管宿主交付的打开操作，默认在新标签页打开资源地址 |
| `loadSubagents`、`controlSubagent`、`inspectSession` | 自定义耐久子代理与生命周期桥接 |
| `onStorageError`、`onEvent` | 存储异常与轻量事件观察 |

welcome 建议只填入输入框，不会自动发送。ReactNode、组件函数与 callback 只能本地传递，不是 Runtime Config 或 iframe JSON 字段。`AgentWorkspaceConfig` 是辅助类型；组件完整 Props 以 `Parameters<typeof AgentWorkspace>[0]` 为准，见 [UI 类型](../reference/sdk-ui.md)。

## 自定义工具卡片

<!-- example: tool-renderer.tsx -->
```tsx
import type { AgentToolRendererProps, AgentToolRenderers } from "@oworker/open-agent-ui";

function HostOperation({ part, defaultContent }: AgentToolRendererProps) {
  if (part.interaction) return defaultContent;
  return <section aria-label="宿主操作">
    <strong>{part.label} · {part.state}</strong>
    <pre>{part.state === "streaming"
      ? part.inputText
      : JSON.stringify(part.error ?? part.output ?? part.input, null, 2)}</pre>
  </section>;
}

export const toolRenderers: AgentToolRenderers = { host_invoke: HostOperation };
```
<!-- /example -->

将 toolRenderers 传给 Workspace。key 匹配完整工具名，包括 MCP namespace。`part.callId` 是稳定身份，`inputText` 是已合并增量。不要再重复拼接一次。未覆盖的卡片保留默认界面，根与子代理视图使用同一映射。

如需替换问答/批准，使用 `canRespond`、`inputRequestClosed`、`onInputResponses`、`onCloseInputRequest` 及原始 interactionId，正确处理多选和只读。只做视觉包裹时返回 defaultContent 最稳妥。

## 存储与显示约定

Thread Storage 使用 revision/ETag，409 时重新读取并合并，不能盲写完整旧历史。Mailbox 使用稳定 operationId/clientMessageId，接纳不是模型已经消费。没有服务器 mailbox 的浏览器路径不提供关闭浏览器后继续可靠投递的保证。

普通聊天跟随底部；首次形成执行组后才一次性上推对应用户消息，阅读历史会退出自动移动。思考计时和执行组计时含义不同。停止会冻结可见输出，后台仍结算目标轮次。保留默认投影可避免宿主二次排序引入错序。

## 验收

测试短期令牌轮换不重置会话、刷新恢复底部、问答多选、工具批准、编辑后立即停止、停止后再发、断线重连、两窗口冲突和账号切换。不要仅用一次纯文本响应判断集成完成。

## 嵌入布局和会话命令

`layout.height="container"` 使用父容器高度，父级必须有确定高度，flex 子级设 `min-height: 0`。该规则也用于加载阶段；默认仍为视口高度。`layout.sidebar="hidden"` 同时移除桌面、移动和浮动侧栏及其开关，宿主不用依赖内部 CSS 选择器。

<!-- example: embedded-workspace.tsx -->
```tsx
"use client";
import { useRef } from "react";
import { AgentWorkspace, type AgentWorkspaceHandle, type AgentApprovalRendererProps } from "@oworker/open-agent-ui";

function ApprovalSummary({ request, defaultContent }: AgentApprovalRendererProps) {
  if (request.toolName !== "host_invoke") return defaultContent;
  // Use host-owned presentation data to summarize the exact requested operation.
  return <div><strong>请确认业务操作</strong><p>{request.prompt}</p></div>;
}

export function EmbeddedWorkspace(props: Omit<Parameters<typeof AgentWorkspace>[0], "ref">) {
  const workspace = useRef<AgentWorkspaceHandle>(null);
  return <div style={{ height: 600, display: "flex", flexDirection: "column" }}>
    <nav><button onClick={() => workspace.current?.createThread()}>新建会话</button></nav>
    <div style={{ flex: 1, minHeight: 0 }}>
      <AgentWorkspace {...props} ref={workspace}
        layout={{ height: "container", sidebar: "hidden" }}
        composerPlaceholder="描述你的运营目标"
        approvalRenderer={ApprovalSummary}
        hostSlots={{ ...props.hostSlots, threadHeaderStart: <span>运营助手</span> }} />
    </div>
  </div>;
}
```
<!-- /example -->

`ref.current.ready` 表示列表已完成初始加载；未就绪时 createThread 返回 undefined。`selectThread(id)` 只切换已加载集合中的线程，成功为 true、未就绪或不存在为 false，不重新加载整套历史。异步存储的详情和事件仍按原生路径加载。新建会话会复用未修改的草稿，返回线程 id。`getActiveThreadId()` 获取当前 id；变化继续通过 onActiveThreadChange 同步路由。

`initialThreadId` 用于首次恢复或重挂载，宿主列表点击改用 ref.selectThread，避免不断更换 initialThreadId 触发 collection reload。跨身份依然必须卸载旧作用域。

当宿主 URL 指向新会话时，请显式传 `initialThreadId={null}`。有会话 ID 时传对应的 ID。省略参数会恢复存储中的上次选择。

`hostSlots.threadHeaderStart` 放在原生头部左侧，threadHeaderEnd 保留右侧，使用紧凑导航并测试长标题和手机宽度。`composerPlaceholder` 同时更新输入提示和可访问名称，不改变空白 welcome、审批或问答内容。

## 输入框附件和模型控件

文件选择、拖放和粘贴文件共用原生上传队列，普通文字粘贴仍由编辑器处理。宿主可用 `hostSlots.composerAttachment` 加入素材库入口。组件接收 `disabled`、`defaultControl` 和 `addAsset`，可以把默认文件选择按钮和素材库按钮一起渲染。`addAsset` 接收已有且就绪的 `AgentAssetUpload`，将其加入当前草稿。该资产必须属于当前身份并可供目标会话使用，发送时由服务端校验。宿主自己的资产 ID 需先通过宿主的资产接入流程获得对应的 Open Agent 资产引用。

`hostSlots.composerModel` 可替换内置模型控件。组件接收 `models`、`preferences`、`disabled`、`defaultControl`、`onModelChange` 和 `onReasoningChange`。用回调更新对话模型和推理级别，宿主可在同一个控件中维护自己的媒体模型设置。上下文用量、执行模式、发送和停止仍由工作区渲染。

## 审批说明的展示扩展

`approvalRenderer` 是 React 组件，接收 `{ request, locale, defaultContent }`；request 含真实 requestId、toolName、prompt、input。按精确工具名和 host_invoke 的业务 capability 绘制说明，未处理的请求返回 defaultContent。它只替换标题、说明和参数预览区域，原生批准/拒绝/停止按钮、提交状态及回执不交给展示组件管理。展示渲染抛错时回退默认内容，操作按钮仍保留。根会话和子代理均使用相同展示配置。

这些扩展均为本地 React Props，不能把组件、ref 或回调序列化到 iframe 消息、JWT 或 Runtime Config；iframe JSON 参数仍以独立 embed 协议为准。
